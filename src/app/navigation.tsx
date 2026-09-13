// Which screen is showing, mirrored into the location hash so every view has a shareable URL and the
// browser's back button does what the reader expects.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { DEFAULT_SCREEN, parseHash, screenById, toHash, type ScreenId } from './screens'

interface NavState { screen: ScreenId; param?: string }
interface Nav extends NavState { go(screen: ScreenId, param?: string, replace?: boolean): void }

const Context = createContext<Nav | null>(null)

export function NavigationProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<NavState>(() => parseHash(window.location.hash) ?? { screen: DEFAULT_SCREEN })
  const go = useCallback((screen: ScreenId, param?: string, replace = false) => {
    setState((prev) => {
      if (prev.screen !== screen) window.scrollTo({ top: 0 })
      return { screen, param }
    })
    const hash = toHash(screen, param)
    if (window.location.hash !== hash) window.history[replace ? 'replaceState' : 'pushState'](null, '', hash)
  }, [])
  useEffect(() => {
    const onPop = () => setState(parseHash(window.location.hash) ?? { screen: DEFAULT_SCREEN })
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  useEffect(() => { document.title = `${screenById(state.screen)!.title} · Client Diversity` }, [state.screen])
  const value = useMemo<Nav>(() => ({ ...state, go }), [state, go])
  return <Context.Provider value={value}>{children}</Context.Provider>
}

export function useNavigation(): Nav {
  const value = useContext(Context)
  if (!value) throw new Error('useNavigation outside NavigationProvider')
  return value
}
