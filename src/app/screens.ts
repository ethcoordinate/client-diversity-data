// The site's screens. Names are the ones a reader without a staking background would use; the hash of
// each screen is its permalink, so any view can be shared or linked from a post.
export type ScreenId = 'overview' | 'providers' | 'clients' | 'whatif' | 'sources' | 'report' | 'about'

export interface ScreenDef { id: ScreenId; title: string; blurb: string; group: 'main' | 'more' }

export const SCREENS: ScreenDef[] = [
  { id: 'overview', title: 'Overview', blurb: 'What would happen if one client broke', group: 'main' },
  { id: 'providers', title: 'Staking providers', blurb: 'Who runs what, and how we know', group: 'main' },
  { id: 'clients', title: 'Clients', blurb: 'One piece of software at a time', group: 'main' },
  { id: 'whatif', title: 'What if…', blurb: 'Pick a client and see the damage', group: 'main' },
  { id: 'sources', title: 'Where this comes from', blurb: 'Every source behind the numbers', group: 'more' },
  { id: 'report', title: 'Report your setup', blurb: 'For staking providers', group: 'more' },
  { id: 'about', title: 'How this works', blurb: 'The method, in plain terms', group: 'more' },
]

export const DEFAULT_SCREEN: ScreenId = 'overview'
export const screenById = (id: string): ScreenDef | undefined => SCREENS.find((s) => s.id === id)

/** `#providers`, `#providers/lido`, `#clients/geth`, `#whatif/geth`. */
export function parseHash(hash: string): { screen: ScreenId; param?: string } | null {
  const value = hash.replace(/^#\/?/, '').trim()
  if (!value) return null
  const [head, ...rest] = value.split('/')
  const match = screenById(head.toLowerCase())
  if (!match) return null
  const param = rest.join('/').trim()
  return { screen: match.id, param: param ? decodeURIComponent(param) : undefined }
}

export const toHash = (screen: ScreenId, param?: string): string => '#' + screen + (param ? '/' + encodeURIComponent(param) : '')
