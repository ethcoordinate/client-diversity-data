// Every staking provider, largest first: what they run on each layer, how we know, and what single
// client would hurt them most. Searchable, because the reader usually arrives looking for one name.
//
// A provider whose validators are actually run by named operators (Lido) lists those operators as
// indented rows beneath it rather than hiding them behind its own record. Their shares are portions of
// the whole network, so a group reads as a breakdown of the row above it.
import { useMemo, useState } from 'react'
import clsx from 'clsx'
import { LAYERS, type Layer } from '../data/clients'
import { entityMix, entityWeakSpots, pct, reportedOn, undisclosedLayers } from '../data/model'
import { LAYER_PLAIN, relativeAge } from '../data/language'
import { EvidenceChip, recordEditUrl, TransferFlag } from '../components/basics'
import { MixBar, MixKey } from '../components/MixBar'
import { WorstCaseNote } from '../components/WorstCase'
import { useData } from '../app/state'
import { useNavigation } from '../app/navigation'
import { IconSearch, IconChevron, IconGithub } from '../app/icons'
import type { Entity } from '../data/schema'

type Filter = 'all' | 'known' | 'unknown'

interface RowItem { entity: Entity; parent?: Entity; last?: boolean }

export function ProvidersScreen() {
  const { prepared, dataset } = useData()
  const nav = useNavigation()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set())

  const { rows, groups, operators } = useMemo(() => {
    const q = query.trim().toLowerCase()
    const textMatch = (e: Entity) => !q || e.name.toLowerCase().includes(q)
    const stateMatch = (e: Entity) => {
      if (filter === 'all') return true
      const st = prepared.status.get(e.id)!
      return filter === 'known' ? st.state !== 'unknown' : st.state === 'unknown'
    }
    const out: RowItem[] = []
    let groups = 0
    let operators = 0
    for (const entity of dataset.entities.filter((e) => !e.parent).sort((a, b) => b.share - a.share)) {
      const kids = (prepared.children.get(entity.id) ?? []).slice().sort((a, b) => b.share - a.share)
      if (!kids.length) {
        if (textMatch(entity) && stateMatch(entity)) out.push({ entity })
        continue
      }
      // Searching the umbrella's name means "show me its operators", not just the umbrella row.
      const nameHit = textMatch(entity)
      const visible = kids.filter((k) => (nameHit || textMatch(k)) && stateMatch(k))
      if (!visible.length && !(nameHit && filter === 'all')) continue
      groups++
      out.push({ entity })
      // A search should never bury its own results behind a collapsed group.
      if (!collapsed.has(entity.id) || q) {
        operators += visible.length
        visible.forEach((k, i) => out.push({ entity: k, parent: entity, last: i === visible.length - 1 }))
      }
    }
    return { rows: out, groups, operators }
  }, [dataset, prepared, query, filter, collapsed])

  // Every client that appears in either column, so each key lists exactly what the bars can show.
  const keyIds = useMemo(() => {
    const present = (layer: Layer) => new Set(dataset.entities.filter((e) => !e.parent)
      .flatMap((e) => Object.entries(entityMix(prepared, e, layer)).filter(([, v]) => v > 1e-6).map(([id]) => id)))
    return { consensus: present('consensus'), execution: present('execution') } satisfies Record<Layer, ReadonlySet<string>>
  }, [dataset, prepared])

  // Operators sit inside their umbrella's share, so only top-level rows count towards the total.
  const listed = rows.filter((r) => !r.parent)
  const total = listed.reduce((sum, r) => sum + r.entity.share, 0)

  const toggle = (id: string) => setCollapsed((prev) => {
    const next = new Set(prev)
    if (!next.delete(id)) next.add(id)
    return next
  })

  return (
    <>
      <div className="screen-head">
        <h1>Staking providers</h1>
        <p className="lede">
          Exchanges, staking pools and node operators, biggest first. The two bars show which software their validators
          run — the striped part is stake whose software nobody has disclosed. Indented rows are the operators running
          validators for the provider above them. Select any row for the full record.
        </p>
      </div>

      <WorstCaseNote variant="bar" />

      <div className="toolbar">
        <label className="field">
          <IconSearch />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search a provider or operator" aria-label="Search providers and operators" />
        </label>
        <label className="field">
          <select value={filter} onChange={(e) => setFilter(e.target.value as Filter)} aria-label="Filter by what is known">
            <option value="all">All providers</option>
            <option value="known">Has disclosed something</option>
            <option value="unknown">Has disclosed nothing</option>
          </select>
        </label>
        <span className="count">
          {listed.length} listed{operators > 0 && ` · ${operators} operator${operators === 1 ? '' : 's'} under ${groups === 1 ? 'one of them' : `${groups} of them`}`} · {pct(total)} of all staked ETH
        </span>
      </div>

      <div className="mix-keys">
        {LAYERS.map((layer) => <MixKey key={layer} layer={layer} ids={keyIds[layer]} />)}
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
              {dataset.network.repo && <th><span className="sr-only">Edit on GitHub</span></th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <Row
                key={r.entity.id}
                item={r}
                repo={dataset.network.repo}
                collapsed={collapsed.has(r.entity.id)}
                onToggle={() => toggle(r.entity.id)}
                onOpen={() => nav.go('providers', r.entity.id)}
              />
            ))}
          </tbody>
        </table>
      </div>
      {!rows.length && <p className="empty" style={{ marginTop: 12 }}>Nothing matches “{query}”.</p>}

      <p className="note" style={{ marginTop: 12 }}>
        Shares are each provider's portion of all staked ETH, from {dataset.network.source}, {dataset.network.snapshot}.
        An operator's share is counted inside its provider's, not on top of it — which is why Lido's operators each
        hold close to the same amount and round to the same figure: its curated set is kept balanced between them.
      </p>
    </>
  )
}

function Row({ item, repo, collapsed, onToggle, onOpen }: { item: RowItem; repo?: string; collapsed: boolean; onToggle(): void; onOpen(): void }) {
  const { prepared } = useData()
  const { entity, parent, last } = item
  const status = prepared.status.get(entity.id)!
  const children = prepared.children.get(entity.id) ?? []
  const weak = entityWeakSpots(prepared, entity).filter((w) => w.certain > 1e-6)
  const reported = reportedOn(prepared, entity)
  const undisclosed = undisclosedLayers(prepared, entity)
  return (
    <tr className={clsx('clickable', parent && 'child')} onClick={onOpen}>
      <td className={clsx(parent && 'child-name', last && 'last')}>
        <span className="entity-name">
          <button type="button" className="linkish" title={parent ? `Node operator for ${parent.name}` : undefined}>{entity.name}</button>
          {children.length > 0 && (
            <button
              type="button"
              className="group-toggle"
              aria-expanded={!collapsed}
              onClick={(e) => { e.stopPropagation(); onToggle() }}
              title={collapsed ? `Show the ${children.length} operators` : 'Hide the operators'}
            >
              <IconChevron className={clsx(collapsed && 'closed')} />
              {children.length} operators
            </button>
          )}
        </span>
      </td>
      <td className="num">{pct(entity.share, 2)}</td>
      <td>
        {children.length > 0 ? <span className="chip grey">see operators</span> : <EvidenceChip state={status.state} />}
        <TransferFlag entity={entity} />
      </td>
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
      {repo && (
        <td>
          <a
            className="edit-btn"
            href={recordEditUrl(repo, entity.file)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            aria-label={`Edit ${entity.name}'s record on GitHub`}
            title={`Edit ${entity.file} on GitHub`}
          >
            <IconGithub />Edit
          </a>
        </td>
      )}
    </tr>
  )
}
