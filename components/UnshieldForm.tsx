"use client";

import { useState } from "react";
import { ArrowUpFromLine, Loader2 } from "lucide-react";
import { useWallet } from "@solana/wallet-adapter-react";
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
 * Form to unshield (withdraw) private SOL back to any public Solana address.
 */
export function UnshieldForm() {
  const { publicKey } = useWallet();
  const { client, isInitialized, refreshState } = usePrivacyClient();
  const [recipient, setRecipient] = useState("");
  const [amount, setAmount] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleUseOwnAddress = () => {
    if (publicKey) {
      setRecipient(publicKey.toBase58());
    }
  };

  const handleUnshield = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!client) {
      toast.error("Unlock your privacy session first.");
      return;
    }

    setIsSubmitting(true);
    try {
      const lamports = parseTokenAmount(amount, SOL_DECIMALS);
      const targetAddress = recipient.trim() || publicKey?.toBase58() || "";
      if (!targetAddress) {
        throw new Error("Please enter a recipient Solana address.");
      }

      const result = await client.unshield({
        amount: lamports,
        recipient: targetAddress,
        mint: SOL_MINT,
      });

      await refreshState();
      setAmount("");

      toast.success(`Unshielded ${amount} SOL`, {
        description: `Tx: ${result.signature.slice(0, 12)}...`,
        action: {
          label: "Explorer",
          onClick: () => window.open(result.explorerUrl, "_blank"),
        },
      });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to unshield funds"
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ArrowUpFromLine className="h-5 w-5 text-orange-500" />
          Unshield (Private → Public)
        </CardTitle>
        <CardDescription>
          Withdraw shielded SOL back to a standard public Solana address using a
          ZK proof.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleUnshield} className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="unshield-recipient">Public Recipient Address</Label>
              {publicKey && (
                <button
                  type="button"
                  onClick={handleUseOwnAddress}
                  className="text-xs text-orange-400 hover:text-orange-300 cursor-pointer"
                >
                  Use my wallet
                </button>
              )}
            </div>
            <Input
              id="unshield-recipient"
              type="text"
              placeholder="Solana public address..."
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              disabled={!isInitialized || isSubmitting}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="unshield-amount">Amount (SOL)</Label>
            <Input
              id="unshield-amount"
              type="number"
              step="any"
              min="0"
              placeholder="0.05"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              disabled={!isInitialized || isSubmitting}
              required
            />
          </div>

          <Button
            type="submit"
            disabled={!isInitialized || isSubmitting || !amount || !recipient}
            className="w-full"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating Proof & Unshielding...
              </>
            ) : (
              "Unshield SOL"
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
