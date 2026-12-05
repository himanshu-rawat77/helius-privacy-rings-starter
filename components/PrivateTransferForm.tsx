"use client";

import { useState } from "react";
import { Send, Loader2 } from "lucide-react";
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
 * Form to send a private transfer to another registered Solana address.
 * Amount and asset type remain encrypted on-chain via ZK proofs.
 */
export function PrivateTransferForm() {
  const { client, isInitialized, refreshState } = usePrivacyClient();
  const [recipient, setRecipient] = useState("");
  const [amount, setAmount] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!client) {
      toast.error("Unlock your privacy session first.");
      return;
    }

    setIsSubmitting(true);
    try {
      const lamports = parseTokenAmount(amount, SOL_DECIMALS);
      const targetAddress = recipient.trim();
      if (!targetAddress) {
        throw new Error("Please enter a recipient Solana address.");
      }

      const result = await client.privateTransfer({
        amount: lamports,
        recipient: targetAddress,
        mint: SOL_MINT,
      });

      await refreshState();
      setAmount("");
      setRecipient("");

      toast.success(`Sent ${amount} SOL privately`, {
        description: `Tx: ${result.signature.slice(0, 12)}...`,
        action: {
          label: "Explorer",
          onClick: () => window.open(result.explorerUrl, "_blank"),
        },
      });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to send private transfer"
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Send className="h-5 w-5 text-orange-500" />
          Private Transfer (Private → Private)
        </CardTitle>
        <CardDescription>
          Send shielded SOL to another registered Solana wallet with encrypted
          amount and asset type.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleTransfer} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="transfer-recipient">
              Recipient Solana Address (must be registered)
            </Label>
            <Input
              id="transfer-recipient"
              type="text"
              placeholder="Recipient's Solana public address..."
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              disabled={!isInitialized || isSubmitting}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="transfer-amount">Amount (SOL)</Label>
            <Input
              id="transfer-amount"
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
                Generating ZK Proof & Sending...
              </>
            ) : (
              "Send Private Transfer"
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
