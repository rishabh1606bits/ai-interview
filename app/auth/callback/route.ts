import { NextResponse } from "next/server"
import { z } from "zod"
import { appOrigin } from "@/lib/server/config"
import { serverSupabase } from "@/lib/server/supabase"

const query = z.object({
  code: z.string().min(1).max(2048).optional(),
  token_hash: z.string().min(1).max(2048).optional(),
  type: z.enum(["email", "signup", "recovery"]).optional(),
  flow: z.literal("recovery").optional(),
})

export async function GET(request: Request) {
  function go(path: string) {
    return NextResponse.redirect(new URL(path, appOrigin(request)), {
      headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
    })
  }
  const result = query.safeParse(Object.fromEntries(new URL(request.url).searchParams))
  if (!result.success) return go("/login?notice=link")
  const { code, token_hash, type, flow } = result.data
  if (!(code || (token_hash && type))) return go("/login?notice=link")
  try {
    const supabase = await serverSupabase()
    const { error } = token_hash && type
      ? await supabase.auth.verifyOtp({ type, token_hash })
      : await supabase.auth.exchangeCodeForSession(code!)
    if (error) return go("/login?notice=link")
    return go(type === "recovery" || flow === "recovery" ? "/reset-password" : "/dashboard")
  } catch { return go("/login?notice=link") }
}
