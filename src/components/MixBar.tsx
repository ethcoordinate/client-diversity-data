// A provider's stake split by client on one layer. Segments keep registry order so a client always sits
// in the same place across rows; stake nobody has disclosed is hatched and sits last.
import type { CSSProperties } from 'react'
import clsx from 'clsx'
import { clientColor, clientName, clientsOf, MULTI, OTHER, UNKNOWN, type Layer } from '../data/clients'
import { pct } from '../data/model'

export const mixOrder = (layer: Layer): string[] => [...clientsOf(layer).map((c) => c.id), MULTI, OTHER, UNKNOWN]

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
