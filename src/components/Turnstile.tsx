"use client";

import { useEffect, useRef } from "react";
import Script from "next/script";

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          callback: (token: string) => void;
          "error-callback"?: () => void;
          size?: "normal" | "flexible" | "compact";
        }
      ) => string;
      reset: (widgetId?: string) => void;
    };
  }
}

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

/**
 * Renders nothing if NEXT_PUBLIC_TURNSTILE_SITE_KEY isn't set — Turnstile
 * stays fully optional until it's configured, matching the server-side
 * verifyTurnstile() fail-open-when-unconfigured behavior.
 */
export function Turnstile({ onToken }: { onToken: (token: string) => void }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!SITE_KEY) return;

    function render() {
      if (!containerRef.current || !window.turnstile || widgetIdRef.current) return;
      // "flexible" still enforces a ~300px min-width and won't shrink past
      // it, so on narrow phones it doesn't fit — fall back to "compact"
      // (min-width ~130px) rather than let it get clipped or overflow.
      const containerWidth = containerRef.current.getBoundingClientRect().width;
      const size = containerWidth < 300 ? "compact" : "flexible";
      widgetIdRef.current = window.turnstile.render(containerRef.current, {
        sitekey: SITE_KEY as string,
        callback: onToken,
        "error-callback": () => onToken(""),
        size,
      });
    }

    if (window.turnstile) {
      render();
    } else {
      const interval = setInterval(() => {
        if (window.turnstile) {
          clearInterval(interval);
          render();
        }
      }, 100);
      return () => clearInterval(interval);
    }
  }, [onToken]);

  if (!SITE_KEY) return null;

  return (
    <>
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" strategy="lazyOnload" />
      <div ref={containerRef} className="mt-3 w-full max-w-full overflow-x-auto" />
    </>
  );
}
