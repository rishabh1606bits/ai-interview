import { z } from "zod"
import { isAuthSessionMissingError } from "@supabase/supabase-js"
import { cookies } from "next/headers"
import { appOrigin } from "@/lib/server/config"
import { api, ApiError, jsonBody } from "@/lib/server/http"
import { authenticated, serverSupabase, sessionPreference } from "@/lib/server/supabase"

const email = z.email("Enter a valid email address.").max(254)
const password = z.string().min(8, "Use at least 8 characters.").max(128)
const form = z.discriminatedUnion("action", [
  z.object({ action: z.literal("signup"), email, password, name: z.string().trim().min(2).max(70), terms: z.literal(true) }).strict(),
  z.object({ action: z.literal("login"), email, password: z.string().min(1).max(128), remember: z.boolean() }).strict(),
  z.object({ action: z.literal("forgot"), email }).strict(),
  z.object({ action: z.literal("reset"), password }).strict(),
  z.object({ action: z.literal("logout") }).strict(),
  z.object({ action: z.literal("google") }).strict(),
])

export const POST = api(async (request) => {
  const input = await jsonBody(request, form)
  const supabase = await serverSupabase(input.action === "login" ? !input.remember : input.action === "signup" || input.action === "google" ? false : undefined)
  const jar = await cookies()

  if (input.action === "login") {
    const { error } = await supabase.auth.signInWithPassword({ email: input.email, password: input.password })
    if (error) {
      if (error.code === "email_not_confirmed") throw new ApiError(403, "Confirm your email address before signing in.")
      if (error.status === 429) throw new ApiError(429, "Too many sign-in attempts. Try again later.")
      if (error.code === "invalid_credentials") throw new ApiError(401, "The email or password is incorrect.")
      throw new ApiError(503, "Sign-in is temporarily unavailable.")
    }
    if (input.remember) jar.delete(sessionPreference)
    else jar.set(sessionPreference, "1", { httpOnly: true, sameSite: "lax", path: "/", secure: appOrigin(request).startsWith("https://") })
    return { signedIn: true }
  }
  if (input.action === "signup") {
    const { data, error } = await supabase.auth.signUp({
      email: input.email, password: input.password,
      options: { data: { full_name: input.name }, emailRedirectTo: `${appOrigin(request)}/auth/callback` },
    })
    if (error) {
      if (error.status === 429) throw new ApiError(429, "Too many signup attempts. Try again later.")
      if (error.code === "weak_password") throw new ApiError(400, "Choose a stronger password.")
      throw new ApiError(400, "Could not create the account. Check your details or try signing in.")
    }
    jar.delete(sessionPreference)
    return { signedIn: Boolean(data.session) }
  }
  if (input.action === "forgot") {
    const { error } = await supabase.auth.resetPasswordForEmail(input.email, { redirectTo: `${appOrigin(request)}/auth/callback?flow=recovery` })
    if (error?.status === 429) throw new ApiError(429, "Too many recovery requests. Try again later.")
    if (error && (error.status ?? 0) >= 500) throw new ApiError(503, "Could not request a reset email. Try again later.")
    return { sent: true }
  }
  if (input.action === "reset") {
    const { db } = await authenticated()
    const { error } = await db.auth.updateUser({ password: input.password })
    if (error) throw new ApiError(400, "Could not update the password. Choose a stronger password or request a new reset link.")
    return { updated: true }
  }
  if (input.action === "google") {
    if (process.env.GOOGLE_AUTH_ENABLED !== "true") throw new ApiError(503, "Google sign-in requires provider configuration in Supabase.")
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google", options: { redirectTo: `${appOrigin(request)}/auth/callback`, skipBrowserRedirect: true },
    })
    if (error || !data.url) throw new ApiError(503, "Google sign-in is unavailable. Check the provider configuration.")
    jar.delete(sessionPreference)
    return { url: data.url }
  }
  const { error } = await supabase.auth.signOut({ scope: "local" })
  if (error && !isAuthSessionMissingError(error)) throw new ApiError(503, "Could not sign out. Try again.")
  jar.delete(sessionPreference)
  return { signedOut: true }
})
