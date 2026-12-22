export async function requestApi<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, { cache: "no-store", ...options })
  const result = await response.json().catch(() => null)
  if (!response.ok) throw new Error(result?.error ?? "The request could not be completed. Please try again.")
  return result as T
}

export function sendApi<T>(url: string, body: unknown, method = "POST") {
  return requestApi<T>(url, {
    method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  })
}

export function messageOf(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong. Please try again."
}
