"use client";

import { useState } from "react";
import { ArrowDownToLine, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { usePrivacyClient } from "@/hooks/usePrivacyClient";
import { SOL_DECIMALS, SOL_MINT } from "@/lib/constants";
import { parseTokenAmount } from "@/lib/utils";

/**
 * Form to shield (deposit) public SOL into the Helius Privacy Rings pool.
 */
export function ShieldForm() {
  const { client, isInitialized, refreshState } = usePrivacyClient();
  const [amount, setAmount] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleShield = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!client) {
      toast.error("Unlock your privacy session first.");
      return;
    }

    setIsSubmitting(true);
    try {
      const lamports = parseTokenAmount(amount, SOL_DECIMALS);
      const result = await client.shield({
        amount: lamports,
        mint: SOL_MINT,
      });

      await refreshState();
      setAmount("");

      toast.success(`Shielded ${amount} SOL`, {
        description: `Tx: ${result.signature.slice(0, 12)}...`,
        action: {
          label: "Explorer",
          onClick: () => window.open(result.explorerUrl, "_blank"),
        },
      });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to shield funds"
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ArrowDownToLine className="h-5 w-5 text-orange-500" />
          Shield (Public → Private)
        </CardTitle>
        <CardDescription>
          Deposit public SOL into an encrypted UTXO inside the privacy pool.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleShield} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="shield-amount">Amount (SOL)</Label>
            <Input
              id="shield-amount"
              type="number"
              step="any"
              min="0"
              placeholder="0.1"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              disabled={!isInitialized || isSubmitting}
              required
            />
          </div>

          <Button
            type="submit"
            disabled={!isInitialized || isSubmitting || !amount}
            className="w-full"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Shielding SOL...
              </>
            ) : (
              "Shield SOL"
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
