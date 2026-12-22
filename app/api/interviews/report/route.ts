import { userApi } from "@/lib/server/supabase"
import { generateReport, readReport } from "@/lib/server/interviews"
import { uuid } from "@/lib/server/validation"

export const maxDuration = 65

export const GET = userApi(async (request, { db, user }) => {
  const id = new URL(request.url).searchParams.get("id")
  return readReport(db, user.id, id === null ? undefined : uuid.parse(id))
})

export const POST = userApi(async (request, { user }) => {
  return generateReport(user.id, uuid.parse(new URL(request.url).searchParams.get("id")))
})
