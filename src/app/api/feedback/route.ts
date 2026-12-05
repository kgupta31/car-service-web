import { NextRequest } from "next/server";
import { isTrustedOrigin } from "@/lib/originCheck";
import { checkFeedbackRateLimit } from "@/lib/rateLimit";
import { recordFeedback } from "@/lib/stats";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  if (!isTrustedOrigin(req)) {
    return Response.json({ error: "Forbidden." }, { status: 403 });
  }

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (await checkFeedbackRateLimit(ip)) {
    return Response.json({ error: "Too many requests." }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  if (typeof body?.useful !== "boolean") {
    return Response.json({ error: "Provide useful: true or false." }, { status: 400 });
  }

  if (!(await recordFeedback(body.useful))) {
    return Response.json({ error: "Could not save your answer." }, { status: 503 });
  }
  return Response.json({ ok: true });
}
