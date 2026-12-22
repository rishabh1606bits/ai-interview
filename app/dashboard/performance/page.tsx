import type { Metadata } from "next"
import { Performance } from "@/components/dashboard/performance"

export const metadata: Metadata = { title: "Performance analytics" }
export default function PerformancePage() { return <Performance /> }
