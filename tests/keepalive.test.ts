import { NextRequest } from "next/server";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/keepalive/route";
import { keepAlive } from "@/lib/stats";

vi.mock("@/lib/stats", async (original) => ({
  ...(await original<typeof import("@/lib/stats")>()),
  keepAlive: vi.fn(),
}));

const call = (authorization?: string) =>
  GET(new NextRequest("https://app.test/api/keepalive", { headers: authorization ? { authorization } : {} }));

beforeEach(() => {
  vi.stubEnv("CRON_SECRET", "s3cret");
  vi.mocked(keepAlive).mockReset().mockResolvedValue(true);
});
afterEach(() => vi.unstubAllEnvs());

describe("GET /api/keepalive", () => {
  it("writes to the database when Vercel Cron calls it", async () => {
    expect((await call("Bearer s3cret")).status).toBe(200);
    expect(keepAlive).toHaveBeenCalledTimes(1);
  });

  it.each([undefined, "Bearer wrong", "s3cret"])("rejects authorization %s", async (header) => {
    expect((await call(header)).status).toBe(401);
    expect(keepAlive).not.toHaveBeenCalled();
  });

  it("rejects everyone when no secret is configured", async () => {
    vi.stubEnv("CRON_SECRET", "");
    expect((await call("Bearer ")).status).toBe(401);
    expect(keepAlive).not.toHaveBeenCalled();
  });

  it("fails visibly when the write fails", async () => {
    vi.mocked(keepAlive).mockResolvedValue(false);
    expect((await call("Bearer s3cret")).status).toBe(503);
  });

  it("is scheduled once a day, the most the Hobby plan allows", () => {
    const { crons } = JSON.parse(readFileSync("vercel.json", "utf8"));
    expect(crons).toEqual([{ path: "/api/keepalive", schedule: expect.stringMatching(/^\d+ \d+ \* \* \*$/) }]);
  });
});
