// Network risk. One question, answered per client, with the assumption that drives every number
// stated above the answer rather than hidden in a toolbar.
import { useMemo } from 'react'
import { LAYERS, type Layer } from '../data/clients'
import { clientRisks, compareRisk, coverage, followsRange, pct, type ClientRisk } from '../data/model'
import { LAYER_GLOSS, LAYER_PLAIN, VERDICT_PLAIN } from '../data/language'
import { Stat, VerdictChip } from '../components/basics'
import { RiskBar, RiskLegend } from '../components/RiskBar'
import { WorstCaseNote } from '../components/WorstCase'
import { useData } from '../app/state'
import { useNavigation } from '../app/navigation'

export function RiskScreen() {
  const { prepared, policy } = useData()
  const nav = useNavigation()
  const risks = useMemo(
    () => Object.fromEntries(LAYERS.map((l) => [l, clientRisks(prepared, l).sort(compareRisk)])) as Record<Layer, ClientRisk[]>,
    [prepared],
  )
  const cov = useMemo(() => coverage(prepared), [prepared])
  const worst = [...risks.consensus, ...risks.execution].sort(compareRisk)[0]
  const known = cov.confirmed + cov.public + (policy.evidence === 'all' ? cov.stale + cov.estimate : 0)
  const undisclosed = cov.unknown + cov.unattributed

  return (
    <>
      <div className="screen-head">
        <h1>Network risk</h1>
        <p className="lede">
          <b>If one client had a bug today, what would happen?</b> Every Ethereum validator runs two pieces of independent software: one to agree on blocks, one to process
          transactions. Several teams write each. If one of them shipped a bug and enough validators were running it,
          they could all follow the same broken chain together — and the rest of the network could not outvote them.
          This page estimates how close we are to that, one client at a time.
        </p>
      </div>

      <WorstCaseNote variant="wide" />

      <div className="section">
        <div className="stats">
          <Stat label="Biggest single risk" value={worst.client.name}
            small={<VerdictChip verdict={worst.verdict} />}
            tone={worst.verdict === 'low' ? 'ok' : worst.verdict === 'elevated' ? 'warn' : 'danger'} />
          <Stat label="Stake we can account for" value={pct(known)}
            small={`${pct(cov.confirmed)} told us directly · ${pct(cov.public)} said publicly`} />
          <Stat label="Nobody has disclosed" value={pct(undisclosed)} tone="warn"
            small="always counted as worst case, never guessed at" />
          <Stat label="Providers with data" value={`${cov.withData} of ${cov.entities}`}
            small={`${cov.needingOutreach} have published nothing`} />
        </div>
      </div>

      {LAYERS.map((layer) => (
        <div className="section" key={layer}>
          <h2>{LAYER_PLAIN[layer]}</h2>
          <p className="sub">{LAYER_GLOSS[layer]}</p>
          <div className="card">
            <div className="risk-list">
              {risks[layer].map((r) => <RiskRow key={r.client.id} risk={r} onOpen={() => nav.go('clients', r.client.id)} />)}
            </div>
          </div>
        </div>
      ))}

      <div className="section">
        <div className="card">
          <h3>How to read the bars</h3>
          <RiskLegend />
          <div style={{ marginTop: 14, display: 'grid', gap: 8 }}>
            {(['critical', 'high', 'elevated', 'low'] as const).map((v) => (
              <div key={v} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                <span style={{ flex: 'none', minWidth: 108 }}><VerdictChip verdict={v} /></span>
                <span className="note" style={{ flex: 1 }}>{VERDICT_PLAIN[v]}</span>
              </div>
            ))}
          </div>
          <p className="note" style={{ marginTop: 12 }}>
            The line marked ⅔ is the threshold that matters: two thirds of all staked ETH agreeing is enough to confirm
            blocks. If that much followed a bug, the broken chain would look finished and settled to everyone watching.
          </p>
        </div>
      </div>
    </>
  )
}

function RiskRow({ risk, onOpen }: { risk: ClientRisk; onOpen(): void }) {
  const { min, max } = followsRange(risk.exposure)
  const spread = max - min > 1e-4
  return (
    <button type="button" className="risk-row" onClick={onOpen}>
      <span className="risk-name">
        <b>{risk.client.name}</b>
        <VerdictChip verdict={risk.verdict} />
      </span>
      <RiskBar exposure={risk.exposure} label={`${risk.client.name}: what happens to the network's stake`} />
      <span className="risk-figure">
        <b className="big">{spread ? `${pct(min)}–${pct(max)}` : pct(min)}</b>
        <span className="cap">{spread ? 'would follow the bug' : 'would follow the bug'}</span>
      </span>
    </button>
  )
}
