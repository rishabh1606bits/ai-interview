import { AudioLines } from "lucide-react"
import type { CSSProperties } from "react"
import { cn } from "@/lib/utils"

const bars = [7, 13, 19, 11, 25, 34, 18, 27, 40, 24, 14, 33, 22, 11, 23, 31, 17, 11, 6]

export function Waveform({ active = false }: { active?: boolean }) {
  return <div className={cn("waveform", active && "waveform-active")} aria-hidden="true">
    {bars.map((height, index) => <span key={index} style={{ "--bar-height": `${height}px`, "--bar-delay": `${index * -65}ms` } as CSSProperties} />)}
  </div>
}

export function VoiceOrb({ active = false }: { active?: boolean }) {
  return <div className={cn("voice-orb", active && "voice-orb-active")} aria-hidden="true">
    <span className="orb-rings" /><span className="orb-core"><AudioLines size={38} strokeWidth={1.65} /></span>
  </div>
}
