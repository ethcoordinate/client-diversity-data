// Dataset and assumptions at the top of the tree. The dataset is baked in at build time; the two
// assumptions are the reader's and live in the URL query, so a link carries the settings it was read
// under - which matters, because they change every number on the site.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Dataset } from '../data/schema'
import { DEFAULT_POLICY, prepare, type Policy, type Prepared } from '../data/model'

interface State {
  dataset: Dataset
  policy: Policy
  prepared: Prepared
  setPolicy(patch: Partial<Pick<Policy, 'evidence' | 'unknowns'>>): void
}

const Context = createContext<State | null>(null)

function readPolicy(): Policy {
  const q = new URLSearchParams(window.location.search)
  return {
    ...DEFAULT_POLICY,
    evidence: q.get('evidence') === 'fresh' ? 'fresh' : 'all',
    unknowns: q.get('unknowns') === 'estimate' ? 'estimate' : 'worst',
  }
}

export function StateProvider({ dataset, children }: { dataset: Dataset; children: ReactNode }) {
  const [policy, setPolicyState] = useState<Policy>(readPolicy)
  const setPolicy = useCallback((patch: Partial<Pick<Policy, 'evidence' | 'unknowns'>>) => setPolicyState((p) => ({ ...p, ...patch })), [])
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    if (policy.evidence === 'fresh') q.set('evidence', 'fresh'); else q.delete('evidence')
    if (policy.unknowns === 'estimate') q.set('unknowns', 'estimate'); else q.delete('unknowns')
    const search = q.toString() ? '?' + q.toString() : ''
    if (search !== window.location.search) window.history.replaceState(null, '', window.location.pathname + search + window.location.hash)
  }, [policy])
  const prepared = useMemo(() => prepare(dataset, policy), [dataset, policy])
  const value = useMemo<State>(() => ({ dataset, policy, prepared, setPolicy }), [dataset, policy, prepared, setPolicy])
  return <Context.Provider value={value}>{children}</Context.Provider>
}

export function useData(): State {
  const value = useContext(Context)
  if (!value) throw new Error('useData outside StateProvider')
  return value
}
