#!/usr/bin/env node
// Rebuilds the public dataset from the private working dataset, stripping everything that came out of
// a private conversation. This is the ONLY sanctioned path from private data to this repository.
//
// What is removed, always:
//   1. `contact`            - outreach addresses and handles. Never public.
//   2. direct sources       - the note is the private message itself, so type becomes `private` and the
//                             note and url are dropped. Only the date survives, which is what lets the
//                             site say "privately communicated on <date>" without quoting anyone.
//   3. flagged prose        - any surviving free text that reads like it is describing a private
//                             exchange. Handled by an explicit, reviewable rewrite below; anything not
//                             covered aborts the import rather than shipping.
//
// What is kept verbatim: public, graffiti and inferred sources (notes and urls), every client fact,
// every share. A public statement stays public - that is the point of the dataset.
//
// Usage: node scripts/import-data.mjs [--from <private data dir>] [--check]
//        --check verifies the committed public data matches what the redactor would produce.
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parse } from 'yaml'

const args = process.argv.slice(2)
const flag = (name) => { const i = args.indexOf(name); return i === -1 ? null : args[i + 1] }
const FROM = resolve(flag('--from') ?? process.env.PRIVATE_DATA ?? '../client-diversity/data')
const CHECK = args.includes('--check')
const OUT = resolve(new URL('../data', import.meta.url).pathname)

// The public repository this site links to. network.yaml is copied verbatim except for this line,
// which in the private dataset points at the private repository.
const PUBLIC_REPO = 'https://github.com/ethcoordinate/client-diversity-data'

// Free text that survives redaction is scanned for these. A hit means a human must decide, so the
// import stops unless REWRITES covers that entity.
const PRIVATE_MARKERS = /\b(told (us|me)|direct message|DM'?d?|privately|private (message|thread|call|chat)|e-?mailed?|spoke (to|with)|reached out|in a call|confirmed to us|we asked|our question|off the record)\b/i

// Public rewrites of prose that described a private exchange. Each one keeps the modelling fact and
// drops the exchange. Reviewed by hand; the import fails on any flagged text not listed here.
const REWRITES = {
  kraken: {
    notes:
      'Every validator is a 4-operator SSV cluster with a 3-of-4 signing threshold, so any single ' +
      'consensus-client bug is tolerated. How the validators divide between the two cluster sets is ' +
      'not disclosed; this record assumes an even 50/50 split.',
  },
}

const ORDER = ['id', 'name', 'category', 'website', 'twitter', 'beaconchain', 'parent', 'umbrella', 'share', 'share_updated', 'sources', 'mix', 'setups', 'notes']

const fold = (text, indent) => {
  const words = String(text).replace(/\s+/g, ' ').trim().split(' ')
  const lines = []
  let line = ''
  for (const w of words) {
    if (line && (line + ' ' + w).length > 106 - indent.length) { lines.push(line); line = w } else line = line ? line + ' ' + w : w
  }
  if (line) lines.push(line)
  return lines.map((l) => indent + l).join('\n')
}

const scalar = (v) => (typeof v === 'boolean' || typeof v === 'number' ? String(v) : /^[A-Za-z0-9][A-Za-z0-9 ._/:-]*$/.test(String(v)) && !/^(true|false|null|yes|no|on|off)$/i.test(String(v)) ? String(v) : JSON.stringify(String(v)))

function emit(e) {
  const out = []
  for (const key of ORDER) {
    const v = e[key]
    if (v === undefined || v === null) continue
    if (key === 'sources') {
      out.push('sources:')
      for (const s of v) {
        out.push(`  - type: ${s.type}`)
        out.push(`    date: ${s.date}`)
        if (s.url) out.push(`    url: ${s.url}`)
        if (s.note) { out.push('    note: >-'); out.push(fold(s.note, '      ')) }
      }
    } else if (key === 'setups') {
      out.push('setups:')
      for (const s of v) {
        out.push(`  - id: ${s.id}`)
        if (s.label) out.push(`    label: ${JSON.stringify(s.label)}`)
        out.push(`    kind: ${s.kind ?? 'single'}`)
        if (s.protocol) out.push(`    protocol: ${s.protocol}`)
        if (s.threshold !== undefined) out.push(`    threshold: ${s.threshold}`)
        if (s.share !== undefined) out.push(`    share: ${s.share}`)
        out.push('    nodes:')
        for (const n of s.nodes) out.push(`      - { cl: ${n.cl ?? 'unknown'}, el: ${n.el ?? 'unknown'} }`)
        if (s.note) { out.push('    note: >-'); out.push(fold(s.note, '      ')) }
      }
    } else if (key === 'mix') {
      out.push('mix:')
      for (const [layer, shares] of Object.entries(v)) {
        out.push(`  ${layer}:`)
        for (const [client, share] of Object.entries(shares)) out.push(`    ${client}: ${share}`)
      }
    } else if (key === 'notes') {
      out.push('notes: >-')
      out.push(fold(v, '  '))
    } else if (key === 'share_updated' || key === 'date') {
      out.push(`${key}: ${v instanceof Date ? v.toISOString().slice(0, 10) : v}`)
    } else {
      out.push(`${key}: ${scalar(v)}`)
    }
  }
  return out.join('\n') + '\n'
}

const asDate = (v) => (v instanceof Date ? v.toISOString().slice(0, 10) : v)

function redact(raw, file) {
  const e = { ...raw }
  const removed = []
  if (e.contact !== undefined) { delete e.contact; removed.push('contact') }
  if (Array.isArray(e.sources)) {
    e.sources = e.sources.map((s) => {
      const date = asDate(s.date)
      if (s.type !== 'direct') return { ...s, date }
      removed.push(`direct source ${date} (note${s.url ? ' + url' : ''} dropped)`)
      return { type: 'private', date }
    })
  }
  if (e.share_updated) e.share_updated = asDate(e.share_updated)
  const rewrite = REWRITES[e.id]
  if (rewrite) for (const [k, v] of Object.entries(rewrite)) { e[k] = v; removed.push(`${k} rewritten`) }
  const prose = [e.notes, ...(e.sources ?? []).map((s) => s.note), ...(e.setups ?? []).map((s) => s.note)].filter(Boolean)
  for (const text of prose) {
    const hit = text.match(PRIVATE_MARKERS)
    if (hit) throw new Error(`${file}: text describing a private exchange survived redaction (matched "${hit[0]}").\n  ${String(text).replace(/\s+/g, ' ').slice(0, 160)}\n  Fix the private record, or add a public rewrite to REWRITES in scripts/import-data.mjs.`)
  }
  return { entity: e, removed }
}

const srcDir = join(FROM, 'entities')
const files = readdirSync(srcDir).filter((f) => f.endsWith('.yaml')).sort()
if (!files.length) { console.error(`no entity files under ${srcDir}`); process.exit(1) }
mkdirSync(join(OUT, 'entities'), { recursive: true })

let changed = 0
const log = []
for (const file of files) {
  const raw = parse(readFileSync(join(srcDir, file), 'utf8'))
  const { entity, removed } = redact(raw, file)
  const text = emit(entity)
  const target = join(OUT, 'entities', file)
  const before = (() => { try { return readFileSync(target, 'utf8') } catch { return null } })()
  if (before !== text) { changed++; if (!CHECK) writeFileSync(target, text) }
  if (removed.length) log.push(`  ${file}: ${removed.join('; ')}`)
}

// The public site counts undisclosed stake as worst case and never splits it by a third-party
// estimate, so the estimates block is dropped rather than shipped as data nothing reads.
function stripEstimates(text) {
  const lines = text.split('\n')
  const out = []
  let skipping = false
  for (const line of lines) {
    if (/^estimates:/.test(line)) { skipping = true; out.length = trimTrailingComments(out); continue }
    if (skipping) {
      if (/^\s/.test(line) || line.trim() === '') continue
      skipping = false
    }
    out.push(line)
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').replace(/\n+$/, '\n')
}

/** Drop the comment lines that introduced the block we just removed. */
function trimTrailingComments(out) {
  let end = out.length
  while (end > 0 && /^#/.test(out[end - 1])) end--
  return end
}

const network = stripEstimates(
  readFileSync(join(FROM, 'network.yaml'), 'utf8').replace(/^repo:.*$/m, `repo: ${PUBLIC_REPO}`),
)
const netTarget = join(OUT, 'network.yaml')
const netBefore = (() => { try { return readFileSync(netTarget, 'utf8') } catch { return null } })()
if (netBefore !== network) { changed++; if (!CHECK) writeFileSync(netTarget, network) }

console.log(`${files.length} entities read from ${srcDir}`)
console.log(log.length ? `redacted:\n${log.join('\n')}` : 'redacted: nothing (no private material in the source)')
if (CHECK && changed) { console.error(`\n${changed} file(s) differ from the redactor's output. Run npm run import-data.`); process.exit(1) }
console.log(CHECK ? '\npublic data matches the redactor' : `\nwrote ${changed} file(s) to ${OUT}`)
