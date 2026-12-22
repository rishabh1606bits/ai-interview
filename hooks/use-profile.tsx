"use client"

import { createContext, useContext, useState, type ReactNode } from "react"
import type { Profile } from "@/types/intervue"

const ProfileContext = createContext<{ profile: Profile; setProfile: (profile: Profile) => void } | null>(null)

export function ProfileProvider({ initial, children }: { initial: Profile; children: ReactNode }) {
  const [profile, setProfile] = useState(initial)
  return <ProfileContext.Provider value={{ profile, setProfile }}>{children}</ProfileContext.Provider>
}

export function useProfile() {
  const context = useContext(ProfileContext)
  if (!context) throw new Error("ProfileProvider is required.")
  return context
}
