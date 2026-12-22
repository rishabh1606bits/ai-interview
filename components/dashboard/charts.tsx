"use client"

import {
  Area, AreaChart, CartesianGrid, Legend, Line, LineChart, PolarAngleAxis,
  PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts"
import { useId } from "react"
import type { InterviewRecord } from "@/types/intervue"

const tick = { fill: "var(--quiet)", fontSize: 11 }
const tooltip = { background: "var(--surface-raised)", border: "1px solid var(--line)", borderRadius: 8, color: "var(--text)", fontSize: 12 }
const dateFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" })

export function trendData(items: InterviewRecord[]) {
  return items.filter(({ score }) => score !== null).slice().reverse().map(({ date, score, scores }, index) => ({
    index: index + 1, name: dateFormat.format(new Date(date)), score: score!,
    technical: scores?.technical ?? null,
    communication: scores?.communication ?? null,
  }))
}

export function ScoreChart({ data, comparison = false }: { data: ReturnType<typeof trendData>; comparison?: boolean }) {
  const gradient = useId()
  const axes = <>
    <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="4 4" />
    <XAxis dataKey="name" tick={tick} tickLine={false} axisLine={false} minTickGap={20} />
    <YAxis domain={[0, 100]} width={32} tick={tick} tickLine={false} axisLine={false} />
    <Tooltip contentStyle={tooltip} labelStyle={{ color: "var(--text)" }} />
  </>
  return <div className="chart-frame" role="img" aria-label={`${comparison ? "Technical and communication" : "Overall"} scores for ${data.length} sessions. Latest overall score ${data.at(-1)?.score ?? "unavailable"}.`}>
    <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 500, height: 235 }}>
      {comparison ? <LineChart data={data} margin={{ top: 12, right: 12, left: 0, bottom: 2 }}>
        {axes}
        <Legend iconSize={8} wrapperStyle={{ fontSize: 11 }} />
        <Line dataKey="technical" name="Technical" stroke="#9b78fc" strokeWidth={2.5} dot={{ r: 3 }} isAnimationActive={false} />
        <Line dataKey="communication" name="Communication" stroke="#53c9b6" strokeWidth={2.5} dot={{ r: 3 }} isAnimationActive={false} />
      </LineChart> : <AreaChart data={data} margin={{ top: 12, right: 12, left: 0, bottom: 2 }}>
        <defs><linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#9d76ff" stopOpacity={.35} /><stop offset="100%" stopColor="#9d76ff" stopOpacity={.02} /></linearGradient></defs>
        {axes}
        <Area type="monotone" dataKey="score" name="Score" stroke="#a687ff" strokeWidth={2.5} fill={`url(#${gradient})`} dot={{ r: 3, fill: "#a687ff", strokeWidth: 0 }} activeDot={{ r: 5 }} isAnimationActive={false} />
      </AreaChart>}
    </ResponsiveContainer>
  </div>
}

export function ScoreRadar({ data }: { data: { short: string; score: number }[] }) {
  return <div className="chart-frame radar-frame" role="img" aria-label={data.map(({ short, score }) => `${short} ${score} out of 100`).join(", ")}>
    <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 330, height: 270 }}>
      <RadarChart data={data} outerRadius="62%">
        <PolarGrid stroke="var(--line)" />
        <PolarAngleAxis dataKey="short" tick={tick} />
        <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
        <Radar name="Score" dataKey="score" stroke="#9a74fa" fill="#9a74fa" fillOpacity={.34} isAnimationActive={false} />
      </RadarChart>
    </ResponsiveContainer>
  </div>
}
