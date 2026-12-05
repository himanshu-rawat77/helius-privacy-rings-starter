"use client";

import React, { useMemo } from "react";
import {
  ConnectionProvider,
  WalletProvider as SolanaWalletProvider,
} from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import {
  PhantomWalletAdapter,
  SolflareWalletAdapter,
} from "@solana/wallet-adapter-wallets";
import { DEFAULT_CLUSTER, getRpcUrl } from "@/lib/constants";
import { PrivacyProvider } from "@/hooks/usePrivacyClient";

/**
 * Top-level client provider wrapping Solana Wallet Adapter + Helius Privacy Rings.
 */
export function WalletProvider({ children }: { children: React.ReactNode }) {
  const endpoint = useMemo(() => getRpcUrl(DEFAULT_CLUSTER), []);

  const wallets = useMemo(
    () => [new PhantomWalletAdapter(), new SolflareWalletAdapter()],
    []
  );

  return (
    <ConnectionProvider endpoint={endpoint}>
      <SolanaWalletProvider wallets={wallets} autoConnect>
        <WalletModalProvider>
          <PrivacyProvider cluster={DEFAULT_CLUSTER}>
            {children}
          </PrivacyProvider>
        </WalletModalProvider>
      </SolanaWalletProvider>
    </ConnectionProvider>
  );
}
