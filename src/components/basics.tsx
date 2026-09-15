// Small shared pieces. Every status is a word plus an icon, never a colour on its own, so the meaning
// survives a monochrome print-out and colour-blind readers.
import type { ReactNode } from 'react'
import clsx from 'clsx'
import { clientColor, clientName } from '../data/clients'
import type { Verdict, EntityState } from '../data/model'
import type { Entity, SourceType } from '../data/schema'
import { EVIDENCE_PLAIN, SOURCE_PLAIN, VERDICT_CHIP, VERDICT_PLAIN, VERDICT_TONE } from '../data/language'
import { IconAlert, IconCheck, IconCross, IconExternal, IconGlobe, IconLock, IconPause } from '../app/icons'

const VERDICT_ICON: Record<Verdict, typeof IconCheck> = { critical: IconCross, high: IconAlert, elevated: IconPause, low: IconCheck }

export function VerdictChip({ verdict }: { verdict: Verdict }) {
  const Icon = VERDICT_ICON[verdict]
  return <span className={clsx('chip', VERDICT_TONE[verdict])} title={VERDICT_PLAIN[verdict]}><Icon />{VERDICT_CHIP[verdict]}</span>
}

const STATE_TONE: Record<EntityState, string> = { confirmed: 'purple', public: 'blue', estimate: 'grey', stale: 'amber', unknown: 'red' }

export function EvidenceChip({ state }: { state: EntityState }) {
  return <span className={clsx('chip', STATE_TONE[state])}>{EVIDENCE_PLAIN[state]}</span>
}

const SOURCE_ICON: Record<SourceType, typeof IconLock> = { private: IconLock, public: IconGlobe, graffiti: IconGlobe, inferred: IconAlert, transferred: IconAlert }

export function SourceChip({ type }: { type: SourceType }) {
  const Icon = SOURCE_ICON[type]
  return <span className={clsx('chip', type === 'private' ? 'purple' : type === 'public' ? 'blue' : type === 'transferred' ? 'amber' : 'grey')}><Icon />{SOURCE_PLAIN[type]}</span>
}

export function ClientTag({ id }: { id: string }) {
  return <span className="tag"><i style={{ ['--sw' as string]: clientColor(id) }} />{clientName(id)}</span>
}

export function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return <a href={href} target="_blank" rel="noopener noreferrer">{children}<IconExternal style={{ width: 12, height: 12, marginLeft: 3, verticalAlign: -1 }} /></a>
}

export const hostOf = (url: string): string => { try { return new URL(url).hostname.replace(/^www\./, '') } catch { return url } }

/**
 * GitHub's in-browser editor for one record. Anyone without write access is walked through forking and
 * opening a pull request, which is exactly the contribution path this repository wants.
 */
export const recordEditUrl = (repo: string, file: string): string => `${repo}/edit/main/data/entities/${file}`

/** beaconcha.in page for an entity, or its sub-entity page under a parent. */
export function explorerUrl(name: string | undefined, parentName?: string): string | undefined {
  if (!name) return undefined
  const base = `https://beaconcha.in/entity/${encodeURIComponent(parentName ?? name)}`
  return parentName ? `${base}#${encodeURIComponent(name)}` : base
}

export function Stat({ label, value, small, tone }: { label: string; value: ReactNode; small?: ReactNode; tone?: 'danger' | 'warn' | 'ok' }) {
  return (
    <div className={clsx('stat', tone)}>
      <div className="k">{label}</div>
      <div className="v">{value}</div>
      {small !== undefined && <div className="s">{small}</div>}
    </div>
  )
}

/** Why a transferred layer is shown, in the words the flag's tooltip and the panel share. */
export const transferReason = (entity: Entity): string => {
  const what = entity.transfer!.layers.join(' and ')
  return `${entity.name} has not disclosed the ${what} clients behind its own validators, so these are the ones it runs as a Lido node operator. It likely uses the same infrastructure for both, but this is an inference, not a disclosure.`
}

/** The same reason for a tooltip, which has no heading to say what it is about. */
export const transferTooltip = (entity: Entity): string => `Transferred from Lido: ${transferReason(entity)}`

/** Marks a provider whose figures for a layer come from its Lido operator record rather than its own disclosure. */
export function TransferFlag({ entity }: { entity: Entity }) {
  if (!entity.transfer) return null
  const what = entity.transfer.layers.join(' and ')
  return <span className="transfer-flag" title={transferTooltip(entity)}><IconAlert />{what[0].toUpperCase() + what.slice(1)} transferred from Lido</span>
}
