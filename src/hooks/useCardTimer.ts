import { useEffect, useRef, useState } from 'react'

export const CARD_TIMER_SECONDS = 15
export const CARD_TIMER_WARNING_SECONDS = 5
const CARD_TIMER_MS = CARD_TIMER_SECONDS * 1000

interface UseCardTimerOptions {
  enabled: boolean
  /** Changing this restarts the timer from full duration (also after reload). */
  cardId: string | null
  onTimeout: () => void
}

/**
 * Deadline-based timer so remaining time stays correct across tab switches.
 * Cleared in effect cleanup to avoid leaked intervals / double timeout.
 */
export function useCardTimer({ enabled, cardId, onTimeout }: UseCardTimerOptions) {
  const [remainingMs, setRemainingMs] = useState(CARD_TIMER_MS)
  const deadlineRef = useRef<number | null>(null)
  const lockedRef = useRef(false)
  const onTimeoutRef = useRef(onTimeout)
  onTimeoutRef.current = onTimeout

  useEffect(() => {
    if (!enabled || !cardId) {
      deadlineRef.current = null
      lockedRef.current = false
      setRemainingMs(CARD_TIMER_MS)
      return
    }

    lockedRef.current = false
    deadlineRef.current = Date.now() + CARD_TIMER_MS
    setRemainingMs(CARD_TIMER_MS)

    const tick = () => {
      if (lockedRef.current || deadlineRef.current === null) {
        return
      }

      const left = Math.max(0, deadlineRef.current - Date.now())
      setRemainingMs(left)

      if (left <= 0) {
        lockedRef.current = true
        onTimeoutRef.current()
      }
    }

    tick()
    const intervalId = window.setInterval(tick, 100)
    const onVisibility = () => {
      tick()
    }
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', onVisibility)
      deadlineRef.current = null
    }
  }, [enabled, cardId])

  function lock() {
    lockedRef.current = true
  }

  function tryLock(): boolean {
    const deadline = deadlineRef.current
    if (lockedRef.current || deadline === null) {
      return false
    }
    lockedRef.current = true
    // Clicks can arrive after the deadline but before the next timer tick.
    if (Date.now() >= deadline) {
      setRemainingMs(0)
      onTimeoutRef.current()
      return false
    }
    return true
  }

  return {
    remainingMs,
    remainingSec: Math.ceil(remainingMs / 1000),
    isWarning:
      remainingMs > 0 && remainingMs <= CARD_TIMER_WARNING_SECONDS * 1000,
    lock,
    tryLock,
  }
}
