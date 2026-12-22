"use client"

import Link from "next/link"
import { useState } from "react"
import { ArrowRight, BarChart3, Target, TrendingUp } from "lucide-react"
import { Field, Button, EmptyState } from "@/components/ui/primitives"
import { InterviewTable, PageHeading, Panel, RequestState, StatCard } from "@/components/dashboard/shared"
import { ScoreChart, trendData } from "@/components/dashboard/charts"
import { useInterviewHistory } from "@/hooks/use-interview-history"
import { scoreDimensions } from "@/lib/scores"
import { practiceAreas } from "@/data/practice"

export function Performance() {
  const { data: history = [], error, loading, reload } = useInterviewHistory()
  const [period, setPeriod] = useState("all")
  const items = history.filter((item) => period === "all" || Date.now() - Date.parse(item.date) <= Number(period) * 86_400_000)
  const data = trendData(items)
  const average = data.length ? Math.round(data.reduce((sum, item) => sum + item.score, 0) / data.length) : 0
  const delta = data.length ? data.at(-1)!.score - data[0].score : 0
  const dimensions = scoreDimensions(items.flatMap((item) => item.scores ? [item.scores] : [])).sort((a, b) => b.score - a.score)
  return <>
    <PageHeading title="Performance analytics" description="Compare your practice scores and find your next area of focus." action={
      <Field label="Time range" htmlFor="performance-range"><select id="performance-range" className="input" value={period} onChange={(event) => setPeriod(event.target.value)}><option value="all">All sessions</option><option value="30">Last 30 days</option><option value="7">Last 7 days</option></select></Field>
    } />
    {error || loading ? <RequestState error={error} retry={reload} /> : data.length ? <>
      <div className="stat-grid stat-grid-three">
        <StatCard label="Average score" value={`${average}/100`} icon={Target} detail="Selected time range" />
        <StatCard label="Score change" value={`${delta >= 0 ? "+" : ""}${delta} pts`} icon={TrendingUp} detail="First to last completed session" />
        <StatCard label="Highest score" value={`${Math.max(...data.map(({ score }) => score))}/100`} icon={BarChart3} detail={`Across ${data.length} completed sessions`} />
      </div>
      <div className="dashboard-grid dashboard-grid-even">
        <Panel title="Overall performance" description="Score over time"><ScoreChart data={data} /></Panel>
        <Panel title="Technical vs communication" description="Scores from your interview reports"><ScoreChart data={data} comparison /></Panel>
      </div>
      <div className="dashboard-grid dashboard-grid-even">
        <Panel title="Skill breakdown" description="Average scores by dimension"><div className="dimension-list">{dimensions.map(({ metric, score }) => <div key={metric}><span>{metric}<strong>{score}/100</strong></span><progress max={100} value={score} aria-label={metric} /></div>)}</div></Panel>
        <Panel title="What to practice next">
          <div className="insight-grid"><div><small>Strongest area</small><strong>{dimensions[0]?.metric ?? "—"}</strong></div><div><small>Weakest area</small><strong>{dimensions.at(-1)?.metric ?? "—"}</strong></div></div>
          <div className="practice-list">{practiceAreas.map((area) => <Link key={area.title} href={`/dashboard/interview/new?type=${encodeURIComponent(area.type)}`}><span><strong>{area.title}</strong><small>{area.detail}</small></span><ArrowRight size={15} /></Link>)}</div>
        </Panel>
      </div>
      <Panel title="Recent activity" action={<Button asChild variant="ghost" size="sm"><Link href="/dashboard/history">View history <ArrowRight size={15} /></Link></Button>}><InterviewTable items={items.slice(0, 4)} /></Panel>
    </> : <Panel><EmptyState title="No completed interviews" detail="Complete an interview or choose a wider time range to see your scores." /></Panel>}
  </>
}
