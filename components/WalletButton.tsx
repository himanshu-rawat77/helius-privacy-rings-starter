"use client";

import dynamic from "next/dynamic";
import { Badge } from "@/components/ui/badge";
import { DEFAULT_CLUSTER } from "@/lib/constants";

// Dynamically import WalletMultiButton with SSR disabled to prevent hydration mismatches
const WalletMultiButton = dynamic(
  async () =>
    (await import("@solana/wallet-adapter-react-ui")).WalletMultiButton,
  { ssr: false }
);

/**
 * Header wallet connection button paired with the active cluster badge.
 */
export function WalletButton() {
  return (
    <div className="flex items-center gap-3">
      <Badge variant="default" className="uppercase tracking-wider">
        {DEFAULT_CLUSTER}
      </Badge>
      <WalletMultiButton />
    </div>
  );
}
