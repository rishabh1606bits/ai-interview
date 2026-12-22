import type { Metadata } from "next"
import { AuthForm } from "@/components/auth/auth-form"
import { authSetupMessage, supabaseConfig } from "@/lib/server/config"

export const metadata: Metadata = { title: "Sign in" }

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const { notice } = await searchParams
  return <AuthForm setup={supabaseConfig() ? undefined : authSetupMessage} linkError={notice === "link"} googleEnabled={process.env.GOOGLE_AUTH_ENABLED === "true"} />
}
