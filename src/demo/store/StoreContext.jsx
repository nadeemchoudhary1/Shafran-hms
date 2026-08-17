import React, { createContext, useContext, useEffect, useMemo, useReducer } from 'react'
import { reducer } from './reducer.js'
import { buildSeedState } from './seed.js'

const StoreContext = createContext(null)
const STATE_KEY = 'shafran-demo-state'
const SEED_VERSION = 'v3'

function loadInitialState() {
  try {
    const raw = localStorage.getItem(STATE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed.__seedVersion === SEED_VERSION) return parsed
    }
  } catch { /* ignore corrupt storage */ }
  return { ...buildSeedState(), __seedVersion: SEED_VERSION }
}

export function StoreProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, undefined, loadInitialState)

  useEffect(() => {
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(state))
    } catch { /* storage full or unavailable — demo continues in-memory */ }
  }, [state])

  function resetDemo() {
    const fresh = { ...buildSeedState(), __seedVersion: SEED_VERSION }
    dispatch({ type: 'RESET_DEMO', payload: fresh })
  }

  const value = useMemo(() => ({ state, dispatch, resetDemo }), [state])

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore() {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used within StoreProvider')
  return ctx
}
