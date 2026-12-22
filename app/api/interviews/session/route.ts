import { jsonBody } from "@/lib/server/http"
import { userApi } from "@/lib/server/supabase"
import { readAttempt, submitTurn } from "@/lib/server/interviews"
import { turnSchema, uuid } from "@/lib/server/validation"

export const maxDuration = 100

export const GET = userApi(async (request, { db, user }) => {
  const id = new URL(request.url).searchParams.get("id")
  return readAttempt(db, user.id, id === null ? undefined : uuid.parse(id))
})

export const POST = userApi(async (request, { user }) => {
  const id = uuid.parse(new URL(request.url).searchParams.get("id"))
  return submitTurn(user.id, id, await jsonBody(request, turnSchema, 30000))
})
