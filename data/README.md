# The dataset

One YAML file per staking provider in [`entities/`](entities), named after its `id`, plus
[`network.yaml`](network.yaml) for settings that apply to everything. `npm test` validates every file and
reports problems with the file name, so a broken record fails loudly rather than quietly skewing a
number.

## A minimal record

```yaml
id: example-staking          # lowercase, must match the file name
name: "Example Staking"
category: exchange           # exchange, liquid-staking, restaking, pool, operator,
                             # custodian, protocol, solo, other
website: https://example.com
beaconchain: "Example"       # the entity name on beaconcha.in, for the stake share
share: 0.0123                # fraction of ALL staked ETH, not of anything else
share_updated: 2026-09-13
sources:
  - type: public
    date: 2026-09-01
    url: https://example.com/blog/our-validator-setup
    note: >-
      What the source actually says, so a reader can check the record against it.
setups:
  - id: main
    label: "Main fleet"
    kind: single
    share: 1.0               # fraction of THIS provider's stake
    nodes:
      - { cl: lighthouse, el: nethermind }
```

## Sources

Every claim needs at least one dated source. `type` is one of:

| type | meaning |
|---|---|
| `public` | a post, report or message the provider published. Include the `url`. |
| `private` | the provider answered directly and did not publish it. **Date only** — see below. |
| `graffiti` | blocks these validators produced carry a client tag on-chain. |
| `inferred` | a third party worked it out from public data. The weakest grade. |

A `private` source may carry **nothing but `type` and `date`**. No note, no url, no name. The message
itself never enters this repository; the clients it named are recorded in `setups` or `mix` like any
other evidence. `src/data/privacy.test.ts` fails the build if a `private` source carries anything else,
and the site renders it as “Privately communicated”.

A record goes stale `stale_after_days` after its newest source (365 by default). Re-confirming an
unchanged setup is a one-line addition to `sources`.

## Two ways to record clients

**`setups`** — when you know which consensus client runs *alongside* which execution client. Each setup
is a group of validators run the same way, and each node is one `{ cl, el }` pair:

```yaml
setups:
  - id: ssv
    label: "SSV clusters"
    kind: dvt                # single | dvt | multi
    protocol: SSV
    threshold: 3             # signatures needed; defaults to 2f+1 for dvt
    share: 0.4
    nodes:
      - { cl: prysm,    el: geth }
      - { cl: lodestar, el: geth }
      - { cl: teku,     el: reth }
      - { cl: nimbus,   el: nethermind }
```

- `single` — one node per validator. Exactly one entry in `nodes`.
- `dvt` — the key is split across operators; `threshold` of them must sign. SSV, Obol.
- `multi` — one validator fed by several client pairs that must agree. Vouch, Vero.

Either side of a pair may be `unknown` (not disclosed) or `other` (a client outside the registry).
`unknown` is never treated as safe: it widens the range instead.

**`mix`** — when the evidence gives per-layer totals but never says which client pairs with which. This
is what a quarterly report usually looks like:

```yaml
mix:
  consensus:
    lighthouse: 0.48
    nimbus: 0.20
    teku: 0.18
    obol: 0.13             # several clients at once: vouch | ssv | obol, or multi if not broken out
```

Shares are fractions of that provider's stake and must not exceed 1; anything left over is undisclosed.
A `mix` settles a bug in **one** client on **one** layer exactly — every validator running it is hit
whatever it runs on the other layer — so no assumption is needed there. It cannot settle a failing set
spanning both layers, or a cluster where which node runs what decides the threshold; those fall back to
the worst case. Both keys can appear on the same record: pairs where they are known, totals where they
are not.

## Umbrellas

A provider whose stake is actually run by named operators (Lido) is marked `umbrella: true` and carries
no `setups` of its own. Each operator is its own file with `parent: <umbrella id>` and its own share.
Children's shares must not exceed the parent's.

## Transfers from Lido

When a standalone record and a Lido operator record belong to the same firm — the operator's id is the
standalone id with a `lido-` prefix, and both list the same website — the loader fills each layer the
standalone record does not disclose with the operator's split for that layer. The site marks it
"transferred from Lido", and the record gains a `transferred` source carrying the operator's date.

Nothing is written back to these files, and `transferred` is not a source type you can use in one. To
replace a transfer, disclose the layer in the standalone record: a layer a record states itself is never
overwritten. Transfers count towards the risk figures; the fresh-evidence policy leaves them out.

## Clients

Consensus: `prysm`, `lighthouse`, `teku`, `nimbus`, `lodestar`, `grandine`, `caplin`.
Execution: `geth`, `nethermind`, `besu`, `erigon`, `reth`, `ethrex`, `xone`.
Plus `unknown` and `other`. In a `mix` only, stake running several consensus clients at once is named
the way the evidence names it — `vouch`, `ssv` or `obol` — or recorded as `multi` when it is not broken
out (`multi` is also valid on the execution layer). None of these is a client: they share one colour on
the site and are told apart by name.

Add a new client in `src/data/clients.ts`.

## Regenerating from the private dataset

These files are produced by the redactor, so hand edits to a record that also exists privately will be
overwritten on the next import. Fix it in the private dataset, or open an issue and it will be carried
across.

```bash
npm run import-data -- --from ../client-diversity/data --check
```
