"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState, type FormEvent } from "react"
import { Brand } from "@/components/brand"
import { Button, Field, useToast } from "@/components/ui/primitives"
import { messageOf, sendApi } from "@/lib/client-api"

export function ResetForm() {
  const router = useRouter()
  const notify = useToast()
  const [error, setError] = useState("")
  const [pending, setPending] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const password = data.get("password")
    if (password !== data.get("confirm")) return setError("Passwords must match.")
    setPending(true)
    setError("")
    try {
      await sendApi("/api/auth", { action: "reset", password })
      notify("Your password was updated.")
      router.replace("/dashboard")
      router.refresh()
    } catch (cause) { setError(messageOf(cause)) }
    finally { setPending(false) }
  }

  return <main className="auth-main">
    <Brand />
    <section className="auth-content">
      <h1>Reset your password</h1>
      <p>Choose a new password for your IntervueAI account.</p>
      <form className="auth-form" onSubmit={submit}>
        <Field label="New password" htmlFor="new-password"><input className="input" id="new-password" name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={128} /></Field>
        <Field label="Confirm password" htmlFor="confirm-password"><input className="input" id="confirm-password" name="confirm" type="password" autoComplete="new-password" required minLength={8} maxLength={128} /></Field>
        {error && <p className="field-error" role="alert">{error}</p>}
        <Button type="submit" disabled={pending}>{pending ? "Updating…" : "Update password"}</Button>
        <Link className="quiet-link" href="/login">Back to sign in</Link>
      </form>
    </section>
  </main>
}
