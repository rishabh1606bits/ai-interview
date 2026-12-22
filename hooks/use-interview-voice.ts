"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { answerPauseMs, createInterviewUtterance } from "@/lib/interview-speech"

type SpeechResult = { isFinal: boolean; 0: { transcript: string } }
type SpeechResultEvent = { results: ArrayLike<SpeechResult> }
type BrowserRecognition = {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((event: SpeechResultEvent) => void) | null
  onstart: (() => void) | null
  onspeechstart: (() => void) | null
  onspeechend: (() => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}
type RecognitionWindow = Window & {
  SpeechRecognition?: new () => BrowserRecognition
  webkitSpeechRecognition?: new () => BrowserRecognition
}
type RecordingOptions = {
  onTranscript: (text: string) => void
  onComplete?: (text: string) => void
  onFailure?: () => void
}

function getRecognition() {
  const browser = window as RecognitionWindow
  return browser.SpeechRecognition ?? browser.webkitSpeechRecognition
}

function hasSpeech() {
  return "speechSynthesis" in window && "SpeechSynthesisUtterance" in window
}

export function useInterviewVoice() {
  const [support, setSupport] = useState({ speech: false, microphone: false, checked: false })
  const [speaking, setSpeaking] = useState(false)
  const [listening, setListening] = useState(false)
  const [starting, setStarting] = useState(false)
  const [interim, setInterim] = useState("")
  const [error, setError] = useState("")
  const playback = useRef<{ cancel: () => void } | null>(null)
  const recording = useRef<{ stop: (discard: boolean) => void } | null>(null)

  const stopPlayback = useCallback(() => playback.current?.cancel(), [])
  const stopRecording = useCallback((discard = false) => recording.current?.stop(discard), [])

  useEffect(() => {
    setSupport({ speech: hasSpeech(), microphone: !!getRecognition() && window.isSecureContext, checked: true })
    return () => {
      stopPlayback()
      stopRecording(true)
    }
  }, [stopPlayback, stopRecording])

  const play = useCallback((text: string, onEnd?: () => void, onFailure?: () => void) => {
    if (!hasSpeech() || recording.current) return
    stopPlayback()
    window.speechSynthesis.cancel()
    setError("")
    const utterance = createInterviewUtterance(text)
    function clear() {
      window.clearTimeout(startTimer)
      playback.current = null
      setSpeaking(false)
    }
    function failed() {
      if (playback.current !== run) return
      clear()
      window.speechSynthesis.cancel()
      setError("Question playback is unavailable. Try Play question or read it on screen.")
      onFailure?.()
    }
    const run = { cancel() {
      clear()
      window.speechSynthesis.cancel()
    } }
    const startTimer = window.setTimeout(failed, 5000)
    playback.current = run
    setSpeaking(true)
    utterance.onstart = () => window.clearTimeout(startTimer)
    utterance.onend = () => {
      if (playback.current !== run) return
      clear()
      onEnd?.()
    }
    utterance.onerror = failed
    try { window.speechSynthesis.speak(utterance) }
    catch { failed() }
  }, [stopPlayback])

  const startRecording = useCallback(({ onTranscript, onComplete, onFailure }: RecordingOptions) => {
    const Recognition = getRecognition()
    if (!Recognition || !window.isSecureContext || recording.current) return
    stopPlayback()
    setError("")
    setInterim("")
    const instance = new Recognition()
    let finalText = ""
    let partialText = ""
    let idleRestarts = 0
    let started = false
    let stopping = false
    let silenceTimer: number | undefined
    let finishTimer: number | undefined

    function clear() {
      window.clearTimeout(silenceTimer)
      window.clearTimeout(finishTimer)
      recording.current = null
      setListening(false)
      setStarting(false)
      setInterim("")
    }
    function fail(message: string) {
      clear()
      setError(message)
      onFailure?.()
    }
    function begin() {
      started = false
      setStarting(true)
      try { instance.start() }
      catch { fail("The microphone couldn’t start. Try again or type your answer.") }
    }
    function finish() {
      const text = [finalText, partialText].filter(Boolean).join(" ")
      if (!text && !stopping) {
        return fail(onComplete ? "No speech was detected. Resume voice or type your answer." : "No speech was detected. Try again or type your answer.")
      }
      clear()
      if (!text) return
      if (onComplete) onComplete(text)
      else if (text !== finalText) onTranscript(text)
    }
    const run = { stop(discard: boolean) {
      window.clearTimeout(silenceTimer)
      if (discard || !started) {
        clear()
        instance.abort()
      } else if (!stopping) {
        stopping = true
        finishTimer = window.setTimeout(() => {
          finish()
          instance.abort()
        }, 2500)
        try { instance.stop() }
        catch { finish() }
      }
    } }
    function schedulePause() {
      window.clearTimeout(silenceTimer)
      if (onComplete && !stopping && (finalText || partialText)) {
        silenceTimer = window.setTimeout(() => run.stop(false), answerPauseMs)
      }
    }

    recording.current = run
    instance.lang = "en-US"
    instance.continuous = true
    instance.interimResults = true
    instance.onstart = () => {
      if (recording.current !== run) return
      started = true
      setStarting(false)
      setListening(true)
    }
    instance.onspeechstart = () => window.clearTimeout(silenceTimer)
    instance.onspeechend = schedulePause
    instance.onresult = ({ results }) => {
      if (recording.current !== run) return
      const final: string[] = []
      const partial: string[] = []
      for (const result of Array.from(results)) {
        const text = result[0].transcript.trim()
        if (text) (result.isFinal ? final : partial).push(text)
      }
      const nextFinal = final.join(" ")
      if (nextFinal !== finalText) onTranscript(nextFinal)
      finalText = nextFinal
      partialText = partial.join(" ")
      setInterim(partialText)
      schedulePause()
    }
    instance.onerror = ({ error: reason }) => {
      if (recording.current !== run) return
      // Continuous recognition can disconnect while the candidate is thinking.
      // onend handles one quiet restart or preserves anything already captured.
      if (reason === "no-speech") return
      const permission = reason === "not-allowed" || reason === "service-not-allowed"
      fail(permission ? "Microphone access is blocked. Allow it in your browser and resume voice, or type your answer."
        : "Speech recognition stopped. Resume voice or type your answer.")
    }
    instance.onend = () => {
      if (recording.current !== run) return
      window.clearTimeout(silenceTimer)
      if (onComplete && !stopping && !finalText && !partialText && idleRestarts === 0) {
        idleRestarts++
        setListening(false)
        begin()
        return
      }
      finish()
    }
    begin()
  }, [stopPlayback])

  return { support, speaking, listening, starting, interim, error, play, stopPlayback, startRecording, stopRecording }
}
