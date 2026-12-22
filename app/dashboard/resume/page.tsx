import type { Metadata } from "next"
import { Resume } from "@/components/dashboard/resume"

export const metadata: Metadata = { title: "Resume" }
export default function ResumePage() { return <Resume /> }
