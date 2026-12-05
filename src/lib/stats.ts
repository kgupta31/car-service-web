/**
 * Anonymous usage counts: completed audits and "Was this useful?" answers.
 *
 * Only daily totals are stored — never the vehicle, quote, ZIP or IP. Keys are
 * split by VERCEL_ENV so preview and local runs don't inflate production.
 * Read them with `npm run stats`.
 */

import { Redis } from "@upstash/redis";

export type StatsStore = { hincrby(key: string, field: string, by: number): Promise<unknown> };

type KeepAliveStore = { set(key: string, value: string): Promise<unknown> };

const WRITE_TIMEOUT_MS = 1500;

const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const defaultStore = url && token ? new Redis({ url, token }) : null;

const keyPrefix = () => `stats:${process.env.VERCEL_ENV || "development"}`;

// Never throws and never hangs: counting must not break or stall an audit.
async function attempt(write: () => Promise<unknown>): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      write(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("timed out")), WRITE_TIMEOUT_MS);
      }),
    ]);
    return true;
  } catch (e) {
    console.error(`[stats] write failed: ${(e as Error).message}`);
    return false;
  } finally {
    clearTimeout(timer);
  }
}

async function increment(names: string[], store: StatsStore | null, now: Date): Promise<boolean> {
  console.log(`[stats] ${names.join(" ")}`);
  if (!store) return false;

  const day = now.toISOString().slice(0, 10);
  return attempt(() => Promise.all(names.map((name) => store.hincrby(`${keyPrefix()}:${name}`, day, 1))));
}

// Upstash archives free databases that sit unused, so a daily cron writes here.
export async function keepAlive(
  store: KeepAliveStore | null = defaultStore,
  now: Date = new Date()
): Promise<boolean> {
  if (!store) return false;
  return attempt(() => store.set(`${keyPrefix()}:keepalive`, now.toISOString()));
}

export function recordAuditCompleted(
  { hasQuote }: { hasQuote: boolean },
  store: StatsStore | null = defaultStore,
  now: Date = new Date()
): Promise<boolean> {
  return increment(hasQuote ? ["audits", "audits_with_quote"] : ["audits"], store, now);
}

export function recordFeedback(
  useful: boolean,
  store: StatsStore | null = defaultStore,
  now: Date = new Date()
): Promise<boolean> {
  return increment([useful ? "useful_yes" : "useful_no"], store, now);
}
