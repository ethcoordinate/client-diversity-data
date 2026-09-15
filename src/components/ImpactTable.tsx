// Who a bug hits, and how hard. Two different questions, and the second is the one that reads as
// danger: a provider's share of the network says how much it moves the headline, but the share of its
// OWN stake says whether it is wiped out. A row showing 3.90% of the network is easy to skim past
// until you see that it is all of that provider's validators.
import type { CSSProperties } from 'react'
import { pct, type Contributor } from '../data/model'
import type { Layer } from '../data/clients'
import { transferTooltip } from './basics'
import { IconAlert } from '../app/icons'
import { useNavigation } from '../app/navigation'

const range = (min: number, max: number, digits = 2) =>
  max - min > 1e-4 ? `${pct(min, digits)}–${pct(max, digits)}` : pct(min, digits)

function Impact({ row }: { row: Contributor }) {
  const sure = row.ownFollows
  const maybe = Math.max(0, row.ownFollowsMax - row.ownFollows)
  const total = row.ownFollowsMax
  const label = range(row.ownFollows, row.ownFollowsMax, 0)
  return (
    <div className="impact" title={`${pct(row.ownFollows)} of ${row.entity.name}'s stake is confirmed to follow; up to ${pct(row.ownFollowsMax)} could`}>
      <span className="impact-track" role="img" aria-label={label}>
        <i className="sure" style={{ flex: `${sure} 1 0%` } as CSSProperties} />
        <i className="maybe" style={{ flex: `${maybe} 1 0%` } as CSSProperties} />
        <i style={{ flex: `${Math.max(0, 1 - total)} 1 0%` } as CSSProperties} />
      </span>
      <span className="impact-figure" style={{ color: total > 0.66 ? 'var(--danger)' : undefined, fontWeight: total > 0.66 ? 600 : undefined }}>{label}</span>
    </div>
  )
}

export function ImpactTable({ rows, subject, layers }: { rows: Contributor[]; subject: string; /** layers the failing clients are on */ layers: Layer[] }) {
  const nav = useNavigation()
  if (!rows.length) return <p className="empty">No listed provider would be affected by {subject}.</p>
  const wipedOut = rows.filter((r) => r.ownFollows > 0.999).length
  const atRisk = rows.filter((r) => r.ownFollows <= 0.999 && r.ownFollowsMax > 0.999).length
  return (
    <>
      <p className="sub">
        <b>{rows.length}</b> providers would be affected.
        {wipedOut > 0 && <> <b className="red">{wipedOut}</b> would have <b>every one</b> of their validators follow the broken chain.</>}
        {atRisk > 0 && <> Another <b>{atRisk}</b> could, depending on what they have not disclosed.</>}
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Provider</th>
              <th className="num">Their size</th>
              <th className="num">Stake put on the broken chain</th>
              <th>How much of their own stake</th>
              <th className="num">Stops attesting</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.entity.id} className="clickable" onClick={() => nav.go('providers', r.entity.id)}>
                <td>
                  <button type="button" className="linkish">{r.entity.name}</button>
                  {r.entity.transfer?.layers.some((l) => layers.includes(l)) && <span title={transferTooltip(r.entity)}><IconAlert className="transfer-icon" aria-label="Transferred from Lido" /></span>}
                </td>
                <td className="num dim">{pct(r.share, 2)}</td>
                <td className="num">
                  {r.followsMax > 1e-9
                    ? <span style={{ color: r.follows > 1e-9 ? 'var(--danger)' : undefined }}>{range(r.follows, r.followsMax)}</span>
                    : <span className="dim">—</span>}
                </td>
                <td><Impact row={r} /></td>
                <td className="num">{r.offline > 1e-6 ? pct(r.offline, 2) : <span className="dim">—</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="note" style={{ marginTop: 10 }}>
        <b>Stake put on the broken chain</b> is a share of <b>all</b> staked ETH — it is what moves the figure at the top
        of this page. <b>How much of their own stake</b> is the same damage measured against that one provider, which is
        what tells you whether they are in trouble. Solid is confirmed; striped is stake they have not disclosed.
      </p>
    </>
  )
}
