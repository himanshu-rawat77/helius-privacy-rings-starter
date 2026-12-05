# Helius Privacy Rings — Hackathon Starter Kit

A clean, production-quality **Next.js 15 + TypeScript** starter kit for building private Solana applications with **Helius Solana Privacy Rings (`@heliuslabs/spr`)** in under 30 minutes.

Built for hackathon teams who want to go from zero to working **Shield**, **Private Transfer**, and **Unshield** flows on **Solana Devnet** with minimal boilerplate.

---

## Features

- **Wallet Adapter Integration**: Connect Phantom, Solflare, or any Solana Wallet Standard wallet.
- **Deterministic Privacy Session**: Derives viewing & nullifier keys in-memory from a single off-chain wallet signature (`ed25519DerivationMessage`).
- **Shield (Public → Private)**: Deposit public SOL (or SPL tokens) into encrypted on-chain UTXOs.
- **Private Transfer (Private → Private)**: Send shielded SOL to another registered Solana address with encrypted amount & asset type.
- **Unshield (Private → Public)**: Withdraw private funds back to any public Solana address using a ZK proof.
- **Clean High-Level Wrapper (`lib/privacy.ts`)**: A thin, well-typed `PrivacyClient` class that abstracts away `@heliuslabs/spr` setup, TEE prover policy, transaction encoding, and wallet syncing.

---

## Quick Start

### 1. Install dependencies

```bash
pnpm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Open `.env.local` and add your Helius API key:

```env
NEXT_PUBLIC_HELIUS_API_KEY=your_helius_api_key_here
NEXT_PUBLIC_SOLANA_CLUSTER=devnet
```

### 3. Get Helius Privacy Credentials

1. Sign up or log in at the [Helius Dashboard](https://dashboard.helius.dev/).
2. Create a project and copy your **API Key**.
3. The starter kit is pre-configured with the official Helius **Devnet** SPR endpoints (`SignedTeePolicy.forNetwork("devnet")`, Photon indexer, and Nitro enclave prover).
4. Fund your Devnet wallet with test SOL via the [Helius Devnet Faucet](https://www.helius.dev/docs/rpc/devnet-sol) or `solana airdrop 2`.

### 4. Run the development server

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Project Structure

```text
app/
  layout.tsx               # Root layout with WalletProvider & Sonner Toaster
  page.tsx                 # Main dashboard (Balance + Shield/Transfer/Unshield tabs)
  globals.css              # Tailwind v4 + Wallet Adapter dark theme overrides
components/
  WalletProvider.tsx       # Solana Wallet Adapter + PrivacyProvider
  WalletButton.tsx         # Cluster badge + WalletMultiButton
  PrivateBalance.tsx       # Displays public & shielded balances + registration
  ShieldForm.tsx           # Public -> Private deposit form
  PrivateTransferForm.tsx  # Private -> Private transfer form
  UnshieldForm.tsx         # Private -> Public withdrawal form
  ui/                      # Reusable shadcn/ui primitives
hooks/
  usePrivacyClient.ts      # React context & hook for PrivacyClient lifecycle
  usePrivateBalance.ts     # Hook to read & refresh encrypted balances
lib/
  privacy.ts               # High-level PrivacyClient wrapper around @heliuslabs/spr
  storage.ts               # Browser WalletStateStore (encrypted snapshot persistence)
  constants.ts             # Cluster RPC & official SPR endpoints
  utils.ts                 # Formatting, parsing, and Tailwind helpers
```

---

## How the Flows Work

### 1. Unlocking a Privacy Session (`PrivacyClient.connect`)
Browser wallets do not expose raw private key seeds. Instead, `PrivacyClient.connect()` asks your wallet to sign the canonical `ed25519DerivationMessage`. That deterministic signature is passed to `LocalKeys.fromDerivationSeed()` to derive your X25519 viewing key and nullifier key in memory, and `syncWallet()` fetches and decrypts your UTXOs from the Photon indexer.

### 2. Registration (`ensureRegistered`)
Before another user can send you a **Private Transfer**, your Solana address must have a record in the on-chain SPR User Registry mapping your public address to your shielded address. Click **Register Address** in the balance card once per wallet.

### 3. Shield (`client.shield`)
Calls `buildDepositTransaction()` to lock public SOL (or SPL tokens) into the shielded pool and create an encrypted output UTXO owned by your shielded address.

### 4. Private Transfer (`client.privateTransfer`)
Calls `buildTransferTransaction()`, which selects your encrypted input UTXOs, requests a ZK proof from the attested Nitro Enclave prover (`SignedTeePolicy`), and submits a single Solana v1 transaction. Both the amount and asset type remain encrypted on-chain.

### 5. Unshield (`client.unshield`)
Calls `buildWithdrawalTransaction()`, generating a ZK proof that consumes your encrypted UTXO(s) and releases public SOL (or SPL tokens) to any target Solana address.

---

## Switching to Mainnet

Update `.env.local`:

```env
NEXT_PUBLIC_SOLANA_CLUSTER=mainnet-beta
```

`lib/constants.ts` automatically switches the RPC URL, Photon indexer, Nitro prover, and `SignedTeePolicy.forNetwork("mainnet")` based on `NEXT_PUBLIC_SOLANA_CLUSTER`.

---

## Using `lib/privacy.ts` in Your Own Code

```ts
import { PrivacyClient } from "@/lib/privacy";
import { parseTokenAmount } from "@/lib/utils";

// 1. Connect with a PrivacyWalletSigner
const privacy = await PrivacyClient.connect(signer, { cluster: "devnet" });

// 2. Register once to receive private transfers
await privacy.ensureRegistered();

// 3. Shield 0.1 SOL
await privacy.shield({ amount: parseTokenAmount("0.1", 9) });

// 4. Send 0.05 SOL privately
await privacy.privateTransfer({
  recipient: "RecipientSolanaPublicKey...",
  amount: parseTokenAmount("0.05", 9),
});

// 5. Unshield 0.02 SOL to a public address
await privacy.unshield({
  recipient: "PublicSolanaAddress...",
  amount: parseTokenAmount("0.02", 9),
});
```
