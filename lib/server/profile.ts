import "server-only"
import type { SupabaseClient, User } from "@supabase/supabase-js"
import type { Profile } from "@/types/intervue"
import { ApiError, checkDb } from "./http"

export async function readProfile(db: SupabaseClient, user: User): Promise<Profile> {
  const { data, error } = await db.from("profiles")
    .select("full_name,email,target_role,experience_level,reminders,summaries,theme,avatar_url")
    .eq("id", user.id).maybeSingle()
  checkDb(error)
  if (!data) throw new ApiError(503, "Your profile is unavailable. Confirm that the Supabase migrations are applied.")
  return {
    name: data.full_name || "Candidate", email: data.email, role: data.target_role,
    level: data.experience_level, reminders: data.reminders, summaries: data.summaries,
    theme: data.theme, photo: data.avatar_url ?? undefined,
  }
}
