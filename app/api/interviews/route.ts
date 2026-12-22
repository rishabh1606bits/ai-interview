import { jsonBody } from "@/lib/server/http"
import { userApi } from "@/lib/server/supabase"
import { createInterview, listInterviews } from "@/lib/server/interviews"
import { configSchema } from "@/lib/server/validation"

export const maxDuration = 100

export const GET = userApi(async (_, { db, user }) => {
  return listInterviews(db, user.id)
})

export const POST = userApi(async (request, { user }) => {
  const input = await jsonBody(request, configSchema)
  return createInterview(user.id, input)
})
