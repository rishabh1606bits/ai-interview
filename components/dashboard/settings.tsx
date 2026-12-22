"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useRef, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { Camera, LogOut, Save, Trash2 } from "lucide-react"
import { z } from "zod"
import { Button, Field, Modal, Toggle, useToast } from "@/components/ui/primitives"
import { Notice, PageHeading, Panel } from "@/components/dashboard/shared"
import { clearLegacyDemoData } from "@/lib/legacy-browser-data"
import { useProfile } from "@/hooks/use-profile"
import { messageOf, sendApi } from "@/lib/client-api"
import { initials } from "@/lib/utils"
import { levels, roles, type Profile } from "@/types/intervue"

const profileFields = z.object({
  name: z.string().trim().min(2, "Enter your full name.").max(70, "Use 70 characters or fewer."),
  email: z.email("Enter a valid email address."),
  role: z.string().min(1, "Select a preferred role."),
  level: z.string().min(1, "Select your experience level."),
  reminders: z.boolean(),
  summaries: z.boolean(),
  theme: z.enum(["Dark", "Light", "System"]),
  photo: z.string().optional(),
})

export function Settings() {
  const router = useRouter()
  const toast = useToast()
  const { profile, setProfile } = useProfile()
  const [signingOut, setSigningOut] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const photoInput = useRef<HTMLInputElement>(null)
  const { register, handleSubmit, watch, setValue, reset, formState: { errors, isSubmitting } } = useForm<Profile>({
    resolver: zodResolver(profileFields), values: profile,
  })
  const values = watch()

  function addPhoto(file?: File) {
    if (!file) return
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 512 * 1024) {
      toast("Choose a PNG, JPEG, or WebP photo up to 512 KB.", true)
      return
    }
    const reader = new FileReader()
    reader.onload = () => setValue("photo", String(reader.result), { shouldDirty: true })
    reader.onerror = () => toast("The photo could not be opened.", true)
    reader.readAsDataURL(file)
  }
  async function save(data: Profile) {
    try {
      const result = await sendApi<{ profile: Profile; emailPending: boolean }>("/api/profile", data, "PATCH")
      setProfile(result.profile)
      reset(result.profile)
      toast(result.emailPending ? "Settings saved. Confirm the email change from your inbox." : "Settings saved.")
    } catch (error) { toast(messageOf(error), true) }
  }
  async function signOut() {
    setSigningOut(true)
    try {
      await sendApi("/api/auth", { action: "logout" })
      router.replace("/login")
      router.refresh()
    } catch (error) { toast(messageOf(error), true) }
    finally { setSigningOut(false) }
  }
  function clear() {
    try {
      clearLegacyDemoData()
      setConfirm(false)
      toast("Old demo data cleared from this device.")
    } catch { toast("Browser storage is unavailable.", true) }
  }

  return <>
    <PageHeading title="Settings" description="Manage your profile and practice preferences." />
    <form className="settings-form" onSubmit={handleSubmit(save)} noValidate>
      <Panel title="Profile information" description="Your preferred role and experience prefill interview setup.">
        <div className="profile-photo-row">
          <span className="avatar avatar-large">{values.photo ? <span className="avatar-photo" style={{ backgroundImage: `url(${values.photo})` }} /> : initials(values.name)}</span>
          <div className="inline-actions">
            <input hidden type="file" accept="image/png,image/jpeg,image/webp" ref={photoInput} onChange={(event) => { addPhoto(event.target.files?.[0]); event.target.value = "" }} />
            <Button type="button" variant="secondary" size="sm" onClick={() => photoInput.current?.click()}><Camera size={16} /> Change photo</Button>
            {values.photo && <Button type="button" variant="ghost" size="sm" onClick={() => setValue("photo", undefined, { shouldDirty: true })}>Remove photo</Button>}
          </div>
        </div>
        <div className="form-grid">
          <Field label="Full name" htmlFor="settings-name" error={errors.name?.message}><input id="settings-name" className="input" aria-invalid={!!errors.name} aria-describedby={errors.name ? "settings-name-error" : undefined} autoComplete="name" {...register("name")} /></Field>
          <Field label="Email address" htmlFor="settings-email" error={errors.email?.message}><input id="settings-email" type="email" className="input" aria-invalid={!!errors.email} aria-describedby={errors.email ? "settings-email-error" : undefined} autoComplete="email" {...register("email")} /></Field>
          <Field label="Preferred job role" htmlFor="settings-role"><select id="settings-role" className="input" {...register("role")}>{roles.map((role) => <option key={role}>{role}</option>)}</select></Field>
          <Field label="Experience level" htmlFor="settings-level"><select id="settings-level" className="input" {...register("level")}>{levels.map((level) => <option key={level}>{level}</option>)}</select></Field>
        </div>
      </Panel>
      <div className="dashboard-grid dashboard-grid-even">
        <Panel title="Notification preferences" description="Your preferences are saved to your account. Reminder delivery is currently unavailable.">
          <div className="settings-toggles">
            <Toggle label="Practice reminders" detail="Save your preference for interview reminders." checked={values.reminders} onChange={(value) => setValue("reminders", value)} />
            <Toggle label="Performance summaries" detail="Save your preference for progress summaries." checked={values.summaries} onChange={(value) => setValue("summaries", value)} />
          </div>
        </Panel>
        <Panel title="Appearance" description="Choose how the dashboard looks on this device.">
          <Field label="Theme" htmlFor="settings-theme"><select id="settings-theme" className="input" {...register("theme")}><option>Dark</option><option>Light</option><option>System</option></select></Field>
        </Panel>
      </div>
      <Button className="settings-save" type="submit" disabled={isSubmitting}><Save size={17} /> {isSubmitting ? "Saving…" : "Save changes"}</Button>
    </form>
    <Panel title="Account" description="Manage your session and data stored on this device.">
      <Notice>Your profile settings, resume analysis, and practice history are available when you sign in.</Notice>
      <div className="inline-actions panel-cta">
        <Button variant="secondary" onClick={signOut} disabled={signingOut}><LogOut size={17} /> {signingOut ? "Signing out…" : "Sign out"}</Button>
        <Button variant="danger" onClick={() => setConfirm(true)}><Trash2 size={17} /> Clear old demo data</Button>
        <Button asChild variant="ghost"><Link href="/#pricing">View illustrative plans</Link></Button>
      </div>
    </Panel>
    <Modal open={confirm} onOpenChange={setConfirm} title="Clear old demo data?" description="This removes records created in this browser by the original demo. Your signed-in account data is stored in Supabase.">
      <div className="dialog-actions"><Button variant="secondary" onClick={() => setConfirm(false)}>Cancel</Button><Button variant="danger" onClick={clear}>Clear old demo data</Button></div>
    </Modal>
  </>
}
