"use client"

import type React from "react"
import { useState, useRef, useCallback, useEffect } from "react"
import type { CandleData } from "../types/chart.types.ts"

type AlertType = "bullish" | "bearish" | "bullish_3wave" | "bearish_3wave" | "predictive_setup" | null

interface UseAudioAlertsReturn {
  isEnabled: boolean
  setIsEnabled: (enabled: boolean) => void
  volume: number
  setVolume: (volume: number) => void
  lastAlertTime: number | null
  alertType: AlertType | null
  checkForAlerts: (signals: any[], latestCandle: CandleData | null) => void
}

export const useAudioAlerts = (): UseAudioAlertsReturn => {
  const [isEnabled, setIsEnabled] = useState<boolean>(true)
  const [volume, setVolume] = useState<number>(100)
  const [lastAlertTime, setLastAlertTime] = useState<number | null>(null)
  const [alertType, setAlertType] = useState<AlertType>(null)

  // Audio refs for different alert sounds
  const bullishAlertRef = useRef<HTMLAudioElement | null>(null)
  const bearishAlertRef = useRef<HTMLAudioElement | null>(null)
  const threeWaveBullishRef = useRef<HTMLAudioElement | null>(null)
  const threeWaveBearishRef = useRef<HTMLAudioElement | null>(null)
  const predictiveSetupRef = useRef<HTMLAudioElement | null>(null)

  // Track processed signals to avoid duplicate alerts
  const processedSignalsRef = useRef<Set<string>>(new Set())

  // Create a unique key for each signal to track if it's been processed
  const createSignalKey = useCallback((signal: any): string => {
    if (signal.stage && signal.confidence) {
      // Predictive signal
      return `predictive-${signal.type}-${signal.time}-${signal.stage}`
    } else if (signal.type && signal.type.includes("_reversal")) {
      return `3w-${signal.type}-${signal.time}`
    } else if (signal.direction && signal.type) {
      return `${signal.direction}-${signal.type}-${signal.time}`
    }
    return `signal-${signal.time}-${Math.random()}`
  }, [])

  // Initialize audio elements
  useEffect(() => {
    const initializeAudio = () => {
      try {
        // Create audio elements with fallback sounds
        const createAudioWithFallback = (primarySrc: string, fallbackSrc?: string) => {
          const audio = new Audio()

          // Try primary source first
          audio.src = primarySrc

          // If primary fails, use fallback or system beep
          audio.onerror = () => {
            console.warn(`Could not load ${primarySrc}, using fallback`)
            if (fallbackSrc) {
              audio.src = fallbackSrc
            } else {
              // System beep as last resort
              audio.src =
                "data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBhxQo97tuHQPCRRAleTxu3s0DxBKk9/sv3k9GRVQjdXmvHpCIBdVicverHZIJhlVgsTeqXJPKhtTfrzfpW9WMRxQebb3qHZeNBxRfLrjrHlmOh5QfrjfsIBtQCFRgbnZsIVzRCJQhLrXrIV5RiRPhrfOrIZ+SCVNiLnJqoaBSCZNjLvFqIWESShMkr3ApYaGSymMRJa+vqOHh0wpjkmYv7qhiIdNKo9LnMCzno2ITiqPTJ/BsJuRiU8qj02kw6yXkYtRKY5PqMerniIdNKo9LnMcAVixeXmh0YkIrLEVjcoF8YzMQBwksSX2riWQT//+a0//6t3gkAQo1h8vx0YxH/wICPu25bCMRFUyU/KGERQMpW6jz2I9UAAAQSqmBSywYLGC7/9mSVwAFFlSzi1kwECJaw//fiV0ADiJbtoJTJgkWR5r/7qNuBBUxcLLSeVkEAQhBhub/2o5LA02U3K5mKQAKMnW//+CdTwAmb5nEcToHBhhntv/73JpFCD2Lz9+WXAERJmG4//beokAHKHfA975rEwIaSKL//9iYMQAHFmGw/+7WmjgILX3H+LBgEAISPYz//9maMwAQK3PA+bRsFQIaVJm1YxsAEVspjP//05gqAAYMV6f/89SdMQAHF1eh//PSmTgABRleoOaUNwAFEUBp///Kkx4ELkuwxngsABk2WI3//82TIQALIFmT89eJJwASMmaR//nQkygAEi1kkPDTiC0AEjVqke/PhzEAEzVvkvDMgzMAFDNzk/DMgDQAFTJ4lfDKfDYAFjB8l/DJezkAFi6CmfHGdzsAGCyHm/DHcz0AGiqMnfHEbz4AGimRn/HDakAAGieWofLBZUIAGiWaovLAYkMAGiOdo/K+XUQAGB2grfS4UkYAFxumtvW3TUcAFhmpuPa1RUkAFResuve0PUoAFRKxvfizOEoAFxS1vfiuOE0AGRe5vfi3Mk0AFxW9vPm1L04AGBfAvPmvL1AAGRjDvPmrK1EAGhnGuvmuKFEAGhzJuPmqI1MAGiDMtPioHlQAGSPOsfeeFVYAFyfRq/icElcAFTDSquiaC1kAFULVpOeaBFoAFmbXoOeVAlwAF3rZmOaLAGAAFJDcj+Z7AGQAFKXfh+Z4AHAAFsfgeeRvB3QAFZnJAGAAFcnkeeRtA3QAFuTmeuRqAnQAF+/oeuNnAHAAF43peONmAHAAF1bp2uNkAHQAFo/r3uRiAHQAFTXs4uRhAHQAFrvt5eNfAHAAFdnu6eJdAG8AFVLv7eJcAG8AEvLw8OFbAG8AEv7x8+BaAG4AEWry8+BZAG4AELvz+uBYAGwAEdfQ0f3qUABsABL41tH96U8AbAATMNbS/elOAGsAEhDX0/3oTQBrABCR2NX851EAagAQBdnV/edQAGoAETba1P3mTgBpABBl29X95U0AaQAP09zW/eVLAGgADZzd2PzkSgBoAAxv3tn840kAZwAMWd/a/ONIAGcADEff2/ziRwBmAAvl4Nz84UYAZgAKpeHe++FEAGUACvLi3/vgQwBlAAqE4+D74EEAZAAJluTi+99AAGQACafi4/vePwBjAAe84+T73j4AYwAGQOTl+9w9AGIABdTl5vvcPABiAAR25uf72zoAYQADSObp+9s5AGEAAqfn6fvaN"
            }
          }

          return audio
        }

        // Initialize different alert sounds
        bullishAlertRef.current = createAudioWithFallback("/alert-bullish.mp3", "/alert.mp3")
        bearishAlertRef.current = createAudioWithFallback("/alert-bearish.mp3", "/alert.mp3")
        threeWaveBullishRef.current = createAudioWithFallback("/alert-3w-bullish.mp3", "/alert.mp3")
        threeWaveBearishRef.current = createAudioWithFallback("/alert-3w-bearish.mp3", "/alert.mp3")
        predictiveSetupRef.current = createAudioWithFallback("/alert-predictive.mp3", "/alert.mp3")
      } catch (error) {
        console.error("❌ Failed to initialize audio elements:", error)
      }
    }

    initializeAudio()
  }, [])

  // Helper function to play alert with proper error handling
  const playAlert = useCallback(
    async (audioRef: React.RefObject<HTMLAudioElement | null>, alertName: string) => {
      try {
        if (audioRef.current) {
          audioRef.current.volume = volume / 100

          // Reset audio to beginning
          audioRef.current.currentTime = 0

          const playPromise = audioRef.current.play()

          if (playPromise !== undefined) {
            await playPromise
          }
        }
      } catch (error) {
        console.error(`❌ Failed to play ${alertName} alert:`, error)

        // Try to play a simple beep as fallback
        try {
          const context = new (window.AudioContext || (window as any).webkitAudioContext)()
          const oscillator = context.createOscillator()
          const gainNode = context.createGain()

          oscillator.connect(gainNode)
          gainNode.connect(context.destination)

          oscillator.frequency.value = alertName.includes("bullish")
            ? 800
            : alertName.includes("predictive")
              ? 600
              : 400
          gainNode.gain.setValueAtTime((volume / 100) * 0.3, context.currentTime)
          gainNode.gain.exponentialRampToValueAtTime(0.01, context.currentTime + 0.5)

          oscillator.start(context.currentTime)
          oscillator.stop(context.currentTime + 0.5)
        } catch (beepError) {
          console.error("❌ Even fallback beep failed:", beepError)
        }
      }
    },
    [volume],
  )

  return {
    isEnabled,
    setIsEnabled,
    volume,
    setVolume,
    lastAlertTime,
    alertType,
    checkForAlerts: useCallback(
      (signals: any[], latestCandle: CandleData | null) => {
        if (!isEnabled || !latestCandle || !signals.length) {
          return
        }

        const now = Date.now()

        // Throttle alerts - minimum 1.5 seconds between any alerts
        if (lastAlertTime && now - lastAlertTime < 1500) {
          return
        }

        // Process each signal, prioritizing predictive signals
        const sortedSignals = signals.sort((a, b) => {
          // Prioritize predictive signals with high confidence
          if (a.stage && a.confidence) return -1
          if (b.stage && b.confidence) return 1
          return 0
        })

        for (const signal of sortedSignals) {
          const signalKey = createSignalKey(signal)

          // Skip if we've already processed this signal
          if (processedSignalsRef.current.has(signalKey)) {
            continue
          }

          // Check if signal is recent enough (within 5 minutes of latest candle)
          const signalTime = Number(signal.time)
          const candleTime = Number(latestCandle.time)
          const timeDiff = Math.abs(signalTime - candleTime)

          if (timeDiff > 300) {
            continue
          }

          // Handle Predictive Signals (HIGHEST PRIORITY)
          if (signal.stage && signal.confidence) {
            // Only alert on strong setups or high confidence early setups
            const shouldAlert =
              signal.stage === "strong_setup" || (signal.stage === "early_setup" && signal.confidence > 0.6)

            if (shouldAlert) {
              setAlertType("predictive_setup")
              setLastAlertTime(now)
              playAlert(predictiveSetupRef, "Predictive-Setup")
              processedSignalsRef.current.add(signalKey)
              return // Exit after first alert to avoid spam
            }
          }
          // Handle 3-Wave reversal signals
          else if (signal.type && signal.type.includes("_reversal")) {
            if (signal.type === "bullish_reversal") {
              setAlertType("bullish_3wave")
              setLastAlertTime(now)
              playAlert(threeWaveBullishRef, "3W-Bullish")
              processedSignalsRef.current.add(signalKey)
              return
            } else if (signal.type === "bearish_reversal") {
              setAlertType("bearish_3wave")
              setLastAlertTime(now)
              playAlert(threeWaveBearishRef, "3W-Bearish")
              processedSignalsRef.current.add(signalKey)
              return
            }
          }
          // Handle standard liquidity signals
          else if (signal.direction && signal.type) {
            // Alert on both confirmed breakouts and liquidity grabs
            const shouldAlert = signal.type === "confirmed_breakout" || signal.type === "liquidity_grab"

            if (shouldAlert) {
              if (signal.direction === "bullish") {
                setAlertType("bullish")
                setLastAlertTime(now)
                playAlert(bullishAlertRef, "Bullish")
                processedSignalsRef.current.add(signalKey)
                return
              } else if (signal.direction === "bearish") {
                setAlertType("bearish")
                setLastAlertTime(now)
                playAlert(bearishAlertRef, "Bearish")
                processedSignalsRef.current.add(signalKey)
                return
              }
            }
          }
        }

        // Clean up old processed signals (keep only recent ones)
        if (processedSignalsRef.current.size > 100) {
          const recentSignals = Array.from(processedSignalsRef.current).slice(-50)
          processedSignalsRef.current = new Set(recentSignals)
        }
      },
      [isEnabled, lastAlertTime, playAlert, createSignalKey],
    ),
  }
}
