// Every claim on this site, with its receipt. Public sources link out in full. Where a provider answered
// privately, the entry records that it happened and when - never what was said.
import { useMemo } from 'react'
import type { CSSProperties } from 'react'
import { coverage, pct } from '../data/model'
import { EVIDENCE_PLAIN, SOURCE_HINT, SOURCE_PLAIN } from '../data/language'
import { ExternalLink, SourceChip, hostOf } from '../components/basics'
import { useEntityPanel } from '../components/EntityPanel'
import { useData } from '../app/state'
import { SOURCE_TYPES } from '../data/schema'
import { IconLock } from '../app/icons'

const BANDS: { key: keyof ReturnType<typeof coverage>; label: string; color: string; hatch?: boolean }[] = [
  { key: 'confirmed', label: EVIDENCE_PLAIN.confirmed, color: 'var(--purple)' },
  { key: 'public', label: EVIDENCE_PLAIN.public, color: 'var(--info)' },
  { key: 'estimate', label: EVIDENCE_PLAIN.estimate, color: 'var(--unknown)' },
  { key: 'stale', label: EVIDENCE_PLAIN.stale, color: 'var(--warn)', hatch: true },
  { key: 'unknown', label: 'Not disclosed', color: 'var(--danger)', hatch: true },
  { key: 'unattributed', label: 'Outside every listed provider', color: 'var(--surface-2)' },
]

export function SourcesScreen() {
  const { prepared, dataset } = useData()
  const { open } = useEntityPanel()
  const cov = useMemo(() => coverage(prepared), [prepared])
  const log = useMemo(
    () => dataset.entities.flatMap((e) => e.sources.map((s) => ({ e, s }))).sort((a, b) => b.s.date.localeCompare(a.s.date) || b.e.share - a.e.share),
    [dataset],
  )

  return (
    <>
      <div className="screen-head">
        <h1>Where this comes from</h1>
        <p className="lede">
          Nothing here is guessed at without saying so. Each record below is a provider telling the world — or telling us —
          what their validators run, and every public one links to the original.
        </p>
      </div>

      <div className="section">
        <div className="card">
          <h3>What the network's stake rests on</h3>
          <div className="bar" style={{ marginTop: 4 }} role="img" aria-label="Evidence behind the network's stake">
            {BANDS.filter((b) => (cov[b.key] as number) > 1e-6).map((b) => (
              <i key={b.key} style={{
                flex: `${cov[b.key]} 1 0%`,
                background: b.hatch ? `repeating-linear-gradient(135deg, ${b.color} 0 4px, transparent 4px 8px)` : b.color,
              } as CSSProperties} title={`${b.label}: ${pct(cov[b.key] as number)}`} />
            ))}
          </div>
          <div className="legend">
            {BANDS.map((b) => (
              <span key={b.key}>
                <i style={{ background: b.hatch ? `repeating-linear-gradient(135deg, ${b.color} 0 3px, transparent 3px 6px)` : b.color, border: '1px solid var(--line-2)' } as CSSProperties} />
                {b.label} {pct(cov[b.key] as number)}
              </span>
            ))}
          </div>
          <p className="note" style={{ marginTop: 10 }}>
            Records go stale {dataset.network.staleAfterDays} days after their newest source — validator setups change, and an
            old answer is not a current one.
          </p>
        </div>
      </div>

      <div className="section">
        <h2>Grades of evidence</h2>
        <div className="cards two" style={{ marginTop: 12 }}>
          {[...SOURCE_TYPES, 'transferred' as const].map((t) => (
            <div className="card" key={t}>
              <h3 style={{ marginBottom: 6 }}><SourceChip type={t} /></h3>
              <p className="note">{SOURCE_HINT[t]}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="section">
        <div className="card" style={{ borderColor: 'var(--brand-line)', background: 'var(--brand-soft)' }}>
          <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}><IconLock style={{ width: 15, height: 15 }} />On private answers</h3>
          <p className="note">
            Some providers will tell us what they run but would rather not publish it themselves. This site is built from
            a private working dataset, and the step that produces this repository drops the message, the sender and any
            contact details, keeping only the date and the clients named. That is why those rows read
            “{SOURCE_PLAIN.private}” and carry no quote and no link. If you would rather see the wording in full, ask the
            provider to publish it — we will link to it the moment they do.
          </p>
        </div>
      </div>

      <div className="section">
        <h2>Every source · {log.length}</h2>
        <p className="sub">Newest first.</p>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Date</th><th>Provider</th><th>How we know</th><th>Link</th><th>What it says</th></tr></thead>
            <tbody>
              {log.map(({ e, s }, i) => (
                <tr key={i}>
                  <td className="nowrap">{s.date}</td>
                  <td><button type="button" className="linkish" onClick={() => open(e.id)}>{e.name}</button></td>
                  <td><SourceChip type={s.type} /></td>
                  <td>{s.url ? <ExternalLink href={s.url}>{hostOf(s.url)}</ExternalLink> : <span className="dim">—</span>}</td>
                  <td className="muted" style={{ minWidth: '32ch', maxWidth: '62ch' }}>{s.note ?? <span className="dim">{SOURCE_HINT[s.type]}</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  )
}
