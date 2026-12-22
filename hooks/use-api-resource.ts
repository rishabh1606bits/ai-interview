"use client"

import { useCallback, useEffect, useState } from "react"
import { messageOf, requestApi } from "@/lib/client-api"

export function useApiResource<T>(url: string) {
  const [state, setState] = useState<{ url: string; data?: T; error?: string }>({ url })
  const [revision, setRevision] = useState(0)
  const reload = useCallback(() => setRevision((value) => value + 1), [])
  useEffect(() => {
    const controller = new AbortController()
    requestApi<T>(url, { signal: controller.signal }).then((data) => {
      if (!controller.signal.aborted) setState({ url, data })
    }).catch((error) => {
      if (!controller.signal.aborted) setState({ url, error: messageOf(error) })
    })
    return () => controller.abort()
  }, [url, revision])
  const current = state.url === url ? state : { url }
  return { data: current.data, error: current.error, loading: current.data === undefined && !current.error, reload }
}
