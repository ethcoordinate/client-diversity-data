// Loads every YAML file under data/ at build time (Vite inlines them as raw strings, so the site is
// fully static) and turns them into a validated Dataset. Errors carry the file name.
import { parse } from 'yaml'
import { checkDataset, parseEntity, parseNetwork, type Dataset, type Entity } from './schema'
import { applyTransfers } from './transfer'

const entityFiles = import.meta.glob('../../data/entities/*.yaml', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const networkFiles = import.meta.glob('../../data/network.yaml', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

export interface LoadResult { dataset: Dataset | null; errors: string[] }

const baseName = (path: string) => path.split('/').slice(-1)[0]

export function loadDataset(): LoadResult {
  const errors: string[] = []
  const entities: Entity[] = []
  for (const [path, text] of Object.entries(entityFiles).sort(([a], [b]) => a.localeCompare(b))) {
    const file = baseName(path)
    let raw: unknown
    try { raw = parse(text) } catch (e) { errors.push(`${file}: ${(e as Error).message}`); continue }
    const result = parseEntity(raw, file)
    errors.push(...result.errors)
    if (result.entity) {
      if (result.entity.id !== file.replace(/\.yaml$/, '')) errors.push(`${file}: id "${result.entity.id}" must match the file name`)
      entities.push(result.entity)
    }
  }
  const networkText = Object.values(networkFiles)[0]
  if (!networkText) errors.push('data/network.yaml is missing')
  let network: Dataset['network'] | undefined
  if (networkText) {
    try {
      const result = parseNetwork(parse(networkText), 'network.yaml')
      errors.push(...result.errors)
      network = result.network
    } catch (e) { errors.push(`network.yaml: ${(e as Error).message}`) }
  }
  errors.push(...checkDataset(entities))
  if (errors.length || !network) return { dataset: null, errors }
  entities.sort((a, b) => b.share - a.share || a.name.localeCompare(b.name))
  // Validation runs on the files as written; transfers are layered on afterwards.
  return { dataset: { network, entities: applyTransfers(entities) }, errors }
}
