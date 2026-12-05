import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { keepAlive, recordAuditCompleted, recordFeedback, type StatsStore } from "@/lib/stats";

function memoryStore() {
  const data: Record<string, Record<string, number>> = {};
  const store: StatsStore = {
    async hincrby(key, field, by) {
      data[key] ??= {};
      data[key][field] = (data[key][field] ?? 0) + by;
    },
  };
  return { data, store };
}

const day = new Date("2026-12-05T23:30:00Z");

beforeEach(() => {
  vi.stubEnv("VERCEL_ENV", "production");
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("recordAuditCompleted", () => {
  it("counts each audit under its UTC day, and quote audits separately", async () => {
    const { data, store } = memoryStore();
    await recordAuditCompleted({ hasQuote: true }, store, day);
    await recordAuditCompleted({ hasQuote: false }, store, day);
    expect(data).toEqual({
      "stats:production:audits": { "2026-12-05": 2 },
      "stats:production:audits_with_quote": { "2026-12-05": 1 },
    });
  });

  it("keeps preview and local traffic out of production counts", async () => {
    vi.stubEnv("VERCEL_ENV", "");
    const { data, store } = memoryStore();
    await recordAuditCompleted({ hasQuote: false }, store, day);
    expect(Object.keys(data)).toEqual(["stats:development:audits"]);
  });

  it("reports false instead of throwing when the store fails", async () => {
    const store: StatsStore = { hincrby: () => Promise.reject(new Error("down")) };
    await expect(recordAuditCompleted({ hasQuote: true }, store, day)).resolves.toBe(false);
  });

  it("gives up on a hung store so the audit response can finish", async () => {
    vi.useFakeTimers();
    const store: StatsStore = { hincrby: () => new Promise(() => {}) };
    const result = recordAuditCompleted({ hasQuote: false }, store, day);
    await vi.advanceTimersByTimeAsync(1500);
    await expect(result).resolves.toBe(false);
  });

  it("reports false when no store is configured", async () => {
    await expect(recordAuditCompleted({ hasQuote: false }, null, day)).resolves.toBe(false);
  });
});

describe("recordFeedback", () => {
  it("tallies yes and no answers separately", async () => {
    const { data, store } = memoryStore();
    await expect(recordFeedback(true, store, day)).resolves.toBe(true);
    await recordFeedback(false, store, day);
    await recordFeedback(false, store, day);
    expect(data).toEqual({
      "stats:production:useful_yes": { "2026-12-05": 1 },
      "stats:production:useful_no": { "2026-12-05": 2 },
    });
  });
});

describe("keepAlive", () => {
  it("performs a real write stamped with the time", async () => {
    const writes: unknown[][] = [];
    const store = { set: async (key: string, value: string) => writes.push([key, value]) };
    await expect(keepAlive(store, day)).resolves.toBe(true);
    expect(writes).toEqual([["stats:production:keepalive", "2026-12-05T23:30:00.000Z"]]);
  });

  it("reports false when the database is unreachable or not configured", async () => {
    await expect(keepAlive({ set: () => Promise.reject(new Error("down")) }, day)).resolves.toBe(false);
    await expect(keepAlive(null, day)).resolves.toBe(false);
  });
});
