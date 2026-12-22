import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"
import { supabaseConfig } from "@/lib/server/config"
import { sessionCookie, sessionPreference } from "@/lib/server/supabase"

export async function proxy(request: NextRequest) {
  const settings = supabaseConfig()
  let response = NextResponse.next({ request })
  if (!settings) return response
  const sessionOnly = request.cookies.has(sessionPreference)
  const supabase = createServerClient(settings.url, settings.key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (items, headers) => {
        for (const { name, value } of items) request.cookies.set(name, value)
        response = NextResponse.next({ request })
        for (const { name, value, options } of items) response.cookies.set(name, value, sessionCookie(options, sessionOnly))
        for (const [name, value] of Object.entries(headers ?? {})) response.headers.set(name, value)
      },
    },
  })
  await supabase.auth.getClaims()
  response.headers.set("Cache-Control", "private, no-store")
  return response
}

export const config = { matcher: ["/dashboard/:path*", "/reset-password"] }
