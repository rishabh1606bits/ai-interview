"use client"

import Link from "next/link"
import { useRef, useState } from "react"
import { ArrowRight, BriefcaseBusiness, FileText, GraduationCap, Layers, Trash2, UploadCloud } from "lucide-react"
import { Button, Modal, useToast } from "@/components/ui/primitives"
import { Notice, PageHeading, Panel, RequestState } from "@/components/dashboard/shared"
import { useApiResource } from "@/hooks/use-api-resource"
import { messageOf, requestApi } from "@/lib/client-api"
import { formatDate } from "@/lib/utils"
import type { Resume as ResumeFile } from "@/types/intervue"

type Upload = { resume: ResumeFile; warning?: string }

export function Resume() {
  const resource = useApiResource<ResumeFile | null>("/api/resumes")
  const [override, setOverride] = useState<ResumeFile | null | undefined>()
  const [active, setActive] = useState(false)
  const [pending, setPending] = useState(false)
  const [preview, setPreview] = useState("")
  const [previewError, setPreviewError] = useState("")
  const [modal, setModal] = useState<"preview" | "remove" | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const toast = useToast()
  const resume = override === undefined ? resource.data : override
  const analysis = resume?.analysis
  const busy = pending || (resume?.status === "processing" && !resume.retryable)

  async function update(url: string, options: RequestInit) {
    setPending(true)
    try {
      const result = await requestApi<Upload>(url, options)
      setOverride(result.resume)
      toast(result.warning ?? "Resume analysis is ready.", Boolean(result.warning))
    } catch (error) { toast(messageOf(error), true) }
    finally { setPending(false) }
  }

  function upload(file?: File) {
    if (!file || busy) return
    if (!/\.(pdf|docx)$/i.test(file.name)) return toast("Choose a PDF or DOCX file.", true)
    if (!file.size || file.size > 4 * 1024 * 1024) return toast("Choose a nonempty file up to 4 MB.", true)
    const form = new FormData()
    form.set("file", file)
    void update("/api/resumes", { method: "POST", body: form })
  }

  async function openPreview() {
    if (!resume) return
    setPreview("")
    setPreviewError("")
    setModal("preview")
    try {
      const { url } = await requestApi<{ url: string }>(`/api/resumes/${resume.id}`)
      setPreview(url)
    } catch (error) { setPreviewError(messageOf(error)) }
  }

  async function remove() {
    if (!resume || pending) return
    setPending(true)
    try {
      await requestApi(`/api/resumes/${resume.id}`, { method: "DELETE" })
      setOverride(null)
      setModal(null)
      toast("Resume removed.")
    } catch (error) { toast(messageOf(error), true) }
    finally { setPending(false) }
  }

  return <>
    <PageHeading title="Resume" description="Upload your resume to personalize interview questions." />
    <Notice>Your file is stored privately. Extracted text is sent to Gemini to analyze your experience and suggest interview topics.</Notice>
    {(resource.loading || resource.error) && override === undefined ? <RequestState error={resource.error} retry={resource.reload} /> : <Panel title={resume ? "Your resume" : "Upload a resume"}>
      <input ref={input} type="file" accept=".pdf,.docx" hidden onChange={(event) => { upload(event.target.files?.[0]); event.target.value = "" }} />
      {resume && <div className="resume-file"><span className="icon-tile"><FileText size={23} /></span><div><strong>{resume.name}</strong><small>{Math.max(1, Math.round(resume.size / 1024))} KB · Added {formatDate(resume.uploadedAt)}</small>
        <small>{resume.status === "ready" ? "Analysis ready" : resume.status === "failed" ? "Analysis failed" : resume.retryable ? "Analysis interrupted" : "Analyzing resume"}</small></div>
        <div className="inline-actions">
          <Button variant="secondary" size="sm" onClick={openPreview}>File details</Button>
          {resume.retryable && <Button size="sm" disabled={pending} onClick={() => update(`/api/resumes/${resume.id}`, { method: "POST" })}>Retry analysis</Button>}
          {resume.status === "processing" && !resume.retryable && <Button variant="ghost" size="sm" onClick={() => { setOverride(undefined); resource.reload() }}>Refresh status</Button>}
          <Button variant="ghost" size="icon" aria-label="Remove resume" onClick={() => setModal("remove")} disabled={busy}><Trash2 size={17} /></Button>
        </div>
      </div>}
      <div className={`resume-drop ${active ? "resume-drop-active" : ""}`}
        onDragOver={(event) => { event.preventDefault(); if (!busy) setActive(true) }}
        onDragLeave={() => setActive(false)}
        onDrop={(event) => { event.preventDefault(); setActive(false); upload(event.dataTransfer.files[0]) }}>
        <span className="icon-tile"><UploadCloud size={23} /></span>
        <strong>{resume ? "Drop a file to replace your resume" : "Drag and drop your resume here"}</strong><small>PDF or DOCX · Up to 4 MB</small>
        {pending ? <div className="upload-progress" role="status"><span>Processing your resume…</span><progress aria-label="Resume processing" /></div>
          : <Button variant="secondary" disabled={busy} onClick={() => input.current?.click()}>{resume ? "Replace resume" : "Browse files"}</Button>}
      </div>
    </Panel>}
    {analysis && <div className="dashboard-grid dashboard-grid-even">
      <Panel title="Resume analysis" description={[analysis.candidateName, analysis.email].filter(Boolean).join(" · ") || "Information extracted from your resume"}>
        <div className="tag-list">{Array.from(new Set([...analysis.skills, ...analysis.technicalSkills, ...analysis.languages, ...analysis.tools])).map((skill) => <span className="badge" key={skill}>{skill}</span>)}</div>
        <div className="analysis-row"><BriefcaseBusiness size={18} /><div><strong>Experience{analysis.yearsOfExperience !== null ? ` · ${analysis.yearsOfExperience} years` : ""}</strong>
          <p>{analysis.experienceSummary ?? "No experience summary was identified."}</p>
          {analysis.workExperience.map((item, index) => <p key={index}>{item}</p>)}
        </div></div>
        <div className="analysis-row"><GraduationCap size={18} /><div><strong>Education</strong><p>{analysis.education.join(" · ") || "No education details were identified."}</p></div></div>
        {([["Certifications", analysis.certifications], ["Achievements", analysis.achievements], ["Expertise", analysis.expertise]] as const).map(([label, entries]) => entries.length > 0 && <div className="analysis-row" key={label}><Layers size={18} /><div><strong>{label}</strong><p>{entries.join(" · ")}</p></div></div>)}
      </Panel>
      <Panel title="Projects and practice topics">
        {analysis.projects.map((project, index) => <div className="analysis-row" key={index}><Layers size={18} /><div><strong>{project.name}</strong><p>{project.description}</p></div></div>)}
        <div className="tag-list">{analysis.topics.map((topic, index) => <span className="badge badge-muted" key={index}>{topic}</span>)}</div>
        <Button asChild className="panel-cta"><Link href="/dashboard/interview/new?resume=1">Practice with resume <ArrowRight size={16} /></Link></Button>
      </Panel>
    </div>}
    <Modal open={modal === "preview"} onOpenChange={(open) => !open && setModal(null)} title="Resume details" description={resume ? `${resume.name} · ${Math.max(1, Math.round(resume.size / 1024))} KB` : ""}>
      {preview ? <>
        {resume?.mime === "application/pdf" && <iframe className="resume-preview-frame" src={preview} title="Private PDF resume preview" referrerPolicy="no-referrer" />}
        <Button asChild variant="secondary"><a href={preview} target="_blank" rel="noreferrer">{resume?.mime === "application/pdf" ? "Open PDF" : "Open DOCX"} <ArrowRight size={15} /></a></Button>
      </> : <RequestState error={previewError || undefined} retry={openPreview} />}
    </Modal>
    <Modal open={modal === "remove"} onOpenChange={(open) => !open && setModal(null)} title="Remove this resume?" description="Your uploaded file and resume analysis will be removed. Previously generated interview questions and reports remain in your history.">
      <div className="dialog-actions"><Button variant="secondary" onClick={() => setModal(null)}>Cancel</Button><Button variant="danger" disabled={pending} onClick={remove}>Remove resume</Button></div>
    </Modal>
  </>
}
