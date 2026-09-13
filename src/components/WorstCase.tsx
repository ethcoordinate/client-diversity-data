// How stake nobody has disclosed is counted. It is not a setting: undisclosed stake is always assumed
// to run whichever client is being tested, because that is the only claim the evidence supports. The
// site says so wherever it shows a number, since it is the difference between "would" and "could".
import { useMemo } from 'react'
import { coverage, pct } from '../data/model'
import { useData } from '../app/state'
import { IconAlert } from '../app/icons'

export function WorstCaseNote({ variant = 'wide' }: { variant?: 'wide' | 'bar' }) {
  const { prepared } = useData()
  const cov = useMemo(() => coverage(prepared), [prepared])
  const undisclosed = cov.unknown + cov.unattributed

  if (variant === 'bar') {
    return (
      <div className="assume-bar">
        <span className="assume-bar-label">
          <IconAlert />
          <span><b>{pct(undisclosed)}</b> of stake is undisclosed</span>
        </span>
        <span className="assume-bar-note">
          <p className="note">
            Counted as worst case: assumed to run whichever client is being tested. It is what makes the figures a
            range rather than a single number.
          </p>
        </span>
      </div>
    )
  }

  return (
    <div className="assume wide">
      <div>
        <h3><IconAlert />How undisclosed stake is counted</h3>
        <p className="q">
          <b>{pct(undisclosed)}</b> of all staked ETH belongs to providers who have not said what they run.
        </p>
      </div>
      <div>
        <p className="note">
          It is counted as <b>worst case</b>: assumed to all run whichever client is being tested. That is why every
          figure here is a range — the low end is what providers have actually disclosed, the high end is what is left
          once you refuse to assume anything about the rest.
        </p>
        <p className="note" style={{ marginTop: 8 }}>
          The site does not fill that gap with an estimate. Guessing the split would make the numbers look more precise
          without making them more true, and it would quietly reward providers for staying quiet. The only thing that
          narrows the range is a provider saying what they run.
        </p>
      </div>
    </div>
  )
}
