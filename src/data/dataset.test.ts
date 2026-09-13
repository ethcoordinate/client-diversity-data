// Validates every file under data/. Run with `npm run validate` (or as part of `npm test`).
import { describe, expect, it } from 'vitest'
import { loadDataset } from './load'
import { coverage, prepare, clientRisk, failingClient, setupOutcome, todayIso } from './model'
import { clientById } from './clients'

const { dataset, errors } = loadDataset()

describe('data files', () => {
  it('parse and validate', () => {
    expect(errors, errors.join('\n')).toEqual([])
    expect(dataset).not.toBeNull()
  })
  it('attribute a plausible share of the network', () => {
    const p = prepare(dataset!, { evidence: 'all', unknowns: 'worst', today: todayIso() })
    const c = coverage(p)
    expect(c.attributed).toBeGreaterThan(0.4)
    expect(c.attributed).toBeLessThanOrEqual(1.0001)
    expect(c.entities).toBeGreaterThan(10)
  })
  it('keep the Kraken cluster sets as reported', () => {
    const kraken = dataset!.entities.find((e) => e.id === 'kraken')!
    expect(kraken.setups).toHaveLength(2)
    expect(kraken.setups.every((s) => s.kind === 'dvt' && s.threshold === 3 && s.nodes.length === 4)).toBe(true)
    expect(setupOutcome(kraken.setups[0], failingClient('execution', 'geth')).best).toBe('follows')
    expect(setupOutcome(kraken.setups[1], failingClient('execution', 'geth')).best).toBe('offline')
  })
  it('produce a verdict for every client', () => {
    const p = prepare(dataset!, { evidence: 'all', unknowns: 'worst', today: todayIso() })
    const geth = clientRisk(p, clientById('geth')!)
    expect(geth.exposure.best.follows).toBeGreaterThan(0)
    expect(geth.exposure.worst.follows + geth.exposure.worst.unknown).toBeLessThanOrEqual(1.0001)
  })
})
