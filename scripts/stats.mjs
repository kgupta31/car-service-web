// Prints audit and feedback totals. Usage: npm run stats [production|preview|development]
import { pathToFileURL } from "node:url";
import { Redis } from "@upstash/redis";

const NAMES = ["audits", "audits_with_quote", "useful_yes", "useful_no"];

export function formatReport(env, counts) {
  const days = [...new Set(NAMES.flatMap((n) => Object.keys(counts[n] ?? {})))].sort();
  const on = (name, day) => Number(counts[name]?.[day] ?? 0);
  const total = (name) => days.reduce((sum, day) => sum + on(name, day), 0);

  return [
    `Stats for ${env}`,
    `Completed audits: ${total("audits")} (${total("audits_with_quote")} with a quote)`,
    `Was this useful: ${total("useful_yes")} yes, ${total("useful_no")} no`,
    "",
    ...(days.length
      ? days.map(
          (day) =>
            `${day}  audits ${on("audits", day)}  yes ${on("useful_yes", day)}  no ${on("useful_no", day)}`
        )
      : ["No activity recorded yet."]),
  ].join("\n");
}

async function main() {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) {
    throw new Error("Redis credentials missing. Run `vercel env pull .env.local`, then try again.");
  }

  const env = process.argv[2] || "production";
  const redis = new Redis({ url, token });
  const entries = await Promise.all(
    NAMES.map(async (name) => [name, await redis.hgetall(`stats:${env}:${name}`)])
  );
  console.log(formatReport(env, Object.fromEntries(entries)));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
}
