import { bindings, defineConfig, exports } from "cf/config";
import * as entrypoint from "./src/worker.ts" with { type: "cf-worker" };

export default defineConfig(({ mode }) => ({
  worker: {
    name: "decrypto",
    entrypoint,
    compatibilityDate: "2026-12-08",
    domains: ["decrypto.piyushdoorwar.com"],
    workersDev: false,
    assets: {
      // Never answer a missing script with the page itself: it would be stored as the script. See src/worker.ts.
      notFoundHandling: "none",
      runWorkerFirst: ["/api/*", "/auth/*"],
    },
    // Errors only (TECH-09). The log of every request would keep IP addresses, room links and names.
    observability: { enabled: true, redactQueryString: true, logs: { enabled: true, invocationLogs: false } },
    exports: {
      Room: exports.durableObject({ storage: "sqlite" }),
      Limits: exports.durableObject({ storage: "sqlite" }),
    },
    env: {
      ASSETS: bindings.assets(),
      // Signs the sign-in cookie (TECH-11). Set as a secret, never in this file.
      SESSION_KEY: bindings.secret(),
      // Public by design: it names the Google project and is not a secret.
      GOOGLE_CLIENT_ID: bindings.text("488695285776-tgucknt76t798i1ok0s7jnas0ssjtkb2.apps.googleusercontent.com"),
      // Google's public keys. Tests sign tokens with their own.
      GOOGLE_CERTS_URL: bindings.text(mode === "test" ? "http://localhost:8790/certs" : "https://www.googleapis.com/oauth2/v3/certs"),
      // Practice bots (spec 11.4). Turn off at the public opening.
      BOTS: bindings.text("on"),
      BOT_SECONDS: bindings.text(mode === "test" ? "0.05" : "2"),
      // ROOM-13. Tests use a few seconds.
      ROOM_TTL_SECONDS: bindings.text(mode === "test" ? "3" : "86400"),
    },
  },
}));
