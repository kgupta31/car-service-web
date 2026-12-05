import { describe, expect, it } from "vitest";
import { formatReport } from "../scripts/stats.mjs";

describe("formatReport", () => {
  it("totals each count across days and lists days in order", () => {
    const report = formatReport("production", {
      audits: { "2026-12-06": 1, "2026-12-05": "3" },
      audits_with_quote: { "2026-12-05": 2 },
      useful_yes: { "2026-12-05": 1 },
      useful_no: null,
    });
    expect(report).toContain("Completed audits: 4 (2 with a quote)");
    expect(report).toContain("Was this useful: 1 yes, 0 no");
    expect(report.indexOf("2026-12-05")).toBeLessThan(report.indexOf("2026-12-06"));
  });

  it("says plainly when nothing has been recorded", () => {
    const report = formatReport("production", {
      audits: null,
      audits_with_quote: null,
      useful_yes: null,
      useful_no: null,
    });
    expect(report).toContain("Completed audits: 0 (0 with a quote)");
    expect(report).toContain("No activity recorded yet");
  });
});
