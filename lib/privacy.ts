import {
  address,
  getAddressEncoder,
  getTransactionEncoder,
  type Address,
  type Signature,
  type Transaction,
} from "@solana/kit";
import {
  LocalKeys,
  SOL_MINT,
  Wallet,
  buildDepositTransaction,
  buildRegistrationTransaction,
  buildTransferTransaction,
  buildWithdrawalTransaction,
  createSprClient,
  getPrivateTokenBalances,
  getPrivateTransactions,
  keyedWalletSnapshotCipher,
  loadPersistedWallet,
  syncPersistedWallet,
  syncWallet,
  walletSnapshotKey,
  type ShieldedAddress,
  type WalletStateCipher,
  type WalletStateStore,
} from "@heliuslabs/spr";
import { SignedTeePolicy, type SprClient } from "@heliuslabs/spr/client";
import { bytes32, ed25519DerivationMessage } from "@heliuslabs/spr/keypair";
import {
  DEFAULT_CLUSTER,
  SOL_DECIMALS,
  SUPPORTED_ASSETS,
  getExplorerTxUrl,
  getSprEndpoints,
  type SolanaCluster,
} from "./constants";
import { createBrowserWalletStore } from "./storage";
import { formatTokenAmount } from "./utils";

// ---------------------------------------------------------------------------
// Public Types
// ---------------------------------------------------------------------------

export interface PrivacyClientConfig {
  cluster?: SolanaCluster;
  solanaRpcUrl?: string;
  indexerUrl?: string;
  proverUrl?: string;
  /** Optional priority fee in lamports for private transactions */
  priorityFeeLamports?: bigint;
  /**
   * Persist encrypted wallet state & sync cursors across page reloads.
   * Defaults to `true` in browser environments.
   */
  persistState?: boolean;
  /** Optional custom encrypted snapshot store (defaults to localStorage in browser) */
  store?: WalletStateStore & { clear?: () => Promise<void> };
}

/**
 * Minimal wallet interface required by PrivacyClient.
 * Keeps `lib/privacy.ts` decoupled from any specific UI wallet library.
 */
export interface PrivacyWalletSigner {
  /** Base58 Solana public key of the connected wallet */
  publicKey: string;
  /** Sign an arbitrary off-chain message (used once to derive privacy keys) */
  signMessage: (message: Uint8Array) => Promise<Uint8Array>;
  /** Sign a serialized Solana wire transaction and return signed wire bytes */
  signTransactionBytes: (wireTx: Uint8Array) => Promise<Uint8Array>;
}

export interface PrivateBalanceResult {
  mint: string;
  symbol: string;
  decimals: number;
  amount: bigint;
  formatted: string;
  utxoCount: number;
}

export interface ShieldParams {
  /** Amount in base units (e.g., lamports for SOL, 10^6 for USDC) */
  amount: bigint;
  /** Token mint address. Defaults to SOL_MINT */
  mint?: string;
  /** Required when shielding an SPL or Token-2022 asset */
  splTokenAccount?: string;
  /** Optional SPL Token program ID (defaults to standard SPL Token) */
  splTokenProgram?: string;
}

export interface UnshieldParams {
  /** Amount in base units */
  amount: bigint;
  /** Public Solana address receiving the unshielded funds */
  recipient: string;
  /** Token mint address. Defaults to SOL_MINT */
  mint?: string;
  /** Optional SPL Token program ID */
  splTokenProgram?: string;
}

export interface PrivateTransferParams {
  /** Amount in base units */
  amount: bigint;
  /**
   * Recipient's Solana public address (must be registered in the SPR registry).
   * Use `ensureRegistered()` so a wallet can receive private transfers.
   */
  recipient: string;
  /** Token mint address. Defaults to SOL_MINT */
  mint?: string;
}

export interface PrivacyTxResult {
  signature: string;
  slot: bigint;
  explorerUrl: string;
}

// ---------------------------------------------------------------------------
// High-Level PrivacyClient Wrapper
// ---------------------------------------------------------------------------

/**
 * Clean, high-level wrapper around `@heliuslabs/spr` for hackathon apps.
 *
 * Lifecycle:
 *   1. `const privacy = await PrivacyClient.connect(signer, { cluster: "devnet" })`
 *   2. `await privacy.ensureRegistered()` (one-time on-chain registration to receive transfers)
 *   3. `await privacy.shield(...)` / `privateTransfer(...)` / `unshield(...)`
 *   4. `privacy.getPrivateBalance()`
 */
export class PrivacyClient {
  readonly cluster: SolanaCluster;
  readonly ownerAddress: Address;
  readonly sprClient: SprClient;
  readonly wallet: Wallet;
  /** True if encrypted wallet state was restored from local storage on connect */
  readonly restoredFromCache: boolean;
  private readonly keys: LocalKeys;
  private readonly signer: PrivacyWalletSigner;
  private readonly persistence?: {
    store: WalletStateStore & { clear?: () => Promise<void> };
    cipher: WalletStateCipher;
  };

  private constructor(params: {
    cluster: SolanaCluster;
    ownerAddress: Address;
    sprClient: SprClient;
    wallet: Wallet;
    restoredFromCache: boolean;
    keys: LocalKeys;
    signer: PrivacyWalletSigner;
    persistence?: {
      store: WalletStateStore & { clear?: () => Promise<void> };
      cipher: WalletStateCipher;
    };
  }) {
    this.cluster = params.cluster;
    this.ownerAddress = params.ownerAddress;
    this.sprClient = params.sprClient;
    this.wallet = params.wallet;
    this.restoredFromCache = params.restoredFromCache;
    this.keys = params.keys;
    this.signer = params.signer;
    this.persistence = params.persistence;
  }

  /**
   * Initialize the Helius SPR client, derive deterministic privacy keys from a
   * wallet signature, restore any encrypted local snapshot, and sync new UTXOs.
   */
  static async connect(
    signer: PrivacyWalletSigner,
    config: PrivacyClientConfig = {}
  ): Promise<PrivacyClient> {
    const cluster = config.cluster ?? DEFAULT_CLUSTER;
    const endpoints = getSprEndpoints(cluster);

    const sprClient = await createSprClient({
      solanaRpcUrl: config.solanaRpcUrl ?? endpoints.solanaRpcUrl,
      indexerUrl: config.indexerUrl ?? endpoints.indexerUrl,
      proverUrl: config.proverUrl ?? endpoints.proverUrl,
      proverTee: SignedTeePolicy.forNetwork(endpoints.teeNetwork),
      priorityFeeLamports: config.priorityFeeLamports,
    });

    const ownerAddress = address(signer.publicKey);
    const pubkeyBytes = bytes32(
      new Uint8Array(getAddressEncoder().encode(ownerAddress))
    );

    // Ask the wallet to sign the canonical SPR derivation message.
    // This deterministic signature is used as seed material for viewing & nullifier keys.
    const derivationMsg = ed25519DerivationMessage(pubkeyBytes);
    const derivationSeed = await signer.signMessage(derivationMsg);

    const keys = LocalKeys.fromDerivationSeed(
      {
        solanaPublicKey: ownerAddress,
        derivationSeed,
      },
      sprClient.proofService
    );

    const shouldPersist =
      config.persistState ?? typeof window !== "undefined";

    let persistence:
      | {
          store: WalletStateStore & { clear?: () => Promise<void> };
          cipher: WalletStateCipher;
        }
      | undefined;

    let wallet: Wallet | undefined;
    let restoredFromCache = false;

    if (shouldPersist) {
      const store =
        config.store ?? createBrowserWalletStore(cluster, signer.publicKey);
      // Derive a 32-byte AES-256-GCM snapshot key from the deterministic derivation seed
      const seedBuffer = new Uint8Array(derivationSeed);
      const digest = await globalThis.crypto.subtle.digest(
        "SHA-256",
        seedBuffer
      );
      const snapshotKey = await walletSnapshotKey(new Uint8Array(digest));
      const cipher = keyedWalletSnapshotCipher(keys.address(), snapshotKey);
      persistence = { store, cipher };

      try {
        const loaded = await loadPersistedWallet({ store, cipher });
        if (loaded) {
          wallet = loaded;
          restoredFromCache = true;
        }
      } catch {
        // Snapshot was tampered with, corrupted, or from an incompatible version;
        // clear it and fall back to a clean full resync.
        await store.clear?.();
      }
    }

    if (!wallet) {
      wallet = new Wallet({ identity: keys.address() });
    }

    const instance = new PrivacyClient({
      cluster,
      ownerAddress,
      sprClient,
      wallet,
      restoredFromCache,
      keys,
      signer,
      persistence,
    });

    await instance.sync();
    return instance;
  }

  /**
   * Return the user's shielded address (used internally for deposits/transfers).
   */
  getShieldedAddress(): ShieldedAddress {
    return this.keys.address();
  }

  /**
   * Register the connected Solana address in the on-chain SPR User Registry.
   * Required once per wallet so other users can send private transfers to this address.
   * Returns the transaction signature if a registration tx was submitted, or `null` if already registered.
   */
  async ensureRegistered(): Promise<PrivacyTxResult | null> {
    const regTx = await buildRegistrationTransaction({
      client: this.sprClient,
      owner: this.ownerAddress,
      address: this.keys.address(),
    });

    if (!regTx) {
      return null;
    }

    return this.signAndSubmit(regTx, false);
  }

  /**
   * Sync encrypted notes and nullifiers from the Photon indexer.
   * When persistence is enabled, seals and saves the updated snapshot atomically.
   * Pass `requireSlot` after a transaction confirms so the indexer waits for that slot.
   */
  async sync(requireSlot?: bigint): Promise<void> {
    const config = requireSlot !== undefined ? { requireSlot } : undefined;

    if (this.persistence) {
      await syncPersistedWallet({
        client: this.sprClient,
        wallet: this.wallet,
        keys: this.keys,
        store: this.persistence.store,
        cipher: this.persistence.cipher,
        config,
      });
      return;
    }

    await syncWallet({
      client: this.sprClient,
      wallet: this.wallet,
      keys: this.keys,
      config,
    });
  }

  /**
   * Clear any locally cached encrypted wallet snapshot.
   */
  async clearPersistedState(): Promise<void> {
    await this.persistence?.store.clear?.();
  }

  /**
   * Get the private (shielded) balance for a specific mint (defaults to SOL).
   */
  getPrivateBalance(mint: string = SOL_MINT): PrivateBalanceResult {
    const bal = this.wallet.balance(address(mint));
    const assetMeta = SUPPORTED_ASSETS.find((a) => a.mint === mint);
    const decimals = assetMeta?.decimals ?? SOL_DECIMALS;
    const symbol = assetMeta?.symbol ?? "TOKEN";

    return {
      mint,
      symbol,
      decimals,
      amount: bal.amount,
      formatted: formatTokenAmount(bal.amount, decimals),
      utxoCount: bal.utxos.length,
    };
  }

  /**
   * Get all non-zero private token balances held by the wallet.
   */
  getAllPrivateBalances(): PrivateBalanceResult[] {
    const balances = getPrivateTokenBalances(this.wallet);
    return balances.map((b) => {
      const mintStr = String(b.mint);
      const assetMeta = SUPPORTED_ASSETS.find((a) => a.mint === mintStr);
      const decimals = assetMeta?.decimals ?? SOL_DECIMALS;
      const symbol = assetMeta?.symbol ?? "TOKEN";
      return {
        mint: mintStr,
        symbol,
        decimals,
        amount: b.amount,
        formatted: formatTokenAmount(b.amount, decimals),
        utxoCount: b.utxos.length,
      };
    });
  }

  /**
   * Get decrypted private transaction history for the connected wallet.
   */
  getPrivateHistory() {
    return getPrivateTransactions(this.wallet);
  }

  /**
   * Shield (deposit) public SOL or SPL tokens into the private pool.
   */
  async shield(params: ShieldParams): Promise<PrivacyTxResult> {
    const mintAddress = address(params.mint ?? SOL_MINT);

    const tx = await buildDepositTransaction({
      client: this.sprClient,
      feePayer: this.ownerAddress,
      recipient: this.keys.address(),
      asset: mintAddress,
      amount: params.amount,
      splTokenAccount: params.splTokenAccount
        ? address(params.splTokenAccount)
        : undefined,
      splTokenProgram: params.splTokenProgram
        ? address(params.splTokenProgram)
        : undefined,
    });

    return this.signAndSubmit(tx, true);
  }

  /**
   * Unshield (withdraw) private funds back to a public Solana address.
   */
  async unshield(params: UnshieldParams): Promise<PrivacyTxResult> {
    const mintAddress = address(params.mint ?? SOL_MINT);

    const tx = await buildWithdrawalTransaction({
      client: this.sprClient,
      wallet: this.wallet,
      keys: this.keys,
      feePayer: this.ownerAddress,
      recipient: address(params.recipient),
      asset: mintAddress,
      amount: params.amount,
      splTokenProgram: params.splTokenProgram
        ? address(params.splTokenProgram)
        : undefined,
    });

    return this.signAndSubmit(tx, true);
  }

  /**
   * Send a private transfer to another registered Solana address.
   * Both amount and asset type remain encrypted on-chain.
   */
  async privateTransfer(
    params: PrivateTransferParams
  ): Promise<PrivacyTxResult> {
    const mintAddress = address(params.mint ?? SOL_MINT);

    const tx = await buildTransferTransaction({
      client: this.sprClient,
      wallet: this.wallet,
      keys: this.keys,
      feePayer: this.ownerAddress,
      recipient: address(params.recipient),
      asset: mintAddress,
      amount: params.amount,
    });

    return this.signAndSubmit(tx, true);
  }

  /**
   * Cleanly zero out in-memory key material on disconnect.
   */
  destroy(): void {
    this.keys.destroy();
  }

  // -------------------------------------------------------------------------
  // Internal Helpers
  // -------------------------------------------------------------------------

  private async signAndSubmit(
    kitTx: Transaction,
    shouldSyncAfter: boolean
  ): Promise<PrivacyTxResult> {
    const wireBytes = new Uint8Array(getTransactionEncoder().encode(kitTx));
    const signedBytes = await this.signer.signTransactionBytes(wireBytes);

    // Encode signed wire bytes to base64 for Solana JSON-RPC sendTransaction
    const base64Tx = uint8ArrayToBase64(signedBytes);
    const signature = (await this.sprClient.solanaRpc
      .sendTransaction(base64Tx as Parameters<typeof this.sprClient.solanaRpc.sendTransaction>[0], {
        encoding: "base64",
        preflightCommitment: "confirmed",
      })
      .send()) as Signature;

    const slot = await this.sprClient.confirmTransaction(signature);

    if (shouldSyncAfter) {
      await this.sync(slot);
    }

    return {
      signature: String(signature),
      slot,
      explorerUrl: getExplorerTxUrl(String(signature), this.cluster),
    };
  }
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}
