"use client"

import type { InterviewRecord } from "@/types/intervue"
import { useApiResource } from "@/hooks/use-api-resource"

export function useInterviewHistory() {
  return useApiResource<InterviewRecord[]>("/api/interviews")
}
