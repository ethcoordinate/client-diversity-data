# Client Diversity — public

Which software runs Ethereum's validators, which staking providers run what, and what would happen if
one client had a bug. Written for people who do not run validators.

A static site. No backend, no tracking, no third-party requests at runtime — the fonts are bundled and
every number is baked in at build time from the YAML files under [`data/`](data).

```bash
npm install
npm run dev      # http://localhost:5173
npm run check    # typecheck, tests, production build
```

## What this repository is

This is the **public** view of a dataset that is maintained privately. Some staking providers will say
what they run but would rather not publish it themselves. So the two live apart:

| | Private working dataset | This repository |
|---|---|---|
| Contact details for providers | yes | **never** |
| The text of a private answer | yes | **never** |
| Which clients a provider named | yes | yes |
| Public reports, posts, on-chain tags | yes | yes, linked in full |

A private answer appears here as `type: private` with **nothing but a date**. The site renders that as
“Privately communicated”, which tells a reader the claim is first-hand without exposing who said it or
how. Everything a provider has published stays public and linked — that is the point of the dataset.

### How that is enforced

Two things, because one is not enough:

1. **[`scripts/import-data.mjs`](scripts/import-data.mjs)** is the only sanctioned path from the private
   dataset to this one. It drops `contact`, strips the note and url from every direct source, and
   **aborts** if prose that reads like it is recounting a private exchange survives, unless an explicit
   rewrite is recorded in the script.

   ```bash
   npm run import-data -- --from ../client-diversity/data
   npm run import-data -- --from ../client-diversity/data --check   # verify, change nothing
   ```

2. **[`src/data/privacy.test.ts`](src/data/privacy.test.ts)** reads the raw YAML — not the parsed model,
   so it sees fields the schema ignores — and fails the build on a contact field, an email address, a
   bare `@handle`, a note or url on a private source, or prose describing a private exchange. It runs in
   CI on every push and pull request.

The two repositories deliberately share **no git history**, so private material cannot be recovered from
this one's past.

## Contributing your own setup

If you run validators, the fastest route is an issue — there is a
[template](.github/ISSUE_TEMPLATE/client-disclosure.md) with the questions that matter, and you do not
need to know the data format. To edit a record directly, see [`data/README.md`](data/README.md).

Undisclosed stake is counted against **every** client, so disclosing what you run almost always improves
how you appear here rather than the reverse.

## How the numbers work

Every slice of stake is modelled as the clients it runs and how the validator is assembled. For a
hypothetical bug in one client, each slice either follows the broken chain, stops attesting, or carries
on. Distributed and multi-client setups are modelled by their signing threshold rather than averaged, so
a 3-of-4 cluster with the broken client on two operators correctly goes quiet instead of following.

Stake nobody has disclosed is never assumed safe, and never filled in from third-party data: it is always
counted as worst case — all of it running whichever client is being tested. That is why every figure is a
range rather than a single number, and why the site carries no setting that would narrow it. Splitting
the unknown by crawl data would look more precise without being more true, and would reward providers
for staying quiet.

One inference is made, and it is marked wherever it appears. A firm that runs validators both for Lido and
under its own name very likely runs both on the same infrastructure, so where its own record leaves a
layer undisclosed but its Lido operator record discloses that layer, the site shows the Lido figures for
it, flagged ⚠ "transferred from Lido" (`src/data/transfer.ts`). A layer the firm has disclosed for itself
is never overwritten, and the transfer stops applying the moment it publishes that layer. Today that fills
the consensus layer for seven firms. Their own execution clients match their Lido ones in four of the
seven, which is the evidence for the assumption and also its limit; each provider's record says which.

`src/data/model.ts` is the whole calculation, with tests in `src/data/model.test.ts`.

## Layout

```
data/entities/*.yaml   one file per staking provider
data/network.yaml      snapshot date, staleness window, repository link
scripts/import-data.mjs  private -> public redactor
src/data/             schema, risk model, loader, tests (no React)
src/app/              shell, sidebar navigation, state
src/screens/          one file per screen
src/components/       bars, chips, the provider panel
```

## Licence

MIT for the code. The dataset is assembled from public statements and from answers providers gave for
this purpose; each record carries its own source. Corrections are welcome — if something about you is
wrong here, open an issue and it will be fixed.
