import "server-only"
import type { SupabaseClient } from "@supabase/supabase-js"
import type { Evaluation, InterviewAttempt, InterviewConfig, InterviewRecord, ReportResult, Scores } from "@/types/intervue"
import type { z } from "zod"
import type { configSchema, turnSchema } from "./validation"
import { ApiError, checkDb } from "./http"
import { evaluationSchema, gemini, geminiSettings, scoresSchema } from "./gemini"
import { serviceSupabase } from "./supabase"

const publicColumns = "id,user_id,resume_id,job_role,company_name,experience_level,interview_type,difficulty,duration_minutes,total_questions,status,started_at,completed_at,overall_score,active_question,created_at"
type InterviewRow = {
  id: string; user_id: string; resume_id: string | null; job_role: string; company_name: string | null;
  experience_level: string; interview_type: InterviewConfig["type"]; difficulty: InterviewConfig["difficulty"];
  duration_minutes: InterviewConfig["duration"]; total_questions: number;
  status: InterviewAttempt["status"] | "preparing" | "failed";
  started_at: string | null; completed_at: string | null; overall_score: number | null; active_question: number;
  created_at: string; resume_context?: unknown;
}
type Question = { id: string; question_number: number; question_text: string; question_type: string; expected_topics?: unknown }
type AnswerRow = { question_id: string; answer_text: string }

async function ownedInterview(db: SupabaseClient, user: string, id: string, includeContext = false) {
  const { data, error } = await db.from("interviews")
    .select(includeContext ? publicColumns + ",resume_context" : publicColumns)
    .eq("user_id", user).eq("id", id).maybeSingle()
  checkDb(error)
  if (!data) throw new ApiError(404, "Interview not found.")
  return data as unknown as InterviewRow
}

async function readTranscript(db: SupabaseClient, interview: InterviewRow, internal = false) {
  const [questionResult, answerResult] = await Promise.all([
    db.from("interview_questions").select("id,question_number,question_text,question_type" + (internal ? ",expected_topics" : ""))
      .eq("interview_id", interview.id).order("question_number"),
    db.from("interview_answers").select("question_id,answer_text").eq("interview_id", interview.id).eq("user_id", interview.user_id),
  ])
  checkDb(questionResult.error)
  checkDb(answerResult.error)
  return {
    questions: (questionResult.data ?? []) as unknown as Question[],
    answers: new Map((answerResult.data ?? []).map(({ question_id, answer_text }: AnswerRow) => [question_id, answer_text])),
  }
}

function configuration(row: InterviewRow): InterviewConfig {
  return {
    role: row.job_role, company: row.company_name ?? "", level: row.experience_level,
    type: row.interview_type, difficulty: row.difficulty, duration: row.duration_minutes,
    resumeBased: Boolean(row.resume_id), questions: row.total_questions,
  }
}

function toRecord(row: InterviewRow, scores?: Scores): InterviewRecord {
  const status = row.status === "completed" ? "Completed" : row.status === "incomplete" ? "Incomplete"
    : row.status === "awaiting_report" ? "Report pending" : "In progress"
  const elapsed = row.started_at ? (Date.parse(row.completed_at ?? new Date().toISOString()) - Date.parse(row.started_at)) / 60000 : 0
  return {
    id: row.id, role: row.job_role, type: row.interview_type, date: row.started_at ?? row.created_at,
    duration: row.completed_at ? Math.max(1, Math.ceil(elapsed)) : row.duration_minutes,
    score: row.overall_score, scores, status, difficulty: row.difficulty,
  }
}

export async function listInterviews(db: SupabaseClient, user: string) {
  const { data, error } = await db.from("interviews").select(publicColumns + ",interview_reports(category_scores)")
    .eq("user_id", user).in("status", ["in_progress", "awaiting_report", "completed", "incomplete"])
    .order("created_at", { ascending: false }).order("id", { ascending: false }).limit(500)
  checkDb(error)
  type Listed = InterviewRow & { interview_reports: { category_scores: unknown } | { category_scores: unknown }[] | null }
  return ((data ?? []) as unknown as Listed[]).map((row) => {
    const report = Array.isArray(row.interview_reports) ? row.interview_reports[0] : row.interview_reports
    const scores = scoresSchema.safeParse(report?.category_scores)
    return toRecord(row, scores.success ? scores.data : undefined)
  })
}

async function attemptDto(db: SupabaseClient, row: InterviewRow): Promise<InterviewAttempt> {
  if (!row.started_at || row.status === "preparing" || row.status === "failed") throw new ApiError(409, "This interview is not ready.")
  const transcript = await readTranscript(db, row)
  return {
    id: row.id, config: configuration(row), startedAt: Date.parse(row.started_at), index: row.active_question - 1,
    questions: transcript.questions.map((entry) => entry.question_text),
    answers: transcript.questions.map(({ id }) => transcript.answers.get(id) ?? ""), status: row.status,
  }
}

export async function readAttempt(db: SupabaseClient, user: string, id?: string) {
  if (id) return attemptDto(db, await ownedInterview(db, user, id))
  const { data, error } = await db.from("interviews").select(publicColumns).eq("user_id", user)
    .in("status", ["in_progress", "awaiting_report"]).order("created_at", { ascending: false }).limit(1).maybeSingle()
  checkDb(error)
  return data ? attemptDto(db, data as InterviewRow) : null
}

function nextQuestion(row: InterviewRow, transcript: { question: string; answer: string }[], number: number) {
  return gemini.nextQuestion({
    role: row.job_role, company: row.company_name, level: row.experience_level,
    type: row.interview_type, difficulty: row.difficulty,
    resume: row.resume_context ?? null, transcript, number, total: row.total_questions,
  })
}

export async function createInterview(user: string, input: z.infer<typeof configSchema>) {
  geminiSettings()
  const admin = serviceSupabase()
  const id = crypto.randomUUID()
  const { error } = await admin.rpc("intervue_create_interview", {
    p_user: user, p_id: id, p_config: input, p_resume: input.resumeBased ? input.resumeId : null,
  })
  checkDb(error)
  try {
    const row = await ownedInterview(admin, user, id, true)
    const question = await nextQuestion(row, [], 1)
    const commit = await admin.rpc("intervue_commit_turn", {
      p_user: user, p_id: id, p_token: id, p_answer: null, p_evaluation: null, p_next: question,
    })
    checkDb(commit.error)
    return { id }
  } catch (cause) {
    await admin.from("interviews").update({ status: "failed", work_token: null, work_started_at: null, resume_context: null })
      .eq("id", id).eq("user_id", user).eq("work_token", id).eq("status", "preparing")
    throw cause
  }
}

async function claim(admin: SupabaseClient, row: InterviewRow, token: string, question: number | null) {
  const { error } = await admin.rpc("intervue_claim_work", {
    p_user: row.user_id, p_id: row.id, p_token: token, p_status: row.status, p_question: question,
  })
  checkDb(error)
}

async function release(admin: SupabaseClient, row: InterviewRow, token: string) {
  await admin.from("interviews").update({ work_token: null, work_started_at: null })
    .eq("id", row.id).eq("user_id", row.user_id).eq("work_token", token)
}

export async function submitTurn(user: string, id: string, input: z.infer<typeof turnSchema>) {
  const admin = serviceSupabase()
  const row = await ownedInterview(admin, user, id, true)
  if (!row.started_at || row.status === "failed" || row.status === "preparing") throw new ApiError(409, "This interview is not ready.")
  if (row.status !== "in_progress" || input.question < row.active_question) return attemptDto(admin, row)
  if (input.question !== row.active_question) throw new ApiError(409, "Select the active question before submitting.")
  const elapsed = Math.max(0, Math.floor((Date.now() - Date.parse(row.started_at)) / 1000))
  const expired = elapsed >= row.duration_minutes * 60
  const end = input.end || expired || input.question >= row.total_questions
  // Give a small window for the final answer when the visible timer reaches zero.
  const text = elapsed <= row.duration_minutes * 60 + 30 ? input.text : ""
  if (text || !end) geminiSettings()
  const token = crypto.randomUUID()
  await claim(admin, row, token, input.question)
  try {
    const { questions, answers } = await readTranscript(admin, row, true)
    const current = questions.find((question) => question.question_number === input.question)
    if (!current) throw new ApiError(409, "The active question could not be found.")
    const transcript = questions.map((q) => ({ question: q.question_text, answer: q.id === current.id ? text : answers.get(q.id) ?? "" }))
    const [evaluation, next] = await Promise.all([
      text ? gemini.evaluate({ role: row.job_role, type: current.question_type, difficulty: row.difficulty, question: current.question_text, topics: current.expected_topics, answer: text }) : null,
      end ? null : nextQuestion(row, transcript, input.question + 1),
    ])
    const { error } = await admin.rpc("intervue_commit_turn", {
      p_user: user, p_id: id, p_token: token,
      p_answer: { text, seconds: Math.min(elapsed, input.seconds, row.duration_minutes * 60), transcription: text ? (input.voice ? "transcribed" : "text") : "skipped" },
      p_evaluation: evaluation, p_next: next,
    })
    checkDb(error)
    return attemptDto(admin, await ownedInterview(admin, user, id))
  } finally { await release(admin, row, token) }
}

const evaluationFields = "question_id,relevance_score,technical_score,communication_score,problem_solving_score,confidence_score,feedback,strengths,improvements,suggested_answer"
type EvaluationRow = {
  question_id: string; relevance_score: number; technical_score: number; communication_score: number;
  problem_solving_score: number; confidence_score: number; feedback: string; strengths: unknown;
  improvements: unknown; suggested_answer: string;
}

function toEvaluation(row: EvaluationRow): Evaluation {
  return evaluationSchema.parse({
    scores: { relevance: row.relevance_score, technical: row.technical_score, communication: row.communication_score,
      problemSolving: row.problem_solving_score, confidence: row.confidence_score },
    feedback: row.feedback, strengths: row.strengths, improvements: row.improvements, suggestedAnswer: row.suggested_answer,
  })
}

async function readEvaluations(db: SupabaseClient, row: InterviewRow) {
  const { data, error } = await db.from("interview_evaluations").select(evaluationFields)
    .eq("interview_id", row.id).eq("user_id", row.user_id)
  checkDb(error)
  return new Map(((data ?? []) as EvaluationRow[]).map((entry) => [entry.question_id, toEvaluation(entry)]))
}

export async function generateReport(user: string, id: string) {
  const admin = serviceSupabase()
  const row = await ownedInterview(admin, user, id)
  if (row.status === "completed" || row.status === "incomplete") return { id }
  if (row.status !== "awaiting_report") throw new ApiError(409, "End the interview before generating a report.")
  const token = crypto.randomUUID()
  await claim(admin, row, token, null)
  try {
    const evaluations = Array.from((await readEvaluations(admin, row)).values())
    const keys = ["relevance", "technical", "communication", "problemSolving", "confidence"] as const
    const categoryScores = evaluations.length ? Object.fromEntries(keys.map((key) =>
      [key, Math.round(evaluations.reduce((sum, item) => sum + item.scores[key], 0) / evaluations.length)])) : {}
    const score = evaluations.length ? Math.round(Object.values(categoryScores).reduce((sum, value) => sum + value, 0) / keys.length) : null
    const report = evaluations.length
      ? await gemini.summarize({
        role: row.job_role, type: row.interview_type, evaluations: evaluations.map(({ suggestedAnswer, ...entry }) => entry),
      })
      : { summary: "No answers were submitted during this session.", strengths: [], weaknesses: [], recommendations: ["Start another session and answer at least one question to receive feedback."] }
    const { error } = await admin.rpc("intervue_commit_report", {
      p_user: user, p_id: id, p_token: token, p_report: { ...report, score, categoryScores },
    })
    checkDb(error)
    return { id }
  } finally { await release(admin, row, token) }
}

export async function readReport(db: SupabaseClient, user: string, id?: string): Promise<ReportResult> {
  const query = db.from("interview_reports").select("interview_id,category_scores,summary,strengths,weaknesses,recommendations").eq("user_id", user)
  if (id) query.eq("interview_id", id)
  const { data, error } = await query.order("created_at", { ascending: false }).limit(1).maybeSingle()
  checkDb(error)
  if (!data) {
    if (id) {
      const row = await ownedInterview(db, user, id)
      if (row.status === "awaiting_report") return { state: "pending" }
    }
    return { state: "empty" }
  }
  const row = await ownedInterview(db, user, data.interview_id)
  const [transcript, evaluations] = await Promise.all([readTranscript(db, row), readEvaluations(db, row)])
  const scores = scoresSchema.safeParse(data.category_scores)
  return { state: "ready", report: {
    interview: toRecord(row, scores.success ? scores.data : undefined),
    answers: transcript.questions.map((question) => ({
      question: question.question_text, answer: transcript.answers.get(question.id) ?? "", evaluation: evaluations.get(question.id),
    })),
    summary: data.summary, strengths: data.strengths, weaknesses: data.weaknesses, recommendations: data.recommendations,
  } }
}
