import type { ReactNode } from "react"
import Link from "next/link"
import { redirect } from "next/navigation"
import { DashboardShell } from "@/components/dashboard/shell"
import { ProfileProvider } from "@/hooks/use-profile"
import { authenticated } from "@/lib/server/supabase"
import { readProfile } from "@/lib/server/profile"
import { ApiError } from "@/lib/server/http"
import { Button } from "@/components/ui/primitives"

export const dynamic = "force-dynamic"

export default async function Layout({ children }: { children: ReactNode }) {
  try {
    const { db, user } = await authenticated()
    const profile = await readProfile(db, user)
    return <ProfileProvider key={user.id} initial={profile}><DashboardShell>{children}</DashboardShell></ProfileProvider>
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/login")
    return <main className="auth-content">
      <h1>Workspace unavailable</h1>
      <p>{error instanceof ApiError ? error.message : "The workspace is temporarily unavailable. Please try again."}</p>
      <div className="inline-actions panel-cta">
        <Button asChild><Link href="/login">Go to sign in</Link></Button>
        <Button variant="secondary" asChild><Link href="/">Back to website</Link></Button>
      </div>
    </main>
  }
}
