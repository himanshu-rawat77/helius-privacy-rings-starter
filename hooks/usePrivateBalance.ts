"use client";

import { useCallback, useEffect, useState } from "react";
import { SOL_MINT } from "@heliuslabs/spr";
import type { PrivateBalanceResult } from "@/lib/privacy";
import { usePrivacyClient } from "./usePrivacyClient";

/**
 * React hook to read and refresh the user's private (shielded) SOL and SPL balances.
 */
export function usePrivateBalance(mint: string = SOL_MINT) {
  const { client, isInitialized, balanceVersion, refreshState } =
    usePrivacyClient();
  const [balance, setBalance] = useState<PrivateBalanceResult | null>(null);
  const [allBalances, setAllBalances] = useState<PrivateBalanceResult[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    if (!client || !isInitialized) {
      setBalance(null);
      setAllBalances([]);
      return;
    }

    setBalance(client.getPrivateBalance(mint));
    setAllBalances(client.getAllPrivateBalances());
  }, [client, isInitialized, mint, balanceVersion]);

  const refresh = useCallback(async () => {
    if (!client) return;
    setIsRefreshing(true);
    try {
      await refreshState();
    } finally {
      setIsRefreshing(false);
    }
  }, [client, refreshState]);

  return {
    balance,
    allBalances,
    isRefreshing,
    refresh,
  };
}
