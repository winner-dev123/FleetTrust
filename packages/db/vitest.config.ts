import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    globalSetup: ["test/global-setup.ts"],
    // Booting PGlite + PostGIS (WebAssembly) takes several seconds per database.
    testTimeout: 30_000,
    // Starting PGlite with PostGIS and running every migration can take over a minute on shared
    // CI runners; 60 s made the suite fail at random (twice on 2026-12-03).
    hookTimeout: 180_000,
  },
});
