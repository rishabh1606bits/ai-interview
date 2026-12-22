import type { Metadata } from "next"
import { Report } from "@/components/interview/report"

export const metadata: Metadata = { title: "Interview report" }
export default async function ReportPage({ searchParams }: { searchParams: Promise<{ id?: string; generate?: string }> }) {
  const { id, generate } = await searchParams
  return <Report key={id ?? "latest"} id={id} autoGenerate={generate === "1"} />
}
