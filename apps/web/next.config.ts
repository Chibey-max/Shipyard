import type { NextConfig } from "next";

const config: NextConfig = {
  // The SDK and Doctor ship TypeScript source inside the workspace.
  transpilePackages: ["@shipyard-me/sdk", "@shipyard-me/doctor"],
  reactStrictMode: true,
  poweredByHeader: false,
  // Next 16.5 writes AGENTS.md into the app on dev start; the repo keeps its own CLAUDE.md.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default config;
