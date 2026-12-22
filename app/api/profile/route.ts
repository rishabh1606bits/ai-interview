import { z } from "zod"
import { levels, roles } from "@/types/intervue"
import { ApiError, checkDb, jsonBody } from "@/lib/server/http"
import { appOrigin } from "@/lib/server/config"
import { serviceSupabase, userApi } from "@/lib/server/supabase"
import { readProfile } from "@/lib/server/profile"

const profileInput = z.object({
  name: z.string().trim().min(2).max(70),
  email: z.email().max(254),
  role: z.enum(roles),
  level: z.enum(levels),
  reminders: z.boolean(),
  summaries: z.boolean(),
  theme: z.enum(["Dark", "Light", "System"]),
  photo: z.string().max(700000).regex(/^data:image\/(?:png|jpeg|webp);base64,[a-zA-Z0-9+/]+={0,2}$/).optional(),
}).strict()

function validatePhoto(photo: string) {
  const [header, encoded] = photo.split(",")
  const bytes = Buffer.from(encoded, "base64")
  const valid = header.includes("image/png") ? bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))
    : header.includes("image/jpeg") ? bytes.subarray(0, 3).equals(Buffer.from([255,216,255]))
    : bytes.subarray(0, 4).toString() === "RIFF" && bytes.subarray(8, 12).toString() === "WEBP"
  if (!valid || bytes.length > 512 * 1024) throw new ApiError(422, "Choose a valid PNG, JPEG, or WebP image up to 512 KB.")
}

export const GET = userApi(async (_, { db, user }) => {
  return readProfile(db, user)
})

export const PATCH = userApi(async (request, { db, user }) => {
  const input = await jsonBody(request, profileInput, 720000)
  if (input.photo) validatePhoto(input.photo)
  const admin = serviceSupabase()
  const emailChanged = input.email.toLowerCase() !== user.email?.toLowerCase()
  if (emailChanged) {
    const { error } = await db.auth.updateUser({ email: input.email }, { emailRedirectTo: `${appOrigin(request)}/auth/callback` })
    if (error) throw new ApiError(400, "Could not request the email change. Check the address or try again.")
  }
  const { error } = await admin.from("profiles").update({
    full_name: input.name, target_role: input.role, experience_level: input.level,
    reminders: input.reminders, summaries: input.summaries, theme: input.theme, avatar_url: input.photo ?? null,
  }).eq("id", user.id)
  checkDb(error)
  const profile = await readProfile(db, user)
  return { profile, emailPending: emailChanged && profile.email.toLowerCase() !== input.email.toLowerCase() }
})
