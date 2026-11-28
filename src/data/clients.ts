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
  { id: 'xone', name: 'xOneRS', layer: 'execution', color: '#9085e9', team: 'XDCIndia', language: 'Rust', url: 'https://xone.sh' },
]

/** A node running a client that is not in the registry (a minority or experimental client). */
export const OTHER = 'other'
/** The client on this node is not known. Unknowns widen the min–max band; they never count as safe. */
export const UNKNOWN = 'unknown'

/**
 * Stake that runs several consensus clients at once, named the way the evidence names it: Vouch feeds
 * one validator from several beacon nodes, SSV and Obol split it across a distributed-validator
 * cluster, and `multi` is multi-client stake reported without saying how. None of them is a client, so
 * they share one colour and are told apart by name - in the legend, the tooltip and the provider's
 * record. Only valid in a declared `mix`; a node in a setup always names one client.
 */
export const MULTI = 'multi'
export const MULTI_KINDS = ['vouch', 'ssv', 'obol', MULTI] as const
const MULTI_NAME: Record<string, string> = { vouch: 'Vouch', ssv: 'SSV', obol: 'Obol', [MULTI]: 'Multi-client' }
/** Vouch, SSV and Obol describe how consensus clients are combined; generic multi-client stake may sit on either layer. */
const MULTI_LAYER: Record<string, Layer | undefined> = { vouch: 'consensus', ssv: 'consensus', obol: 'consensus' }
export const isMultiKind = (id: string): boolean => (MULTI_KINDS as readonly string[]).includes(id)

/**
 * Colours for stake that is not one client. The multi-client grey is the only neutral that stays apart
 * from every client colour it can sit next to - ΔE ≥ 17 for full colour vision and ≥ 9 under protan and
 * deutan simulation, checked with the data-viz palette validator on the chart surface. The slate it
 * replaced was too close to Prysm (ΔE 14) to read as a different segment.
 */
export const NEUTRAL_COLORS: Record<string, string> = {
  [OTHER]: '#8a877d',
  [UNKNOWN]: '#3b3e44',
  ...Object.fromEntries(MULTI_KINDS.map((id) => [id, '#d2d2d2'])),
}

export const clientsOf = (layer: Layer): ClientDef[] => CLIENTS.filter((c) => c.layer === layer)
export const clientById = (id: string): ClientDef | undefined => CLIENTS.find((c) => c.id === id)
export const clientName = (id: string): string => clientById(id)?.name ?? MULTI_NAME[id] ?? (id === OTHER ? 'Other' : id === UNKNOWN ? 'Unknown' : id)
export const clientColor = (id: string): string => clientById(id)?.color ?? NEUTRAL_COLORS[id] ?? NEUTRAL_COLORS[OTHER]
export const isClientId = (layer: Layer, id: string): boolean => id === OTHER || id === UNKNOWN || clientsOf(layer).some((c) => c.id === id)
/** Ids admissible in a declared mix: every node client, plus the multi-client kinds that belong to the layer. */
export const isMixId = (layer: Layer, id: string): boolean => isClientId(layer, id) || (isMultiKind(id) && (MULTI_LAYER[id] ?? layer) === layer)
