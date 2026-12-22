"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { ArrowLeft, ArrowRight, AudioLines, BriefcaseBusiness, Check, Clock, Code2, FileText, Layers, ListChecks, Mic, Users } from "lucide-react"
import { Button, Field, Toggle, useToast } from "@/components/ui/primitives"
import { Notice, PageHeading, Panel } from "@/components/dashboard/shared"
import { useApiResource } from "@/hooks/use-api-resource"
import { useProfile } from "@/hooks/use-profile"
import { messageOf, sendApi } from "@/lib/client-api"
import { announceInterviewStart } from "@/lib/interview-speech"
import { defaultConfig, difficulties, durations, interviewTypes, levels, roles, type InterviewConfig, type Resume } from "@/types/intervue"

const stepNames = ["Role", "Format", "Session"]
const typeInfo = [
  { icon: Code2, detail: "Technical reasoning and trade-offs" },
  { icon: BriefcaseBusiness, detail: "Motivation and career goals" },
  { icon: Users, detail: "Examples from your experience" },
  { icon: Layers, detail: "Decisions and impact on a project" },
  { icon: ListChecks, detail: "A blend of interview formats" },
]

export function InterviewSetup({ prefill }: { prefill: Partial<InterviewConfig> }) {
  const router = useRouter()
  const { profile } = useProfile()
  const { data: resume, loading: loadingResume, error: resumeError } = useApiResource<Resume | null>("/api/resumes")
  const [starting, setStarting] = useState(false)
  const [handsFree, setHandsFree] = useState(true)
  const [failure, setFailure] = useState("")
  const toast = useToast()
  const [edits, setEdits] = useState<Partial<InterviewConfig>>({})
  const [step, setStep] = useState(0)
  const config: InterviewConfig = {
    ...defaultConfig, role: profile.role || defaultConfig.role, level: profile.level || defaultConfig.level,
    ...prefill, ...edits,
  }
  function set<K extends keyof InterviewConfig>(key: K, value: InterviewConfig[K]) {
    setEdits((previous) => ({ ...previous, [key]: value }))
  }
  const ready = resume?.status === "ready"
  async function start() {
    if (starting || (config.resumeBased && !ready)) return
    setStarting(true)
    setFailure("")
    if (handsFree) announceInterviewStart()
    try {
      const { id } = await sendApi<{ id: string }>("/api/interviews", { ...config, resumeId: config.resumeBased ? resume?.id : undefined })
      router.push(`/dashboard/interview/session?id=${encodeURIComponent(id)}${handsFree ? "&voice=1" : ""}`)
    } catch (error) {
      setFailure(messageOf(error))
      toast(messageOf(error), true)
    } finally { setStarting(false) }
  }

  return <>
    <PageHeading title="New interview" description="Tailor your mock interview to the role and skills you want to practice." />
    <div className="dashboard-grid config-grid">
      <Panel>
        <ol className="wizard-steps" aria-label="Interview setup steps">
          {stepNames.map((name, index) => <li key={name}><button type="button" aria-current={step === index ? "step" : undefined} className={step === index ? "wizard-active" : ""} onClick={() => setStep(index)}><span>{step > index ? <Check size={13} /> : index + 1}</span>{name}</button></li>)}
        </ol>
        <form className="config-form" onSubmit={(event) => { event.preventDefault(); if (step < 2) setStep(step + 1); else start() }}>
          {step === 0 && <>
            <h2>Set your target role</h2>
            <Field label="Job role" htmlFor="config-role"><select id="config-role" className="input" value={config.role} onChange={(event) => set("role", event.target.value)}>{roles.map((role) => <option key={role}>{role}</option>)}</select></Field>
            <Field label="Company name (optional)" htmlFor="config-company"><input id="config-company" className="input" placeholder="e.g. Studio North" maxLength={80} value={config.company} onChange={(event) => set("company", event.target.value)} /></Field>
            <Field label="Experience level" htmlFor="config-level"><select id="config-level" className="input" value={config.level} onChange={(event) => set("level", event.target.value)}>{levels.map((level) => <option key={level}>{level}</option>)}</select></Field>
          </>}
          {step === 1 && <>
            <h2>Choose an interview format</h2>
            <fieldset className="choice-grid"><legend>Interview type</legend>
              {interviewTypes.map((type, index) => { const { icon: Icon, detail } = typeInfo[index]; return <label className="choice-card" key={type}>
                <input type="radio" name="interview-type" value={type} checked={config.type === type} onChange={() => set("type", type)} /><Icon size={17} /><span><strong>{type}</strong><small>{detail}</small></span>
              </label> })}
            </fieldset>
            <Field label="Difficulty" htmlFor="config-difficulty"><select id="config-difficulty" className="input" value={config.difficulty} onChange={(event) => set("difficulty", event.target.value as InterviewConfig["difficulty"])}>{difficulties.map((difficulty) => <option key={difficulty}>{difficulty}</option>)}</select></Field>
          </>}
          {step === 2 && <>
            <h2>Review session options</h2>
            <div className="form-grid">
              <Field label="Interview duration" htmlFor="config-duration"><select id="config-duration" className="input" value={config.duration} onChange={(event) => set("duration", Number(event.target.value) as InterviewConfig["duration"])}>{durations.map((duration) => <option key={duration} value={duration}>{duration} minutes</option>)}</select></Field>
              <Field label="Number of questions" htmlFor="config-questions"><select id="config-questions" className="input" value={config.questions} onChange={(event) => set("questions", Number(event.target.value))}>{[3, 5, 8, 10, 12].map((num) => <option key={num}>{num}</option>)}</select></Field>
            </div>
            <Toggle label="Resume-based interview" detail={ready ? resume.name : "A completed resume analysis is required."} checked={config.resumeBased} onChange={(checked) => set("resumeBased", checked)} />
            {config.resumeBased && !ready && <Notice>{loadingResume ? "Checking your resume…" : resumeError ? resumeError : <><Link className="quiet-link" href="/dashboard/resume">Manage your resume</Link> to enable resume-based questions.</>}</Notice>}
            <Toggle label="Hands-free voice" detail="Questions play aloud and answers submit after a short pause. Allow microphone access when prompted." checked={handsFree} onChange={setHandsFree} />
          </>}
          {failure && <p className="field-error" role="alert">{failure}</p>}
          <div className="wizard-actions">
            {step > 0 ? <Button type="button" variant="secondary" onClick={() => setStep(step - 1)}><ArrowLeft size={16} /> Back</Button> : <Button type="button" variant="ghost" asChild><Link href="/dashboard">Cancel</Link></Button>}
            <Button type="submit" disabled={starting || (step === 2 && config.resumeBased && !ready)}>{step < 2 ? "Continue" : starting ? "Preparing question…" : "Start Interview"} {step < 2 ? <ArrowRight size={16} /> : <Mic size={17} />}</Button>
          </div>
        </form>
      </Panel>
      <aside className="config-summary"><Panel title="Session summary">
        <div className="summary-rows">
          <div><BriefcaseBusiness size={17} /><span>Role<strong>{config.role}</strong></span></div>
          <div><Users size={17} /><span>Experience<strong>{config.level}</strong></span></div>
          {config.company && <div><BriefcaseBusiness size={17} /><span>Company<strong>{config.company}</strong></span></div>}
          <div><AudioLines size={17} /><span>Format<strong>{config.type} · {config.difficulty}</strong></span></div>
          <div><Clock size={17} /><span>Session<strong>{config.duration} minutes · {config.questions} questions</strong></span></div>
          <div><FileText size={17} /><span>Resume<strong>{config.resumeBased ? (ready ? "Included" : "Analysis required") : "Optional"}</strong></span></div>
        </div>
      </Panel><Notice>You can type every answer. Voice features depend on your browser and microphone permissions.</Notice></aside>
    </div>
  </>
}
