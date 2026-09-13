// The dataset schema: one YAML file per entity under data/entities, plus data/network.yaml.
// Parsing is done by the `yaml` package; this file turns the plain objects into typed records and
// reports every problem with the file name, so a broken record fails `npm test` loudly.
import { isClientId, isMixId, LAYERS, type Layer, UNKNOWN } from './clients'

// `private` records that an operator answered directly without publishing. The answer itself is never
// carried into this repository - only the date, so the site can say when it was given. See
// scripts/import-data.mjs.
export const SOURCE_TYPES = ['private', 'public', 'graffiti', 'inferred'] as const
export type SourceType = (typeof SOURCE_TYPES)[number]

export const SETUP_KINDS = ['single', 'dvt', 'multi'] as const
export type SetupKind = (typeof SETUP_KINDS)[number]

export const CATEGORIES = ['exchange', 'liquid-staking', 'restaking', 'pool', 'operator', 'custodian', 'protocol', 'solo', 'other'] as const
export type Category = (typeof CATEGORIES)[number]

export interface Source {
  type: SourceType
  date: string
  note?: string
  url?: string
}

/** One validator client pair. Either side may be 'unknown' (not disclosed) or 'other' (a client outside the registry). */
export interface Node {
  cl: string
  el: string
}

/**
 * A group of validators run the same way. `single` is one node per validator; `dvt` is a distributed
 * validator whose key is split across `nodes` operators and needs `threshold` of them to sign;
 * `multi` is one validator fed by several client pairs that must agree `threshold`-of-N before it
 * attests (Vero, Vouch majority strategy). `share` is the fraction of the entity's stake run this way.
 */
export interface Setup {
  id: string
  label: string
  share: number
  kind: SetupKind
  threshold: number
  protocol?: string
  nodes: Node[]
  note?: string
}

export interface Entity {
  id: string
  name: string
  category: Category
  website?: string
  twitter?: string
  /** Entity name on beaconcha.in; for a child entity it is the sub-entity name under the parent's entity. */
  beaconchain?: string
  /** Umbrella entity id (a Lido node operator's parent is `lido`). Children carry the stake; the parent groups them. */
  parent?: string
  /** Stake is carried by child entities. Any share not covered by children is unknown stake under this umbrella. */
  umbrella?: boolean
  /** Fraction of total network stake. */
  share: number
  shareUpdated?: string
  sources: Source[]
  setups: Setup[]
  /**
   * Share of this entity's stake per client on a layer, as published by the operator. Used for the
   * client-mix bars when the evidence gives per-layer totals but not the client pairs a node runs.
   * It never feeds the exposure model: stake whose pairs are unknown stays worst-case there.
   */
  mix?: Partial<Record<Layer, Record<string, number>>>
  notes?: string
  file: string
}

export interface NetworkEstimate {
  source: string
  url?: string
  date: string
  note?: string
  shares: Record<string, number>
}

export interface NetworkConfig {
  snapshot: string
  source: string
  sourceUrl?: string
  staleAfterDays: number
  repo?: string
  estimates: Partial<Record<Layer, NetworkEstimate>>
}

export interface Dataset {
  network: NetworkConfig
  entities: Entity[]
}

type Raw = Record<string, unknown>

const isRecord = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v)
const ID = /^[a-z0-9][a-z0-9-]*$/
const DATE = /^\d{4}-\d{2}-\d{2}$/

/** `threshold` for a DVT cluster when the file leaves it out: the usual BFT 2f+1 (3-of-4, 5-of-7, 7-of-10). */
export const defaultThreshold = (kind: SetupKind, nodes: number): number => (kind === 'dvt' ? Math.ceil((2 * nodes) / 3) : kind === 'multi' ? Math.min(2, nodes) : 1)

export function parseEntity(raw: unknown, file: string): { entity?: Entity; errors: string[] } {
  const errors: string[] = []
  const err = (message: string) => { errors.push(`${file}: ${message}`) }
  if (!isRecord(raw)) return { errors: [`${file}: expected a YAML mapping at the top level`] }
  const str = (key: string, required = false): string | undefined => {
    const v = raw[key]
    if (v === undefined || v === null) { if (required) err(`missing "${key}"`); return undefined }
    if (typeof v !== 'string') { err(`"${key}" must be a string`); return undefined }
    return v
  }
  const date = (v: unknown, where: string): string | undefined => {
    const s = v instanceof Date ? v.toISOString().slice(0, 10) : v
    if (typeof s !== 'string' || !DATE.test(s)) { err(`${where} must be a date like 2026-09-10`); return undefined }
    return s
  }
  const id = str('id', true)
  if (id && !ID.test(id)) err(`"id" must be lowercase letters, digits and dashes`)
  const name = str('name', true)
  const category = str('category', true) as Category | undefined
  if (category && !CATEGORIES.includes(category)) err(`"category" must be one of ${CATEGORIES.join(', ')}`)
  const share = raw.share
  if (typeof share !== 'number' || !(share >= 0 && share <= 1)) err(`"share" must be a fraction of network stake between 0 and 1`)
  const shareUpdated = raw.share_updated === undefined ? undefined : date(raw.share_updated, '"share_updated"')
  const umbrella = raw.umbrella === undefined ? undefined : raw.umbrella
  if (umbrella !== undefined && typeof umbrella !== 'boolean') err(`"umbrella" must be true or false`)

  if (raw.contact !== undefined) err(`"contact" is outreach material and must not appear in the public dataset`)

  const sources: Source[] = []
  if (raw.sources !== undefined) {
    if (!Array.isArray(raw.sources)) err(`"sources" must be a list`)
    else raw.sources.forEach((s, i) => {
      if (!isRecord(s)) { err(`sources[${i}] must be a mapping`); return }
      const type = s.type as SourceType
      if (!SOURCE_TYPES.includes(type)) err(`sources[${i}].type must be one of ${SOURCE_TYPES.join(', ')}`)
      const d = date(s.date, `sources[${i}].date`)
      if (s.url !== undefined && typeof s.url !== 'string') err(`sources[${i}].url must be a string`)
      if (s.note !== undefined && typeof s.note !== 'string') err(`sources[${i}].note must be a string`)
      if (d) sources.push({ type, date: d, note: s.note as string | undefined, url: s.url as string | undefined })
    })
  }

  const setups: Setup[] = []
  if (raw.setups !== undefined) {
    if (!Array.isArray(raw.setups)) err(`"setups" must be a list`)
    else {
      const single = raw.setups.length === 1
      raw.setups.forEach((s, i) => {
        if (!isRecord(s)) { err(`setups[${i}] must be a mapping`); return }
        const kind = (s.kind ?? 'single') as SetupKind
        if (!SETUP_KINDS.includes(kind)) err(`setups[${i}].kind must be one of ${SETUP_KINDS.join(', ')}`)
        const nodesRaw = s.nodes
        const nodes: Node[] = []
        if (!Array.isArray(nodesRaw) || nodesRaw.length === 0) err(`setups[${i}].nodes must be a non-empty list of { cl, el } pairs`)
        else nodesRaw.forEach((n, j) => {
          if (!isRecord(n)) { err(`setups[${i}].nodes[${j}] must be a mapping like { cl: prysm, el: geth }`); return }
          const cl = String(n.cl ?? UNKNOWN).toLowerCase()
          const el = String(n.el ?? UNKNOWN).toLowerCase()
          if (!isClientId('consensus', cl)) err(`setups[${i}].nodes[${j}].cl "${cl}" is not a known consensus client (or other/unknown)`)
          if (!isClientId('execution', el)) err(`setups[${i}].nodes[${j}].el "${el}" is not a known execution client (or other/unknown)`)
          nodes.push({ cl, el })
        })
        if (kind === 'single' && nodes.length !== 1) err(`setups[${i}] is "single" but lists ${nodes.length} nodes; use kind: dvt or multi for several nodes`)
        if (kind !== 'single' && nodes.length < 2) err(`setups[${i}] is "${kind}" but lists fewer than 2 nodes`)
        const threshold = s.threshold === undefined ? defaultThreshold(kind, nodes.length) : s.threshold
        if (typeof threshold !== 'number' || !Number.isInteger(threshold) || threshold < 1 || threshold > nodes.length) err(`setups[${i}].threshold must be an integer between 1 and the number of nodes`)
        const shareValue = s.share === undefined ? (single ? 1 : undefined) : s.share
        if (typeof shareValue !== 'number' || !(shareValue > 0 && shareValue <= 1)) err(`setups[${i}].share must be a fraction of the entity's stake between 0 and 1${single ? '' : ' (required when there are several setups)'}`)
        const setupId = typeof s.id === 'string' ? s.id : `setup-${i + 1}`
        const label = typeof s.label === 'string' ? s.label : kind === 'single' ? 'Single node' : kind === 'dvt' ? `DVT ${threshold}-of-${nodes.length}` : `Multi-client ${threshold}-of-${nodes.length}`
        setups.push({ id: setupId, label, share: typeof shareValue === 'number' ? shareValue : 0, kind, threshold: typeof threshold === 'number' ? threshold : 1, protocol: typeof s.protocol === 'string' ? s.protocol : undefined, nodes, note: typeof s.note === 'string' ? s.note : undefined })
      })
      const total = setups.reduce((sum, s) => sum + s.share, 0)
      if (setups.length > 0 && total > 1.0001) err(`setup shares add up to ${total.toFixed(3)}; they must not exceed 1`)
    }
  }
  let mix: Partial<Record<Layer, Record<string, number>>> | undefined
  if (raw.mix !== undefined) {
    if (!isRecord(raw.mix)) err(`"mix" must be a mapping of layer to client shares`)
    else {
      for (const [layer, shares] of Object.entries(raw.mix)) {
        if (!LAYERS.includes(layer as Layer)) { err(`mix."${layer}" must be one of ${LAYERS.join(', ')}`); continue }
        if (!isRecord(shares)) { err(`mix.${layer} must be a mapping of client to share`); continue }
        const entry: Record<string, number> = {}
        for (const [client, value] of Object.entries(shares)) {
          if (!isMixId(layer as Layer, client)) { err(`mix.${layer}."${client}" is not a known ${layer} client (or other/unknown/multi)`); continue }
          if (typeof value !== 'number' || !(value >= 0 && value <= 1)) { err(`mix.${layer}.${client} must be a fraction between 0 and 1`); continue }
          entry[client] = value
        }
        const total = Object.values(entry).reduce((sum, v) => sum + v, 0)
        if (total > 1.0001) err(`mix.${layer} shares add up to ${total.toFixed(3)}; they must not exceed 1`)
        mix = { ...mix, [layer]: entry }
      }
    }
  }
  if (mix && sources.length === 0) err(`a declared mix needs at least one dated source`)
  if (setups.length > 0 && sources.length === 0) err(`setups need at least one dated source`)
  if (errors.length) return { errors }
  return {
    errors,
    entity: {
      id: id!, name: name!, category: category!, website: str('website'), twitter: str('twitter'), beaconchain: str('beaconchain'),
      parent: str('parent'), umbrella: umbrella as boolean | undefined, share: share as number, shareUpdated,
      sources: sources.sort((a, b) => b.date.localeCompare(a.date)), setups, mix, notes: str('notes'), file,
    },
  }
}

export function parseNetwork(raw: unknown, file: string): { network?: NetworkConfig; errors: string[] } {
  const errors: string[] = []
  if (!isRecord(raw)) return { errors: [`${file}: expected a YAML mapping`] }
  const snapshot = raw.snapshot instanceof Date ? raw.snapshot.toISOString().slice(0, 10) : raw.snapshot
  if (typeof snapshot !== 'string' || !DATE.test(snapshot)) errors.push(`${file}: "snapshot" must be a date`)
  if (typeof raw.source !== 'string') errors.push(`${file}: "source" must be a string`)
  const staleAfterDays = raw.stale_after_days ?? 365
  if (typeof staleAfterDays !== 'number' || staleAfterDays <= 0) errors.push(`${file}: "stale_after_days" must be a positive number`)
  const estimates: NetworkConfig['estimates'] = {}
  if (raw.estimates !== undefined) {
    const estimatesRaw: unknown = raw.estimates
    if (!isRecord(estimatesRaw)) errors.push(`${file}: "estimates" must be a mapping keyed by consensus / execution`)
    else for (const layer of ['consensus', 'execution'] as Layer[]) {
      const e: unknown = estimatesRaw[layer]
      if (e === undefined) continue
      if (!isRecord(e) || !isRecord(e.shares)) { errors.push(`${file}: estimates.${layer} needs "shares"`); continue }
      const sharesRaw: Raw = e.shares
      const shares: Record<string, number> = {}
      for (const [k, v] of Object.entries(sharesRaw)) {
        const key: string = k.toLowerCase()
        if (!isClientId(layer, key)) errors.push(`${file}: estimates.${layer}.shares.${k} is not a known ${layer} client`)
        if (typeof v !== 'number' || v < 0) errors.push(`${file}: estimates.${layer}.shares.${k} must be a non-negative number`)
        else shares[key] = v
      }
      const total = Object.values(shares).reduce((a, b) => a + b, 0)
      if (total > 0) for (const k of Object.keys(shares)) shares[k] /= total
      const d = e.date instanceof Date ? e.date.toISOString().slice(0, 10) : e.date
      if (typeof d !== 'string' || !DATE.test(d)) errors.push(`${file}: estimates.${layer}.date must be a date`)
      estimates[layer] = { source: String(e.source ?? ''), url: typeof e.url === 'string' ? e.url : undefined, date: String(d), note: typeof e.note === 'string' ? e.note : undefined, shares }
    }
  }
  if (errors.length) return { errors }
  return { errors, network: { snapshot: snapshot as string, source: raw.source as string, sourceUrl: typeof raw.source_url === 'string' ? raw.source_url : undefined, staleAfterDays: staleAfterDays as number, repo: typeof raw.repo === 'string' ? raw.repo : undefined, estimates } }
}

/** Cross-file checks: unique ids, parents that exist and are umbrellas, children that do not exceed the umbrella's share. */
export function checkDataset(entities: Entity[]): string[] {
  const errors: string[] = []
  const byId = new Map<string, Entity>()
  for (const e of entities) {
    if (byId.has(e.id)) errors.push(`${e.file}: duplicate id "${e.id}" (also in ${byId.get(e.id)!.file})`)
    byId.set(e.id, e)
  }
  for (const e of entities) {
    if (!e.parent) continue
    const parent = byId.get(e.parent)
    if (!parent) errors.push(`${e.file}: parent "${e.parent}" does not exist`)
    else if (!parent.umbrella) errors.push(`${e.file}: parent "${e.parent}" is not marked umbrella: true`)
    else if (parent.parent) errors.push(`${e.file}: parent "${e.parent}" is itself a child; only one level of nesting is supported`)
  }
  for (const parent of entities.filter((e) => e.umbrella)) {
    const children = entities.filter((e) => e.parent === parent.id)
    const total = children.reduce((sum, c) => sum + c.share, 0)
    if (total > parent.share * 1.02 + 1e-6) errors.push(`${parent.file}: children carry ${(total * 100).toFixed(2)}% of stake but the umbrella share is ${(parent.share * 100).toFixed(2)}%`)
    if (parent.setups.length) errors.push(`${parent.file}: an umbrella entity must not list setups; put them on the child entities`)
  }
  return errors
}
