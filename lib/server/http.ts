import "server-only"
import { z } from "zod"
import { appOrigin, requestOrigin } from "./config"

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message) }
}

const dbErrors: Record<string, [number, string]> = {
  usage_limit: [429, "You’ve reached this month’s usage limit."],
  work_in_progress: [409, "This operation is already in progress. Wait a moment and try again."],
  interview_changed: [409, "This interview changed. Refresh the session and try again."],
  record_missing: [404, "This record could not be found."],
  resume_unavailable: [422, "Select a resume with a completed analysis."],
}

export function checkDb(error: { message: string; code?: string } | null) {
  if (!error) return
  const known = dbErrors[error.message]
  if (known) throw new ApiError(...known)
  console.error("IntervueAI database request failed", error.code ?? "unknown")
  throw new ApiError(503, "The database is unavailable. Verify the connection and that the migrations are applied.")
}

export function api(handler: (request: Request) => Promise<unknown>, acceptsUserToken = false) {
  return async (request: Request) => {
    try {
      const tokenRequest = acceptsUserToken && request.headers.has("authorization")
      if (!tokenRequest && request.method !== "GET" && request.method !== "HEAD") {
        const origin = request.headers.get("origin")
        if (origin !== appOrigin(request) && origin !== requestOrigin(request)) throw new ApiError(403, "Request origin is not allowed.")
      }
      const result = await handler(request)
      return Response.json(result, { headers: { "Cache-Control": "private, no-store" } })
    } catch (error) {
      if (error instanceof z.ZodError) {
        return Response.json({ error: error.issues[0]?.message ?? "Invalid request." }, { status: 400, headers: { "Cache-Control": "no-store" } })
      }
      if (!(error instanceof ApiError)) console.error("IntervueAI request failed", error instanceof Error ? error.name : "unknown")
      return Response.json({ error: error instanceof ApiError ? error.message : "Something went wrong. Please try again." },
        { status: error instanceof ApiError ? error.status : 500, headers: { "Cache-Control": "no-store" } })
    }
  }
}

export async function limitedBody(request: Request, limit: number) {
  if (Number(request.headers.get("content-length")) > limit) throw new ApiError(413, "This request is too large.")
  const reader = request.body?.getReader()
  if (!reader) throw new ApiError(400, "A request body is required.")
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > limit) {
        await reader.cancel()
        throw new ApiError(413, "This request is too large.")
      }
      chunks.push(value)
    }
  } finally { reader.releaseLock() }
  return Buffer.concat(chunks, size)
}

export async function jsonBody<T>(request: Request, schema: z.ZodType<T>, limit = 16384) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    throw new ApiError(415, "Use a JSON request body.")
  }
  const body = await limitedBody(request, limit)
  let parsed: unknown
  try { parsed = JSON.parse(body.toString("utf8")) }
  catch { throw new ApiError(400, "Invalid JSON request.") }
  return schema.parse(parsed)
}
