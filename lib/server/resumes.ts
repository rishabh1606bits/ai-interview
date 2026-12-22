import "server-only"
import type { SupabaseClient } from "@supabase/supabase-js"
import { gemini, geminiSettings, resumeSchema } from "./gemini"
import { ApiError, checkDb } from "./http"
import { serviceSupabase } from "./supabase"
import { parseResume } from "./resume-parser"
import type { Resume } from "@/types/intervue"

const bucket = "intervueai-resumes"
const fields = "id,file_name,file_size,file_type,created_at,updated_at,analysis_status,parsed_data"
type ResumeRow = {
  id: string; file_name: string; file_size: number; file_type: string;
  created_at: string; updated_at: string; analysis_status: Resume["status"]; parsed_data: unknown;
}

function toResume(row: ResumeRow): Resume {
  const analysis = resumeSchema.safeParse(row.parsed_data)
  return {
    id: row.id, name: row.file_name, size: row.file_size, uploadedAt: row.created_at, mime: row.file_type,
    status: row.analysis_status, retryable: row.analysis_status === "failed" ||
      (row.analysis_status === "processing" && Date.now() - Date.parse(row.updated_at) >= 180000),
    analysis: analysis.success ? analysis.data : null,
  }
}

export async function readResume(db: SupabaseClient, user: string) {
  const { data, error } = await db.from("resumes").select(fields).eq("user_id", user).maybeSingle()
  checkDb(error)
  return data ? toResume(data as ResumeRow) : null
}

async function removeObject(admin: SupabaseClient, user: string, path: string) {
  if (!path.startsWith(`${user}/`)) throw new ApiError(404, "Resume not found.")
  const { error } = await admin.storage.from(bucket).remove([path])
  if (error) console.error("IntervueAI resume storage cleanup failed", error.name)
  return !error
}

async function cleanRemovedObjects(admin: SupabaseClient, user: string) {
  const { data, error } = await admin.from("intervue_resume_cleanup").select("file_path").eq("user_id", user).limit(20)
  if (error) {
    console.error("IntervueAI storage cleanup queue unavailable", error.code)
    return
  }
  for (const { file_path } of data) {
    if (await removeObject(admin, user, file_path)) {
      await admin.from("intervue_resume_cleanup").delete().eq("user_id", user).eq("file_path", file_path)
    }
  }
}

async function analyze(admin: SupabaseClient, user: string, id: string, text: string, version: string) {
  try {
    const analysis = await gemini.analyzeResume(text)
    const { data, error } = await admin.from("resumes").update({
      parsed_data: analysis, skills: analysis.skills, experience_summary: analysis.experienceSummary,
      education: analysis.education, projects: analysis.projects, analysis_status: "ready",
    }).eq("id", id).eq("user_id", user).eq("updated_at", version).select(fields).maybeSingle()
    checkDb(error)
    if (!data) throw new ApiError(409, "The resume changed. Refresh before trying again.")
    return { resume: toResume(data as ResumeRow) }
  } catch (cause) {
    const { data, error } = await admin.from("resumes").update({ analysis_status: "failed" })
      .eq("id", id).eq("user_id", user).eq("updated_at", version).select(fields).maybeSingle()
    checkDb(error)
    if (!data) throw cause
    return { resume: toResume(data as ResumeRow), warning: "The resume was saved. Gemini analysis failed and can be retried." }
  }
}

async function analyzeSaved(admin: SupabaseClient, user: string, id: string) {
  const { data, error } = await admin.from("resumes").select("extracted_text,updated_at").eq("id", id).eq("user_id", user).single()
  checkDb(error)
  if (!data) throw new ApiError(404, "Resume not found.")
  return analyze(admin, user, id, data.extracted_text, data.updated_at)
}

export async function uploadResume(user: string, file: File) {
  geminiSettings()
  const admin = serviceSupabase()
  const resume = await parseResume(file)
  const id = crypto.randomUUID()
  const path = `${user}/${id}.${resume.extension}`
  const { error: uploadError } = await admin.storage.from(bucket).upload(path, resume.bytes, { contentType: resume.mime, upsert: false })
  if (uploadError) throw new ApiError(503, "The private resume upload failed. Check the storage bucket and try again.")
  const { error } = await admin.rpc("intervue_store_resume", {
    p_user: user, p_id: id, p_file: { path, name: resume.name, mime: resume.mime, size: file.size, text: resume.text },
  })
  if (error) {
    const check = await admin.from("resumes").select("id").eq("id", id).eq("user_id", user).maybeSingle()
    if (!check.error && !check.data) await removeObject(admin, user, path)
    if (check.error || !check.data) checkDb(error)
  }
  await cleanRemovedObjects(admin, user)
  return analyzeSaved(admin, user, id)
}

export async function retryResume(user: string, id: string) {
  geminiSettings()
  const admin = serviceSupabase()
  const { error } = await admin.rpc("intervue_retry_resume", { p_user: user, p_id: id })
  checkDb(error)
  return analyzeSaved(admin, user, id)
}

export async function deleteResume(user: string, id: string) {
  const admin = serviceSupabase()
  const { error } = await admin.rpc("intervue_remove_resume", { p_user: user, p_id: id })
  checkDb(error)
  await cleanRemovedObjects(admin, user)
  return { removed: true }
}

export async function signResume(db: SupabaseClient, user: string, id: string) {
  const { data, error } = await db.from("resumes").select("file_path").eq("id", id).eq("user_id", user).maybeSingle()
  checkDb(error)
  if (!data || !data.file_path.startsWith(`${user}/`)) throw new ApiError(404, "Resume not found.")
  const signed = await db.storage.from(bucket).createSignedUrl(data.file_path, 90)
  if (signed.error || !signed.data) throw new ApiError(503, "The file preview is unavailable. Try again.")
  return { url: signed.data.signedUrl }
}
