import Link from "next/link"
import { AudioLines } from "lucide-react"

export function Brand({ href = "/", compact = false }: { href?: string; compact?: boolean }) {
  return <Link href={href} className="brand" aria-label="IntervueAI home">
    <span className="brand-mark"><AudioLines size={19} strokeWidth={2.5} /></span>
    {!compact && <span>Intervue<span className="brand-ai">AI</span></span>}
  </Link>
}
