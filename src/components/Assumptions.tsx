// The two choices that change every number on the site. They are not a settings menu tucked in a
// corner: the reader is told what each one assumes, what share of stake it applies to, and - by
// running the numbers both ways - exactly what the other choice would show instead.
import { useMemo } from 'react'
import clsx from 'clsx'
import { LAYERS } from '../data/clients'
import { clientRisks, compareRisk, coverage, followsRange, pct, prepare, type Policy } from '../data/model'
import { useData } from '../app/state'
import { IconSliders } from '../app/icons'
import type { Dataset } from '../data/schema'

/** The single worst client under a given set of assumptions: what the site's headline would say. */
function headline(dataset: Dataset, policy: Policy) {
  const p = prepare(dataset, policy)
  const worst = LAYERS.flatMap((l) => clientRisks(p, l)).sort(compareRisk)[0]
  return { name: worst.client.name, ...followsRange(worst.exposure) }
}

function Choice({ on, onClick, title, hint }: { on: boolean; onClick(): void; title: string; hint: string }) {
  return (
    <button type="button" className="choice" aria-pressed={on} onClick={onClick}>
      <b><span className="dot" aria-hidden="true" />{title}</b>
      <small>{hint}</small>
    </button>
  )
}

export function Assumptions({ variant = 'sidebar' }: { variant?: 'sidebar' | 'wide' }) {
  const { dataset, policy, prepared, setPolicy } = useData()
  const cov = useMemo(() => coverage(prepared), [prepared])
  const undisclosed = cov.unknown + cov.unattributed

  // What the headline reads under each choice, so the switch shows its own consequence.
  const effect = useMemo(() => {
    const worstCase = headline(dataset, { ...policy, unknowns: 'worst' })
    const estimated = headline(dataset, { ...policy, unknowns: 'estimate' })
    return { worstCase, estimated }
  }, [dataset, policy])

  const wide = variant === 'wide'
  const now = policy.unknowns === 'worst' ? effect.worstCase : effect.estimated
  const other = policy.unknowns === 'worst' ? effect.estimated : effect.worstCase

  return (
    <div className={clsx('assume', wide && 'wide')}>
      <div>
        <h3><IconSliders />Assumption</h3>
        <p className="q">
          {pct(undisclosed)} of all staked ETH belongs to providers who have not said what they run.
          {' '}How should that stake be counted?
        </p>
      </div>
      <div>
        <div className="choices">
          <Choice
            on={policy.unknowns === 'worst'}
            onClick={() => setPolicy({ unknowns: 'worst' })}
            title="Count it as worst case"
            hint="Assume all of it runs the client that broke. Shows the ceiling — the number that cannot be exceeded."
          />
          <Choice
            on={policy.unknowns === 'estimate'}
            onClick={() => setPolicy({ unknowns: 'estimate' })}
            title="Estimate it"
            hint="Split it the way network-wide crawls suggest. Shows a likely figure, but it rests on a third-party guess."
          />
        </div>
        {wide && (
          <p className="effect">
            Now showing <b>{now.name}</b> at up to <b>{pct(now.max)}</b> of stake.
            {' '}The other setting would show{' '}
            <b>{other.name}</b> at <b>{pct(other.max)}</b>.
          </p>
        )}
      </div>
    </div>
  )
}

/** The second, quieter assumption: whether ageing and third-party records still count. */
export function EvidenceChoice({ variant = 'sidebar' }: { variant?: 'sidebar' | 'wide' }) {
  const { policy, setPolicy, dataset, prepared } = useData()
  const cov = useMemo(() => coverage(prepared), [prepared])
  const wide = variant === 'wide'
  return (
    <div className={clsx('assume', wide && 'wide')}>
      <div>
        <h3><IconSliders />Evidence</h3>
        <p className="q">Which records should count as knowing something?</p>
      </div>
      <div>
        <div className="choices">
          <Choice
            on={policy.evidence === 'all'}
            onClick={() => setPolicy({ evidence: 'all' })}
            title="Every dated source"
            hint={`Including records older than ${dataset.network.staleAfterDays} days and ones worked out by third parties.`}
          />
          <Choice
            on={policy.evidence === 'fresh'}
            onClick={() => setPolicy({ evidence: 'fresh' })}
            title="Recent and first-hand only"
            hint="Drop ageing records and third-party guesswork. Fewer providers count as known, so more stake is undisclosed."
          />
        </div>
        {wide && (
          <p className="effect">
            {policy.evidence === 'all'
              ? <>Counting everything: <b>{pct(cov.confirmed + cov.public + cov.stale + cov.estimate)}</b> of stake has client data.</>
              : <>First-hand only: <b>{pct(cov.confirmed + cov.public)}</b> of stake has client data.</>}
          </p>
        )}
      </div>
    </div>
  )
}
