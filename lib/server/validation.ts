import { z } from "zod"
import { difficulties, durations, interviewTypes, levels, roles } from "@/types/intervue"

export const uuid = z.uuid()
export const configSchema = z.object({
  role: z.enum(roles),
  company: z.string().trim().max(80).optional().default(""),
  level: z.enum(levels),
  type: z.enum(interviewTypes),
  difficulty: z.enum(difficulties),
  duration: z.literal(durations),
  resumeBased: z.boolean(),
  questions: z.number().int().min(3).max(12),
  resumeId: uuid.optional(),
}).strict().refine(({ resumeBased, resumeId }) => !resumeBased || Boolean(resumeId), "Choose a resume for resume-based practice.")

export const turnSchema = z.object({
  question: z.number().int().min(1).max(12),
  text: z.string().trim().max(6000),
  seconds: z.number().int().min(0).max(3600),
  voice: z.boolean(),
  end: z.boolean(),
}).strict()
