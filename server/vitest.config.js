import { defineConfig } from "vitest/config";

// First run downloads the MongoDB test binary, which can take a few minutes.
export default defineConfig({ test: { hookTimeout: 300_000, testTimeout: 30_000 } });
