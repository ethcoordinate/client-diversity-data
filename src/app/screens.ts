// The site's screens. Names are the ones a reader without a staking background would use; the hash of
// each screen is its permalink, so any view can be shared or linked from a post.
export type ScreenId = 'providers' | 'risk' | 'clients' | 'simulator' | 'sources' | 'report' | 'about'

export interface ScreenDef { id: ScreenId; title: string; blurb: string; group: 'main' | 'more' }

export const SCREENS: ScreenDef[] = [
  { id: 'providers', title: 'Staking providers', blurb: 'Who runs what, and how we know', group: 'main' },
  { id: 'risk', title: 'Network risk', blurb: 'What would happen if one client broke', group: 'main' },
  { id: 'clients', title: 'Clients', blurb: 'One piece of software at a time', group: 'main' },
  { id: 'simulator', title: 'Simulator', blurb: 'Pick clients to break and see the damage', group: 'main' },
  { id: 'sources', title: 'Where this comes from', blurb: 'Every source behind the numbers', group: 'more' },
  { id: 'report', title: 'Report your setup', blurb: 'For staking providers', group: 'more' },
  { id: 'about', title: 'How this works', blurb: 'The method, in plain terms', group: 'more' },
]

export const DEFAULT_SCREEN: ScreenId = 'providers'
export const screenById = (id: string): ScreenDef | undefined => SCREENS.find((s) => s.id === id)

/** Screens that were renamed, so links shared under the old names still land in the right place. */
const RENAMED: Record<string, ScreenId> = { overview: 'risk', whatif: 'simulator' }

/** `#providers`, `#providers/lido`, `#clients/geth`, `#simulator/geth+prysm`. */
export function parseHash(hash: string): { screen: ScreenId; param?: string } | null {
  const value = hash.replace(/^#\/?/, '').trim()
  if (!value) return null
  const [head, ...rest] = value.split('/')
  const lower = head.toLowerCase()
  const match = screenById(RENAMED[lower] ?? lower)
  if (!match) return null
  const param = rest.join('/').trim()
  return { screen: match.id, param: param ? decodeURIComponent(param) : undefined }
}

export const toHash = (screen: ScreenId, param?: string): string => '#' + screen + (param ? '/' + encodeURIComponent(param) : '')
