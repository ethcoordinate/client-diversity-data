// One client at a time: who writes it, how much stake is known to run it, and which providers would
// carry it onto a broken chain.
import { useMemo } from 'react'
import { CLIENTS, LAYERS, clientById, type Layer } from '../data/clients'
import { clientRisk, clientRisks, compareRisk, followsRange, pct } from '../data/model'
import { LAYER_GLOSS, LAYER_PLAIN, VERDICT_PLAIN } from '../data/language'
import { Stat, VerdictChip } from '../components/basics'
import { RiskBar, RiskLegend } from '../components/RiskBar'
import { ImpactTable } from '../components/ImpactTable'
import { WorstCaseNote } from '../components/WorstCase'
import { useData } from '../app/state'
import { useNavigation } from '../app/navigation'
import { IconExternal } from '../app/icons'

export function ClientsScreen() {
  const nav = useNavigation()
  const selected = nav.param ? clientById(nav.param) : undefined
  return selected ? <ClientDetail id={selected.id} /> : <ClientList />
}

function ClientList() {
  const { prepared } = useData()
  const nav = useNavigation()
  const risks = useMemo(() => Object.fromEntries(LAYERS.map((l) => [l, clientRisks(prepared, l).sort(compareRisk)])), [prepared]) as Record<Layer, ReturnType<typeof clientRisks>>
  return (
    <>
      <div className="screen-head">
        <h1>Clients</h1>
        <p className="lede">
          Independent teams write Ethereum's validator software. That independence is the safety net: a bug in one
          should never be a bug in all of them. It only works if the stake is genuinely spread across them.
        </p>
      </div>

      <WorstCaseNote variant="bar" />
      {LAYERS.map((layer) => (
        <div className="section" key={layer}>
          <h2>{LAYER_PLAIN[layer]}</h2>
          <p className="sub">{LAYER_GLOSS[layer]}</p>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Client</th><th>Built by</th><th>Language</th><th className="num">Would follow a bug</th><th>Verdict</th></tr>
              </thead>
              <tbody>
                {risks[layer].map((r) => {
                  const { min, max } = followsRange(r.exposure)
                  return (
                    <tr key={r.client.id} className="clickable" onClick={() => nav.go('clients', r.client.id)}>
                      <td><span className="entity-name"><span className="tag"><i style={{ ['--sw' as string]: r.client.color }} /></span><button type="button" className="linkish">{r.client.name}</button></span></td>
                      <td className="muted">{r.client.team}</td>
                      <td className="muted">{r.client.language}</td>
                      <td className="num">{max - min > 1e-4 ? `${pct(min)}–${pct(max)}` : pct(min)}</td>
                      <td><VerdictChip verdict={r.verdict} /></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </>
  )
}

function ClientDetail({ id }: { id: string }) {
  const { prepared } = useData()
  const nav = useNavigation()
  const client = CLIENTS.find((c) => c.id === id)!
  const risk = useMemo(() => clientRisk(prepared, client), [prepared, client])
  const { min, max } = followsRange(risk.exposure)
  return (
    <>
      <div className="screen-head">
        <button type="button" className="linkish" onClick={() => nav.go('clients')} style={{ marginBottom: 8 }}>← All clients</button>
        <h1><span className="tag" style={{ verticalAlign: 2 }}><i style={{ ['--sw' as string]: client.color, width: 14, height: 14 }} /></span> {client.name}</h1>
        <p className="lede">
          {LAYER_PLAIN[client.layer]} written by {client.team} in {client.language}.{' '}
          <a href={client.url} target="_blank" rel="noopener noreferrer">Source code <IconExternal style={{ width: 12, height: 12, verticalAlign: -1 }} /></a>
        </p>
      </div>

      <WorstCaseNote variant="bar" />

      <div className="stats">
        <Stat label="Known to follow a bug" value={pct(min)} small="stake whose provider has named this client" tone={min > 0.33 ? 'danger' : undefined} />
        <Stat label="Could follow a bug" value={pct(max)} small="adding stake nobody has disclosed" tone={max > 0.66 ? 'danger' : 'warn'} />
        <Stat label="Keeps working" value={pct(risk.exposure.worst.fine)} small="confirmed to stay on the valid chain" tone={risk.exposure.worst.fine >= 2 / 3 ? 'ok' : undefined} />
        <Stat label="Verdict" value={<VerdictChip verdict={risk.verdict} />} small={VERDICT_PLAIN[risk.verdict]} />
      </div>

      <div className="section">
        <div className="card">
          <h3>If {client.name} shipped a consensus bug</h3>
          <RiskBar exposure={risk.exposure} label={`${client.name}: what happens to the network's stake`} />
          <RiskLegend />
        </div>
      </div>

      <div className="section">
        <h2>Who would be caught by it</h2>
        <ImpactTable rows={risk.contributors} subject={`a ${client.name} bug`} layers={[client.layer]} />
      </div>
    </>
  )
}
