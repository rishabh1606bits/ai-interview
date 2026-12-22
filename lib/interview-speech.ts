const interviewSpeechRate = 1.5
export const answerPauseMs = 3500

export function createInterviewUtterance(text: string) {
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = "en-US"
  utterance.rate = interviewSpeechRate
  return utterance
}

export function announceInterviewStart() {
  if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) return
  // Start playback inside the Start Interview gesture for browsers with autoplay restrictions.
  try { window.speechSynthesis.speak(createInterviewUtterance("Preparing your interview.")) }
  catch { /* The session can still present the question on screen. */ }
}
