"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { ArrowLeft, ArrowRight, Eye, EyeOff, Mic, ShieldCheck, TrendingUp } from "lucide-react"
import { Brand } from "@/components/brand"
import { VoiceOrb, Waveform } from "@/components/interview/voice-visual"
import { Button, Field, Modal, useToast } from "@/components/ui/primitives"
import { messageOf, sendApi } from "@/lib/client-api"

const fields = z.object({
  name: z.string(), email: z.email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password.").max(128),
  confirmPassword: z.string(), terms: z.boolean(), remember: z.boolean(),
})
type AuthFields = z.infer<typeof fields>
const signupFields = fields.superRefine((value, ctx) => {
  if (value.name.trim().length < 2) ctx.addIssue({ code: "custom", path: ["name"], message: "Enter your full name." })
  if (value.password.length < 8) ctx.addIssue({ code: "custom", path: ["password"], message: "Use at least 8 characters." })
  if (value.confirmPassword !== value.password) ctx.addIssue({ code: "custom", path: ["confirmPassword"], message: "Passwords must match." })
  if (!value.terms) ctx.addIssue({ code: "custom", path: ["terms"], message: "Accept the terms to continue." })
})

export function AuthForm({ signup = false, plan, setup, linkError, googleEnabled }: {
  signup?: boolean; plan?: string; setup?: string; linkError?: boolean; googleEnabled?: boolean
}) {
  const router = useRouter()
  const toast = useToast()
  const [visible, setVisible] = useState(false)
  const [modal, setModal] = useState<"reset" | "google" | "terms" | null>(null)
  const [resetEmail, setResetEmail] = useState("")
  const [pending, setPending] = useState(false)
  const [status, setStatus] = useState("")
  const [failure, setFailure] = useState(linkError ? "That sign-in link is invalid or expired. Request a new one and try again." : "")
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<AuthFields>({
    resolver: zodResolver(signup ? signupFields : fields),
    defaultValues: { name: "", email: "", password: "", confirmPassword: "", terms: false, remember: false },
  })
  async function submit(values: AuthFields) {
    setFailure("")
    setStatus("")
    try {
      const credentials = { email: values.email.trim(), password: values.password }
      const result = await sendApi<{ signedIn: boolean }>("/api/auth", signup
        ? { ...credentials, action: "signup", name: values.name.trim(), terms: values.terms }
        : { ...credentials, action: "login", remember: values.remember })
      if (!result.signedIn) {
        setStatus("Check your inbox for a confirmation link, then sign in.")
        return
      }
      router.replace("/dashboard")
      router.refresh()
    } catch (error) { setFailure(messageOf(error)) }
  }

  async function recover() {
    setPending(true)
    try {
      await sendApi("/api/auth", { action: "forgot", email: resetEmail.trim() })
      setModal(null)
      setStatus("If an account exists, a reset link will arrive in its inbox.")
    } catch (error) { toast(messageOf(error), true) }
    finally { setPending(false) }
  }

  async function google() {
    if (!googleEnabled) return setModal("google")
    setPending(true)
    try {
      const { url } = await sendApi<{ url: string }>("/api/auth", { action: "google" })
      window.location.assign(url)
    } catch (error) { toast(messageOf(error), true) }
    finally { setPending(false) }
  }

  const planName = plan ? plan.charAt(0).toUpperCase() + plan.slice(1) : ""
  return <main className="auth-page">
    <section className="auth-main">
      <div className="auth-top"><Brand /><Link className="quiet-link" href="/"><ArrowLeft size={15} /> Home</Link></div>
      <div className="auth-content">
        <span className="eyebrow">IntervueAI</span>
        <h1>{signup ? "Create your account" : "Welcome back"}</h1>
        <p>{signup ? "Create your profile to start practicing." : "Sign in to continue to your practice dashboard."}</p>
        {setup && <div className="notice" role="status"><ShieldCheck size={16} /> {setup}</div>}
        {planName && <div className="notice"><ShieldCheck size={16} /> {planName} plan preview · Illustrative pricing</div>}
        <form className="auth-form" onSubmit={handleSubmit(submit)} noValidate>
          {signup && <Field label="Full name" htmlFor="name" error={errors.name?.message}><input id="name" className="input" autoComplete="name" placeholder="Alex Morgan" aria-invalid={!!errors.name} aria-describedby={errors.name ? "name-error" : undefined} {...register("name")} /></Field>}
          <Field label="Email address" htmlFor="email" error={errors.email?.message}><input id="email" className="input" type="email" autoComplete="email" placeholder="you@example.com" aria-invalid={!!errors.email} aria-describedby={errors.email ? "email-error" : undefined} {...register("email")} /></Field>
          <Field label="Password" htmlFor="password" error={errors.password?.message}>
            <div className="input-with-action"><input id="password" className="input" type={visible ? "text" : "password"} autoComplete={signup ? "new-password" : "current-password"} placeholder="At least 8 characters" aria-invalid={!!errors.password} aria-describedby={errors.password ? "password-error" : undefined} {...register("password")} />
              <button type="button" className="icon-button" aria-label={visible ? "Hide password" : "Show password"} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={17} /> : <Eye size={17} />}</button></div>
          </Field>
          {signup ? <>
            <Field label="Confirm password" htmlFor="confirmPassword" error={errors.confirmPassword?.message}><input id="confirmPassword" className="input" type={visible ? "text" : "password"} autoComplete="new-password" aria-invalid={!!errors.confirmPassword} aria-describedby={errors.confirmPassword ? "confirmPassword-error" : undefined} {...register("confirmPassword")} /></Field>
            <div className="auth-options"><label className="check-label"><input type="checkbox" aria-describedby={errors.terms ? "terms-error" : undefined} {...register("terms")} /> I agree to the practice terms</label><button className="quiet-link" type="button" onClick={() => setModal("terms")}>Read terms</button></div>
            {errors.terms && <p className="field-error" id="terms-error" role="alert">{errors.terms.message}</p>}
          </> : <div className="auth-options">
            <label className="check-label"><input type="checkbox" {...register("remember")} /> Remember me</label>
            <button className="quiet-link" type="button" onClick={() => setModal("reset")}>Forgot password?</button>
          </div>}
          {failure && <p className="field-error" role="alert">{failure}</p>}
          {status && <p className="notice" role="status">{status}</p>}
          <Button type="submit" className="button-full" disabled={Boolean(setup) || isSubmitting}>{isSubmitting ? "Please wait…" : signup ? "Create account" : "Sign in"} <ArrowRight size={16} /></Button>
        </form>
        {!signup && <><div className="auth-divider"><span>or</span></div><Button variant="secondary" className="button-full" disabled={pending} onClick={google}><span className="google-mark" aria-hidden="true">G</span> Continue with Google</Button></>}
        <p className="auth-switch">{signup ? "Already have an account?" : "New to IntervueAI?"} <Link href={signup ? "/login" : "/signup"}>{signup ? "Sign in" : "Create an account"}</Link></p>
      </div>
    </section>
    <aside className="auth-art">
      <div className="auth-art-inner">
        <div className="auth-voice"><VoiceOrb /><Waveform active /></div>
        <h2>Make the real interview feel familiar.</h2>
        <p>Practice speaking through your answers, then review what to keep working on.</p>
        <div className="auth-art-details"><span><Mic size={15} /> Voice practice</span><span><TrendingUp size={15} /> Progress tracking</span></div>
      </div>
    </aside>
    <Modal open={modal === "reset"} onOpenChange={(open) => !open && setModal(null)} title="Password recovery" description="Enter your account email to request a reset link.">
      <form className="auth-form" onSubmit={(event) => { event.preventDefault(); void recover() }}>
        <Field label="Email address" htmlFor="reset-email"><input id="reset-email" className="input" type="email" required value={resetEmail} onChange={(event) => setResetEmail(event.target.value)} /></Field>
        <Button type="submit" disabled={pending || Boolean(setup)}>{pending ? "Requesting…" : "Send reset link"}</Button>
        {setup && <p className="field-hint">{setup}</p>}
      </form>
    </Modal>
    <Modal open={modal === "google"} onOpenChange={(open) => !open && setModal(null)} title="Google sign-in setup" description="Google sign-in is available after the workspace configures its Google provider in Supabase.">
      <Button onClick={() => setModal(null)}>Use email sign-in</Button>
    </Modal>
    <Modal open={modal === "terms"} onOpenChange={(open) => !open && setModal(null)} title="Practice terms" description="IntervueAI stores your profile, resume, and practice sessions in your account. Uploaded resume text and submitted answers are sent to Gemini for analysis and feedback. Use documents you have permission to share.">
      <Button onClick={() => setModal(null)}>Done</Button>
    </Modal>
  </main>
}
