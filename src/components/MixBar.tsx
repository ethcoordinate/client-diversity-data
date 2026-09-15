// A provider's stake split by client on one layer. Segments keep registry order so a client always sits
// in the same place across rows; stake nobody has disclosed is hatched and sits last.
import type { CSSProperties } from 'react'
import clsx from 'clsx'
import { clientColor, clientName, clientsOf, isMixId, isMultiKind, MULTI_KINDS, OTHER, UNKNOWN, type Layer } from '../data/clients'
import { LAYER_PLAIN } from '../data/language'
import { pct } from '../data/model'

export const mixOrder = (layer: Layer): string[] => [...clientsOf(layer).map((c) => c.id), ...MULTI_KINDS.filter((id) => isMixId(layer, id)), OTHER, UNKNOWN]

export function MixBar({ mix, layer, size, label }: { mix: Record<string, number>; layer: Layer; size?: 'tall'; label: string }) {
  const parts = mixOrder(layer).map((id) => [id, mix[id] ?? 0] as const).filter(([, v]) => v > 1e-6)
  if (!parts.length) return <span className="dim">—</span>
  const title = `${label}\n` + parts.map(([id, v]) => `${clientName(id)} ${pct(v)}`).join('\n')
  return (
    <div className={clsx('mix', size)} role="img" aria-label={title} title={title}>
      {parts.map(([id, v]) => <i key={id} className={clsx(id === UNKNOWN && 'unknown')} style={{ flex: `${v} 1 0%`, ['--sw' as string]: clientColor(id) } as CSSProperties} />)}
    </div>
  )
}

/** Only the clients actually present, so a reader is not asked to scan twelve names to find three. */
export function MixLegend({ mix, layer }: { mix: Record<string, number>; layer: Layer }) {
  const parts = mixOrder(layer).map((id) => [id, mix[id] ?? 0] as const).filter(([, v]) => v > 1e-6)
  return (
    <div className="legend">
      {parts.map(([id, v]) => (
        <span key={id}><i className={clsx(id === UNKNOWN && 'hatch')} style={{ ['--sw' as string]: clientColor(id) } as CSSProperties} />{clientName(id)} {pct(v)}</span>
      ))}
    </div>
  )
}

/**
 * What each colour means in one column of mix bars. A table has no room for a legend per row, and the
 * same colour is a different client in the consensus and execution columns - blue is Prysm in one and
 * Geth in the other - so each column gets its own key. Vouch, SSV and Obol share a colour, so they share
 * a swatch and are named together.
 */
export function MixKey({ layer, ids }: { layer: Layer; ids: ReadonlySet<string> }) {
  const present = mixOrder(layer).filter((id) => ids.has(id))
  const clients = present.filter((id) => !isMultiKind(id) && id !== OTHER && id !== UNKNOWN)
  const multi = present.filter(isMultiKind)
  const swatch = (id: string) => ({ ['--sw' as string]: clientColor(id) }) as CSSProperties
  return (
    <div className="legend mix-key">
      <span className="mix-key-layer">{LAYER_PLAIN[layer]}</span>
      {clients.map((id) => <span key={id}><i style={swatch(id)} />{clientName(id)}</span>)}
      {multi.length > 0 && <span title="Several consensus clients at once"><i style={swatch(multi[0])} />{multi.map(clientName).join(' · ')} <span className="dim">(several clients at once)</span></span>}
      {present.includes(OTHER) && <span><i style={swatch(OTHER)} />{clientName(OTHER)}</span>}
      {present.includes(UNKNOWN) && <span><i className="hatch" />Not disclosed</span>}
    </div>
  )
}
