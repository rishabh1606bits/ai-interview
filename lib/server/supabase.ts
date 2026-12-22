import "server-only"
import { createServerClient, type CookieOptions } from "@supabase/ssr"
import { createClient } from "@supabase/supabase-js"
import { cookies } from "next/headers"
import { api, ApiError } from "./http"
import { authSetupMessage, supabaseConfig } from "./config"

export const sessionPreference = "intervue-session-only"

export function sessionCookie(options: CookieOptions, sessionOnly: boolean) {
  const settings = { ...options, httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production" && !process.env.APP_URL?.startsWith("http://") }
  if (sessionOnly && settings.maxAge !== 0) {
    delete settings.maxAge
    delete settings.expires
  }
  return settings
}

export async function serverSupabase(sessionOnly?: boolean) {
  const config = supabaseConfig()
  if (!config) throw new ApiError(503, authSetupMessage)
  const jar = await cookies()
  return createServerClient(config.url, config.key, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (items) => {
        try {
          for (const { name, value, options } of items) {
            jar.set(name, value, sessionCookie(options, sessionOnly ?? jar.has(sessionPreference)))
          }
        } catch { /* The proxy refreshes cookies for Server Components. */ }
      },
    },
  })
}

export function serviceSupabase() {
  const config = supabaseConfig()
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!config || !key) throw new ApiError(503, "Backend setup is required. Configure the Supabase service role key on the server.")
  return createClient(config.url, key, { auth: { persistSession: false, autoRefreshToken: false } })
}

export async function authenticated(request?: Request) {
  const authorization = request?.headers.get("authorization")
  let token: string | undefined
  let db

  if (authorization != null) {
    token = /^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/i.exec(authorization)?.[1]
    if (!token || token.length > 8192) throw new ApiError(401, "Sign in to continue.")
    const config = supabaseConfig()
    if (!config) throw new ApiError(503, authSetupMessage)
    db = createClient(config.url, config.key, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    })
  } else {
    db = await serverSupabase()
  }

  const { data, error } = await db.auth.getUser(token)
  if (error && (error.status ?? 0) >= 500) throw new ApiError(503, "Authentication is temporarily unavailable.")
  if (error || !data.user) throw new ApiError(401, "Sign in to continue.")
  return { db, user: data.user }
}

export function userApi(handler: (request: Request, context: Awaited<ReturnType<typeof authenticated>>) => Promise<unknown>) {
  // Requests carrying an explicit token are authorized here before any route work.
  // Cookie-authenticated mutations keep the browser origin check.
  return api(async (request) => handler(request, await authenticated(request)), true)
}
