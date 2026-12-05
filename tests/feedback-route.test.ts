import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/feedback/route";
import { recordFeedback } from "@/lib/stats";

vi.mock("@/lib/stats", () => ({ recordFeedback: vi.fn() }));

let caller = 0;
function request(body: string, { origin = "https://app.test", ip = `10.0.0.${++caller}` } = {}) {
  return new NextRequest("https://app.test/api/feedback", {
    method: "POST",
    headers: { host: "app.test", origin, "x-forwarded-for": ip },
    body,
  });
}

beforeEach(() => {
  vi.mocked(recordFeedback).mockReset().mockResolvedValue(true);
});

describe("POST /api/feedback", () => {
  it.each([true, false])("records useful=%s", async (useful) => {
    const res = await POST(request(JSON.stringify({ useful })));
    expect(res.status).toBe(200);
    expect(recordFeedback).toHaveBeenCalledWith(useful);
  });

  it.each(['{"useful":"yes"}', "{}", "null", "not json"])("rejects body %s", async (body) => {
    const res = await POST(request(body));
    expect(res.status).toBe(400);
    expect(recordFeedback).not.toHaveBeenCalled();
  });

  it("rejects cross-site requests", async () => {
    const res = await POST(request('{"useful":true}', { origin: "https://evil.test" }));
    expect(res.status).toBe(403);
    expect(recordFeedback).not.toHaveBeenCalled();
  });

  it("says so when the answer could not be saved", async () => {
    vi.mocked(recordFeedback).mockResolvedValue(false);
    const res = await POST(request('{"useful":true}'));
    expect(res.status).toBe(503);
  });

  it("rate limits one caller who keeps voting", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) {
      statuses.push((await POST(request('{"useful":true}', { ip: "10.9.9.9" }))).status);
    }
    expect(statuses.slice(0, 10)).toEqual(Array(10).fill(200));
    expect(statuses[10]).toBe(429);
  });
});
