import type { WalletStateStore } from "@heliuslabs/spr";
import type { SolanaCluster } from "./constants";

const STORAGE_PREFIX = "helius_spr_snapshot_v1";

/**
 * Create a browser-safe `WalletStateStore` backed by `localStorage`.
 * Snapshots are scoped by cluster and wallet public key, and are always
 * encrypted by `WalletStateCipher` (AES-256-GCM) before touching storage.
 */
export function createBrowserWalletStore(
  cluster: SolanaCluster,
  ownerAddress: string
): WalletStateStore & { clear: () => Promise<void> } {
  const key = `${STORAGE_PREFIX}:${cluster}:${ownerAddress}`;

  return {
    async load(): Promise<string | undefined> {
      if (typeof window === "undefined") return undefined;
      try {
        const value = window.localStorage.getItem(key);
        return value ?? undefined;
      } catch {
        return undefined;
      }
    },

    async save(snapshot: string): Promise<void> {
      if (typeof window === "undefined") return;
      window.localStorage.setItem(key, snapshot);
    },

    async clear(): Promise<void> {
      if (typeof window === "undefined") return;
      try {
        window.localStorage.removeItem(key);
      } catch {
        // Ignore storage errors on cleanup
      }
    },
  };
}
