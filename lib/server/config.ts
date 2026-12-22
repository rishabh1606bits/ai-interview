export function supabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  return url && key ? { url, key } : null
}

export function requestOrigin(request: Request) {
  const url = new URL(request.url)
  const host = request.headers.get("host")
  if (host && /^[a-z0-9.:[\]-]+$/i.test(host)) {
    try { return new URL(`${url.protocol}//${host}`).origin }
    catch { /* Use the origin resolved by Next.js. */ }
  }
  return url.origin
}

export function appOrigin(request: Request) {
  if (process.env.APP_URL) return new URL(process.env.APP_URL).origin
  const productionDomain = process.env.VERCEL_ENV === "production" && process.env.VERCEL_PROJECT_PRODUCTION_URL
  return productionDomain ? new URL(`https://${productionDomain}`).origin : requestOrigin(request)
}

export const authSetupMessage = "Supabase Auth setup is required. Add the Supabase URL and public key to .env.local."
