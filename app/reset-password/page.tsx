import { redirect } from "next/navigation"
import { ResetForm } from "@/components/auth/reset-form"
import { authenticated } from "@/lib/server/supabase"

export const dynamic = "force-dynamic"

export default async function ResetPasswordPage() {
  const session = await authenticated().catch(() => null)
  if (!session) redirect("/login?notice=link")
  return <ResetForm />
}
