// The risk model. Every validator is a "stake atom": a fraction of network stake run one particular way
// (one setup of one entity), or stake nobody has data for. For a hypothetical consensus bug in a set of
// clients, each atom either follows the buggy chain, goes offline, or keeps attesting to the valid chain,
// and the network verdict comes from adding the atoms up. Pure functions, no React.
import { clientsOf, CLIENTS, LAYERS, UNKNOWN, type ClientDef, type Layer } from './clients'
import type { Dataset, Entity, NetworkConfig, Node, Setup } from './schema'

export const SUPERMAJORITY = 2 / 3
export const FINALITY_THIRD = 1 / 3

export type Verdict = 'critical' | 'high' | 'elevated' | 'low'
export const VERDICT_LABEL: Record<Verdict, string> = { critical: 'Supermajority', high: 'Supermajority possible', elevated: 'Finality at risk', low: 'Contained' }
export const VERDICT_RANK: Record<Verdict, number> = { critical: 3, high: 2, elevated: 1, low: 0 }

export interface Policy {
  /** `fresh` treats stale or estimate-grade data as unknown; `all` trusts every dated source. */
  evidence: 'all' | 'fresh'
  today: string
}

export const todayIso = (): string => new Date().toISOString().slice(0, 10)
export const DEFAULT_POLICY: Policy = { evidence: 'all', today: todayIso() }

export const daysBetween = (from: string, to: string): number => Math.round((Date.parse(to + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / 86_400_000)

// --- entity status ------------------------------------------------------------------------------

export type Quality = 'direct' | 'public' | 'estimate' | 'none'
export type EntityState = 'confirmed' | 'public' | 'estimate' | 'stale' | 'unknown'
export const STATE_LABEL: Record<EntityState, string> = { confirmed: 'Confirmed', public: 'Public', estimate: 'Estimate', stale: 'Stale', unknown: 'Unknown' }

export interface EntityStatus {
  quality: Quality
  /** Date of the newest source, or null. */
  verified: string | null
  ageDays: number | null
  stale: boolean
  state: EntityState
  /** Fraction of this entity's stake that has setup data. */
  covered: number
}

export function entityStatus(entity: Entity, network: NetworkConfig, today: string): EntityStatus {
  // A transfer carries its Lido operator's date; the record's own reporting date is the newest of its own sources.
  const verified = entity.sources.find((s) => s.type !== 'transferred')?.date ?? entity.sources[0]?.date ?? null
  const ageDays = verified ? daysBetween(verified, today) : null
  const types = new Set(entity.sources.map((s) => s.type))
  const quality: Quality = types.has('private') ? 'direct' : types.has('public') ? 'public' : types.size ? 'estimate' : 'none'
  // A record carries client data as setups (client pairs per node) or as a declared per-layer mix, or both.
  const mixCovered = LAYERS.reduce((best, layer) => Math.max(best, Object.values(entity.mix?.[layer] ?? {}).reduce((sum, v) => sum + v, 0)), 0)
  const covered = Math.min(1, Math.max(entity.setups.reduce((sum, s) => sum + s.share, 0), mixCovered))
  const stale = ageDays !== null && ageDays > network.staleAfterDays
  const state: EntityState = covered <= 0 ? 'unknown' : stale ? 'stale' : quality === 'direct' ? 'confirmed' : quality === 'public' ? 'public' : 'estimate'
  return { quality, verified, ageDays, stale, state, covered }
}

/** Is this entity's setup data admissible under the policy? */
export const usable = (status: EntityStatus, policy: Policy): boolean =>
  status.state !== 'unknown' && (policy.evidence === 'all' || (!status.stale && status.quality !== 'estimate'))

// --- outcomes ------------------------------------------------------------------------------------

export interface Failing { consensus: ReadonlySet<string>; execution: ReadonlySet<string> }
export const noFailure: Failing = { consensus: new Set(), execution: new Set() }
export const failingClient = (layer: Layer, id: string): Failing => ({ consensus: new Set(layer === 'consensus' ? [id] : []), execution: new Set(layer === 'execution' ? [id] : []) })
export const failingSet = (consensus: string[], execution: string[]): Failing => ({ consensus: new Set(consensus), execution: new Set(execution) })
export const failingCount = (f: Failing): number => f.consensus.size + f.execution.size

export type NodeState = 'fails' | 'unknown' | 'ok'

/** A node fails if either of its clients is in the failing set; it is uncertain if a failing layer is undisclosed on it. */
export function nodeState(node: Node, failing: Failing): NodeState {
  if ((failing.consensus.size && failing.consensus.has(node.cl)) || (failing.execution.size && failing.execution.has(node.el))) return 'fails'
  if ((failing.consensus.size && node.cl === UNKNOWN) || (failing.execution.size && node.el === UNKNOWN)) return 'unknown'
  return 'ok'
}

export type Outcome = 'follows' | 'offline' | 'fine'
export const OUTCOME_LABEL: Record<Outcome, string> = { follows: 'Follows the bad chain', offline: 'Goes offline', fine: 'Keeps attesting' }

/**
 * `threshold` signers (or agreeing client pairs) are needed. If the failing nodes reach it, the validator
 * signs the buggy view; if the healthy nodes still reach it, the validator keeps attesting correctly;
 * otherwise neither side can sign and the validator goes offline (inactivity, not slashing).
 */
export const outcomeFor = (failed: number, nodes: number, threshold: number): Outcome =>
  failed >= threshold ? 'follows' : nodes - failed >= threshold ? 'fine' : 'offline'

export interface SetupOutcome { best: Outcome; worst: Outcome; failed: number; unknown: number; nodes: number; threshold: number }

export function setupOutcome(setup: Setup, failing: Failing): SetupOutcome {
  let failed = 0
  let unknown = 0
  for (const node of setup.nodes) {
    const state = nodeState(node, failing)
    if (state === 'fails') failed++
    else if (state === 'unknown') unknown++
  }
  const nodes = setup.nodes.length
  return { best: outcomeFor(failed, nodes, setup.threshold), worst: outcomeFor(failed + unknown, nodes, setup.threshold), failed, unknown, nodes, threshold: setup.threshold }
}

// --- stake atoms ---------------------------------------------------------------------------------

export interface Atom {
  /** null for stake outside every listed entity */
  entity: Entity | null
  /** null for stake without setup data */
  setup: Setup | null
  /** fraction of network stake */
  weight: number
  /** the entity's declared per-layer client shares, when the record has them and the policy admits them */
  mix?: Partial<Record<Layer, Record<string, number>>>
}

export interface Prepared {
  dataset: Dataset
  policy: Policy
  atoms: Atom[]
  status: Map<string, EntityStatus>
  children: Map<string, Entity[]>
  byId: Map<string, Entity>
  /** stake outside every listed entity */
  unattributed: number
}

/** The mix admitted under the policy: `fresh` leaves out layers transferred from a Lido operator, since those are inferences. */
export function admittedMix(e: Entity, policy: Policy): Entity['mix'] {
  if (policy.evidence !== 'fresh' || !e.transfer) return e.mix
  const out = { ...e.mix }
  for (const layer of e.transfer.layers) delete out[layer]
  return out
}

/** Entities that carry stake in their own right: everything except umbrellas (whose children carry it). */
export const isLeaf = (e: Entity): boolean => !e.umbrella

export function prepare(dataset: Dataset, policy: Policy = DEFAULT_POLICY): Prepared {
  const byId = new Map(dataset.entities.map((e) => [e.id, e]))
  const children = new Map<string, Entity[]>()
  const status = new Map<string, EntityStatus>()
  for (const e of dataset.entities) {
    status.set(e.id, entityStatus(e, dataset.network, policy.today))
    if (e.parent) children.set(e.parent, [...(children.get(e.parent) ?? []), e])
  }
  const atoms: Atom[] = []
  let attributed = 0
  for (const e of dataset.entities) {
    if (!e.parent) attributed += e.share
    if (e.umbrella) {
      const carried = (children.get(e.id) ?? []).reduce((sum, c) => sum + c.share, 0)
      const leftover = e.share - carried
      if (leftover > 1e-9) atoms.push({ entity: e, setup: null, weight: leftover })
      continue
    }
    const st = status.get(e.id)!
    if (!usable(st, policy)) { atoms.push({ entity: e, setup: null, weight: e.share }); continue }
    let covered = 0
    for (const setup of e.setups) {
      covered += setup.share
      atoms.push({ entity: e, setup, weight: e.share * setup.share, mix: admittedMix(e, policy) })
    }
    if (covered < 1 - 1e-9) atoms.push({ entity: e, setup: null, weight: e.share * (1 - covered), mix: admittedMix(e, policy) })
  }
  const unattributed = Math.max(0, 1 - attributed)
  if (unattributed > 0) atoms.push({ entity: null, setup: null, weight: unattributed })
  return { dataset, policy, atoms, status, children, byId, unattributed }
}

// --- exposure ------------------------------------------------------------------------------------

/** Fractions of a stake universe (the network, or one entity). Each split sums to 1. */
export interface Split { follows: number; offline: number; fine: number; unknown: number }
export interface Exposure {
  /** unknown nodes assumed healthy */
  best: Split
  /** unknown nodes assumed to run the failing client */
  worst: Split
  /** total stake weight of the universe (fraction of the network) */
  total: number
}

const emptySplit = (): Split => ({ follows: 0, offline: 0, fine: 0, unknown: 0 })

/** The one layer a failing set touches, or null when it touches both (or neither). */
export function soleFailingLayer(failing: Failing): Layer | null {
  const touched = LAYERS.filter((layer) => failing[layer].size > 0)
  return touched.length === 1 ? touched[0] : null
}

/**
 * A declared mix gives the share of a stake per client on one layer without saying which client sits
 * with which on a node. That settles a bug in a single client on that layer — every validator running
 * it is hit, whatever it runs on the other layer — so the marginal is the whole answer and nothing is
 * assumed. It does not settle a failing set spanning both layers (that needs the pairs) or a cluster
 * where which node runs what decides the threshold. Returns null in those cases, leaving the caller on
 * the worst-case path.
 */
function declaredSplit(atom: Atom, failing: Failing): { fails: number; uncovered: number } | null {
  const layer = soleFailingLayer(failing)
  if (!layer) return null
  const declared = atom.mix?.[layer]
  if (!declared) return null
  // a cluster's outcome turns on which of its nodes run the failing client, which a marginal cannot say
  if (atom.setup && atom.setup.kind !== 'single') return null
  // a setup that names the client on this layer is the more specific evidence; leave it alone
  if (atom.setup && (layer === 'consensus' ? atom.setup.nodes[0].cl : atom.setup.nodes[0].el) !== UNKNOWN) return null
  let fails = 0
  let covered = 0
  for (const [id, share] of Object.entries(declared)) {
    covered += share
    if (failing[layer].has(id)) fails += share
  }
  return { fails, uncovered: Math.max(0, 1 - covered) }
}

/**
 * How a stake universe divides if the given clients broke. Stake whose clients nobody has named is
 * never assumed healthy: it sits in `unknown`, which widens the band between `best` and `worst`
 * rather than resolving to a guess.
 */
export function exposureOf(atoms: Atom[], failing: Failing): Exposure {
  const best = emptySplit()
  const worst = emptySplit()
  let total = 0
  for (const atom of atoms) {
    total += atom.weight
    const declared = declaredSplit(atom, failing)
    if (declared) {
      const { fails, uncovered } = declared
      best.follows += atom.weight * fails
      best.fine += atom.weight * (1 - fails)
      worst.follows += atom.weight * (fails + uncovered)
      worst.fine += atom.weight * (1 - fails - uncovered)
      continue
    }
    if (!atom.setup) { best.unknown += atom.weight; worst.unknown += atom.weight; continue }
    const o = setupOutcome(atom.setup, failing)
    best[o.best] += atom.weight
    worst[o.worst] += atom.weight
  }
  if (total > 0) for (const split of [best, worst]) for (const key of Object.keys(split) as (keyof Split)[]) split[key] /= total
  return { best, worst, total }
}

/** The widest possible band of stake on the buggy chain: confirmed at least `min`, at most `max`. */
export const followsRange = (x: Exposure): { min: number; max: number } => ({ min: x.best.follows, max: x.worst.follows + x.worst.unknown })

export function verdict(x: Exposure): Verdict {
  const { min, max } = followsRange(x)
  if (min >= SUPERMAJORITY - 1e-9) return 'critical'
  if (max >= SUPERMAJORITY - 1e-9) return 'high'
  if (x.worst.fine < SUPERMAJORITY - 1e-9) return 'elevated'
  return 'low'
}

export function verdictText(v: Verdict, x: Exposure, name: string): string {
  const { min, max } = followsRange(x)
  const p = (n: number) => `${(n * 100).toFixed(1)}%`
  switch (v) {
    case 'critical': return `At least ${p(min)} of stake would follow a ${name} consensus bug: the buggy chain could finalize on its own.`
    case 'high': return `Up to ${p(max)} of stake could follow a ${name} consensus bug (${p(min)} confirmed). A supermajority cannot be ruled out until more operators disclose their clients.`
    case 'elevated': return `Only ${p(x.worst.fine)} of stake is confirmed to stay on the valid chain in a ${name} consensus bug; below two thirds, finality would stall until the inactivity leak resolves it.`
    case 'low': return `At most ${p(max)} of stake could follow a ${name} consensus bug and ${p(x.worst.fine)} keeps attesting: the valid chain finalizes and only the buggy validators are penalized.`
  }
}

// --- per-client and per-entity views -------------------------------------------------------------

export interface Contributor {
  entity: Entity
  /** the entity's share of all network stake */
  share: number
  /** network stake this entity is confirmed to put on the broken chain, and the most it could */
  follows: number
  followsMax: number
  /** network stake of this entity that stops attesting, and that nobody has disclosed */
  offline: number
  unknown: number
  /** the same damage as a fraction of THIS entity's own stake - how badly it is hit, not how big it is */
  ownFollows: number
  ownFollowsMax: number
}

export interface ClientRisk { client: ClientDef; failing: Failing; exposure: Exposure; verdict: Verdict; contributors: Contributor[] }

/**
 * Entities ranked by the stake they would put on the buggy chain, through the same exposure model as
 * the headline figures - so a declared mix and the undisclosed-stake policy apply here too, and the
 * column adds up to the number at the top of the screen instead of quietly reporting the worst case.
 */
export function contributors(p: Prepared, failing: Failing): Contributor[] {
  const out: Contributor[] = []
  for (const entity of p.dataset.entities) {
    if (entity.parent) continue // a child's damage is counted under its umbrella
    const x = entityExposure(p, entity, failing)
    const { min, max } = followsRange(x)
    const row: Contributor = {
      entity,
      share: entity.share,
      follows: min * entity.share,
      followsMax: max * entity.share,
      offline: x.worst.offline * entity.share,
      unknown: x.worst.unknown * entity.share,
      ownFollows: min,
      ownFollowsMax: max,
    }
    if (row.followsMax > 1e-9 || row.offline > 1e-9) out.push(row)
  }
  return out.sort((a, b) => b.follows - a.follows || b.followsMax - a.followsMax || b.share - a.share)
}

export function clientRisk(p: Prepared, client: ClientDef): ClientRisk {
  const failing = failingClient(client.layer, client.id)
  const exposure = exposureOf(p.atoms, failing)
  return { client, failing, exposure, verdict: verdict(exposure), contributors: contributors(p, failing) }
}

export const clientRisks = (p: Prepared, layer?: Layer): ClientRisk[] => (layer ? clientsOf(layer) : CLIENTS).map((c) => clientRisk(p, c))

/** Worst verdict first, then the most stake confirmed on the bad chain, then the widest possible share. */
export const compareRisk = (a: ClientRisk, b: ClientRisk): number =>
  VERDICT_RANK[b.verdict] - VERDICT_RANK[a.verdict] || b.exposure.best.follows - a.exposure.best.follows || followsRange(b.exposure).max - followsRange(a.exposure).max

/** Atoms that belong to an entity, including a parent's children and leftover. */
export const atomsOf = (p: Prepared, entity: Entity): Atom[] => p.atoms.filter((a) => a.entity && (a.entity.id === entity.id || a.entity.parent === entity.id))

export const entityExposure = (p: Prepared, entity: Entity, failing: Failing): Exposure => exposureOf(atomsOf(p, entity), failing)

/**
 * One entity's own stake split per client on a layer. A record that declares a `mix` for the layer
 * uses it (evidence that gives per-layer totals but not the pairs a node runs); anything it leaves
 * uncovered is undisclosed. Otherwise the split comes from its setups, every node counted equally.
 */
function ownMix(p: Prepared, entity: Entity, layer: Layer): { shares: Record<string, number>; weight: number } {
  const atoms = p.atoms.filter((a) => a.entity?.id === entity.id)
  const weight = atoms.reduce((sum, a) => sum + a.weight, 0)
  const shares: Record<string, number> = {}
  const declared = usable(p.status.get(entity.id)!, p.policy) ? admittedMix(entity, p.policy)?.[layer] : undefined
  if (declared) {
    let covered = 0
    for (const [id, value] of Object.entries(declared)) { shares[id] = (shares[id] ?? 0) + value * weight; covered += value }
    if (covered < 1 - 1e-9) shares[UNKNOWN] = (shares[UNKNOWN] ?? 0) + (1 - covered) * weight
    return { shares, weight }
  }
  for (const atom of atoms) {
    if (!atom.setup) { shares[UNKNOWN] = (shares[UNKNOWN] ?? 0) + atom.weight; continue }
    const per = atom.weight / atom.setup.nodes.length
    for (const node of atom.setup.nodes) {
      const id = layer === 'consensus' ? node.cl : node.el
      shares[id] = (shares[id] ?? 0) + per
    }
  }
  return { shares, weight }
}

/** Fraction of an entity's stake per client id (unknown and other included); an umbrella sums its operators. */
export function entityMix(p: Prepared, entity: Entity, layer: Layer): Record<string, number> {
  const mix: Record<string, number> = {}
  let total = 0
  for (const e of [entity, ...(p.children.get(entity.id) ?? [])]) {
    const { shares, weight } = ownMix(p, e, layer)
    total += weight
    for (const [id, value] of Object.entries(shares)) mix[id] = (mix[id] ?? 0) + value
  }
  if (total > 0) for (const k of Object.keys(mix)) mix[k] /= total
  return mix
}

export interface WeakSpot { client: ClientDef; /** confirmed: disclosed clients only */ certain: number; /** worst case: undisclosed layers run the failing client */ follows: number; offline: number }

/** Clients whose failure would put some of this entity's stake on the bad chain or take it offline, as fractions of the entity's stake. */
export function entityWeakSpots(p: Prepared, entity: Entity): WeakSpot[] {
  const out: WeakSpot[] = []
  for (const client of CLIENTS) {
    const x = entityExposure(p, entity, failingClient(client.layer, client.id))
    if (x.worst.follows > 1e-9 || x.worst.offline > 1e-9) out.push({ client, certain: x.best.follows, follows: x.worst.follows, offline: x.worst.offline })
  }
  return out.sort((a, b) => b.certain - a.certain || b.follows - a.follows || b.offline - a.offline)
}

/**
 * Layers where part of this entity's stake runs a client nobody has named: no data at all, or a
 * declared mix that does not add up to the whole. That stake is the worst case on this layer, so the
 * row carries a CL?/EL? marker next to its confirmed numbers.
 */
export const undisclosedLayers = (p: Prepared, entity: Entity): Layer[] =>
  LAYERS.filter((layer) => (entityMix(p, entity, layer)[UNKNOWN] ?? 0) > 1e-9)

/**
 * When this provider's information was last reported: the newest source it has, or the newest across
 * its operators for an umbrella. A reader deciding whether to trust a row wants the date before
 * anything else.
 */
export function reportedOn(p: Prepared, entity: Entity): { date: string | null; ageDays: number | null; stale: boolean } {
  let date: string | null = null
  for (const e of [entity, ...(p.children.get(entity.id) ?? [])]) {
    const d = p.status.get(e.id)?.verified
    if (d && (!date || d > date)) date = d
  }
  const ageDays = date ? daysBetween(date, p.policy.today) : null
  return { date, ageDays, stale: ageDays !== null && ageDays > p.dataset.network.staleAfterDays }
}

// --- coverage ------------------------------------------------------------------------------------

export interface Coverage { confirmed: number; public: number; estimate: number; stale: number; unknown: number; unattributed: number; attributed: number; entities: number; withData: number; needingOutreach: number }

export function coverage(p: Prepared): Coverage {
  const c: Coverage = { confirmed: 0, public: 0, estimate: 0, stale: 0, unknown: 0, unattributed: p.unattributed, attributed: 1 - p.unattributed, entities: 0, withData: 0, needingOutreach: 0 }
  for (const e of p.dataset.entities) {
    if (e.umbrella) {
      const leftover = e.share - (p.children.get(e.id) ?? []).reduce((sum, x) => sum + x.share, 0)
      if (leftover > 1e-9) c.unknown += leftover
      continue
    }
    c.entities++
    const st = p.status.get(e.id)!
    if (st.state === 'unknown') { c.unknown += e.share; c.needingOutreach++; continue }
    c.withData++
    const known = e.share * st.covered
    c.unknown += e.share - known
    c[st.state === 'confirmed' ? 'confirmed' : st.state === 'public' ? 'public' : st.state === 'stale' ? 'stale' : 'estimate'] += known
  }
  return c
}

// --- formatting ------------------------------------------------------------------------------------

export const pct = (x: number, digits = 1): string => `${(x * 100).toFixed(digits)}%`
export const fmtInt = (n: number): string => n.toLocaleString('en-US')
