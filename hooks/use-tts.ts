'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { toast } from 'sonner'

export interface TtsSettings {
  rate: number
  pitch: number
  voiceURI: string
}

const DEFAULT_SETTINGS: TtsSettings = {
  rate: 1.0,
  pitch: 1.0,
  voiceURI: '',
}

const SETTINGS_KEY = 'shizuka-tts-settings'

export function useTts() {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  const [settings, setSettings] = useState<TtsSettings>(DEFAULT_SETTINGS)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [activePhrase, setActivePhrase] = useState<string | null>(null)
  const synthRef = useRef<SpeechSynthesis | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  const stopAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.onended = null
      audioRef.current.onerror = null
      audioRef.current.pause()
      audioRef.current.currentTime = 0
      audioRef.current = null
    }
  }, [])

  // Load voices & saved settings
  useEffect(() => {
    if (typeof window === 'undefined') return

    if ('speechSynthesis' in window) {
      synthRef.current = window.speechSynthesis

      const loadVoices = () => {
        const allVoices = synthRef.current?.getVoices?.() ?? []
        const spanishVoices = allVoices.filter((v: SpeechSynthesisVoice) =>
          v.lang?.startsWith?.('es')
        )
        setVoices(spanishVoices.length > 0 ? spanishVoices : allVoices)
      }

      loadVoices()
      synthRef.current?.addEventListener?.('voiceschanged', loadVoices)

      try {
        const saved = localStorage.getItem(SETTINGS_KEY)
        if (saved) {
          const parsed = JSON.parse(saved)
          setSettings({ ...DEFAULT_SETTINGS, ...(parsed ?? {}) })
        }
      } catch {
        /* ignore */
      }

      return () => {
        synthRef.current?.removeEventListener?.('voiceschanged', loadVoices)
        stopAudio()
      }
    }

    try {
      const saved = localStorage.getItem(SETTINGS_KEY)
      if (saved) {
        const parsed = JSON.parse(saved)
        setSettings({ ...DEFAULT_SETTINGS, ...(parsed ?? {}) })
      }
    } catch {
      /* ignore */
    }

    return () => {
      stopAudio()
    }
  }, [stopAudio])

  // Persist settings
  const updateSettings = useCallback((partial: Partial<TtsSettings>) => {
    setSettings((prev: TtsSettings) => {
      const next = { ...(prev ?? DEFAULT_SETTINGS), ...partial }
      try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(next))
      } catch {
        /* ignore */
      }
      return next
    })
  }, [])

  // Fallback MP3 playback via /api/tts (works in Android WebView / Median.co)
  const speakWithAudio = useCallback(
    (text: string, phraseId: string) => {
      if (typeof window === 'undefined') return
      stopAudio()

      const trimmed = text.trim()
      if (!trimmed) return

      const url = `/api/tts?text=${encodeURIComponent(trimmed)}&lang=es`
      const audio = new Audio(url)
      audio.playbackRate = Math.min(2, Math.max(0.5, settings?.rate ?? 1.0))
      audioRef.current = audio

      setIsSpeaking(true)
      setActivePhrase(phraseId)

      audio.onended = () => {
        setIsSpeaking(false)
        setActivePhrase(null)
        audioRef.current = null
      }

      audio.onerror = () => {
        setIsSpeaking(false)
        setActivePhrase(null)
        audioRef.current = null
        toast.error('No se pudo reproducir el audio. Verifica tu conexión.')
      }

      audio.play().catch(() => {
        setIsSpeaking(false)
        setActivePhrase(null)
        audioRef.current = null
        toast.error('No se pudo reproducir el audio. Verifica tu conexión.')
      })
    },
    [settings?.rate, stopAudio]
  )

  // Speak
  const speak = useCallback(
    (text: string, phraseId: string) => {
      if (typeof window === 'undefined') return
      const trimmed = text.trim()
      if (!trimmed) return

      stopAudio()

      if (!('speechSynthesis' in window) || !synthRef.current) {
        speakWithAudio(trimmed, phraseId)
        return
      }

      synthRef.current.cancel()

      const utterance = new SpeechSynthesisUtterance(trimmed)
      utterance.rate = settings?.rate ?? 1.0
      utterance.pitch = settings?.pitch ?? 1.0

      const selectedVoice = voices?.find?.(
        (v: SpeechSynthesisVoice) => v.voiceURI === settings?.voiceURI
      )
      if (selectedVoice) {
        utterance.voice = selectedVoice
        utterance.lang = selectedVoice.lang
      } else if ((voices?.length ?? 0) > 0) {
        utterance.voice = voices[0]
        utterance.lang = voices[0].lang || 'es-ES'
      } else {
        utterance.lang = 'es-ES'
      }

      utterance.onstart = () => {
        setIsSpeaking(true)
        setActivePhrase(phraseId)
      }
      utterance.onend = () => {
        setIsSpeaking(false)
        setActivePhrase(null)
      }
      utterance.onerror = (event: SpeechSynthesisErrorEvent) => {
        if (event?.error === 'interrupted' || event?.error === 'canceled') {
          setIsSpeaking(false)
          setActivePhrase(null)
          return
        }
        // Fallback to server audio if Web Speech fails in WebView
        speakWithAudio(trimmed, phraseId)
      }

      synthRef.current.speak(utterance)
    },
    [settings, voices, speakWithAudio, stopAudio]
  )

  // Stop
  const stop = useCallback(() => {
    if (typeof window === 'undefined') return
    synthRef.current?.cancel?.()
    stopAudio()
    setIsSpeaking(false)
    setActivePhrase(null)
  }, [stopAudio])

  return {
    voices,
    settings,
    updateSettings,
    speak,
    stop,
    isSpeaking,
    activePhrase,
  }
}
