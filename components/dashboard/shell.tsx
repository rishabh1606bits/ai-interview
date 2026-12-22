"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useState, type ReactNode } from "react"
import { AudioLines, BarChart3, FileText, History, House, LayoutDashboard, Menu, Settings, Sparkles } from "lucide-react"
import { Brand } from "@/components/brand"
import { Button, Modal } from "@/components/ui/primitives"
import { useProfile } from "@/hooks/use-profile"
import { cn, initials } from "@/lib/utils"

const navigation = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/resume", label: "Resume", icon: FileText },
  { href: "/dashboard/interview/new", label: "New Interview", icon: AudioLines },
  { href: "/dashboard/history", label: "Interview History", icon: History },
  { href: "/dashboard/performance", label: "Performance", icon: BarChart3 },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
]

export function DashboardShell({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const { profile } = useProfile()
  const [menuOpen, setMenuOpen] = useState(false)
  const active = pathname.includes("/interview/session") ? navigation[2] :
    pathname.includes("/interview/report") ? navigation[3] :
    navigation.find((item) => item.href === pathname) ?? navigation[0]
  const routeLabel = pathname.includes("/interview/session") ? "Interview room" :
    pathname.includes("/interview/report") ? "Interview report" : active.label

  useEffect(() => {
    const system = window.matchMedia("(prefers-color-scheme: light)")
    function applyTheme() {
      document.documentElement.dataset.theme = profile.theme === "System" ? (system.matches ? "light" : "dark") : profile.theme.toLowerCase()
    }
    applyTheme()
    system.addEventListener("change", applyTheme)
    return () => {
      system.removeEventListener("change", applyTheme)
      delete document.documentElement.dataset.theme
    }
  }, [profile.theme])

  function navItems() {
    return <nav aria-label="Dashboard navigation" className="dashboard-nav">
      {navigation.map(({ href, label, icon: Icon }) => <Link key={href} href={href} onClick={() => setMenuOpen(false)}
        aria-current={active.href === href ? "page" : undefined}
        className={cn("dashboard-nav-link", active.href === href && "dashboard-nav-active")}><Icon size={18} />{label}</Link>)}
    </nav>
  }
  return <div className="dashboard-layout">
    <a className="skip-link" href="#dashboard-main">Skip to content</a>
    <aside className="dashboard-sidebar">
      <Brand href="/dashboard" />
      {navItems()}
      <div className="sidebar-bottom"><div className="sidebar-demo"><Sparkles size={16} /><span>Practice workspace</span></div><Link className="dashboard-nav-link" href="/"><House size={17} /> Back to website</Link></div>
    </aside>
    <div className="dashboard-workspace">
      <header className="dashboard-topbar">
        <div className="dashboard-breadcrumb">
          <Button variant="ghost" size="icon" className="dashboard-mobile-menu" onClick={() => setMenuOpen(true)} aria-label="Open dashboard navigation"><Menu size={22} /></Button>
          <span>Workspace</span><i>/</i><strong>{routeLabel}</strong>
        </div>
        <Link href="/dashboard/settings" className="topbar-profile"><span className="avatar">{profile.photo ? <span className="avatar-photo" style={{ backgroundImage: `url(${profile.photo})` }} /> : initials(profile.name)}</span><span>{profile.name}</span></Link>
      </header>
      <main id="dashboard-main" className="dashboard-content">{children}</main>
    </div>
    <Modal open={menuOpen} onOpenChange={setMenuOpen} title="Navigation" description="IntervueAI practice workspace">
      {navItems()}
      <Link className="dashboard-nav-link" href="/" onClick={() => setMenuOpen(false)}><House size={17} /> Back to website</Link>
    </Modal>
  </div>
}
