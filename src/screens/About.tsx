// The method, written for someone who has never run a validator.
import { useData } from '../app/state'
import { ExternalLink } from '../components/basics'
import { IconGithub } from '../app/icons'
import { LAYER_GLOSS, LAYER_PLAIN } from '../data/language'
import { LAYERS } from '../data/clients'

function QA({ q, children }: { q: string; children: React.ReactNode }) {
  return <div className="qa"><h3>{q}</h3><div className="prose">{children}</div></div>
}

export function AboutScreen() {
  const { dataset } = useData()
  const repo = dataset.network.repo
  return (
    <>
      <div className="screen-head">
        <h1>How this works</h1>
        <p className="lede">
          The whole site is a small pile of public facts and one calculation. Both are open; if you disagree with either,
          the record and the code are a click away.
        </p>
      </div>

      <div className="section">
        <div className="card">
          <QA q="What is a “client”?">
            <p>
              Ethereum is a set of rules, not a program. Anyone can write software that follows those rules, and several
              independent teams have. Each of those programs is a <b>client</b>.
            </p>
            <p>Every validator runs two of them at once:</p>
            <ul>
              {LAYERS.map((l) => <li key={l}><b>{LAYER_PLAIN[l]}.</b> {LAYER_GLOSS[l]}</li>)}
            </ul>
            <p>
              Having several independent versions is the whole safety net. If one has a bug, validators running the others
              carry on correctly and outvote it.
            </p>
          </QA>

          <QA q="So why does it matter who runs what?">
            <p>
              The safety net only holds if the stake is genuinely spread out. Validators vote with the ETH staked behind
              them, and <b>two thirds</b> of that stake agreeing is enough to confirm blocks permanently.
            </p>
            <p>
              If more than two thirds of all staked ETH ran the same client and that client had a bug, the affected
              validators would all make the same mistake at the same time — and confirm it. The rest of the network could
              not outvote them. That is the line marked ⅔ on every bar here.
            </p>
            <p>
              There is a second, gentler line at one third: below that, a bug does not take the network over, but it does
              stop new blocks being confirmed until things recover.
            </p>
          </QA>

          <QA q="Where do the numbers come from?">
            <p>
              Stake shares come from {dataset.network.sourceUrl
                ? <ExternalLink href={dataset.network.sourceUrl}>{dataset.network.source}</ExternalLink>
                : dataset.network.source}, as of {dataset.network.snapshot}.
            </p>
            <p>
              Who runs what comes from the providers themselves: published reports and posts, messages they have sent us,
              and in a few cases tags their validators write on-chain. Every claim is listed with its source on the{' '}
              <a href="#sources">Where this comes from</a> page.
            </p>
          </QA>

          <QA q="What happens to stake nobody has disclosed?">
            <p>
              It is never quietly treated as safe. By default it is counted as though it all ran whichever client is
              being tested — the worst case, so the number on screen is a ceiling that cannot be exceeded.
            </p>
            <p>
              That is deliberately not adjustable. Splitting the unknown by what third-party crawls suggest would give a
              likelier-looking figure, but it would rest on a guess rather than on anything a provider has said — and it
              would quietly reward staying quiet. The gap is reported as a gap.
            </p>
            <p>
              So every figure here is a range. The low end is what has actually been disclosed; the high end is what is
              left once you refuse to assume anything about the rest. The only thing that narrows it is a provider
              saying what they run.
            </p>
          </QA>

          <QA q="How is the calculation done?">
            <p>
              Every slice of stake is looked at on its own: which consensus client, which execution client, and how the
              validator is put together. Then, for a hypothetical bug, each slice lands in one of three outcomes —
              it follows the broken chain, it stops attesting, or it carries on normally.
            </p>
            <p>
              Setups that split a validator across several machines are handled properly rather than averaged. A
              distributed validator needs, say, three of its four operators to agree before it signs anything: if only two
              run the broken client it signs nothing at all, which is a bad day for that operator but harmless to
              everyone else.
            </p>
          </QA>

          <QA q="How accurate is it?">
            <p>
              Only as accurate as what providers have told us. Roughly half the network's stake has no client data at
              all, which is why the bars show a range rather than a single number. Where a provider publishes totals per
              layer but not which client pairs with which, that is recorded as exactly that and the pairing is left
              unknown rather than invented.
            </p>
            <p>
              Where a figure is read off a published chart rather than stated outright, the record says so and gives
              its margin. Nothing on this page is a measurement of the live network; it is a reading of what has been
              disclosed.
            </p>
            <p>
              One inference is made, and it is always marked. When a firm runs validators both for Lido and under its
              own name, and has disclosed a layer only for its Lido validators, the site shows those figures for its own
              validators too, flagged <b>transferred from Lido</b>. It is likely the same infrastructure, but not
              certain: where the two can be compared, some firms' match and others' differ, and each provider's record
              says which.
            </p>
          </QA>

          <QA q="Who made this, and can I check it?">
            <p>
              The data is a folder of small text files and the calculation is a few hundred lines with tests. Both are
              public. Corrections are welcome and, if you run validators yourself, your own numbers are more welcome
              still — see <a href="#report">Report your setup</a>.
            </p>
            {repo && <p style={{ marginTop: 12 }}><a className="btn" href={repo} target="_blank" rel="noopener noreferrer"><IconGithub />Source and data on GitHub</a></p>}
          </QA>
        </div>
      </div>
    </>
  )
}
