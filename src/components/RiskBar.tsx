// What happens to the network's stake if one client breaks. Four bands, left to right: known to follow
// the bug, could follow it (hatched, nobody has said), stops attesting, keeps working. The line at two
// thirds is the point where the broken chain could confirm blocks on its own.
import type { CSSProperties } from 'react'
import { pct, type Exposure } from '../data/model'

export function RiskBar({ exposure, label }: { exposure: Exposure; label: string }) {
  const { best, worst } = exposure
  const follows = best.follows
  const maybe = Math.max(0, worst.follows + worst.unknown - best.follows)
  const offline = worst.offline
  const fine = Math.max(0, 1 - follows - maybe - offline)
  const title = `${label}\nFollows the bug: ${pct(follows)}${maybe > 1e-6 ? ` (up to ${pct(follows + maybe)} - not everyone has disclosed)` : ''}\nStops attesting: ${pct(offline)}\nKeeps working: ${pct(fine)}`
  const seg = (cls: string, v: number) => v > 1e-6 ? <i className={cls} style={{ flex: `${v} 1 0%` } as CSSProperties} /> : null
  return (
    <div className="bar-wrap">
      <div className="bar" role="img" aria-label={title} title={title}>
        {seg('follows', follows)}
        {seg('maybe', maybe)}
        {seg('offline', offline)}
        {seg('fine', fine)}
        <span className="mark" aria-hidden="true" />
      </div>
    </div>
  )
}

export function RiskLegend() {
  return (
    <div className="legend">
      <span><i style={{ ['--sw' as string]: 'var(--danger)' } as CSSProperties} />Known to follow the bug</span>
      <span><i style={{ background: 'repeating-linear-gradient(135deg, var(--danger) 0 3px, var(--danger-soft) 3px 6px)' }} />Could follow it — not disclosed</span>
      <span><i style={{ ['--sw' as string]: 'var(--warn)' } as CSSProperties} />Stops attesting</span>
      <span><i style={{ ['--sw' as string]: 'var(--ok-soft)', border: '1px solid var(--line-2)' } as CSSProperties} />Keeps working</span>
    </div>
  )
}
