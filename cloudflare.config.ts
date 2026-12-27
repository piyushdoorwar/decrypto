import { bindings, defineConfig, exports } from "cf/config";
import * as entrypoint from "./src/worker.ts" with { type: "cf-worker" };

export default defineConfig(({ mode }) => ({
  worker: {
    name: "decrypto",
    entrypoint,
    compatibilityDate: "2026-12-08",
    // The custom domain is added with the first public release. Until then this is not published.
    assets: {
      notFoundHandling: "single-page-application",
      runWorkerFirst: ["/api/*"],
    },
    observability: { enabled: true, redactQueryString: true },
    exports: {
      Room: exports.durableObject({ storage: "sqlite" }),
      Limits: exports.durableObject({ storage: "sqlite" }),
    },
    env: {
      // Signs the sign-in cookie (TECH-11). Set as a secret, never in this file.
      SESSION_KEY: bindings.secret(),
      // ROOM-13. Tests use a few seconds.
      ROOM_TTL_SECONDS: bindings.text(mode === "test" ? "3" : "86400"),
    },
  },
}));
