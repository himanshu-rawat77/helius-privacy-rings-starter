import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Merge Tailwind CSS class names safely with clsx and tailwind-merge.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Shorten a Solana public key or transaction signature for display.
 */
export function shortenAddress(address: string, chars = 4): string {
  if (!address) return "";
  if (address.length <= chars * 2 + 3) return address;
  return `${address.slice(0, chars)}...${address.slice(-chars)}`;
}

/**
 * Format a bigint or number token amount from base units (e.g. lamports) to human-readable string.
 */
export function formatTokenAmount(
  amount: bigint | number,
  decimals = 9,
  maxFractionDigits = 4
): string {
  const value = typeof amount === "bigint" ? Number(amount) : amount;
  if (!Number.isFinite(value)) return "0";
  const scaled = value / Math.pow(10, decimals);
  return scaled.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxFractionDigits,
  });
}

/**
 * Parse a human-readable decimal amount string (e.g. "1.5") into base units (bigint).
 */
export function parseTokenAmount(amountStr: string, decimals = 9): bigint {
  const trimmed = amountStr.trim();
  if (!trimmed || isNaN(Number(trimmed)) || Number(trimmed) <= 0) {
    throw new Error("Please enter a valid positive amount.");
  }
  const [wholePart = "0", fracPart = ""] = trimmed.split(".");
  const paddedFrac = fracPart.slice(0, decimals).padEnd(decimals, "0");
  return BigInt(wholePart) * BigInt(10 ** decimals) + BigInt(paddedFrac);
}
