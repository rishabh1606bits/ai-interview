import type { Metadata } from "next"
import { AuthForm } from "@/components/auth/auth-form"
import { authSetupMessage, supabaseConfig } from "@/lib/server/config"

export const metadata: Metadata = { title: "Create an account" }

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ plan?: string }> }) {
  const { plan } = await searchParams
  return <AuthForm signup setup={supabaseConfig() ? undefined : authSetupMessage} plan={plan && ["free", "pro", "premium"].includes(plan) ? plan : undefined} />
}
