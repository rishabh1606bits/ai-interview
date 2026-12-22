"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useEffectEvent, useRef, useState } from "react"
import { ArrowLeft, ArrowRight, Clock3, LoaderCircle, Mic, MicOff, Square, Volume2, VolumeX } from "lucide-react"
import { Button, EmptyState, Field, Modal, useToast } from "@/components/ui/primitives"
import { Notice, PageHeading, Panel, RequestState } from "@/components/dashboard/shared"
import { VoiceOrb, Waveform } from "@/components/interview/voice-visual"
import { useApiResource } from "@/hooks/use-api-resource"
import { useInterviewVoice } from "@/hooks/use-interview-voice"
import { messageOf, sendApi } from "@/lib/client-api"
import { announceInterviewStart } from "@/lib/interview-speech"
import { formatTime } from "@/lib/utils"
import type { InterviewAttempt } from "@/types/intervue"

type Draft = { index: number; text: string; voice: boolean }

export function Session({ id, initialHandsFree = false }: { id?: string; initialHandsFree?: boolean }) {
  const router = useRouter()
  const endpoint = "/api/interviews/session"
  const resource = useApiResource<InterviewAttempt | null>(id ? `${endpoint}?id=${encodeURIComponent(id)}` : endpoint)
  const [updated, setUpdated] = useState<InterviewAttempt>()
  const attempt = updated ?? resource.data
  const [now, setNow] = useState(0)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [handsFree, setHandsFree] = useState(initialHandsFree)
  const [review, setReview] = useState<number | null>(null)
  const [thinking, setThinking] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [failure, setFailure] = useState("")
  const busy = useRef(false)
  const timeoutSent = useRef(false)
  const questionStarted = useRef(0)
  const toast = useToast()
  const voice = useInterviewVoice()
  const { stopPlayback, stopRecording } = voice
  const startedAt = attempt?.startedAt
  const elapsed = attempt ? Math.max(0, Math.floor(((now || attempt.startedAt) - attempt.startedAt) / 1000)) : 0
  const remaining = Math.max(0, (attempt?.config.duration ?? 0) * 60 - elapsed)
  const activeIndex = attempt?.index ?? 0
  const index = review ?? activeIndex
  const reviewing = index < activeIndex
  const question = attempt?.questions[index] ?? ""
  const answer = draft?.index === index ? draft.text : attempt?.answers[index] ?? ""
  const finalQuestion = index === (attempt?.config.questions ?? 0) - 1
  const autoTurn = handsFree && voice.support.checked && (voice.support.speech || voice.support.microphone) &&
    attempt?.status === "in_progress" && !reviewing && !thinking && !confirm && !failure && remaining > 0

  useEffect(() => {
    if (startedAt === undefined) return
    setNow(Date.now())
    const timer = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(timer)
  }, [startedAt])
  useEffect(() => { questionStarted.current = Date.now() }, [activeIndex, startedAt])

  function reportLink(current: InterviewAttempt) {
    return `/dashboard/interview/report?id=${encodeURIComponent(current.id)}${current.status === "awaiting_report" ? "&generate=1" : ""}`
  }

  async function submit(end = false, override?: Draft) {
    if (!attempt || busy.current || attempt.status !== "in_progress") return
    busy.current = true
    setThinking(true)
    setFailure("")
    stopRecording(true)
    stopPlayback()
    const currentDraft = override ?? (draft?.index === activeIndex ? draft : null)
    try {
      const result = await sendApi<InterviewAttempt>(`${endpoint}?id=${encodeURIComponent(attempt.id)}`, {
        question: activeIndex + 1, text: currentDraft?.text ?? "", voice: currentDraft?.voice ?? false, end,
        seconds: Math.max(0, Math.min(3600, Math.floor((Date.now() - questionStarted.current) / 1000))),
      })
      setUpdated(result)
      setDraft(null)
      setReview(null)
      setConfirm(false)
      if (result.status !== "in_progress") router.replace(reportLink(result))
    } catch (error) {
      setHandsFree(false)
      setFailure(messageOf(error))
      toast(messageOf(error), true)
    } finally {
      setThinking(false)
      busy.current = false
    }
  }

  function startVoiceCapture(automatic: boolean) {
    const base = draft?.index === activeIndex ? draft.text : ""
    const capture = (text: string): Draft => ({
      index: activeIndex, text: [base.trim(), text].filter(Boolean).join(" ").slice(0, 6000), voice: true,
    })
    voice.startRecording({
      onTranscript: (text) => setDraft(capture(text)),
      onComplete: automatic ? (text) => {
        const captured = capture(text)
        setDraft(captured)
        void submit(finalQuestion, captured)
      } : undefined,
      onFailure: automatic ? () => setHandsFree(false) : undefined,
    })
  }

  const startAutomaticTurn = useEffectEvent(() => {
    if (voice.support.speech) {
      voice.play(question, voice.support.microphone ? () => startVoiceCapture(true) : undefined, () => setHandsFree(false))
    } else {
      startVoiceCapture(true)
    }
  })

  useEffect(() => {
    if (!autoTurn || !question) return
    startAutomaticTurn()
    return () => {
      stopPlayback()
      stopRecording(true)
    }
  }, [autoTurn, activeIndex, question, stopPlayback, stopRecording])

  function interruptVoice() {
    if (voice.interim && !reviewing) {
      setDraft({ index: activeIndex, text: [answer.trimEnd(), voice.interim].filter(Boolean).join(" ").slice(0, 6000), voice: true })
    }
    stopRecording(true)
    stopPlayback()
  }

  function toggleHandsFree() {
    if (handsFree) interruptVoice()
    else if (voice.support.speech) announceInterviewStart()
    setHandsFree(!handsFree)
  }

  useEffect(() => {
    if (attempt?.status === "in_progress" && now && remaining === 0 && !busy.current && !timeoutSent.current) {
      timeoutSent.current = true
      void submit(true)
    }
  })

  function move(direction: -1 | 1) {
    const next = index + direction
    if (next < 0) return
    if (next > activeIndex) {
      void submit()
      return
    }
    interruptVoice()
    setReview(next === activeIndex ? null : next)
  }

  function record() {
    if (voice.listening || voice.starting) {
      stopRecording()
      return
    }
    startVoiceCapture(false)
  }

  if (!attempt) return <>
    <PageHeading title="Interview room" description="Configure a practice session to enter the interview room." />
    <Panel>{resource.loading || resource.error ? <RequestState error={resource.error} retry={resource.reload} /> :
      <EmptyState title="No active interview" detail="Choose a role and start a session to begin practicing."><Button asChild><Link href="/dashboard/interview/new">Set up an interview <ArrowRight size={16} /></Link></Button></EmptyState>}</Panel>
  </>

  if (attempt.status !== "in_progress") return <>
    <PageHeading title="Interview room" description="This practice session has ended." />
    <Panel><Button asChild><Link href={reportLink(attempt)}>View interview report <ArrowRight size={16} /></Link></Button></Panel>
  </>

  return <>
    <PageHeading title="Interview room" description={`${attempt.config.role} · ${attempt.config.type} · ${attempt.config.difficulty}`}
      action={<Button variant="danger" disabled={thinking} onClick={() => { interruptVoice(); setConfirm(true) }}>End interview</Button>} />
    <Notice>Gemini generates questions and evaluates submitted answers. Voice input may use your browser’s speech service.</Notice>
    {failure && <RequestState error={failure} retry={() => { setUpdated(undefined); resource.reload(); setFailure("") }} />}
    <div className="session-grid">
      <div className="session-main">
        <Panel className="session-panel">
          <div className="session-progress"><strong>Question {index + 1} of {attempt.config.questions}</strong><span><Clock3 size={16} /> <time aria-label="Time remaining">{formatTime(remaining)}</time></span></div>
          <progress aria-label="Interview progress" value={activeIndex + 1} max={attempt.config.questions} />
          <div className="session-voice">
            <VoiceOrb active={voice.speaking || thinking} /><strong>AI Interviewer</strong><Waveform active={voice.speaking || voice.listening || thinking} />
            <span className="voice-status" aria-live="polite">{thinking ? <><LoaderCircle size={14} className="animate-spin" /> Saving your answer…</> : voice.speaking ? "Reading the question…" : voice.starting ? "Waiting for microphone access…" : voice.listening ? "Listening to your answer…" : reviewing ? "Reviewing a previous question" : "Ready for your answer"}</span>
          </div>
          <div className="question-panel"><h2>{reviewing ? "Previous question" : "Current question"}</h2><p aria-live="polite">{question}</p>
            {voice.support.speech && (!handsFree || reviewing) && <Button variant="secondary" size="sm" onClick={() => voice.speaking ? stopPlayback() : voice.play(question)} disabled={thinking || voice.listening || voice.starting}>{voice.speaking ? <VolumeX size={16} /> : <Volume2 size={16} />} {voice.speaking ? "Stop playback" : "Play question"}</Button>}
          </div>
        </Panel>
        <Panel title="Your answer" description={handsFree && voice.support.microphone ? "Speak after the question. Your answer submits after a short pause." : "Type your response or use voice input if your browser supports it."}>
          <Field label="Answer transcript" htmlFor="candidate-answer"><textarea id="candidate-answer" className="input answer-textarea" rows={5} placeholder={reviewing ? "This question was skipped." : voice.listening ? "Listening to your answer…" : "Type your answer here…"} value={answer} maxLength={6000} readOnly={voice.listening || voice.starting || (handsFree && voice.speaking && voice.support.microphone) || thinking || reviewing} onChange={(event) => setDraft({ index, text: event.target.value, voice: draft?.voice ?? false })} /></Field>
          {voice.interim && <p className="field-hint speech-interim" aria-live="polite">{voice.interim}</p>}
          {voice.error && <p className="field-error speech-interim" role="status">{voice.error}</p>}
          {voice.support.checked && !voice.support.microphone && <p className="field-hint speech-interim">Speech recognition is unavailable in this browser or context. Type your answer above.</p>}
          {voice.support.checked && !voice.support.speech && handsFree && <p className="field-hint speech-interim">Audio playback is unavailable in this browser. Read the question above.</p>}
          <div className="session-controls">
            {(voice.support.speech || voice.support.microphone) && !reviewing && <Button variant="secondary" onClick={toggleHandsFree} disabled={thinking || (!handsFree && (voice.listening || voice.starting))}>{handsFree ? <MicOff size={17} /> : <Mic size={17} />} {handsFree ? "Pause voice" : "Resume voice"}</Button>}
            {voice.support.microphone && !reviewing && !handsFree && <Button variant={voice.listening || voice.starting ? "danger" : "secondary"} onClick={record} disabled={thinking}>{voice.listening || voice.starting ? <Square size={15} /> : <Mic size={17} />} {voice.starting ? "Cancel microphone" : voice.listening ? "Stop recording" : "Start recording"}</Button>}
            <Button variant="ghost" size="sm" disabled={index === 0 || thinking || voice.listening || voice.starting} onClick={() => move(-1)}><ArrowLeft size={15} /> Previous</Button>
            <Button variant="ghost" size="sm" disabled={thinking || voice.listening || voice.starting || finalQuestion} onClick={() => move(1)}>Next question <ArrowRight size={15} /></Button>
            {!reviewing && <Button disabled={!answer.trim() || thinking || voice.listening || voice.starting} onClick={() => submit(finalQuestion)}>{finalQuestion ? "Submit & finish" : "Submit answer"} <ArrowRight size={16} /></Button>}
          </div>
        </Panel>
      </div>
      <Panel title="Interview transcript" description="Your questions and submitted responses" className="transcript-panel">
        <div className="transcript-list" aria-live="polite">
          {attempt.questions.map((entry, position) => <article key={position}>
            <span className="eyebrow">Question {position + 1}{position === index ? " · Current" : ""}</span><p>{entry}</p>
            {attempt.answers[position] && <div><strong>Your answer</strong><p>{attempt.answers[position]}</p></div>}
          </article>)}
        </div>
      </Panel>
    </div>
    <Modal open={confirm} onOpenChange={setConfirm} title="End this interview?" description="Your answers so far will be saved, including your current draft, so you can generate feedback.">
      <div className="dialog-actions"><Button variant="secondary" disabled={thinking} onClick={() => setConfirm(false)}>Keep practicing</Button><Button variant="danger" disabled={thinking} onClick={() => submit(true)}>{thinking ? "Saving…" : "End and view report"}</Button></div>
    </Modal>
  </>
}
