import type { Metadata } from "next"
import { Session } from "@/components/interview/session"

export const metadata: Metadata = { title: "Interview room" }
export default async function SessionPage({ searchParams }: { searchParams: Promise<{ id?: string; voice?: string }> }) {
  const { id, voice } = await searchParams
  return <Session key={id ?? "latest"} id={id} initialHandsFree={voice === "1"} />
}
