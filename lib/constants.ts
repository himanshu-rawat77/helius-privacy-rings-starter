export type SolanaCluster = "devnet" | "mainnet-beta";

export const DEFAULT_CLUSTER: SolanaCluster =
  (process.env.NEXT_PUBLIC_SOLANA_CLUSTER as SolanaCluster) || "devnet";

export const HELIUS_API_KEY =
  process.env.NEXT_PUBLIC_HELIUS_API_KEY || "";

/**
 * Resolve the Helius RPC URL for the active cluster.
 * Defaults to Devnet for hackathon rapid prototyping.
 */
export function getRpcUrl(cluster: SolanaCluster = DEFAULT_CLUSTER): string {
  if (process.env.NEXT_PUBLIC_SOLANA_RPC_URL) {
    return process.env.NEXT_PUBLIC_SOLANA_RPC_URL;
  }

  const baseUrl =
    cluster === "mainnet-beta"
      ? "https://mainnet.helius-rpc.com"
      : "https://devnet.helius-rpc.com";

  if (!HELIUS_API_KEY || HELIUS_API_KEY === "your_helius_api_key_here") {
    // Fallback to public Solana Devnet RPC so the UI still loads before API key setup,
    // though Helius Privacy Rings ZK prover/indexer features require a Helius API key.
    return cluster === "mainnet-beta"
      ? "https://api.mainnet-beta.solana.com"
      : "https://api.devnet.solana.com";
  }

  return `${baseUrl}/?api-key=${HELIUS_API_KEY}`;
}

export const SOL_MINT = "So11111111111111111111111111111111111111112";
export const SOL_DECIMALS = 9;
export const LAMPORTS_PER_SOL = 1_000_000_000;

export interface SupportedAsset {
  symbol: string;
  name: string;
  mint: string;
  decimals: number;
}

/**
 * Default supported assets for the Privacy Rings starter kit.
 * Hackathon teams can add custom SPL or Token-2022 mints here.
 */
export const SUPPORTED_ASSETS: SupportedAsset[] = [
  {
    symbol: "SOL",
    name: "Solana",
    mint: SOL_MINT,
    decimals: 9,
  },
  {
    symbol: "USDC",
    name: "USD Coin (Devnet)",
    mint: "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU",
    decimals: 6,
  },
];

export function getExplorerTxUrl(
  signature: string,
  cluster: SolanaCluster = DEFAULT_CLUSTER
): string {
  const clusterParam = cluster === "devnet" ? "?cluster=devnet" : "";
  return `https://orb.helius.dev/tx/${signature}${clusterParam}`;
}

export interface SprEndpoints {
  solanaRpcUrl: string;
  indexerUrl: string;
  proverUrl: string;
  teeNetwork: "devnet" | "mainnet";
}

/**
 * Official Helius Solana Privacy Rings (SPR) endpoints from @heliuslabs/spr.
 * Defaults to Devnet; override via environment variables if using a custom gateway.
 */
export function getSprEndpoints(
  cluster: SolanaCluster = DEFAULT_CLUSTER
): SprEndpoints {
  const isMainnet = cluster === "mainnet-beta";
  return {
    solanaRpcUrl: getRpcUrl(cluster),
    indexerUrl:
      process.env.NEXT_PUBLIC_SPR_INDEXER_URL ||
      (isMainnet
        ? "https://dgcj4pjarvo65.cloudfront.net"
        : "https://d34xe1hqb2ibg2.cloudfront.net"),
    proverUrl:
      process.env.NEXT_PUBLIC_SPR_PROVER_URL ||
      (isMainnet
        ? "https://d3ky2kt0ntqxt1.cloudfront.net"
        : "https://dd73hh473h6ha.cloudfront.net"),
    teeNetwork: isMainnet ? "mainnet" : "devnet",
  };
}
