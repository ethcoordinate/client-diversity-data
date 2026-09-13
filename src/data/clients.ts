// Client registry. Colors are categorical slots from the dataviz reference palette, validated for the
// dark chart surface (adjacent-pair CVD simulation) per layer: consensus clients are only ever stacked
// with consensus clients, execution clients with execution clients. A color marks a swatch or a bar
// segment; text always stays in the text tokens.
export type Layer = 'consensus' | 'execution'

export const LAYERS: Layer[] = ['consensus', 'execution']
export const LAYER_LABEL: Record<Layer, string> = { consensus: 'Consensus layer', execution: 'Execution layer' }
export const LAYER_SHORT: Record<Layer, string> = { consensus: 'CL', execution: 'EL' }

export interface ClientDef {
  id: string
  name: string
  layer: Layer
  color: string
  team: string
  language: string
  url: string
}

export const CLIENTS: ClientDef[] = [
  { id: 'prysm', name: 'Prysm', layer: 'consensus', color: '#3987e5', team: 'Offchain Labs', language: 'Go', url: 'https://github.com/OffchainLabs/prysm' },
  { id: 'lighthouse', name: 'Lighthouse', layer: 'consensus', color: '#d95926', team: 'Sigma Prime', language: 'Rust', url: 'https://github.com/sigp/lighthouse' },
  { id: 'teku', name: 'Teku', layer: 'consensus', color: '#199e70', team: 'Consensys', language: 'Java', url: 'https://github.com/Consensys/teku' },
  { id: 'nimbus', name: 'Nimbus', layer: 'consensus', color: '#c98500', team: 'Status', language: 'Nim', url: 'https://github.com/status-im/nimbus-eth2' },
  { id: 'lodestar', name: 'Lodestar', layer: 'consensus', color: '#d55181', team: 'ChainSafe', language: 'TypeScript', url: 'https://github.com/ChainSafe/lodestar' },
  { id: 'grandine', name: 'Grandine', layer: 'consensus', color: '#9085e9', team: 'Grandine', language: 'Rust', url: 'https://github.com/grandinetech/grandine' },
  { id: 'caplin', name: 'Caplin', layer: 'consensus', color: '#38bec9', team: 'Erigon', language: 'Go', url: 'https://github.com/erigontech/erigon' },
  { id: 'geth', name: 'Geth', layer: 'execution', color: '#3987e5', team: 'Ethereum Foundation', language: 'Go', url: 'https://github.com/ethereum/go-ethereum' },
  { id: 'nethermind', name: 'Nethermind', layer: 'execution', color: '#d95926', team: 'Nethermind', language: 'C#', url: 'https://github.com/NethermindEth/nethermind' },
  { id: 'besu', name: 'Besu', layer: 'execution', color: '#199e70', team: 'Consensys · LF Decentralized Trust', language: 'Java', url: 'https://github.com/hyperledger/besu' },
  { id: 'erigon', name: 'Erigon', layer: 'execution', color: '#c98500', team: 'Erigon', language: 'Go', url: 'https://github.com/erigontech/erigon' },
  { id: 'reth', name: 'Reth', layer: 'execution', color: '#d55181', team: 'Paradigm', language: 'Rust', url: 'https://github.com/paradigmxyz/reth' },
  { id: 'ethrex', name: 'Ethrex', layer: 'execution', color: '#38bec9', team: 'LambdaClass', language: 'Rust', url: 'https://github.com/lambdaclass/ethrex' },
]

/** A node running a client that is not in the registry (a minority or experimental client). */
export const OTHER = 'other'
/** The client on this node is not known. Unknowns widen the min–max band; they never count as safe. */
export const UNKNOWN = 'unknown'

/**
 * Stake that runs several clients on this layer without the individual clients being broken out:
 * Vouch and other multi-client validators, and DVT clusters reported by protocol rather than client.
 * Only valid in a declared `mix`; a node in a setup always names one client.
 */
export const MULTI = 'multi'

export const NEUTRAL_COLORS: Record<string, string> = { [OTHER]: '#8a877d', [UNKNOWN]: '#3b3e44', [MULTI]: '#5a6b8c' }

export const clientsOf = (layer: Layer): ClientDef[] => CLIENTS.filter((c) => c.layer === layer)
export const clientById = (id: string): ClientDef | undefined => CLIENTS.find((c) => c.id === id)
export const clientName = (id: string): string => clientById(id)?.name ?? (id === OTHER ? 'Other' : id === UNKNOWN ? 'Unknown' : id === MULTI ? 'Multi-client' : id)
export const clientColor = (id: string): string => clientById(id)?.color ?? NEUTRAL_COLORS[id] ?? NEUTRAL_COLORS[OTHER]
export const isClientId = (layer: Layer, id: string): boolean => id === OTHER || id === UNKNOWN || clientsOf(layer).some((c) => c.id === id)
/** Ids admissible in a declared mix: every node client, plus the multi-client band. */
export const isMixId = (layer: Layer, id: string): boolean => id === MULTI || isClientId(layer, id)
