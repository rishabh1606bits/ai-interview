import { userApi } from "@/lib/server/supabase"
import { deleteResume, retryResume, signResume } from "@/lib/server/resumes"
import { uuid } from "@/lib/server/validation"

export const maxDuration = 65
type Context = { params: Promise<{ id: string }> }

export function GET(request: Request, context: Context) {
  return userApi(async (_, { db, user }) => {
    return signResume(db, user.id, uuid.parse((await context.params).id))
  })(request)
}

export function POST(request: Request, context: Context) {
  return userApi(async (_, { user }) => {
    return retryResume(user.id, uuid.parse((await context.params).id))
  })(request)
}

export function DELETE(request: Request, context: Context) {
  return userApi(async (_, { user }) => {
    return deleteResume(user.id, uuid.parse((await context.params).id))
  })(request)
}
