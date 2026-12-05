"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { VersionedTransaction } from "@solana/web3.js";
import { toast } from "sonner";
import {
  PrivacyClient,
  type PrivacyTxResult,
  type PrivacyWalletSigner,
} from "@/lib/privacy";
import { DEFAULT_CLUSTER, type SolanaCluster } from "@/lib/constants";

interface PrivacyContextValue {
  client: PrivacyClient | null;
  cluster: SolanaCluster;
  isConnecting: boolean;
  isInitialized: boolean;
  isRegistered: boolean;
  error: string | null;
  /** Incrementing counter to trigger balance re-reads after mutations */
  balanceVersion: number;
  initializePrivacy: () => Promise<void>;
  registerWallet: () => Promise<PrivacyTxResult | null>;
  refreshState: () => Promise<void>;
}

const PrivacyContext = createContext<PrivacyContextValue | null>(null);

export function PrivacyProvider({
  children,
  cluster = DEFAULT_CLUSTER,
}: {
  children: React.ReactNode;
  cluster?: SolanaCluster;
}) {
  const { publicKey, connected, signMessage, signTransaction } = useWallet();
  const [client, setClient] = useState<PrivacyClient | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isRegistered, setIsRegistered] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [balanceVersion, setBalanceVersion] = useState(0);
  const clientRef = useRef<PrivacyClient | null>(null);

  // Clean up keys when the Solana wallet disconnects or switches accounts
  useEffect(() => {
    if (!connected || !publicKey) {
      if (clientRef.current) {
        clientRef.current.destroy();
        clientRef.current = null;
      }
      setClient(null);
      setIsRegistered(false);
      setError(null);
    }
  }, [connected, publicKey]);

  const initializePrivacy = useCallback(async () => {
    if (!publicKey || !connected) {
      toast.error("Connect your Solana wallet first.");
      return;
    }
    if (!signMessage || !signTransaction) {
      const msg =
        "Your wallet does not support message or transaction signing required by Privacy Rings.";
      setError(msg);
      toast.error(msg);
      return;
    }

    setIsConnecting(true);
    setError(null);

    try {
      const signer: PrivacyWalletSigner = {
        publicKey: publicKey.toBase58(),
        signMessage: async (message: Uint8Array) => {
          return await signMessage(message);
        },
        signTransactionBytes: async (wireTx: Uint8Array) => {
          // Bridge @solana/kit wire bytes to @solana/wallet-adapter-react signTransaction.
          // @heliuslabs/spr builds version 1 transactions; if VersionedTransaction.deserialize
          // rejects v1 in older web3.js builds, pass a lightweight serialize() wrapper.
          let txToSign: VersionedTransaction;
          try {
            txToSign = VersionedTransaction.deserialize(wireTx);
          } catch {
            txToSign = {
              serialize: () => wireTx,
            } as unknown as VersionedTransaction;
          }
          const signed = await signTransaction(txToSign);
          return signed.serialize();
        },
      };

      const privacyClient = await PrivacyClient.connect(signer, { cluster });
      clientRef.current = privacyClient;
      setClient(privacyClient);
      setBalanceVersion((v) => v + 1);
      toast.success(
        privacyClient.restoredFromCache
          ? "Privacy session restored from encrypted cache"
          : "Privacy Rings session initialized"
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to initialize privacy session";
      setError(message);
      toast.error(message);
    } finally {
      setIsConnecting(false);
    }
  }, [publicKey, connected, signMessage, signTransaction, cluster]);

  const registerWallet = useCallback(async (): Promise<PrivacyTxResult | null> => {
    if (!clientRef.current) {
      throw new Error("Privacy session not initialized.");
    }
    const res = await clientRef.current.ensureRegistered();
    setIsRegistered(true);
    if (res) {
      toast.success("Wallet registered for private transfers!", {
        description: `Tx: ${res.signature.slice(0, 8)}...`,
      });
    } else {
      toast.info("Wallet is already registered in the SPR registry.");
    }
    return res;
  }, []);

  const refreshState = useCallback(async () => {
    if (!clientRef.current) return;
    await clientRef.current.sync();
    setBalanceVersion((v) => v + 1);
  }, []);

  return (
    <PrivacyContext.Provider
      value={{
        client,
        cluster,
        isConnecting,
        isInitialized: client !== null,
        isRegistered,
        error,
        balanceVersion,
        initializePrivacy,
        registerWallet,
        refreshState,
      }}
    >
      {children}
    </PrivacyContext.Provider>
  );
}

/**
 * Access the active PrivacyClient instance and session controls.
 */
export function usePrivacyClient() {
  const ctx = useContext(PrivacyContext);
  if (!ctx) {
    throw new Error("usePrivacyClient must be used inside a <PrivacyProvider>");
  }
  return ctx;
}
