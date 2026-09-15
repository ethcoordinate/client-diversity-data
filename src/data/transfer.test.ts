import { describe, expect, it } from 'vitest'
import { applyTransfers, disclosedLayers } from './transfer'
import { clientRisk, entityMix, followsRange, prepare } from './model'
import { clientById } from './clients'
import { loadDataset } from './load'
import type { Entity } from './schema'

const base = (over: Partial<Entity>): Entity => ({ id: 'x', name: 'X', category: 'operator', share: 0, sources: [], setups: [], file: 'x.yaml', ...over })
const lido = base({ id: 'lido', name: 'Lido', category: 'liquid-staking', umbrella: true, share: 0.2 })
const lidoOp = base({
  id: 'lido-acme', name: 'Acme', parent: 'lido', share: 0.01, website: 'https://acme.example',
  sources: [{ type: 'public', date: '2026-08-24', url: 'https://report.example' }],
  mix: { consensus: { prysm: 0.8, obol: 0.2 } },
  setups: [{ id: 'g', label: 'Geth nodes', kind: 'single', share: 1, threshold: 1, nodes: [{ cl: 'unknown', el: 'geth' }] }],
})
// its own record: execution disclosed publicly, consensus not
const acme = base({
  id: 'acme', name: 'Acme', share: 0.03, website: 'https://www.acme.example/staking',
  sources: [{ type: 'public', date: '2026-04-30' }],
  setups: [{ id: 'n', label: 'Nethermind nodes', kind: 'single', share: 1, threshold: 1, nodes: [{ cl: 'unknown', el: 'nethermind' }] }],
})
const network = { snapshot: '2026-09-13', source: 't', staleAfterDays: 365 }
const today = '2026-09-15'

describe('transferring infrastructure from a Lido operator', () => {
  it('fills the layer a firm has not disclosed, from its Lido operator with the same website', () => {
    const out = applyTransfers([lido, lidoOp, acme]).find((e) => e.id === 'acme')!
    expect(out.transfer).toMatchObject({ from: 'lido-acme', layers: ['consensus'], date: '2026-08-24' })
    expect(out.mix?.consensus).toEqual({ prysm: 0.8, obol: 0.2 })
  })

  it("never overwrites a layer the firm disclosed itself, even where the two disagree", () => {
    const out = applyTransfers([lido, lidoOp, acme]).find((e) => e.id === 'acme')!
    expect(out.mix?.execution).toBeUndefined()
    expect(out.setups).toEqual(acme.setups)
    // and it says so: Nethermind for itself, Geth for Lido
    expect(out.transfer!.agreement).toEqual([{ layer: 'execution', same: false }])
  })

  it('does nothing once the firm discloses the layer itself', () => {
    const disclosed = { ...acme, mix: { consensus: { lighthouse: 1 } } }
    expect(applyTransfers([lido, lidoOp, disclosed]).find((e) => e.id === 'acme')!.transfer).toBeUndefined()
  })

  it('does not pair two firms that merely share a name', () => {
    const other = { ...acme, website: 'https://acme-other.example' }
    expect(applyTransfers([lido, lidoOp, other]).find((e) => e.id === 'acme')!.transfer).toBeUndefined()
  })

  it("records where the figures came from without moving the firm's own reporting date", () => {
    const out = applyTransfers([lido, lidoOp, acme]).find((e) => e.id === 'acme')!
    expect(out.sources.map((s) => s.type)).toEqual(['transferred', 'public'])
    const p = prepare({ network, entities: applyTransfers([lido, lidoOp, acme]) }, { evidence: 'all', today })
    expect(p.status.get('acme')!.verified).toBe('2026-04-30')
    expect(p.status.get('acme')!.state).toBe('public')
  })

  it('counts towards the risk figures, and a strict evidence policy leaves it out', () => {
    const entities = applyTransfers([lido, lidoOp, acme])
    const prysm = clientById('prysm')!
    const all = prepare({ network, entities }, { evidence: 'all', today })
    const fresh = prepare({ network, entities }, { evidence: 'fresh', today })
    const acmeAll = all.byId.get('acme')!
    expect(entityMix(all, acmeAll, 'consensus').prysm).toBeCloseTo(0.8)
    expect(entityMix(fresh, fresh.byId.get('acme')!, 'consensus').prysm ?? 0).toBe(0)
    // Prysm's confirmed share gains the transferred 80% of Acme's 3%
    expect(followsRange(clientRisk(all, prysm).exposure).min - followsRange(clientRisk(fresh, prysm).exposure).min).toBeCloseTo(0.024)
  })
})

describe('the transfers in the dataset', () => {
  const { dataset } = loadDataset()
  const transferred = dataset!.entities.filter((e) => e.transfer)

  it('pair exactly the firms that run validators both for Lido and under their own name', () => {
    expect(transferred.map((e) => `${e.id} <- ${e.transfer!.from}`).sort()).toEqual([
      'blockdaemon <- lido-blockdaemon', 'consensys <- lido-consensys', 'everstake <- lido-everstake', 'figment <- lido-figment',
      'p2p-org <- lido-p2p-org', 'rockx <- lido-rockx', 'stakefish <- lido-stakefish',
    ])
  })

  it('fill consensus only, since every one of them discloses its own execution clients', () => {
    for (const e of transferred) {
      expect(e.transfer!.layers).toEqual(['consensus'])
      expect(disclosedLayers(e)).toContain('execution')
    }
  })
})
