// Copyright (c) 2026 Janat Yasser. All rights reserved.
import clsx from "clsx";

/** RoboForge mark: a lead going into its socket. */
export function Logo({ size = 24, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true" className={clsx("shrink-0", className)}>
      <path d="M31.3 11.5A14 14 0 1 0 34 20" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M38 4 27 13.5" stroke="var(--rf-hot)" strokeWidth="3.4" strokeLinecap="round" />
      <circle cx="20" cy="20" r="5.4" fill="var(--rf-hot)" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return <span className={clsx("text-[21px] leading-none tracking-[-0.03em]", className)}>RoboForge</span>;
}
