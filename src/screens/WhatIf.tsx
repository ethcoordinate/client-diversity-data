// Pick the software you want to imagine breaking and watch the network's stake divide. Multiple clients
// can break at once - a shared library bug, or a bad release that several teams pulled in.
import { useMemo, useState } from 'react'
import clsx from 'clsx'
import { CLIENTS, LAYERS, clientById, clientColor, type Layer } from '../data/clients'
import { contributors, exposureOf, failingCount, failingSet, followsRange, pct, verdict } from '../data/model'
import { LAYER_PLAIN, VERDICT_PLAIN } from '../data/language'
import { Stat, VerdictChip } from '../components/basics'
import { RiskBar, RiskLegend } from '../components/RiskBar'
import { useEntityPanel } from '../components/EntityPanel'
import { useData } from '../app/state'
import { useNavigation } from '../app/navigation'

export function WhatIfScreen() {
  const { prepared } = useData()
  const nav = useNavigation()
  const { open } = useEntityPanel()
  // The hash carries the scenario, so a link reproduces exactly what the reader was looking at.
  const initial = useMemo(() => (nav.param ?? '').split('+').filter((id) => clientById(id)), [nav.param])
  const [picked, setPicked] = useState<string[]>(initial)

  const toggle = (id: string) => {
    const next = picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]
    setPicked(next)
    nav.go('whatif', next.length ? next.join('+') : undefined)
  }

  const failing = useMemo(
    () => failingSet(picked.filter((id) => clientById(id)?.layer === 'consensus'), picked.filter((id) => clientById(id)?.layer === 'execution')),
    [picked],
  )
  const exposure = useMemo(() => exposureOf(prepared.atoms, failing, prepared.policy, prepared.dataset.network), [prepared, failing])
  const rows = useMemo(() => (failingCount(failing) ? contributors(prepared, failing) : []), [prepared, failing])
  const { min, max } = followsRange(exposure)
  const v = verdict(exposure)
  const chosen = picked.map((id) => clientById(id)!).filter(Boolean)

  return (
    <>
      <div className="screen-head">
        <h1>What if…</h1>
        <p className="lede">
          Choose the software you want to imagine failing. The most likely real version of this is one team shipping a
          bad release; picking several at once stands in for a bug in something they all depend on.
        </p>
      </div>

      {LAYERS.map((layer: Layer) => (
        <div className="section" key={layer}>
          <h2 style={{ fontSize: 15 }}>{LAYER_PLAIN[layer]}</h2>
          <div className="btn-row" style={{ marginTop: 8 }}>
            {CLIENTS.filter((c) => c.layer === layer).map((c) => (
              <button key={c.id} type="button" className={clsx('btn', picked.includes(c.id) && 'primary')}
                aria-pressed={picked.includes(c.id)} onClick={() => toggle(c.id)}>
                <span className="tag"><i style={{ ['--sw' as string]: picked.includes(c.id) ? 'currentColor' : clientColor(c.id) }} /></span>
                {c.name}
              </button>
            ))}
          </div>
        </div>
      ))}

      {!chosen.length ? (
        <div className="section"><p className="empty">Pick at least one client above to run the scenario.</p></div>
      ) : (
        <>
          <div className="section">
            <h2>If {chosen.map((c) => c.name).join(' and ')} broke at the same time</h2>
            <div className="stats" style={{ marginTop: 12 }}>
              <Stat label="Follows the broken chain" value={max - min > 1e-4 ? `${pct(min)}–${pct(max)}` : pct(min)}
                small={max - min > 1e-4 ? 'the range is this wide because not everyone has disclosed' : 'all relevant stake is accounted for'}
                tone={max > 0.66 ? 'danger' : 'warn'} />
              <Stat label="Stops attesting" value={pct(exposure.worst.offline)} small="cannot sign either way — earns nothing for a while" />
              <Stat label="Keeps working" value={pct(exposure.worst.fine)} small="carries on confirming the valid chain" tone={exposure.worst.fine >= 2 / 3 ? 'ok' : undefined} />
              <Stat label="Outcome" value={<VerdictChip verdict={v} />} small={VERDICT_PLAIN[v]} />
            </div>
            <div className="card" style={{ marginTop: 14 }}>
              <RiskBar exposure={exposure} label="What happens to the network's stake" />
              <RiskLegend />
            </div>
          </div>

          <div className="section">
            <h2>Who it hits</h2>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Provider</th><th className="num">Follows</th><th className="num">Stops attesting</th><th className="num">Not disclosed</th></tr></thead>
                <tbody>
                  {rows.map((c) => (
                    <tr key={c.entity.id} className="clickable" onClick={() => open(c.entity.id)}>
                      <td><button type="button" className="linkish">{c.entity.name}</button></td>
                      <td className="num">{c.follows > 1e-6 ? pct(c.follows, 2) : '—'}</td>
                      <td className="num">{c.offline > 1e-6 ? pct(c.offline, 2) : '—'}</td>
                      <td className="num dim">{c.unknown > 1e-6 ? pct(c.unknown, 2) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </>
  )
}
