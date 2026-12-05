import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/agent/route";
import { runAgent } from "@/lib/agent";
import { recordAuditCompleted } from "@/lib/stats";

vi.mock("@/lib/stats", () => ({ recordAuditCompleted: vi.fn() }));
vi.mock("@/lib/agent", () => ({
  runAgent: vi.fn(),
  transcribeQuoteImage: vi.fn(),
  toUserFacingError: () => "failed",
}));

let caller = 0;
async function audit(events: object[], quote: object[] = []) {
  vi.mocked(runAgent).mockImplementation(async function* () {
    yield* events as never[];
  });
  const res = await POST(
    new NextRequest("https://app.test/api/agent", {
      method: "POST",
      headers: { host: "app.test", origin: "https://app.test", "x-forwarded-for": `10.1.0.${++caller}` },
      body: JSON.stringify({ mode: "manual", year: "2020", make: "Toyota", model: "Camry", mileage: 60000, quote }),
    })
  );
  return res.text();
}

const final = { type: "final", findings: {} };

beforeEach(() => {
  vi.mocked(recordAuditCompleted).mockReset().mockResolvedValue(true);
});

describe("POST /api/agent usage counting", () => {
  it("counts a completed audit once", async () => {
    const body = await audit([final]);
    expect(body).toContain('"type":"final"');
    expect(recordAuditCompleted).toHaveBeenCalledTimes(1);
    expect(recordAuditCompleted).toHaveBeenCalledWith({ hasQuote: false });
  });

  it("notes when the audit checked a quote", async () => {
    await audit([final], [{ service: "Transmission flush" }]);
    expect(recordAuditCompleted).toHaveBeenCalledWith({ hasQuote: true });
  });

  it("does not count an audit that ended in an error", async () => {
    await audit([{ type: "error", message: "nope" }]);
    expect(recordAuditCompleted).not.toHaveBeenCalled();
  });
});
