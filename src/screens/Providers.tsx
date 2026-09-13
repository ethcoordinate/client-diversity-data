// Every staking provider, largest first: what they run on each layer, how we know, and what single
// client would hurt them most. Searchable, because the reader usually arrives looking for one name.
import { useMemo, useState } from 'react'
import { LAYERS, type Layer } from '../data/clients'
import { entityMix, entityWeakSpots, pct, reportedOn, undisclosedLayers } from '../data/model'
import { LAYER_PLAIN, relativeAge } from '../data/language'
import { EvidenceChip } from '../components/basics'
import { MixBar } from '../components/MixBar'
import { WorstCaseNote } from '../components/WorstCase'
import { useData } from '../app/state'
import { useNavigation } from '../app/navigation'
import { IconSearch } from '../app/icons'
import type { Entity } from '../data/schema'

type Filter = 'all' | 'known' | 'unknown'

export function ProvidersScreen() {
  const { prepared, dataset } = useData()
  const nav = useNavigation()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return dataset.entities
      .filter((e) => !e.parent) // children are reached through their parent's panel
      .filter((e) => {
        const st = prepared.status.get(e.id)!
        if (filter === 'known') return e.umbrella ? true : st.state !== 'unknown'
        if (filter === 'unknown') return e.umbrella ? false : st.state === 'unknown'
        return true
      })
      .filter((e) => !q || e.name.toLowerCase().includes(q) || (prepared.children.get(e.id) ?? []).some((c) => c.name.toLowerCase().includes(q)))
      .sort((a, b) => b.share - a.share)
  }, [dataset, prepared, query, filter])

  const total = rows.reduce((sum, e) => sum + e.share, 0)

  return (
    <>
      <div className="screen-head">
        <h1>Staking providers</h1>
        <p className="lede">
          Exchanges, staking pools and node operators, biggest first. The two bars show which software their validators
          run — the striped part is stake whose software nobody has disclosed. Select a row for the full record.
        </p>
      </div>

      <WorstCaseNote variant="bar" />

      <div className="toolbar">
        <label className="field">
          <IconSearch />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search a provider" aria-label="Search providers" />
        </label>
        <label className="field">
          <select value={filter} onChange={(e) => setFilter(e.target.value as Filter)} aria-label="Filter by what is known">
            <option value="all">All providers</option>
            <option value="known">Has disclosed something</option>
            <option value="unknown">Has disclosed nothing</option>
          </select>
        </label>
        <span className="count">{rows.length} listed · {pct(total)} of all staked ETH</span>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Provider</th>
              <th className="num">Share</th>
              <th>What we know</th>
              <th>Reported</th>
              {LAYERS.map((l) => <th key={l}>{LAYER_PLAIN[l]}</th>)}
              <th>Worst single client</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((e) => <Row key={e.id} entity={e} onOpen={() => nav.go('providers', e.id)} />)}
          </tbody>
        </table>
      </div>
      {!rows.length && <p className="empty" style={{ marginTop: 12 }}>No provider matches “{query}”.</p>}

      <p className="note" style={{ marginTop: 12 }}>
        Shares are each provider's portion of all staked ETH, from {dataset.network.source}, {dataset.network.snapshot}.
      </p>
    </>
  )
}

function Row({ entity, onOpen }: { entity: Entity; onOpen(): void }) {
  const { prepared } = useData()
  const status = prepared.status.get(entity.id)!
  const children = prepared.children.get(entity.id) ?? []
  const weak = entityWeakSpots(prepared, entity).filter((w) => w.certain > 1e-6)
  const reported = reportedOn(prepared, entity)
  const undisclosed = undisclosedLayers(prepared, entity)
  return (
    <tr className="clickable" onClick={onOpen}>
      <td>
        <span className="entity-name">
          <button type="button" className="linkish">{entity.name}</button>
          {entity.umbrella && <span className="chip grey">{children.length} operators</span>}
        </span>
      </td>
      <td className="num">{pct(entity.share, 2)}</td>
      <td>{entity.umbrella ? <span className="chip grey">see operators</span> : <EvidenceChip state={status.state} />}</td>
      <td className="nowrap">
        {reported.date
          ? <><span className={reported.stale ? 'amber' : undefined}>{reported.date}</span><span className="tiny dim" style={{ display: 'block' }}>{relativeAge(reported.ageDays!)}</span></>
          : <span className="dim">never</span>}
      </td>
      {LAYERS.map((l: Layer) => (
        <td key={l}><MixBar mix={entityMix(prepared, entity, l)} layer={l} label={`${entity.name} · ${LAYER_PLAIN[l]}`} /></td>
      ))}
      <td className="small">
        {weak.length
          ? <span>{weak[0].client.name} <span className="dim">({pct(weak[0].certain)})</span></span>
          : undisclosed.length
            ? <span className="dim">not disclosed</span>
            : <span className="dim">none</span>}
      </td>
    </tr>
  )
}
