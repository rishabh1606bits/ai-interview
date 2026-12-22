import type { Metadata } from "next"
import { InterviewSetup } from "@/components/interview/setup"
import { interviewTypes, roles, type InterviewConfig } from "@/types/intervue"

export const metadata: Metadata = { title: "New interview" }

export default async function SetupPage({ searchParams }: { searchParams: Promise<{ type?: string; role?: string; resume?: string }> }) {
  const query = await searchParams
  const prefill: Partial<InterviewConfig> = {}
  const type = interviewTypes.find((item) => item === query.type)
  const role = roles.find((item) => item === query.role)
  if (type) prefill.type = type
  if (role) prefill.role = role
  if (query.resume === "1") prefill.resumeBased = true
  return <InterviewSetup prefill={prefill} />
}
