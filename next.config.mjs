import path from "path";
import { createRequire } from "module";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);

// Locate @lightprotocol/hasher.rs dist folder for WASM aliases
const hasherDistDir = path.dirname(
  require.resolve("@lightprotocol/hasher.rs/package.json")
);

/** @type {import('next').NextConfig} */
const nextConfig = {
  webpack: (config) => {
    config.experiments = {
      ...config.experiments,
      asyncWebAssembly: true,
      layers: true,
    };

    config.resolve.alias = {
      ...config.resolve.alias,
      "@": __dirname,
      "light_wasm_hasher_bg.wasm": path.join(
        hasherDistDir,
        "dist",
        "light_wasm_hasher_bg.wasm"
      ),
      "hasher_wasm_simd_bg.wasm": path.join(
        hasherDistDir,
        "dist",
        "hasher_wasm_simd_bg.wasm"
      ),
    };

    // Required for @solana/web3.js and ZK/crypto libraries in browser bundles
    config.resolve.fallback = {
      ...config.resolve.fallback,
      fs: false,
      net: false,
      tls: false,
      crypto: false,
    };
    return config;
  },
};

export default nextConfig;
