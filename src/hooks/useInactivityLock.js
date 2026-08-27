import { useCallback, useEffect, useRef, useState } from 'react'

const TIMEOUT_MS = 5 * 60 * 1000 // 5 minutes — see blueprint §2 "BILLING SECURITY"
const ACTIVITY_EVENTS = ['mousedown', 'keydown', 'touchstart', 'wheel']

// DEMO-ONLY client-side inactivity lock for the Billing role. This does not
// replace real authentication — it only hides the UI locally. A production
// build must enforce this server-side (session expiry, re-auth on resume).
// See blueprint §2 "BILLING SECURITY" item 10.
export function useInactivityLock(active) {
  const [locked, setLocked] = useState(false)
  const timerRef = useRef(null)

  const resetTimer = useCallback(() => {
    if (!active || locked) return
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => setLocked(true), TIMEOUT_MS)
  }, [active, locked])

  useEffect(() => {
    if (!active) return undefined
    resetTimer()
    ACTIVITY_EVENTS.forEach(evt => window.addEventListener(evt, resetTimer))
    return () => {
      ACTIVITY_EVENTS.forEach(evt => window.removeEventListener(evt, resetTimer))
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [active, resetTimer])

  function lockNow() {
    if (timerRef.current) clearTimeout(timerRef.current)
    setLocked(true)
  }

  function unlock() {
    setLocked(false)
    resetTimer()
  }

  return { locked, lockNow, unlock }
}
