// The page a staking provider is sent to. Everything here is a public channel on purpose: the point of
// this repository is that a claim about who runs what can be checked by anyone.
import { LAYERS } from '../data/clients'
import { LAYER_PLAIN } from '../data/language'
import { useData } from '../app/state'
import { IconGithub, IconExternal, IconLock } from '../app/icons'

const ISSUE_BODY = `<!-- Thanks for disclosing. Nothing here is required; anything you can answer helps. -->

**Provider / operator name:**

**Consensus clients** (share of your validators, e.g. Lighthouse 60%, Teku 40%):

**Execution clients** (share of your validators, e.g. Geth 50%, Nethermind 50%):

**How are they paired?**
<!-- e.g. "Lighthouse always runs with Nethermind", or "we don't track the pairing" -->

**Anything unusual?**
<!-- DVT clusters (SSV, Obol), multi-client validators (Vouch, Vero), thresholds -->

**Can we link this issue as the public source?** (yes / no)
`

export function ReportScreen() {
  const { dataset } = useData()
  const repo = dataset.network.repo
  const issueUrl = repo
    ? `${repo}/issues/new?title=${encodeURIComponent('Client disclosure: <your name>')}&body=${encodeURIComponent(ISSUE_BODY)}`
    : undefined

  return (
    <>
      <div className="screen-head">
        <h1>Report your setup</h1>
        <p className="lede">
          If you run validators — an exchange, a pool, a node operator, or a few at home — you can put your own numbers
          on this site. Undisclosed stake is counted against every client, so telling us what you run almost always makes
          the picture look better, not worse.
        </p>
      </div>

      <div className="section">
        <div className="cards two">
          <div className="card">
            <h3>Open an issue</h3>
            <p className="note" style={{ marginBottom: 12 }}>
              The simplest way. A short form, prefilled with the questions that matter. You do not need to know anything
              about the data format.
            </p>
            {issueUrl
              ? <a className="btn primary" href={issueUrl} target="_blank" rel="noopener noreferrer"><IconGithub />Start a disclosure on GitHub</a>
              : <p className="empty">Set <code>repo</code> in <code>data/network.yaml</code> to enable this link.</p>}
          </div>
          <div className="card">
            <h3>Or edit the record directly</h3>
            <p className="note" style={{ marginBottom: 12 }}>
              One small YAML file per provider. Change yours and open a pull request — the format is documented and the
              tests will tell you if something does not add up.
            </p>
            <div className="btn-row">
              {repo && <a className="btn" href={`${repo}/tree/main/data/entities`} target="_blank" rel="noopener noreferrer"><IconExternal />Browse the records</a>}
              {repo && <a className="btn" href={`${repo}/blob/main/data/README.md`} target="_blank" rel="noopener noreferrer"><IconExternal />Format guide</a>}
            </div>
          </div>
        </div>
      </div>

      <div className="section">
        <h2>What we are asking for</h2>
        <div className="cards two" style={{ marginTop: 12 }}>
          {LAYERS.map((layer) => (
            <div className="card" key={layer}>
              <h3>{LAYER_PLAIN[layer]}</h3>
              <p className="note">Which ones, and roughly what share of your validators runs each. Percentages to the
                nearest point are plenty.</p>
            </div>
          ))}
          <div className="card">
            <h3>How they are paired</h3>
            <p className="note">
              Whether a given consensus client always runs beside a particular execution client. If you do not track
              that, say so — it is recorded honestly as unknown rather than guessed at.
            </p>
          </div>
          <div className="card">
            <h3>Anything that changes the maths</h3>
            <p className="note">
              Distributed validators (SSV, Obol) and multi-client setups (Vouch, Vero) survive a single client bug that
              would take down a plain setup. If you run one, it is worth saying — it is the difference between a red row
              and a green one.
            </p>
          </div>
        </div>
      </div>

      <div className="section">
        <div className="card" style={{ borderColor: 'var(--brand-line)', background: 'var(--brand-soft)' }}>
          <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}><IconLock style={{ width: 15, height: 15 }} />If you would rather not publish it</h3>
          <p className="note">
            Tell us privately and the site will show your clients and the date you told us, marked “privately
            communicated”, with no message, no name and no contact details in this repository — the published data is
            produced by a script that strips all of it, and a test fails the build if any slips through. You can also ask
            for the entry to be removed at any time.
          </p>
        </div>
      </div>

      <div className="section">
        <h2>Corrections</h2>
        <p className="sub">
          If a record about you is wrong, that is a bug and we would like to fix it quickly. Open an issue with what it
          says and what it should say — no format knowledge needed.
        </p>
        {repo && <a className="btn" href={`${repo}/issues`} target="_blank" rel="noopener noreferrer"><IconGithub />Issues</a>}
      </div>
    </>
  )
}
