"use client"

import { useState } from "react"
import Link from "next/link"
import { motion, useReducedMotion } from "framer-motion"
import {
  ArrowDown, ArrowRight, AudioLines, BarChart3, BrainCircuit, Check, ChevronDown, Code2, FileText,
  Headphones, LayoutDashboard, Linkedin, ListChecks, Menu, Mic, Play, Plus, Sparkles,
  Target, TrendingUp, UploadCloud, Users, X,
} from "lucide-react"
import { Brand } from "@/components/brand"
import { VoiceOrb, Waveform } from "@/components/interview/voice-visual"
import { Button } from "@/components/ui/primitives"

const links = [
  { label: "Home", href: "/" },
  { label: "Features", href: "#features" },
  { label: "How it works", href: "#how-it-works" },
  { label: "Pricing", href: "#pricing" },
]
const benefits = [
  { title: "Practice with AI", icon: BrainCircuit },
  { title: "Resume-based questions", icon: FileText },
  { title: "AI-generated feedback", icon: Sparkles },
  { title: "Track your progress", icon: TrendingUp },
]
const features = [
  { title: "Resume-powered interviews", description: "Practice questions about the skills, projects, and experience you’ll bring to the role.", icon: FileText },
  { title: "AI voice interviewer", description: "Hear questions aloud and practice answering at your own pace with browser voice tools.", icon: Mic },
  { title: "Technical interviews", description: "Explain your approach to technical problems, design decisions, and trade-offs.", icon: Code2 },
  { title: "HR and behavioral interviews", description: "Build clear stories about how you work, solve problems, and collaborate.", icon: Users },
  { title: "Project-based questions", description: "Walk through a project from first decision to measurable outcome.", icon: ListChecks },
  { title: "Detailed performance reports", description: "Review your scorecard, answer feedback, and suggested areas to practice next.", icon: BarChart3 },
]
const steps = [
  { title: "Upload your resume", detail: "Add a PDF or Word document to try resume-based practice.", icon: UploadCloud },
  { title: "Customize your interview", detail: "Choose a role, interview type, and difficulty.", icon: Target },
  { title: "Practice with AI", detail: "Answer tailored questions aloud or with text.", icon: Headphones },
  { title: "Review your feedback", detail: "Read your report and choose what to practice next.", icon: TrendingUp },
]
const plans = [
  { name: "Free", price: 0, detail: "For getting started with mock interviews.", items: ["20 interviews per month", "10 resume analyses per month", "Performance reports"] },
  { name: "Pro", price: 12, detail: "For candidates preparing for an active job search.", items: ["Unlimited practice sessions", "Resume-based questions", "Detailed reports and analytics"] },
  { name: "Premium", price: 24, detail: "For in-depth, role-specific preparation.", items: ["Everything in Pro", "Extended interview sessions", "Advanced practice recommendations"] },
]
const faqs = [
  { q: "How does an IntervueAI mock interview work?", a: "Choose your role, interview type, and difficulty. Gemini generates questions one at a time, and the practice room can read them aloud when your browser supports speech synthesis. Afterward, review your AI-generated report." },
  { q: "Do I need to upload a resume?", a: "A resume is optional. You can start with any role and interview type, or upload a PDF or DOCX for questions based on your experience." },
  { q: "Can I practice without a microphone?", a: "Yes. Every question accepts a typed answer. Voice input depends on browser speech recognition support and microphone permission." },
  { q: "What happens to my resume and answers?", a: "IntervueAI stores your resume and sessions privately in your account. Resume text and submitted answers are sent to Gemini for analysis. If you use speech recognition, your browser may process audio through its speech service." },
  { q: "Do I need a subscription?", a: "You can practice with a free account. The paid plans shown here are illustrative." },
]

function LandingNav() {
  const [open, setOpen] = useState(false)
  return <header className="site-header">
    <div className="site-container site-nav">
      <Brand />
      <nav className="desktop-site-nav" aria-label="Main navigation">
        {links.map((link) => <Link key={link.label} href={link.href}>{link.label}</Link>)}
      </nav>
      <div className="desktop-site-actions">
        <Button asChild variant="ghost" size="sm"><Link href="/login">Sign in</Link></Button>
        <Button asChild size="sm"><Link href="/signup">Get started <ArrowRight size={15} /></Link></Button>
      </div>
      <Button variant="ghost" size="icon" className="mobile-site-menu" aria-label={open ? "Close menu" : "Open menu"} aria-controls="mobile-navigation" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X size={23} /> : <Menu size={23} />}</Button>
    </div>
    {open && <nav className="mobile-site-nav" id="mobile-navigation" aria-label="Mobile navigation">
      {links.map((link) => <Link key={link.label} href={link.href} onClick={() => setOpen(false)}>{link.label}</Link>)}
      <Link href="/login">Sign in</Link>
      <Button asChild><Link href="/signup">Get started <ArrowRight size={16} /></Link></Button>
    </nav>}
  </header>
}

function InterviewPreview() {
  return <div className="hero-preview" aria-hidden="true">
    <div className="preview-window">
      <div className="preview-top">
        <span className="preview-app"><span><AudioLines size={14} /></span> Interview room</span>
        <span className="preview-live"><i /> In session</span>
      </div>
      <div className="preview-body">
        <div className="preview-status"><span>Technical interview</span><span>12:48</span></div>
        <div className="preview-voice">
          <VoiceOrb /><strong>AI Interviewer</strong>
          <Waveform active />
        </div>
        <div className="preview-question">
          <span>QUESTION 03 / 08</span>
          <p>Tell me about a technical challenge you faced and how you solved it.</p>
        </div>
        <div className="preview-bottom"><span><Mic size={14} /></span><small>Microphone ready</small><i /></div>
      </div>
    </div>
    <div className="score-float"><span className="score-float-icon"><TrendingUp size={20} /></span><span><small>Practice score</small><strong>86<span> / 100</span></strong></span><span className="score-change">+8 pts</span></div>
  </div>
}

function DashboardPreview() {
  return <div className="dashboard-preview" aria-hidden="true">
    <div className="dash-preview-sidebar">
      <b><AudioLines size={16} /> IntervueAI</b>
      <span className="dash-preview-selected"><LayoutDashboard size={13} /> Overview</span>
      <span><FileText size={13} /> Resume</span>
      <span><Plus size={13} /> New Interview</span>
      <span><BarChart3 size={13} /> Performance</span>
    </div>
    <div className="dash-preview-main">
      <span>Overview</span><strong>Welcome back, Alex</strong>
      <div className="dash-preview-metrics">
        <div><small>Interviews</small><b>12</b></div>
        <div><small>Average score</small><b>82</b></div>
        <div><small>Improvement</small><b>+18%</b></div>
      </div>
      <div className="dash-preview-chart"><b>Performance trend</b><div>{[32, 43, 39, 58, 53, 72, 82, 93].map((value, i) => <span style={{ height: `${value}%` }} key={i} />)}</div></div>
    </div>
  </div>
}

export function Landing() {
  const reduceMotion = useReducedMotion()
  function share(network: "linkedin" | "x") {
    const url = encodeURIComponent(window.location.origin)
    const destination = network === "linkedin"
      ? `https://www.linkedin.com/sharing/share-offsite/?url=${url}`
      : `https://x.com/intent/post?url=${url}&text=${encodeURIComponent("Practice your next interview with IntervueAI")}`
    window.open(destination, "_blank", "noopener,noreferrer")
  }

  return <div className="marketing">
    <a className="skip-link" href="#main">Skip to content</a>
    <LandingNav />
    <main id="main">
      <section className="hero">
        <div className="site-container hero-inner">
          <motion.div className="hero-copy" initial={reduceMotion ? false : { y: 8 }} animate={{ y: 0 }} transition={{ duration: .4 }}>
            <span className="hero-kicker"><Sparkles size={14} /> AI-powered interview practice</span>
            <h1>Your next interview deserves your best <em>performance.</em></h1>
            <p>Practice realistic mock interviews tailored to your resume and target role. Get feedback, track your progress, and walk in with confidence.</p>
            <div className="hero-actions">
              <Button asChild size="lg"><Link href="/dashboard/interview/new">Start Practicing <ArrowRight size={18} /></Link></Button>
              <Button asChild variant="secondary" size="lg"><Link href="#features"><Play size={15} /> Explore Features</Link></Button>
            </div>
            <small className="hero-note"><Check size={14} /> Free to start <span>·</span> No payment required</small>
          </motion.div>
          <motion.div className="hero-art" initial={reduceMotion ? false : { y: 12 }} animate={{ y: 0 }} transition={{ duration: .5, delay: .07 }}><InterviewPreview /></motion.div>
        </div>
      </section>
      <div className="benefit-band"><div className="site-container benefit-inner">
        {benefits.map(({ title, icon: Icon }) => <div className="benefit" key={title}><Icon size={20} /><span>{title}</span></div>)}
      </div></div>
      <section id="features" className="site-section site-container">
        <div className="section-intro"><span className="eyebrow">Features</span><h2>Everything you need to interview better.</h2><p>Build confidence across the conversations that matter, from your first screening to the final round.</p></div>
        <div className="feature-grid">{features.map(({ icon: Icon, title, description }) => <article className="feature-card" key={title}><span className="icon-tile"><Icon size={22} /></span><h3>{title}</h3><p>{description}</p></article>)}</div>
      </section>
      <section id="how-it-works" className="site-section site-section-tinted">
        <div className="site-container">
          <div className="section-intro"><span className="eyebrow">How it works</span><h2>From preparation to practice.</h2><p>Set up a session in minutes and give yourself time to improve.</p></div>
          <div className="step-grid">{steps.map(({ icon: Icon, title, detail }) => <article className="step-card" key={title}><span className="icon-tile"><Icon size={22} /></span><h3>{title}</h3><p>{detail}</p></article>)}</div>
        </div>
      </section>
      <section className="site-section site-container dashboard-showcase">
        <div className="section-intro"><span className="eyebrow">Your practice dashboard</span><h2>See how far you’ve come.</h2><p>Revisit past interviews, compare your scores, and find the areas where focused practice will pay off.</p><Button asChild variant="secondary"><Link href="/dashboard">Explore the dashboard <ArrowRight size={17} /></Link></Button></div>
        <DashboardPreview />
      </section>
      <section id="pricing" className="site-section site-section-tinted">
        <div className="site-container">
          <div className="section-intro"><span className="eyebrow">Pricing</span><h2>Choose your practice plan.</h2><p>Start with a free account. Paid plans are illustrative.</p></div>
          <div className="plan-grid">{plans.map((plan) => <article className={plan.name === "Pro" ? "plan-card plan-featured" : "plan-card"} key={plan.name}>
            <h3>{plan.name}</h3><p>{plan.detail}</p><div className="plan-price">${plan.price}<small> / month</small></div>
            <Button asChild variant={plan.name === "Pro" ? "primary" : "secondary"}><Link href={`/signup?plan=${plan.name.toLowerCase()}`}>Choose {plan.name} <ArrowRight size={16} /></Link></Button>
            <ul>{plan.items.map((item) => <li key={item}><Check size={17} />{item}</li>)}</ul>
          </article>)}</div>
        </div>
      </section>
      <section id="faq" className="site-section site-container">
        <div className="section-intro"><span className="eyebrow">FAQ</span><h2>Frequently asked questions</h2></div>
        <div className="faq-list">{faqs.map(({ q, a }) => <details key={q}><summary>{q}<ChevronDown size={19} /></summary><p>{a}</p></details>)}</div>
      </section>
      <section className="site-container final-cta"><div><h2>Give your next interview a practice run.</h2><p>Choose a role and start with a question.</p></div><Button asChild size="lg"><Link href="/dashboard/interview/new">Start Practicing <ArrowRight size={18} /></Link></Button></section>
    </main>
    <footer className="site-footer"><div className="site-container footer-inner">
      <div><Brand /><p>Interview preparation for your next move.</p></div>
      <nav aria-label="Footer navigation"><Link href="#features">Features</Link><Link href="#pricing">Pricing</Link><Link href="#faq">FAQ</Link><Link href="/dashboard">Dashboard</Link></nav>
      <div className="footer-social"><button className="icon-button" aria-label="Share IntervueAI on LinkedIn" onClick={() => share("linkedin")}><Linkedin size={18} /></button><button className="icon-button" aria-label="Share IntervueAI on X" onClick={() => share("x")}><X size={18} /></button><a className="icon-button back-to-top" aria-label="Back to top" href="#main"><ArrowDown size={18} /></a></div>
    </div></footer>
  </div>
}
