"use client";

import { useState } from "react";
import { ShieldCheck, AlertTriangle } from "lucide-react";
import { WalletButton } from "@/components/WalletButton";
import { PrivateBalance } from "@/components/PrivateBalance";
import { ShieldForm } from "@/components/ShieldForm";
import { PrivateTransferForm } from "@/components/PrivateTransferForm";
import { UnshieldForm } from "@/components/UnshieldForm";
import { HELIUS_API_KEY } from "@/lib/constants";
import { cn } from "@/lib/utils";

type ActionTab = "shield" | "transfer" | "unshield";

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<ActionTab>("shield");

  const isMissingApiKey =
    !HELIUS_API_KEY || HELIUS_API_KEY === "your_helius_api_key_here";

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="border-b border-zinc-800/80 bg-zinc-950/80 backdrop-blur-md sticky top-0 z-30">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-500/15 border border-orange-500/30">
              <ShieldCheck className="h-4 w-4 text-orange-500" />
            </div>
            <div>
              <h1 className="text-sm font-semibold text-zinc-100 leading-none">
                Helius Privacy Rings
              </h1>
              <p className="text-xs text-zinc-400 mt-0.5">
                Hackathon Starter Kit
              </p>
            </div>
          </div>

          <WalletButton />
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6 space-y-6">
        {isMissingApiKey && (
          <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
            <AlertTriangle className="h-5 w-5 shrink-0 text-amber-400 mt-0.5" />
            <div>
              <p className="font-medium text-amber-100">
                Helius API key not configured
              </p>
              <p className="mt-1 text-amber-200/80">
                Copy <code className="rounded bg-amber-950/60 px-1.5 py-0.5 font-mono text-xs">.env.example</code> to{" "}
                <code className="rounded bg-amber-950/60 px-1.5 py-0.5 font-mono text-xs">.env.local</code> and set{" "}
                <code className="rounded bg-amber-950/60 px-1.5 py-0.5 font-mono text-xs">NEXT_PUBLIC_HELIUS_API_KEY</code>{" "}
                to enable Helius Devnet RPC.
              </p>
            </div>
          </div>
        )}

        {/* Private Balance & Session Card */}
        <PrivateBalance />

        {/* Action Tabs */}
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-1 rounded-xl border border-zinc-800 bg-zinc-900/60 p-1">
            {(
              [
                { id: "shield", label: "Shield" },
                { id: "transfer", label: "Private Transfer" },
                { id: "unshield", label: "Unshield" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "rounded-lg py-2 text-sm font-medium transition-colors cursor-pointer",
                  activeTab === tab.id
                    ? "bg-zinc-800 text-zinc-50 shadow-sm"
                    : "text-zinc-400 hover:text-zinc-200"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === "shield" && <ShieldForm />}
          {activeTab === "transfer" && <PrivateTransferForm />}
          {activeTab === "unshield" && <UnshieldForm />}
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-zinc-900 py-6 text-center text-xs text-zinc-500">
        Built with{" "}
        <span className="text-zinc-300 font-medium">@heliuslabs/spr</span> •
        Solana Privacy Rings
      </footer>
    </div>
  );
}
