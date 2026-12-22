import Link from "next/link"
import { ArrowUpRight, Info, LoaderCircle, type LucideIcon } from "lucide-react"
import type { ReactNode } from "react"
import { Button } from "@/components/ui/primitives"
import { formatDate } from "@/lib/utils"
import type { InterviewRecord } from "@/types/intervue"

export function PageHeading({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return <header className="page-heading"><div><h1>{title}</h1><p>{description}</p></div>{action}</header>
}

export function Panel({ title, description, action, className = "", children }: {
  title?: string; description?: string; action?: ReactNode; className?: string; children: ReactNode
}) {
  return <section className={`panel ${className}`}>
    {(title || action) && <header className="panel-heading"><div>{title && <h2>{title}</h2>}{description && <p>{description}</p>}</div>{action}</header>}
    {children}
  </section>
}

export function Notice({ children }: { children: ReactNode }) {
  return <div className="notice"><Info size={16} /><span>{children}</span></div>
}

export function RequestState({ error, retry }: { error?: string; retry?: () => void }) {
  return <div className="notice" role={error ? "alert" : "status"}>
    {error ? <Info size={16} /> : <LoaderCircle size={16} className="animate-spin" />}
    <span>{error || "Loading…"}</span>
    {error && retry && <Button variant="ghost" size="sm" onClick={retry}>Try again</Button>}
  </div>
}

export function StatCard({ label, value, icon: Icon, detail }: { label: string; value: string; icon: LucideIcon; detail: string }) {
  return <article className="stat-card"><div><span>{label}</span><span className="icon-tile"><Icon size={17} /></span></div><strong>{value}</strong><small>{detail}</small></article>
}

export function InterviewTable({ items }: { items: InterviewRecord[] }) {
  return <div className="interview-table"><table>
    <thead><tr><th>Interview</th><th>Date</th><th>Duration</th><th>Score</th><th>Status</th><th><span className="sr-only">Action</span></th></tr></thead>
    <tbody>{items.map((item) => <tr key={item.id}>
      <td data-label="Interview"><strong>{item.role}</strong><small>{item.type}</small></td>
      <td data-label="Date">{formatDate(item.date)}</td><td data-label="Duration">{item.duration} min</td>
      <td data-label="Score"><strong>{item.score === null ? "—" : `${item.score}/100`}</strong></td>
      <td data-label="Status"><span className={`badge ${item.status === "Completed" ? "badge-success" : "badge-muted"}`}>{item.status}</span></td>
      <td><Button asChild variant="ghost" size="sm"><Link href={`/dashboard/interview/${item.status === "In progress" ? "session" : "report"}?id=${encodeURIComponent(item.id)}`}>
        {item.status === "In progress" ? "Resume" : item.status === "Report pending" ? "Generate report" : "Report"} <ArrowUpRight size={14} />
      </Link></Button></td>
    </tr>)}</tbody>
  </table></div>
}
