"use client";

import { useEffect, useState } from "react";
import { formatRemaining } from "@/lib/quota-time";

/** Live countdown to the next quota reset. Empty until mounted, so server and client markup match. */
export function QuotaCountdown({ resetsAt }: { resetsAt: number }) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setLeft(resetsAt - Date.now());
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [resetsAt]);

  if (left !== null && left <= 0) return <p>The limit has reset. Reload the page to continue.</p>;
  return (
    <p>
      Resets at 00:00 UTC{left !== null && left > 86_400_000 ? " on the 1st" : ""}, in <span role="timer" className="font-mono font-semibold tabular-nums">{left === null ? "--:--:--" : formatRemaining(left)}</span>
    </p>
  );
}
