"use client";

import { useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { LAMPORTS_PER_SOL } from "@solana/web3.js";
import { RefreshCw, Shield, Lock, CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { usePrivacyClient } from "@/hooks/usePrivacyClient";
import { usePrivateBalance } from "@/hooks/usePrivateBalance";
import { useEffect } from "react";

/**
 * Displays the user's private (shielded) SOL & SPL balances alongside their
 * public SOL balance, with controls to initialize the privacy session and
 * register on-chain for receiving private transfers.
 */
export function PrivateBalance() {
  const { publicKey, connected } = useWallet();
  const { connection } = useConnection();
  const {
    isInitialized,
    isConnecting,
    isRegistered,
    initializePrivacy,
    registerWallet,
  } = usePrivacyClient();
  const { balance: privateSol, allBalances, isRefreshing, refresh } =
    usePrivateBalance();

  const [publicSol, setPublicSol] = useState<number | null>(null);
  const [isRegistering, setIsRegistering] = useState(false);

  // Fetch public SOL balance for easy comparison while shielding/unshielding
  useEffect(() => {
    if (!publicKey || !connected) {
      setPublicSol(null);
      return;
    }
    let cancelled = false;
    connection
      .getBalance(publicKey)
      .then((lamports) => {
        if (!cancelled) setPublicSol(lamports / LAMPORTS_PER_SOL);
      })
      .catch(() => {
        if (!cancelled) setPublicSol(null);
      });
    return () => {
      cancelled = true;
    };
  }, [publicKey, connected, connection, privateSol]);

  const handleRegister = async () => {
    setIsRegistering(true);
    try {
      await registerWallet();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to register wallet"
      );
    } finally {
      setIsRegistering(false);
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between space-y-0">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-orange-500" />
            Shielded Balance
          </CardTitle>
          <CardDescription>
            Encrypted on-chain UTXO balance powered by Helius Privacy Rings
          </CardDescription>
        </div>

        {isInitialized && (
          <Button
            variant="ghost"
            size="icon"
            onClick={refresh}
            disabled={isRefreshing}
            title="Sync encrypted state"
          >
            <RefreshCw
              className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`}
            />
          </Button>
        )}
      </CardHeader>

      <CardContent className="space-y-4">
        {!connected ? (
          <p className="text-sm text-zinc-400">
            Connect your Solana wallet to view your public and private balances.
          </p>
        ) : !isInitialized ? (
          <div className="flex flex-col gap-3 rounded-lg border border-zinc-800 bg-zinc-950/60 p-4">
            <div className="flex items-center gap-2 text-sm text-zinc-300">
              <Lock className="h-4 w-4 text-orange-400" />
              <span>
                Sign a one-time derivation message to unlock your private keys
                in memory.
              </span>
            </div>
            <Button
              onClick={initializePrivacy}
              disabled={isConnecting}
              className="w-full sm:w-auto self-start"
            >
              {isConnecting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Unlocking Privacy Session...
                </>
              ) : (
                "Unlock Privacy Session"
              )}
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-4">
                <div className="text-xs font-medium uppercase tracking-wider text-zinc-400">
                  Private SOL
                </div>
                <div className="mt-1 text-2xl font-bold text-zinc-50">
                  {privateSol ? `${privateSol.formatted} SOL` : "0 SOL"}
                </div>
                <div className="mt-1 text-xs text-zinc-500">
                  {privateSol?.utxoCount ?? 0} encrypted UTXO(s)
                </div>
              </div>

              <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-4">
                <div className="text-xs font-medium uppercase tracking-wider text-zinc-400">
                  Public SOL
                </div>
                <div className="mt-1 text-2xl font-bold text-zinc-300">
                  {publicSol !== null ? `${publicSol.toFixed(4)} SOL` : "—"}
                </div>
                <div className="mt-1 text-xs text-zinc-500">
                  Available to shield
                </div>
              </div>
            </div>

            {allBalances.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-medium uppercase tracking-wider text-zinc-400">
                  All Shielded Assets
                </div>
                <div className="divide-y divide-zinc-800 rounded-lg border border-zinc-800 bg-zinc-950/40">
                  {allBalances.map((asset) => (
                    <div
                      key={asset.mint}
                      className="flex items-center justify-between px-3 py-2 text-sm"
                    >
                      <span className="font-medium text-zinc-200">
                        {asset.symbol}
                      </span>
                      <span className="font-mono text-zinc-300">
                        {asset.formatted}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-2 text-xs text-zinc-400">
                <span>Inbound Private Transfers:</span>
                {isRegistered ? (
                  <Badge variant="default" className="gap-1">
                    <CheckCircle2 className="h-3 w-3" />
                    Registered
                  </Badge>
                ) : (
                  <Badge variant="outline">Not checked</Badge>
                )}
              </div>

              {!isRegistered && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleRegister}
                  disabled={isRegistering}
                >
                  {isRegistering ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Registering...
                    </>
                  ) : (
                    "Register Address"
                  )}
                </Button>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
