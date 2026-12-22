import { ApiError, limitedBody } from "@/lib/server/http"
import { userApi } from "@/lib/server/supabase"
import { readResume, uploadResume } from "@/lib/server/resumes"
import { maxResumeBytes } from "@/lib/server/resume-parser"

export const maxDuration = 65

export const GET = userApi(async (_, { db, user }) => {
  return readResume(db, user.id)
})

export const POST = userApi(async (request, { user }) => {
  const contentType = request.headers.get("content-type") ?? ""
  if (!contentType.startsWith("multipart/form-data;")) throw new ApiError(415, "Choose a PDF or DOCX file to upload.")
  const bytes = await limitedBody(request, maxResumeBytes + 16384)
  let form: FormData
  try { form = await new Response(new Uint8Array(bytes), { headers: { "Content-Type": contentType } }).formData() }
  catch { throw new ApiError(400, "Invalid upload request.") }
  const file = form.get("file")
  if (!(file instanceof File) || Array.from(form.keys()).length !== 1) throw new ApiError(400, "Upload one resume file.")
  return uploadResume(user.id, file)
})
