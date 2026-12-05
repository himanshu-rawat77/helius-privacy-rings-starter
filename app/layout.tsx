import type { Metadata } from "next";
import { Toaster } from "sonner";
import { WalletProvider } from "@/components/WalletProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Helius Privacy Rings — Starter Kit",
  description:
    "Next.js 15 starter kit for building private Solana applications with Helius Privacy Rings (@heliuslabs/spr).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-zinc-950 text-zinc-50 antialiased">
        <WalletProvider>
          {children}
          <Toaster theme="dark" position="bottom-right" richColors />
        </WalletProvider>
      </body>
    </html>
  );
}
