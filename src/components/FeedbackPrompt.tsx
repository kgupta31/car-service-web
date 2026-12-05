"use client";

import { useEffect, useRef, useState } from "react";

type State = "idle" | "sending" | "yes" | "no" | "failed";

const MESSAGES: Record<State, string> = {
  idle: "",
  sending: "Saving your answer...",
  yes: "Thanks! Know someone with a repair quote? Use Share at the top to send them this audit.",
  no: "Thanks for telling us. If something looks wrong or missing, ask in the follow-up box below.",
  failed: "Your answer wasn't saved. Check your connection and try again.",
};

export function FeedbackPrompt() {
  const [state, setState] = useState<State>("idle");
  const statusRef = useRef<HTMLParagraphElement>(null);
  const done = state === "yes" || state === "no";
  const sending = state === "sending";

  // The buttons disappear on success, so keep keyboard users from losing their place.
  useEffect(() => {
    if (done) statusRef.current?.focus();
  }, [done]);

  async function answer(useful: boolean) {
    if (sending) return;
    setState("sending");
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ useful }),
      });
      setState(res.ok ? (useful ? "yes" : "no") : "failed");
    } catch {
      setState("failed");
    }
  }

  return (
    <div className="glass rounded-2xl p-5">
      {!done && (
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <h3 id="feedback-question" className="text-sm font-medium text-white/80">
            Was this useful?
          </h3>
          <div role="group" aria-labelledby="feedback-question" className="flex gap-2">
            {[true, false].map((useful) => (
              <button
                key={String(useful)}
                type="button"
                onClick={() => answer(useful)}
                aria-disabled={sending}
                className="min-h-11 min-w-20 rounded-xl border border-white/20 bg-white/5 px-4 text-sm font-medium text-white/90 transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent aria-disabled:cursor-wait aria-disabled:opacity-50"
              >
                {useful ? "Yes" : "No"}
              </button>
            ))}
          </div>
        </div>
      )}
      <p
        ref={statusRef}
        role="status"
        tabIndex={-1}
        className={`text-sm rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
          state === "failed" ? "text-danger" : "text-white/70"
        } ${state === "idle" || done ? "" : "mt-3"}`}
      >
        {MESSAGES[state]}
      </p>
    </div>
  );
}
