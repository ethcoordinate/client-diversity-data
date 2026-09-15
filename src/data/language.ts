// Every phrase the reader sees for a technical idea lives here, so the wording stays consistent and
// non-technical across screens and can be reviewed in one place. The model keeps its precise names;
// this is the translation layer on top of it.
import type { Verdict } from './model'
import type { Layer } from './clients'
import type { SourceType } from './schema'

/** Short label for a verdict chip - never colour alone, always a word and an icon. */
export const VERDICT_CHIP: Record<Verdict, string> = {
  critical: 'Critical',
  high: 'Possible',
  elevated: 'Would stall',
  low: 'Contained',
}

/** What the verdict means, in one plain sentence. */
export const VERDICT_PLAIN: Record<Verdict, string> = {
  critical: 'Enough validators are known to run this that a broken version could take the network with it.',
  high: 'It cannot be ruled out, because too many providers have not said what they run.',
  elevated: 'The network would not follow the bug, but it would stop confirming new blocks for a while.',
  low: 'The network would carry on. Only the validators running the broken software would lose out.',
}

export const VERDICT_TONE: Record<Verdict, 'red' | 'amber' | 'green'> = {
  critical: 'red', high: 'red', elevated: 'amber', low: 'green',
}

export const LAYER_PLAIN: Record<Layer, string> = {
  consensus: 'Consensus software',
  execution: 'Execution software',
}

export const LAYER_GLOSS: Record<Layer, string> = {
  consensus: 'Agrees with everyone else on which blocks are real. Every validator runs one.',
  execution: 'Works out what each transaction does to balances and contracts. Every validator runs one alongside the consensus software.',
}

/** How we know. `private` deliberately says only that the answer was given, never what was said. */
export const SOURCE_PLAIN: Record<SourceType, string> = {
  private: 'Privately communicated',
  public: 'Public statement',
  graffiti: 'Read from the chain',
  inferred: 'Worked out by a third party',
  transferred: 'Transferred from Lido',
}

export const SOURCE_HINT: Record<SourceType, string> = {
  private: 'The provider answered us directly and did not publish it. We record the date and the clients they named, never the message.',
  public: 'A post, report, or message the provider published, linked in full.',
  graffiti: 'Blocks these validators produced carry a client tag on-chain, which anyone can read.',
  inferred: 'A third party worked it out from public data. Weaker than the provider saying so.',
  transferred: 'Not disclosed for the provider\'s own validators, so the site shows what it runs as a Lido node operator. Likely the same infrastructure, but an inference, not a disclosure.',
}

export const EVIDENCE_PLAIN: Record<string, string> = {
  confirmed: 'Told us directly',
  public: 'Said publicly',
  estimate: 'Worked out by others',
  stale: 'Getting old',
  unknown: 'Not disclosed',
}

/** The outcomes a validator can have when a client it runs breaks. */
export const OUTCOME_PLAIN = {
  follows: 'Follows the broken chain',
  offline: 'Stops attesting',
  fine: 'Keeps working normally',
} as const

/** "3 days ago" beats "1274" for a reader deciding whether a record is current. */
export const relativeAge = (days: number): string =>
  days <= 0 ? 'today'
    : days === 1 ? 'yesterday'
    : days < 31 ? `${days} days ago`
    : days < 365 ? `${Math.max(1, Math.round(days / 30))} months ago`
    : days < 730 ? 'over a year ago'
    : `over ${Math.floor(days / 365)} years ago`
