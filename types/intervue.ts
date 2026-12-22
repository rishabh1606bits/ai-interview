export const roles = ["Frontend Developer", "Backend Developer", "Full Stack Developer", "Software Engineer", "Product Manager", "Data Analyst", "UX Designer"] as const
export const levels = ["Student / New Grad", "Junior (0–2 years)", "Mid-level (2–5 years)", "Senior (5+ years)"] as const
export const interviewTypes = ["Technical", "HR", "Behavioral", "Project-based", "Mixed"] as const
export const difficulties = ["Beginner", "Intermediate", "Advanced"] as const
export const durations = [15, 30, 45, 60] as const

export type InterviewType = typeof interviewTypes[number]
export type InterviewConfig = {
  role: string
  company: string
  level: string
  type: InterviewType
  difficulty: typeof difficulties[number]
  duration: typeof durations[number]
  resumeBased: boolean
  questions: number
}
export type Profile = {
  name: string
  email: string
  role: string
  level: string
  reminders: boolean
  summaries: boolean
  theme: "Dark" | "Light" | "System"
  photo?: string
}
export type ResumeAnalysis = {
  candidateName: string | null
  email: string | null
  skills: string[]
  technicalSkills: string[]
  languages: string[]
  tools: string[]
  workExperience: string[]
  experienceSummary: string | null
  yearsOfExperience: number | null
  education: string[]
  projects: { name: string; description: string }[]
  certifications: string[]
  achievements: string[]
  expertise: string[]
  topics: string[]
}
export type Resume = {
  id: string
  name: string
  size: number
  uploadedAt: string
  mime: string
  status: "processing" | "ready" | "failed"
  retryable: boolean
  analysis: ResumeAnalysis | null
}
export type Scores = {
  relevance: number
  technical: number
  communication: number
  problemSolving: number
  confidence: number
}
export type Evaluation = {
  scores: Scores
  feedback: string
  strengths: string[]
  improvements: string[]
  suggestedAnswer: string
}
export type Answer = { question: string; answer: string; evaluation?: Evaluation }
export type InterviewAttempt = {
  id: string
  config: InterviewConfig
  startedAt: number
  questions: string[]
  answers: string[]
  index: number
  status: "in_progress" | "awaiting_report" | "completed" | "incomplete"
}
export type InterviewRecord = {
  id: string
  role: string
  type: InterviewType
  date: string
  duration: number
  score: number | null
  status: "Completed" | "In progress" | "Report pending" | "Incomplete"
  scores?: Scores
  difficulty?: InterviewConfig["difficulty"]
}
export type InterviewReport = {
  interview: InterviewRecord
  answers: Answer[]
  summary: string
  strengths: string[]
  weaknesses: string[]
  recommendations: string[]
}
export type ReportResult = { state: "ready"; report: InterviewReport } | { state: "pending" } | { state: "empty" }

export const defaultConfig: InterviewConfig = {
  role: roles[0], company: "", level: levels[1], type: "Technical",
  difficulty: "Intermediate", duration: 30, resumeBased: false, questions: 5,
}
