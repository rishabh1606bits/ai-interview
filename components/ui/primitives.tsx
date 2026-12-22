"use client"

import * as Dialog from "@radix-ui/react-dialog"
import * as Tabs from "@radix-ui/react-tabs"
import { Slot } from "@radix-ui/react-slot"
import { Check, CircleAlert, Inbox, X } from "lucide-react"
import { createContext, useContext, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react"
import { cn } from "@/lib/utils"

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  asChild?: boolean
  variant?: "primary" | "secondary" | "ghost" | "danger"
  size?: "sm" | "md" | "lg" | "icon"
}

export function Button({ asChild, variant = "primary", size = "md", className, ...props }: ButtonProps) {
  const Component = asChild ? Slot : "button"
  return <Component className={cn("button", `button-${variant}`, `button-${size}`, className)} {...props} />
}

export function Modal({ open, onOpenChange, title, description, children }: {
  open: boolean; onOpenChange: (open: boolean) => void; title: string; description: string; children: ReactNode
}) {
  return <Dialog.Root open={open} onOpenChange={onOpenChange}>
    <Dialog.Portal>
      <Dialog.Overlay className="dialog-overlay" />
      <Dialog.Content className="dialog-content">
        <Dialog.Title>{title}</Dialog.Title>
        <Dialog.Description>{description}</Dialog.Description>
        <Dialog.Close className="icon-button dialog-close" aria-label="Close"><X size={18} /></Dialog.Close>
        <div className="dialog-body">{children}</div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
}

export function TabSet({ tabs, initial }: { tabs: { label: string; value: string; content: ReactNode }[]; initial: string }) {
  return <Tabs.Root defaultValue={initial}>
    <Tabs.List className="tabs-list" aria-label="Report sections">
      {tabs.map((tab) => <Tabs.Trigger className="tab-trigger" key={tab.value} value={tab.value}>{tab.label}</Tabs.Trigger>)}
    </Tabs.List>
    {tabs.map((tab) => <Tabs.Content className="tab-content" key={tab.value} value={tab.value}>{tab.content}</Tabs.Content>)}
  </Tabs.Root>
}

export function Field({ label, htmlFor, error, hint, children }: {
  label: string; htmlFor: string; error?: string; hint?: string; children: ReactNode
}) {
  return <div className="field">
    <label htmlFor={htmlFor}>{label}</label>
    {children}
    {error ? <p className="field-error" id={`${htmlFor}-error`} role="alert">{error}</p> : hint && <p className="field-hint">{hint}</p>}
  </div>
}

export function Toggle({ label, detail, checked, onChange }: {
  label: string; detail?: string; checked: boolean; onChange: (value: boolean) => void;
}) {
  return <label className="toggle-row">
    <span><strong>{label}</strong>{detail && <small>{detail}</small>}</span>
    <input className="sr-only toggle-input" type="checkbox" role="switch" checked={checked} onChange={(event) => onChange(event.target.checked)} />
    <span className="toggle-track" aria-hidden="true"><span /></span>
  </label>
}

export function EmptyState({ title, detail, children }: { title: string; detail: string; children?: ReactNode }) {
  return <div className="empty-state"><span className="icon-tile"><Inbox size={22} /></span><h3>{title}</h3><p>{detail}</p>{children}</div>
}

type Toast = { id: number; detail: string; error: boolean }
const ToastContext = createContext<(detail: string, error?: boolean) => void>(() => undefined)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const nextId = useRef(0)
  function notify(detail: string, error = false) {
    const id = nextId.current++
    setToasts((items) => [...items.slice(-2), { id, detail, error }])
    window.setTimeout(() => dismiss(id), 4400)
  }
  function dismiss(id: number) {
    setToasts((items) => items.filter((item) => item.id !== id))
  }
  return <ToastContext.Provider value={notify}>
    {children}
    <div className="toast-region" aria-live="polite">
      {toasts.map((toast) => <div className="toast" key={toast.id}>
        {toast.error ? <CircleAlert size={18} className="text-danger" /> : <Check size={18} className="text-success" />}
        <span>{toast.detail}</span>
        <button className="icon-button" aria-label="Dismiss notification" onClick={() => dismiss(toast.id)}><X size={16} /></button>
      </div>)}
    </div>
  </ToastContext.Provider>
}

export const useToast = () => useContext(ToastContext)
