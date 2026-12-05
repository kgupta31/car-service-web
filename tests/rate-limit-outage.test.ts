import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// Real Upstash client pointed at a hostname that cannot resolve (.invalid is
// reserved), which is what a deleted database looks like.
let limits: typeof import("@/lib/rateLimit");

beforeAll(async () => {
  vi.stubEnv("KV_REST_API_URL", "https://deleted-database.invalid");
  vi.stubEnv("KV_REST_API_TOKEN", "token");
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.resetModules();
  limits = await import("@/lib/rateLimit");
});
afterAll(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("rate limiting when Redis is unreachable", () => {
  it("lets an audit through instead of crashing, and logs why", async () => {
    await expect(limits.checkRateLimit("1.1.1.1")).resolves.toEqual({ limited: false, retryAfterSeconds: 0 });
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining("[ratelimit] Redis unavailable"));
  }, 3000);

  it("still limits a single caller using the in-memory fallback", async () => {
    const results = [];
    for (let i = 0; i < 11; i++) results.push((await limits.checkRateLimit("2.2.2.2")).limited);
    expect(results).toEqual([...Array(10).fill(false), true]);
  }, 20_000);

  it("does not crash the feedback limit either", async () => {
    await expect(limits.checkFeedbackRateLimit("3.3.3.3")).resolves.toBe(false);
  }, 3000);
});
