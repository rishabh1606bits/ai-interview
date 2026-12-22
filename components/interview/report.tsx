"use client"

import Link from "next/link"
import { useCallback, useEffect, useRef, useState } from "react"
import { ArrowLeft, ArrowRight, CheckCircle2, Download, Target } from "lucide-react"
import { Button, EmptyState, TabSet } from "@/components/ui/primitives"
import { Notice, PageHeading, Panel, RequestState } from "@/components/dashboard/shared"
import { ScoreRadar } from "@/components/dashboard/charts"
import { useApiResource } from "@/hooks/use-api-resource"
import { messageOf, requestApi } from "@/lib/client-api"
import { scoreDimensions } from "@/lib/scores"
import { formatDate } from "@/lib/utils"
import type { Answer, ReportResult } from "@/types/intervue"

function FeedbackList({ items, positive = false }: { items: string[]; positive?: boolean }) {
  const Icon = positive ? CheckCircle2 : Target
  return items.length ? <ul className="feedback-list">{items.map((item, index) => <li key={index}><Icon size={17} />{item}</li>)}</ul>
    : <p className="field-hint">No feedback in this category.</p>
}

function AnswerFeedback({ answers, print = false }: { answers: Answer[]; print?: boolean }) {
  if (!answers.length) return <EmptyState title="No answers submitted" detail="Start a new interview and submit an answer to see feedback here." />
  return <div className="answer-feedback-list">{answers.map(({ question, answer, evaluation }, index) => <details key={index} open={print || undefined}>
    <summary><span>Question {index + 1}</span> {question}</summary>
    <div className="answer-feedback-body">
      <h3>Your answer</h3><p>{answer || "Skipped"}</p>
      {evaluation && <>
        <h3>Feedback</h3><p>{evaluation.feedback}</p>
        <p>{scoreDimensions([evaluation.scores]).map((item) => `${item.metric} ${item.score}/100`).join(" · ")}</p>
        {evaluation.strengths.length > 0 && <><h3>Strengths</h3><FeedbackList items={evaluation.strengths} positive /></>}
        {evaluation.improvements.length > 0 && <><h3>Improvements</h3><FeedbackList items={evaluation.improvements} /></>}
        <h3>Suggested model answer</h3><p>{evaluation.suggestedAnswer}</p>
      </>}
    </div>
  </details>)}</div>
}

export function Report({ id, autoGenerate }: { id?: string; autoGenerate?: boolean }) {
  const url = id ? `/api/interviews/report?id=${encodeURIComponent(id)}` : "/api/interviews/report"
  const { data, error, loading, reload } = useApiResource<ReportResult>(url)
  const [generating, setGenerating] = useState(false)
  const [failure, setFailure] = useState("")
  const automatic = useRef(false)
  const generation = useRef(false)
  const generate = useCallback(async () => {
    if (!id || generation.current) return
    generation.current = true
    setGenerating(true)
    setFailure("")
    try {
      await requestApi(url, { method: "POST" })
      reload()
    } catch (cause) { setFailure(messageOf(cause)) }
    finally { generation.current = false; setGenerating(false) }
  }, [id, reload, url])
  useEffect(() => {
    if (autoGenerate && data?.state === "pending" && !automatic.current) {
      automatic.current = true
      void generate()
    }
  }, [autoGenerate, data?.state, generate])

  if (data?.state !== "ready") return <>
    <PageHeading title="Interview report" description="Review your practice results and suggested next steps." />
    <Panel>{loading || error ? <RequestState error={error} retry={reload} /> : data?.state === "pending"
      ? <><Notice>{generating ? "Gemini is generating your report…" : "Your answers are saved. Generate a report to view feedback."}</Notice>
        {failure && <p className="field-error panel-cta" role="alert">{failure}</p>}
        <div className="inline-actions panel-cta"><Button disabled={generating} onClick={generate}>{generating ? "Generating…" : "Generate report"}</Button>
          {failure && <Button variant="ghost" onClick={reload}>Refresh status</Button>}</div>
      </>
      : <EmptyState title="Report unavailable" detail="Complete an interview to see a report here."><Button asChild variant="secondary"><Link href="/dashboard/history">View history</Link></Button></EmptyState>}
    </Panel>
  </>

  const { interview: item, answers, summary, strengths, weaknesses, recommendations } = data.report
  const score = item.score
  const dimensions = scoreDimensions(item.scores ? [item.scores] : [])
  const practiceUrl = `/dashboard/interview/new?type=${encodeURIComponent(item.type)}&role=${encodeURIComponent(item.role)}`
  return <div className="report-page">
    <PageHeading title="Interview report" description={`${item.role} · ${item.type} · ${formatDate(item.date)} · ${item.duration} min`}
      action={<Button variant="secondary" onClick={() => window.print()}><Download size={17} /> Download report</Button>} />
    <Notice>{summary}</Notice>
    <div className="dashboard-grid dashboard-grid-even">
      <Panel title="Overall score" description="AI evaluation of your submitted answers" className="report-score">
        {score === null ? <EmptyState title="No score available" detail="Submit an answer in a new session to receive a score." /> : <>
          <div className="overall-score"><strong>{score}</strong><span>/ 100</span><span className="badge badge-success">Completed</span></div>
          <div className="dimension-list">{dimensions.map(({ metric, score }) => <div key={metric}><span>{metric}<strong>{score}/100</strong></span><progress max={100} value={score} aria-label={metric} /></div>)}</div>
        </>}
      </Panel>
      <Panel title="Performance radar" description="Score across five interview skills">
        {dimensions.length ? <ScoreRadar data={dimensions} /> : <EmptyState title="No scored dimensions" detail="The radar appears after a session with submitted answers." />}
      </Panel>
    </div>
    <Panel className="report-tab-panel"><TabSet initial="feedback" tabs={[
      { value: "feedback", label: "Feedback", content: <div className="report-guidance"><div><h3>Strengths</h3><FeedbackList items={strengths} positive /></div><div><h3>Areas for improvement</h3><FeedbackList items={weaknesses} /></div></div> },
      { value: "answers", label: "Question breakdown", content: <AnswerFeedback answers={answers} /> },
      { value: "next", label: "Recommendations", content: <div className="report-guidance"><div><h3>Improvement recommendations</h3><FeedbackList items={recommendations} /></div></div> },
    ]} /></Panel>
    <div className="report-print">
      <h2>Strengths</h2><FeedbackList items={strengths} positive />
      <h2>Areas for improvement</h2><FeedbackList items={weaknesses} />
      <h2>Question-by-question feedback</h2><AnswerFeedback answers={answers} print />
      <h2>Recommendations</h2><FeedbackList items={recommendations} />
    </div>
    <div className="report-actions"><Button asChild variant="secondary"><Link href="/dashboard"><ArrowLeft size={17} /> Back to dashboard</Link></Button><Button asChild><Link href={practiceUrl}>Practice again <ArrowRight size={17} /></Link></Button></div>
  </div>
}
