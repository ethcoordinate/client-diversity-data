// Everything the dataset holds about one provider, in a panel over the screen you came from: what they
// run, what would break them, and the evidence for each claim. Closing it returns you exactly where
// you were - Escape, the close button, or a click on the backdrop.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { LAYERS, type Layer } from '../data/clients'
import { entityMix, entityWeakSpots, pct, undisclosedLayers } from '../data/model'
import { LAYER_GLOSS, LAYER_PLAIN, OUTCOME_PLAIN, SOURCE_HINT, SOURCE_PLAIN } from '../data/language'
import { useData } from '../app/state'
import { useNavigation } from '../app/navigation'
import { ClientTag, EvidenceChip, ExternalLink, SourceChip, explorerUrl, hostOf, transferReason } from './basics'
import { MixBar, MixLegend } from './MixBar'
import { IconAlert, IconClose, IconExternal } from '../app/icons'
import type { Entity, Setup } from '../data/schema'

interface Api { id: string | null; open(id: string): void; close(): void }
const Context = createContext<Api | null>(null)

export function EntityPanelProvider({ children }: { children: ReactNode }) {
  const [id, setId] = useState<string | null>(null)
  const open = useCallback((next: string) => setId(next), [])
  const close = useCallback(() => setId(null), [])
  const api = useMemo<Api>(() => ({ id, open, close }), [id, open, close])
  return <Context.Provider value={api}>{children}</Context.Provider>
}

export function useEntityPanel(): Api {
  const value = useContext(Context)
  if (!value) throw new Error('useEntityPanel outside EntityPanelProvider')
  return value
}

export function EntityPanelHost() {
  const { id: local, close: closeLocal } = useEntityPanel()
  const { prepared } = useData()
  const nav = useNavigation()
  // On the providers screen the open record lives in the URL, so the panel can be linked to directly.
  const fromUrl = nav.screen === 'providers' ? nav.param ?? null : null
  const id = local ?? fromUrl
  const close = useCallback(() => {
    closeLocal()
    if (fromUrl) nav.go('providers', undefined, true)
  }, [closeLocal, fromUrl, nav])
  useEffect(() => {
    if (!id) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [id, close])
  const entity = id ? prepared.byId.get(id) : undefined
  if (!entity) return null
  return (
    <>
      <div className="scrim" onClick={close} aria-hidden="true" />
      <Panel key={entity.id} entity={entity} onClose={close} />
    </>
  )
}

const CATEGORY: Record<string, string> = {
  exchange: 'Exchange', 'liquid-staking': 'Liquid staking', restaking: 'Restaking', pool: 'Staking pool',
  operator: 'Node operator', custodian: 'Custodian', protocol: 'Protocol', solo: 'Solo stakers', other: 'Other',
}

function SetupCard({ setup }: { setup: Setup }) {
  const kind = setup.kind === 'single'
    ? 'One machine per validator.'
    : setup.kind === 'dvt'
      ? `Each validator is split across ${setup.nodes.length} operators; ${setup.threshold} of them must agree before it signs.`
      : `Each validator is fed by ${setup.nodes.length} client pairs; ${setup.threshold} must agree before it signs.`
  return (
    <div className="setup">
      <div className="setup-head">
        <b>{setup.label}</b>
        <span className="chip grey">{pct(setup.share)} of their stake</span>
        {setup.protocol && <span className="chip blue">{setup.protocol}</span>}
      </div>
      <p className="note" style={{ marginBottom: 8 }}>{kind}</p>
      <div className="nodes">
        {setup.nodes.map((n, i) => (
          <span className="node" key={i}><ClientTag id={n.cl} /><span className="sep">+</span><ClientTag id={n.el} /></span>
        ))}
      </div>
      {setup.note && <p className="note" style={{ marginTop: 8 }}>{setup.note}</p>}
    </div>
  )
}

/**
 * Why a layer shows figures the provider never gave for its own validators, and how far to trust them:
 * where both records disclose another layer, the panel says whether the two agree.
 */
function TransferCallout({ entity, onOpen }: { entity: Entity; onOpen(id: string): void }) {
  const { prepared } = useData()
  const t = entity.transfer!
  const source = prepared.byId.get(t.from)
  return (
    <div className="transfer-callout">
      <IconAlert />
      <div>
        <b>Transferred from Lido</b>
        <p>{transferReason(entity)} The Lido figures were reported on {t.date}.</p>
        {t.agreement.map(({ layer, same }) => (
          <p key={layer}>
            {same
              ? <>Its own {layer} clients match the ones it runs for Lido, which supports this.</>
              : <>Its own {layer} clients differ from the ones it runs for Lido, so the two fleets are not identical - treat this with extra caution.</>}
          </p>
        ))}
        {source && <button type="button" className="linkish" onClick={() => onOpen(source.id)}>See its Lido operator record →</button>}
      </div>
    </div>
  )
}

function Panel({ entity, onClose }: { entity: Entity; onClose(): void }) {
  const { prepared, dataset } = useData()
  const parent = entity.parent ? prepared.byId.get(entity.parent) : undefined
  const children = prepared.children.get(entity.id) ?? []
  const status = prepared.status.get(entity.id)!
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus({ preventScroll: true }) }, [])
  const weak = useMemo(() => entityWeakSpots(prepared, entity), [prepared, entity])
  const undisclosed = undisclosedLayers(prepared, entity)
  const explorer = explorerUrl(entity.beaconchain, parent?.beaconchain)
  const repo = dataset.network.repo
  const { open } = useEntityPanel()

  return (
    <aside className="panel" role="dialog" aria-modal="true" aria-labelledby="panel-title">
      <header className="panel-head">
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2 id="panel-title" ref={heading} tabIndex={-1}>{entity.name}</h2>
          <div className="sub">
            {parent && <>Runs validators for {parent.name} · </>}
            {CATEGORY[entity.category] ?? entity.category}
          </div>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><IconClose /></button>
      </header>
      <div className="panel-body">
        <div className="kv">
          <div>
            <div className="k">Share of all staked ETH</div>
            <div className="v">{pct(entity.share, 2)}</div>
            {entity.shareUpdated && <div className="s">as of {entity.shareUpdated}</div>}
          </div>
          <div>
            <div className="k">What we know</div>
            <div className="v" style={{ fontSize: 15, marginTop: 4 }}><EvidenceChip state={status.state} /></div>
            <div className="s">{status.verified ? `newest source ${status.verified}` : 'no dated source yet'}</div>
          </div>
          <div>
            <div className="k">{entity.umbrella ? 'Operators listed' : 'Stake with client data'}</div>
            <div className="v">{entity.umbrella ? children.filter((c) => c.setups.length || c.mix).length : pct(status.covered)}</div>
            <div className="s">{entity.umbrella ? `of ${children.length} that carry stake` : status.covered > 0 ? 'the rest is undisclosed' : 'nothing disclosed yet'}</div>
          </div>
        </div>

        <section>
          <h3>What they run</h3>
          {LAYERS.map((layer: Layer) => {
            const mix = entityMix(prepared, entity, layer)
            return (
              <div key={layer} style={{ marginBottom: 12 }}>
                <div className="small muted" style={{ marginBottom: 4 }}><b>{LAYER_PLAIN[layer]}</b></div>
                <MixBar mix={mix} layer={layer} size="tall" label={`${entity.name} · ${LAYER_PLAIN[layer]}`} />
                <MixLegend mix={mix} layer={layer} />
                {entity.transfer?.layers.includes(layer) && <TransferCallout entity={entity} onOpen={open} />}
              </div>
            )
          })}
          <p className="note">{LAYER_GLOSS.consensus}</p>
        </section>

        <section>
          <h3>What would break them</h3>
          {weak.length ? (
            <>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>If this breaks</th>
                      <th className="num">Known to follow</th>
                      <th className="num">Could follow</th>
                      <th className="num">Stops attesting</th>
                    </tr>
                  </thead>
                  <tbody>
                    {weak.map((w) => (
                      <tr key={w.client.id}>
                        <td><ClientTag id={w.client.id} /></td>
                        <td className="num">{w.certain > 1e-6 ? <b style={{ color: w.certain > 0.5 ? 'var(--danger)' : undefined }}>{pct(w.certain)}</b> : '—'}</td>
                        <td className="num">{w.follows > 1e-6 ? <span className={w.certain > 1e-6 ? undefined : 'dim'}>{pct(w.follows)}</span> : '—'}</td>
                        <td className="num">{w.offline > 1e-6 ? pct(w.offline) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="note" style={{ marginTop: 8 }}>
                Shares of <b>this provider's</b> stake, not the network's. <b>Known to follow</b> counts only clients they have named{entity.transfer && <> — or, for its {entity.transfer.layers.join(' and ')} clients, the ones transferred from its Lido operator record</>}.
                {undisclosed.length > 0 && <> <b>Could follow</b> adds the stake whose {undisclosed.map((l) => LAYER_PLAIN[l].toLowerCase()).join(' and ')} they have not named.</>}
                {' '}{OUTCOME_PLAIN.offline} means the validator cannot sign either way — it earns nothing for a while, but it does not follow the bug.
              </p>
            </>
          ) : (
            <p className="empty">
              {status.state === 'unknown'
                ? 'Nothing is known about this provider yet, so in the worst case all of this stake follows any bug.'
                : 'No single client breaking would put any of this stake on a bad chain.'}
            </p>
          )}
        </section>

        {entity.umbrella ? (
          <section>
            <h3>Operators</h3>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Operator</th><th className="num">Share</th><th>Consensus</th><th>Execution</th></tr></thead>
                <tbody>
                  {children.map((c) => (
                    <tr key={c.id} className="clickable" onClick={() => open(c.id)}>
                      <td><button type="button" className="linkish">{c.name}</button></td>
                      <td className="num">{pct(c.share, 2)}</td>
                      <td><MixBar mix={entityMix(prepared, c, 'consensus')} layer="consensus" label={`${c.name} · consensus`} /></td>
                      <td><MixBar mix={entityMix(prepared, c, 'execution')} layer="execution" label={`${c.name} · execution`} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : (
          <section>
            <h3>How they run it</h3>
            {entity.setups.length
              ? entity.setups.map((s) => <SetupCard key={s.id} setup={s} />)
              : <p className="empty">No breakdown yet. If this is you, the <a href="#report">Report your setup</a> page shows how to send one.</p>}
          </section>
        )}

        <section>
          <h3>How we know</h3>
          {entity.sources.length ? (
            <ul className="sources-list">
              {entity.sources.map((s, i) => (
                <li key={i}>
                  <div className="meta">
                    <SourceChip type={s.type} />
                    <time dateTime={s.date}>{s.date}</time>
                    {s.url && <ExternalLink href={s.url}>{hostOf(s.url)}</ExternalLink>}
                  </div>
                  <p>{s.note ?? SOURCE_HINT[s.type]}</p>
                </li>
              ))}
            </ul>
          ) : <p className="empty">No sources recorded.</p>}
          {entity.sources.some((s) => s.type === 'private') && (
            <p className="note" style={{ marginTop: 8 }}>
              “{SOURCE_PLAIN.private}” means the provider answered us but did not publish it. This site records the date and the
              clients they named, never the message itself.
            </p>
          )}
        </section>

        {entity.notes && <section><h3>Notes</h3><p className="prose">{entity.notes}</p></section>}

        <div className="btn-row">
          {explorer && <a className="btn" href={explorer} target="_blank" rel="noopener noreferrer"><IconExternal />beaconcha.in</a>}
          {entity.website && <a className="btn" href={entity.website} target="_blank" rel="noopener noreferrer"><IconExternal />Website</a>}
          {repo && <a className="btn" href={`${repo}/blob/main/data/entities/${entity.file}`} target="_blank" rel="noopener noreferrer"><IconExternal />This record</a>}
        </div>
      </div>
    </aside>
  )
}
