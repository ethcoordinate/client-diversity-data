import { describe, expect, it } from 'vitest'
import { failingClient, failingSet, setupOutcome, outcomeFor, prepare, clientRisk, exposureOf, verdict, entityMix, coverage, entityStatus, followsRange, expectedSetupSplit, undisclosedLayers } from './model'
import { clientById } from './clients'
import type { Dataset, Entity, Setup } from './schema'

const node = (cl: string, el: string) => ({ cl, el })

const krakenA: Setup = { id: 'a', label: 'SSV set A', share: 0.5, kind: 'dvt', threshold: 3, nodes: [node('prysm', 'geth'), node('lodestar', 'geth'), node('teku', 'geth'), node('nimbus', 'nethermind')] }
const krakenB: Setup = { id: 'b', label: 'SSV set B', share: 0.5, kind: 'dvt', threshold: 3, nodes: [node('prysm', 'geth'), node('lodestar', 'geth'), node('teku', 'reth'), node('lighthouse', 'nethermind')] }

describe('outcomeFor', () => {
  it('follows when the failing nodes reach the threshold, offline when neither side can', () => {
    expect(outcomeFor(3, 4, 3)).toBe('follows')
    expect(outcomeFor(2, 4, 3)).toBe('offline')
    expect(outcomeFor(1, 4, 3)).toBe('fine')
    expect(outcomeFor(1, 1, 1)).toBe('follows')
    expect(outcomeFor(0, 1, 1)).toBe('fine')
  })
})

describe('setupOutcome for the Kraken clusters', () => {
  it('set A has Geth on 3 of 4 operators: a Geth bug carries the whole cluster', () => {
    expect(setupOutcome(krakenA, failingClient('execution', 'geth')).best).toBe('follows')
  })
  it('set B has Geth on 2 of 4: a Geth bug takes the cluster offline instead', () => {
    expect(setupOutcome(krakenB, failingClient('execution', 'geth')).best).toBe('offline')
  })
  it('a single minority client on either set is harmless', () => {
    for (const id of ['nethermind', 'reth']) expect(setupOutcome(krakenB, failingClient('execution', id)).best).toBe('fine')
    for (const id of ['prysm', 'lodestar', 'teku', 'nimbus']) expect(setupOutcome(krakenA, failingClient('consensus', id)).best).toBe('fine')
  })
  it('two failing clients on different operators can add up to the threshold', () => {
    expect(setupOutcome(krakenB, failingSet(['teku'], ['geth'])).best).toBe('follows')
    expect(setupOutcome(krakenB, failingSet(['prysm'], ['geth'])).best).toBe('offline')
  })
})

describe('setupOutcome with undisclosed clients', () => {
  const single: Setup = { id: 's', label: 'single', share: 1, kind: 'single', threshold: 1, nodes: [node('unknown', 'geth')] }
  it('an undisclosed layer widens the band instead of counting as safe', () => {
    const o = setupOutcome(single, failingClient('consensus', 'prysm'))
    expect(o.best).toBe('fine')
    expect(o.worst).toBe('follows')
    expect(o.unknown).toBe(1)
  })
  it('the disclosed layer is exact', () => {
    const o = setupOutcome(single, failingClient('execution', 'geth'))
    expect(o.best).toBe('follows')
    expect(o.worst).toBe('follows')
  })
  it('a multi-client 2-of-3 validator survives one failing client pair', () => {
    const vero: Setup = { id: 'v', label: 'vero', share: 1, kind: 'multi', threshold: 2, nodes: [node('lighthouse', 'geth'), node('teku', 'nethermind'), node('nimbus', 'besu')] }
    expect(setupOutcome(vero, failingClient('execution', 'geth')).best).toBe('fine')
    expect(setupOutcome(vero, failingSet(['lighthouse'], ['geth'])).best).toBe('fine')
    expect(setupOutcome(vero, failingSet([], ['geth', 'nethermind'])).best).toBe('follows')
  })
})

const entity = (over: Partial<Entity>): Entity => ({ id: 'x', name: 'X', category: 'other', share: 0, sources: [], setups: [], file: 'x.yaml', ...over })
const network = { snapshot: '2026-09-10', source: 'test', staleAfterDays: 365, estimates: { execution: { source: 't', date: '2026-09-10', shares: { geth: 0.5, nethermind: 0.5 } } } }
const policy = { evidence: 'all' as const, unknowns: 'worst' as const, today: '2026-09-10' }
const geth = clientById('geth')!

const gethOnly = (share: number, id = 'a'): Entity => entity({ id, name: id.toUpperCase(), share, sources: [{ type: 'private', date: '2026-09-01' }], setups: [{ id: 's', label: 'single', share: 1, kind: 'single', threshold: 1, nodes: [node('lighthouse', 'geth')] }] })

describe('network aggregation and verdicts', () => {
  it('confirmed stake is the floor, unknown stake widens the ceiling', () => {
    const ds: Dataset = { network, entities: [gethOnly(0.5), entity({ id: 'b', name: 'B', share: 0.2 })] }
    const risk = clientRisk(prepare(ds, policy), geth)
    expect(followsRange(risk.exposure)).toEqual({ min: 0.5, max: 1 })
    expect(risk.exposure.worst.unknown).toBeCloseTo(0.5)
    expect(risk.verdict).toBe('high')
  })
  it('two thirds of confirmed stake is critical', () => {
    const ds: Dataset = { network, entities: [gethOnly(0.7)] }
    expect(clientRisk(prepare(ds, policy), geth).verdict).toBe('critical')
  })
  it('a contained client leaves two thirds confirmed healthy', () => {
    const ds: Dataset = { network, entities: [gethOnly(0.1), entity({ ...gethOnly(0.8, 'n'), setups: [{ id: 's', label: 'single', share: 1, kind: 'single', threshold: 1, nodes: [node('lighthouse', 'nethermind')] }] })] }
    const risk = clientRisk(prepare(ds, policy), geth)
    expect(risk.verdict).toBe('low')
    expect(risk.exposure.worst.fine).toBeCloseTo(0.8)
  })
  it('estimate mode splits undisclosed stake by the network estimate', () => {
    const ds: Dataset = { network, entities: [gethOnly(0.5)] }
    const p = prepare(ds, { ...policy, unknowns: 'estimate' })
    const x = exposureOf(p.atoms, failingClient('execution', 'geth'), p.policy, network)
    expect(x.worst.follows).toBeCloseTo(0.75)
    expect(x.worst.estimated).toBeCloseTo(0.25)
    expect(x.worst.unknown).toBe(0)
    expect(verdict(x)).toBe('critical')
  })
  it('estimate mode resolves undisclosed layers on known nodes by expectation', () => {
    const net = { ...network, estimates: { ...network.estimates, consensus: { source: 't', date: '2026-09-10', shares: { prysm: 0.2, lighthouse: 0.8 } } } }
    const single: Setup = { id: 's', label: 'single', share: 1, kind: 'single', threshold: 1, nodes: [node('unknown', 'geth')] }
    const one = expectedSetupSplit(single, failingClient('consensus', 'prysm'), net)!
    expect(one.follows).toBeCloseTo(0.2)
    expect(one.fine).toBeCloseTo(0.8)
    expect(one.offline).toBe(0)
    // 3-of-4 with two Geth nodes and two undisclosed EL nodes (Geth estimated at 50%): follows unless both undisclosed nodes are healthy
    const cluster: Setup = { id: 'c', label: 'c', share: 1, kind: 'dvt', threshold: 3, nodes: [node('prysm', 'geth'), node('teku', 'geth'), node('nimbus', 'unknown'), node('lodestar', 'unknown')] }
    const split = expectedSetupSplit(cluster, failingClient('execution', 'geth'), net)!
    expect(split.follows).toBeCloseTo(0.75)
    expect(split.offline).toBeCloseTo(0.25)
    const e = entity({ ...gethOnly(0.4), setups: [single] })
    const p = prepare({ network: net, entities: [e] }, { ...policy, unknowns: 'estimate' })
    const x = exposureOf(p.atoms, failingClient('consensus', 'prysm'), p.policy, net)
    expect(x.best.follows).toBeCloseTo(0.4 * 0.2 + 0.6 * 0.2)
    expect(x.worst.follows).toBeCloseTo(x.best.follows)
    expect(x.best.estimated).toBeCloseTo(x.best.follows)
    expect(x.worst.unknown).toBe(0)
  })
  it('umbrella stake is carried by the children and the leftover stays unknown', () => {
    const lido = entity({ id: 'lido', name: 'Lido', share: 0.2, umbrella: true })
    const op = entity({ ...gethOnly(0.15, 'lido-op'), parent: 'lido' })
    const p = prepare({ network, entities: [lido, op] }, policy)
    expect(p.unattributed).toBeCloseTo(0.8)
    const risk = clientRisk(p, geth)
    expect(risk.exposure.best.follows).toBeCloseTo(0.15)
    expect(risk.exposure.worst.unknown).toBeCloseTo(0.85)
    expect(risk.contributors[0].entity.id).toBe('lido')
    const mix = entityMix(p, lido, 'execution')
    expect(mix.geth).toBeCloseTo(0.75)
    expect(mix.unknown).toBeCloseTo(0.25)
  })
  it('a declared mix settles a one-client bug on its layer without needing the node pairs', () => {
    // Lido's VaNOM report publishes per-layer totals per operator but never which CL pairs with which EL.
    const op = entity({
      id: 'op', name: 'Op', share: 0.4, sources: [{ type: 'public', date: '2026-08-24' }],
      setups: [{ id: 's', label: 'single', share: 1, kind: 'single', threshold: 1, nodes: [node('unknown', 'unknown')] }],
      mix: { consensus: { lighthouse: 0.5, multi: 0.25 }, execution: { geth: 0.6, ethrex: 0.4 } },
    })
    const p = prepare({ network, entities: [op] }, policy)
    expect(entityMix(p, op, 'consensus').lighthouse).toBeCloseTo(0.5)
    // half of this operator runs Lighthouse, so half of its stake follows a Lighthouse bug; which
    // execution client those validators happen to run cannot change that
    const cl = clientRisk(p, clientById('lighthouse')!).exposure
    expect(cl.best.follows).toBeCloseTo(0.4 * 0.5)
    expect(cl.worst.follows).toBeCloseTo(0.4 * 0.75) // plus the quarter the report never broke out
    // the multi-client band is several clients at once, so no single client bug touches it
    expect(clientRisk(p, clientById('teku')!).exposure.best.follows).toBe(0)
    // only the consensus side has stake left unnamed, so only it keeps the marker
    expect(undisclosedLayers(p, op)).toEqual(['consensus'])
  })
  it('two failing layers still need the pairs, so the mix does not apply', () => {
    const op = entity({
      id: 'op', name: 'Op', share: 0.4, sources: [{ type: 'public', date: '2026-08-24' }],
      setups: [{ id: 's', label: 'single', share: 1, kind: 'single', threshold: 1, nodes: [node('unknown', 'unknown')] }],
      mix: { consensus: { lighthouse: 1 }, execution: { geth: 1 } },
    })
    const p = prepare({ network, entities: [op] }, policy)
    // each layer on its own is settled by its mix
    expect(clientRisk(p, clientById('lighthouse')!).exposure.best.follows).toBeCloseTo(0.4)
    // but "Lighthouse and Geth fail together" asks how they overlap, which the mixes cannot say
    const both = exposureOf(p.atoms, failingSet(['lighthouse'], ['geth']), p.policy, network)
    expect(both.best.follows).toBe(0)
    expect(both.worst.follows).toBeCloseTo(0.4)
  })
  it('a cluster is decided by which node runs what, so a mix cannot stand in for it', () => {
    const op = entity({
      id: 'op', name: 'Op', share: 0.4, sources: [{ type: 'public', date: '2026-08-24' }],
      setups: [{ id: 'c', label: 'cluster', share: 1, kind: 'dvt', threshold: 3, nodes: [node('unknown', 'geth'), node('unknown', 'geth'), node('unknown', 'geth'), node('unknown', 'besu')] }],
      mix: { consensus: { lighthouse: 1 } },
    })
    const p = prepare({ network, entities: [op] }, policy)
    // a marginal cannot say whether the Lighthouse nodes reach the 3-of-4 threshold, so this stays worst case
    const x = clientRisk(p, clientById('lighthouse')!).exposure
    expect(x.best.follows).toBe(0)
    expect(x.worst.follows).toBeCloseTo(0.4)
  })
  it('an umbrella sums the declared mixes of its operators by stake', () => {
    const lido = entity({ id: 'lido', name: 'Lido', share: 0.2, umbrella: true })
    const mixed = (id: string, share: number, el: string): Entity => entity({
      id, name: id, share, parent: 'lido', sources: [{ type: 'public', date: '2026-08-24' }],
      mix: { execution: { [el]: 1 } },
    })
    const p = prepare({ network, entities: [lido, mixed('a', 0.15, 'geth'), mixed('b', 0.05, 'besu')] }, policy)
    const mix = entityMix(p, lido, 'execution')
    expect(mix.geth).toBeCloseTo(0.75)
    expect(mix.besu).toBeCloseTo(0.25)
  })
  it('fresh-only evidence drops a declared mix along with the setups', () => {
    const op = entity({ id: 'op', name: 'Op', share: 0.4, sources: [{ type: 'public', date: '2024-01-01' }], mix: { execution: { geth: 1 } } })
    expect(entityMix(prepare({ network, entities: [op] }, policy), op, 'execution').geth).toBeCloseTo(1)
    const fresh = prepare({ network, entities: [op] }, { ...policy, evidence: 'fresh' })
    expect(entityMix(fresh, op, 'execution').unknown).toBeCloseTo(1)
  })
  it('fresh-only evidence drops stale data into the unknown bucket', () => {
    const stale = entity({ ...gethOnly(0.5), sources: [{ type: 'public', date: '2024-01-01' }] })
    const p = prepare({ network, entities: [stale] }, { ...policy, evidence: 'fresh' })
    expect(clientRisk(p, geth).exposure.best.follows).toBe(0)
    expect(entityStatus(stale, network, policy.today).state).toBe('stale')
    expect(coverage(p).stale).toBeCloseTo(0.5)
  })
  it('coverage splits stake by evidence grade', () => {
    const ds: Dataset = { network, entities: [gethOnly(0.5), entity({ id: 'b', name: 'B', share: 0.2 })] }
    const c = coverage(prepare(ds, policy))
    expect(c.confirmed).toBeCloseTo(0.5)
    expect(c.unknown).toBeCloseTo(0.2)
    expect(c.unattributed).toBeCloseTo(0.3)
    expect(c.needingOutreach).toBe(1)
  })
})
