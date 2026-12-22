"use client"

import Link from "next/link"
import { useState } from "react"
import { Plus, Search } from "lucide-react"
import { Button, EmptyState, Field } from "@/components/ui/primitives"
import { InterviewTable, PageHeading, Panel, RequestState } from "@/components/dashboard/shared"
import { useInterviewHistory } from "@/hooks/use-interview-history"
import { interviewTypes } from "@/types/intervue"

export function History() {
  const { data: items = [], error, loading, reload } = useInterviewHistory()
  const [query, setQuery] = useState("")
  const [type, setType] = useState("")
  const [period, setPeriod] = useState("all")
  const [sort, setSort] = useState("recent")
  function reset() { setQuery(""); setType(""); setPeriod("all"); setSort("recent") }

  const results = items.filter((item) => {
    const matchesQuery = `${item.role} ${item.type} ${item.status}`.toLowerCase().includes(query.trim().toLowerCase())
    const matchesType = !type || item.type === type
    const matchesDate = period === "all" || Date.now() - Date.parse(item.date) <= Number(period) * 86_400_000
    return matchesQuery && matchesType && matchesDate
  })
  if (sort !== "recent") results.sort((a, b) => {
    if (a.score === null) return b.score === null ? 0 : 1
    if (b.score === null) return -1
    return sort === "high" ? b.score - a.score : a.score - b.score
  })
  return <>
    <PageHeading title="Interview history" description="Find previous practice sessions and revisit your reports."
      action={<Button asChild><Link href="/dashboard/interview/new"><Plus size={17} /> New interview</Link></Button>} />
    <Panel>
      <div className="filters">
        <Field label="Search interviews" htmlFor="history-search"><div className="input-with-icon"><Search size={16} /><input id="history-search" className="input" type="search" placeholder="Search roles or types" value={query} onChange={(event) => setQuery(event.target.value)} /></div></Field>
        <Field label="Interview type" htmlFor="history-type"><select id="history-type" className="input" value={type} onChange={(event) => setType(event.target.value)}><option value="">All types</option>{interviewTypes.map((item) => <option key={item}>{item}</option>)}</select></Field>
        <Field label="Date" htmlFor="history-date"><select id="history-date" className="input" value={period} onChange={(event) => setPeriod(event.target.value)}><option value="all">Any date</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option></select></Field>
        <Field label="Sort by" htmlFor="history-sort"><select id="history-sort" className="input" value={sort} onChange={(event) => setSort(event.target.value)}><option value="recent">Most recent</option><option value="high">Highest score</option><option value="low">Lowest score</option></select></Field>
      </div>
      <p className="results-count" aria-live="polite">{results.length} {results.length === 1 ? "interview" : "interviews"}</p>
      {error || loading ? <RequestState error={error} retry={reload} /> : results.length ? <InterviewTable items={results} />
        : items.length ? <EmptyState title="No matching interviews" detail="Try a different search or clear your filters."><Button variant="secondary" onClick={reset}>Clear filters</Button></EmptyState>
        : <EmptyState title="No interviews yet" detail="Start a practice session to build your history." />}
    </Panel>
  </>
}
