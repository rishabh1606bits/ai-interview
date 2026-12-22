import type { Scores } from "@/types/intervue"

const dimensions = [
  { key: "communication", metric: "Communication", short: "Communication" },
  { key: "technical", metric: "Technical knowledge", short: "Technical" },
  { key: "problemSolving", metric: "Problem-solving", short: "Problem-solving" },
  { key: "confidence", metric: "Confidence", short: "Confidence" },
  { key: "relevance", metric: "Answer relevance", short: "Relevance" },
] as const

export function scoreDimensions(scores: Scores[]) {
  if (!scores.length) return []
  return dimensions.map(({ key, metric, short }) => ({
    metric, short, score: Math.round(scores.reduce((sum, item) => sum + item[key], 0) / scores.length),
  }))
}
