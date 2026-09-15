// Infrastructure transferred from a firm's Lido operation.
//
// A node operator that runs validators both for Lido and under its own name very likely runs both on the
// same infrastructure. So where its own record leaves a layer undisclosed but its Lido operator record
// discloses that layer, the site shows the Lido figures for it - as a declared mix, marked as a transfer,
// and graded as an inference rather than a disclosure. A layer the firm has disclosed for itself is never
// overwritten: the moment it publishes its own figures, they replace the transfer.
import { LAYERS, UNKNOWN, type Layer } from './clients'
import type { Entity, Source } from './schema'

export const LIDO = 'lido'

const domain = (url?: string): string | undefined =>
  url?.replace(/^[a-z]+:\/\//i, '').replace(/^www\./i, '').split('/')[0].toLowerCase() || undefined

/** Layers a record states itself: a declared mix, or a setup node that names the client. */
export function disclosedLayers(e: Entity): Layer[] {
  return LAYERS.filter((layer) =>
    Object.keys(e.mix?.[layer] ?? {}).length > 0
    || e.setups.some((s) => s.nodes.some((n) => (layer === 'consensus' ? n.cl : n.el) !== UNKNOWN)))
}

/** A record's split per client on one layer: its declared mix, or else its setups with each node weighted equally. Undisclosed stake is left out. */
export function layerSplit(e: Entity, layer: Layer): Record<string, number> {
  const declared = e.mix?.[layer]
  if (declared && Object.keys(declared).length) return { ...declared }
  const out: Record<string, number> = {}
  for (const s of e.setups) for (const n of s.nodes) {
    const id = layer === 'consensus' ? n.cl : n.el
    if (id !== UNKNOWN) out[id] = (out[id] ?? 0) + s.share / s.nodes.length
  }
  return out
}

const clientSet = (split: Record<string, number>) => Object.keys(split).filter((k) => split[k] > 1e-9).sort().join(',')

/**
 * The firm's own record for a Lido operator: the same id without the `lido-` prefix, and the same website.
 * The website check keeps two different firms that merely share a slug from being treated as one.
 */
export function standaloneTwin(op: Entity, byId: ReadonlyMap<string, Entity>): Entity | undefined {
  if (op.parent !== LIDO || !op.id.startsWith(`${LIDO}-`)) return undefined
  const twin = byId.get(op.id.slice(LIDO.length + 1))
  if (!twin || twin.parent || twin.umbrella) return undefined
  const a = domain(op.website)
  return a && a === domain(twin.website) ? twin : undefined
}

export function applyTransfers(entities: Entity[]): Entity[] {
  const byId = new Map(entities.map((e) => [e.id, e]))
  const replaced = new Map<string, Entity>()
  for (const op of entities) {
    const twin = standaloneTwin(op, byId)
    if (!twin) continue
    const own = disclosedLayers(twin)
    const theirs = disclosedLayers(op)
    const layers = LAYERS.filter((l) => !own.includes(l) && theirs.includes(l))
    const basis = op.sources[0]
    if (!layers.length || !basis) continue
    const mix = { ...twin.mix }
    for (const layer of layers) mix[layer] = layerSplit(op, layer)
    const agreement = LAYERS.filter((l) => own.includes(l) && theirs.includes(l))
      .map((layer) => ({ layer, same: clientSet(layerSplit(twin, layer)) === clientSet(layerSplit(op, layer)) }))
    const which = layers.join(' and ')
    const source: Source = {
      type: 'transferred',
      date: basis.date,
      url: basis.url,
      note: `${which[0].toUpperCase()}${which.slice(1)} clients are not disclosed for ${twin.name}'s own validators, so this record shows the ones it runs as a Lido node operator. A firm is likely to run both on the same infrastructure, but this is an inference, not a disclosure.`,
    }
    replaced.set(twin.id, {
      ...twin,
      mix,
      sources: [...twin.sources, source].sort((a, b) => b.date.localeCompare(a.date)),
      transfer: { from: op.id, layers, date: basis.date, agreement },
    })
  }
  return entities.map((e) => replaced.get(e.id) ?? e)
}
