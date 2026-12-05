import { NextRequest } from "next/server";
import { keepAlive } from "@/lib/stats";

export const runtime = "nodejs";

// Called daily by Vercel Cron (see vercel.json), which sends CRON_SECRET as a
// bearer token. Without the secret nobody can call it, including the cron.
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }

  if (!(await keepAlive())) {
    return Response.json({ error: "Database write failed." }, { status: 503 });
  }
  return Response.json({ ok: true });
}
