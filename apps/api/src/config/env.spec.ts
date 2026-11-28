import { EnvValidationError } from "@fleettrust/env";
import { describe, expect, it } from "vitest";

import { loadApiEnv } from "./env.js";

/** A complete, valid production configuration; tests override one field at a time. */
const production = {
  APP_ENV: "production",
  NODE_ENV: "production",
  APP_VERSION: "1.2.3",
  DATABASE_URL: "postgresql://app@10.0.0.5:5432/fleettrust",
  REDIS_URL: "rediss://10.0.0.6:6378",
  FIREBASE_PROJECT_ID: "fleettrust-prod",
  APP_CHECK_MODE: "enforce",
  STORAGE_DRIVER: "gcs",
  STORAGE_QUARANTINE_BUCKET: "fleettrust-prod-quarantine",
  STORAGE_SENSITIVE_BUCKET: "fleettrust-prod-sensitive",
  STORAGE_PUBLIC_MEDIA_BUCKET: "fleettrust-prod-public-media",
  DOCUMENT_KEY_PROVIDER: "kms",
  DOCUMENT_KMS_KEY:
    "projects/fleettrust-prod/locations/europe-west1/keyRings/documents/cryptoKeys/verification",
  MALWARE_SCANNER: "clamav",
  CLAMAV_HOST: "clamav.internal",
  MAP_TILE_URL: "https://tiles.example.test/{z}/{x}/{y}.png",
  PUSH_PROVIDER: "fcm",
} as const;

describe("loadApiEnv", () => {
  it("starts with safe local defaults and no configuration", () => {
    expect(loadApiEnv({})).toEqual({
      NODE_ENV: "development",
      APP_ENV: "local",
      APP_ROLE: "api",
      APP_VERSION: "0.0.0-dev",
      PORT: 8080,
      LOG_LEVEL: "info",
      CORS_ORIGINS: [],
      DB_POOL_MAX: 5,
      FIREBASE_PROJECT_ID: "demo-fleettrust",
      APP_CHECK_MODE: "off",
      TRUST_PROXY_HOPS: 0,
      PUBLIC_API_URL: "http://localhost:8080",
      PUBLIC_WEB_URL: "http://localhost:3000",
      RETENTION_INTERVAL_MS: 86_400_000,
      STORAGE_DRIVER: "memory",
      DOCUMENT_KEY_PROVIDER: "local",
      MALWARE_SCANNER: "eicar-only",
      CLAMAV_PORT: 3310,
      WORKER_MODE: "loop",
      WORKER_RUN_MS: 50_000,
      VERIFICATION_DOCUMENT_RETENTION_DAYS: 90,
      MAP_PROVIDER: "stub",
      PHOTON_URL: "https://photon.komoot.io",
      ROUTING_PROVIDER: "none",
      ROUTING_TIMEOUT_MS: 4000,
      PUSH_PROVIDER: "log",
      OUTBOX_RELAY_INTERVAL_MS: 2000,
      EMAIL_PROVIDER: "log",
      EMAIL_FROM: "FleetTrust <no-reply@fleettrust.invalid>",
      EMERGENCY_ESCALATION_SECONDS: 120,
      EMERGENCY_EMAIL_FALLBACK_SECONDS: 60,
      EMERGENCY_INCIDENT_HOURS: 12,
      EMERGENCY_SOFT_LIMIT_PER_HOUR: 3,
      EMERGENCY_TICK_MS: 1000,
      VEHICLE_REMINDER_INTERVAL_MS: 3600000,
      ROUTING_CACHE_TTL_SECONDS: 3600,
    });
  });

  it("accepts a postgres URL and rejects other schemes without echoing the value", () => {
    const url = "postgresql://fleettrust:pw@127.0.0.1:5432/fleettrust";
    expect(loadApiEnv({ DATABASE_URL: url }).DATABASE_URL).toBe(url);

    const leaky = "mysql://admin:sup3r-secret@db.example.test/app";
    expect(() => loadApiEnv({ DATABASE_URL: leaky })).toThrow(/DATABASE_URL/);
    try {
      loadApiEnv({ DATABASE_URL: leaky });
    } catch (error) {
      expect((error as Error).message).not.toContain("sup3r-secret");
    }
  });

  it("parses the worker role and CORS origins", () => {
    const env = loadApiEnv({
      APP_ROLE: "worker",
      CORS_ORIGINS: "http://localhost:3000, https://staging.example.test",
    });
    expect(env.APP_ROLE).toBe("worker");
    expect(env.CORS_ORIGINS).toEqual(["http://localhost:3000", "https://staging.example.test"]);
  });

  it("rejects a CORS origin that is not a URL", () => {
    expect(() => loadApiEnv({ CORS_ORIGINS: "*" })).toThrow(EnvValidationError);
  });

  it("accepts a complete production configuration", () => {
    expect(loadApiEnv(production).APP_ENV).toBe("production");
  });

  it("requires a real version, NODE_ENV=production and a database when deployed", () => {
    expect(() => loadApiEnv({ APP_ENV: "staging" })).toThrow(
      /DATABASE_URL[\s\S]*APP_VERSION[\s\S]*NODE_ENV/,
    );
  });

  it("runs without Redis when deployed (the low-cost setup)", () => {
    expect(loadApiEnv({ ...production, REDIS_URL: undefined }).REDIS_URL).toBeUndefined();
    expect(() => loadApiEnv({ APP_ENV: "staging" })).not.toThrow(/REDIS_URL/);
  });

  it("accepts the ClamAV scanner service over https when deployed (the low-cost setup)", () => {
    const http = {
      ...production,
      MALWARE_SCANNER: "clamav-http",
      CLAMAV_HOST: undefined,
      CLAMAV_URL: "https://fleettrust-scanner-abc-ew.a.run.app",
    } as const;
    expect(loadApiEnv(http).CLAMAV_URL).toBe("https://fleettrust-scanner-abc-ew.a.run.app");
    expect(() => loadApiEnv({ ...http, CLAMAV_URL: undefined })).toThrow(/CLAMAV_URL/);
    expect(() => loadApiEnv({ ...http, CLAMAV_URL: "http://scanner.internal" })).toThrow(
      /CLAMAV_URL[\s\S]*https/,
    );
    expect(
      loadApiEnv({ MALWARE_SCANNER: "clamav-http", CLAMAV_URL: "http://localhost:8090" })
        .CLAMAV_URL,
    ).toBe("http://localhost:8090");
  });

  it("runs the worker on demand with a queue, a worker URL and a jobs account (ADR-0037)", () => {
    const onDemand = {
      ...production,
      WORKER_MODE: "on-demand",
      JOBS_QUEUE: "projects/p/locations/europe-west1/queues/fleettrust-jobs",
      WORKER_URL: "https://fleettrust-worker-123.europe-west1.run.app",
      JOBS_SERVICE_ACCOUNT: "fleettrust-jobs@p.iam.gserviceaccount.com",
    } as const;
    expect(loadApiEnv(onDemand).WORKER_MODE).toBe("on-demand");
    expect(loadApiEnv({}).WORKER_MODE).toBe("loop");
    for (const name of ["JOBS_QUEUE", "WORKER_URL", "JOBS_SERVICE_ACCOUNT"] as const) {
      expect(() => loadApiEnv({ ...onDemand, [name]: undefined })).toThrow(new RegExp(name));
    }
    expect(() => loadApiEnv({ ...onDemand, JOBS_QUEUE: "fleettrust-jobs" })).toThrow(/JOBS_QUEUE/);
    expect(() => loadApiEnv({ ...onDemand, WORKER_URL: "http://worker.internal" })).toThrow(
      /WORKER_URL[\s\S]*https/,
    );
  });

  it("requires real storage, KMS encryption and ClamAV for documents when deployed", () => {
    for (const [field, value] of [
      ["STORAGE_DRIVER", "memory"],
      ["DOCUMENT_KEY_PROVIDER", "local"],
      ["MALWARE_SCANNER", "eicar-only"],
      ["PUSH_PROVIDER", "log"],
    ] as const) {
      expect(() => loadApiEnv({ ...production, [field]: value })).toThrow(new RegExp(field));
    }
    expect(() =>
      loadApiEnv({ ...production, DOCUMENT_LOCAL_KEK: Buffer.alloc(32, 1).toString("base64") }),
    ).toThrow(/DOCUMENT_LOCAL_KEK/);
    expect(() => loadApiEnv({ ...production, CLAMAV_HOST: undefined })).toThrow(/CLAMAV_HOST/);
    expect(() => loadApiEnv({ ...production, MAP_TILE_URL: undefined })).toThrow(/MAP_TILE_URL/);
    expect(() => loadApiEnv({ ...production, ROUTING_PROVIDER: "straight-line" })).toThrow(
      /ROUTING_PROVIDER/,
    );
    expect(() =>
      loadApiEnv({ ...production, MAP_TILE_URL: "http://tiles.example.test/{z}" }),
    ).toThrow(/MAP_TILE_URL/);
    expect(() => loadApiEnv({ ...production, DOCUMENT_KMS_KEY: "my-key" })).toThrow(
      /DOCUMENT_KMS_KEY/,
    );
  });

  it("refuses the Auth emulator in deployed environments (it accepts forged tokens)", () => {
    expect(() =>
      loadApiEnv({ ...production, FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099" }),
    ).toThrow(/FIREBASE_AUTH_EMULATOR_HOST: must not be set/);
    expect(() =>
      loadApiEnv({
        ...production,
        APP_ENV: "staging",
        APP_CHECK_MODE: "monitor",
        FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099",
      }),
    ).toThrow(/FIREBASE_AUTH_EMULATOR_HOST/);
    expect(loadApiEnv({ FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099" }).APP_ENV).toBe("local");
  });

  it("refuses demo Firebase projects when deployed and requires App Check enforcement in production", () => {
    expect(() => loadApiEnv({ ...production, FIREBASE_PROJECT_ID: "demo-fleettrust" })).toThrow(
      /FIREBASE_PROJECT_ID/,
    );
    expect(() => loadApiEnv({ ...production, APP_CHECK_MODE: "monitor" })).toThrow(
      /APP_CHECK_MODE: must be 'enforce' in production/,
    );
    expect(
      loadApiEnv({ ...production, APP_ENV: "staging", APP_CHECK_MODE: "monitor" }).APP_CHECK_MODE,
    ).toBe("monitor");
  });
});
