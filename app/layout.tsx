import type { Metadata } from "next"
import type { ReactNode } from "react"
import { ToastProvider } from "@/components/ui/primitives"
import "./globals.css"

export const metadata: Metadata = {
  title: { default: "IntervueAI — Interview practice", template: "%s · IntervueAI" },
  description: "Practice realistic mock interviews, review feedback, and build confidence for your next role.",
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body><ToastProvider>{children}</ToastProvider></body></html>
}
