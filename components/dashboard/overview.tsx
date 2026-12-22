"use client"

import Link from "next/link"
import { ArrowRight, AudioLines, BarChart3, Clock, FileText, Plus, Target, TrendingUp } from "lucide-react"
import { Button, EmptyState } from "@/components/ui/primitives"
import { InterviewTable, PageHeading, Panel, RequestState, StatCard } from "@/components/dashboard/shared"
import { ScoreChart, trendData } from "@/components/dashboard/charts"
import { useInterviewHistory } from "@/hooks/use-interview-history"
import { useProfile } from "@/hooks/use-profile"
import { practiceAreas } from "@/data/practice"

export function Overview() {
  const { profile } = useProfile()
  const { data: history = [], loading, error, reload } = useInterviewHistory()
  const completed = history.filter((item) => item.score !== null)
  const latest = completed[0]?.score ?? 0
  const baseline = completed.at(-1)?.score ?? latest
  const improvement = baseline ? Math.round((latest - baseline) * 100 / baseline) : 0
  const average = completed.length ? Math.round(completed.reduce((sum, interview) => sum + (interview.score ?? 0), 0) / completed.length) : null
  const minutes = completed.reduce((sum, interview) => sum + interview.duration, 0)
  return <>
    <PageHeading title={`Welcome back, ${profile.name.split(" ")[0]}`} description="Pick up where you left off or start a new practice session."
      action={<Button asChild><Link href="/dashboard/interview/new"><Plus size={18} /> Start new interview</Link></Button>} />
    {(error || loading) && <RequestState error={error} retry={reload} />}
    <div className="stat-grid">
      <StatCard label="Total interviews" value={String(completed.length)} icon={AudioLines} detail="Completed sessions" />
      <StatCard label="Average score" value={average === null ? "—" : `${average}/100`} icon={Target} detail="Across completed sessions" />
      <StatCard label="Practice hours" value={`${(minutes / 60).toFixed(1)} h`} icon={Clock} detail={`${minutes} minutes practiced`} />
      <StatCard label="Improvement" value={completed.length < 2 ? "—" : `${improvement > 0 ? "+" : ""}${improvement}%`} icon={TrendingUp} detail="Compared with first score" />
    </div>
    <div className="dashboard-grid">
      <Panel title="Performance trend" description="Overall score by practice session" action={<Button asChild variant="ghost" size="sm"><Link href="/dashboard/performance">Analytics <ArrowRight size={14} /></Link></Button>}>
        {completed.length ? <ScoreChart data={trendData(completed.slice(0, 8))} /> : <EmptyState title="Your progress starts here" detail="Complete an interview to see your first score." />}
      </Panel>
      <Panel title="Recommended practice"><div className="practice-list">{practiceAreas.map((area) => <Link key={area.title} href={`/dashboard/interview/new?type=${encodeURIComponent(area.type)}`}><span className="icon-tile"><Target size={15} /></span><span><strong>{area.title}</strong><small>{area.detail}</small></span><ArrowRight size={15} /></Link>)}</div></Panel>
    </div>
    <Panel title="Recent interviews" action={<Button asChild variant="ghost" size="sm"><Link href="/dashboard/history">View history <ArrowRight size={15} /></Link></Button>}>
      {history.length ? <InterviewTable items={history.slice(0, 4)} /> : <EmptyState title="No interviews yet" detail="Your sessions will appear here as you practice." />}
    </Panel>
    <Panel title="Quick actions"><div className="quick-actions">
      <Button asChild variant="secondary"><Link href="/dashboard/resume"><FileText size={17} /> Manage resume</Link></Button>
      <Button asChild variant="secondary"><Link href="/dashboard/interview/new?type=Behavioral"><AudioLines size={17} /> Practice behavioral</Link></Button>
      <Button asChild variant="secondary"><Link href="/dashboard/performance"><BarChart3 size={17} /> Review progress</Link></Button>
    </div></Panel>
  </>
}
