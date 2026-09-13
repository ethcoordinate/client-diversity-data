// The guard that makes this repository safe to publish. It reads the raw YAML - not the parsed model -
// so it catches private material even in fields the schema ignores, and it fails the build rather than
// letting a private answer reach a public commit. scripts/import-data.mjs is what removes the material;
// this is what proves it is gone.
import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'

const files = import.meta.glob('../../data/**/*.yaml', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const named = Object.entries(files).map(([path, text]) => ({ file: path.split('/').slice(-1)[0], text }))

/** Wording that would mean the text is recounting a private exchange rather than citing a public one. */
const PRIVATE_PROSE = /\b(told (us|me)|direct message|DM'?d?|privately|private (message|thread|call|chat)|e-?mailed?|spoke (to|with)|reached out|in a call|confirmed to us|we asked|our question|off the record)\b/i
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.]{2,}/
/** A handle on its own, outside a URL: the shape outreach contact details take. */
const BARE_HANDLE = /(^|\s)@[A-Za-z0-9_]{2,}/

const prose = (raw: Record<string, unknown>): string[] => {
  const out: string[] = []
  const push = (v: unknown) => { if (typeof v === 'string') out.push(v) }
  push(raw.notes)
  for (const s of (raw.sources as Record<string, unknown>[] | undefined) ?? []) push(s.note)
  for (const s of (raw.setups as Record<string, unknown>[] | undefined) ?? []) push(s.note)
  return out
}

describe('the public dataset carries nothing private', () => {
  it('has files to check', () => { expect(named.length).toBeGreaterThan(50) })

  it('carries no contact details', () => {
    for (const { file, text } of named) {
      const raw = parse(text) as Record<string, unknown>
      expect(raw.contact, `${file} has a contact field; outreach contacts stay in the private dataset`).toBeUndefined()
      expect(EMAIL.test(text), `${file} contains an email address`).toBe(false)
      for (const line of text.split('\n')) {
        if (line.includes('http')) continue // x.com/... and github links are public profiles
        expect(BARE_HANDLE.test(line), `${file} contains a bare @handle: ${line.trim()}`).toBe(false)
      }
    }
  })

  it('never quotes a private answer', () => {
    for (const { file, text } of named) {
      const raw = parse(text) as Record<string, unknown>
      for (const s of (raw.sources as Record<string, unknown>[] | undefined) ?? []) {
        if (s.type !== 'private') continue
        expect(s.note, `${file} keeps the note on a private source; only the date may be published`).toBeUndefined()
        expect(s.url, `${file} keeps a url on a private source; a private answer has no public link`).toBeUndefined()
        expect(Object.keys(s).sort(), `${file}: a private source may only carry type and date`).toEqual(['date', 'type'])
      }
    }
  })

  it('uses no source type that implies an unredacted private answer', () => {
    for (const { file, text } of named) {
      const raw = parse(text) as Record<string, unknown>
      for (const s of (raw.sources as Record<string, unknown>[] | undefined) ?? []) {
        expect(s.type, `${file} uses the private dataset's "direct" source type; the importer maps it to "private"`).not.toBe('direct')
      }
    }
  })

  it('describes no private exchange in its prose', () => {
    for (const { file, text } of named) {
      for (const line of prose(parse(text) as Record<string, unknown>)) {
        const hit = line.match(PRIVATE_PROSE)
        expect(hit?.[0], `${file} describes a private exchange ("${hit?.[0]}"): ${line.replace(/\s+/g, ' ').slice(0, 120)}`).toBeUndefined()
      }
    }
  })
})
