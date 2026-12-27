// Copyright (c) 2026 Janat Yasser. All rights reserved.
import type { Arena, Zone } from "@roboforge/ir";

/** A simulator arena from above, in centimetres, with whatever is drawn on its floor. */
export function FloorPlan({ arena, zones = [], label, className, children }: { arena: Arena; zones?: Zone[]; label: string; className?: string; children?: React.ReactNode }) {
  const W = arena.width * 100;
  const H = arena.height * 100;
  return (
    <svg viewBox={`-3 -3 ${W + 6} ${H + 6}`} className={className} role="img" aria-label={label}>
      <rect width={W} height={H} rx="8" fill="var(--rf-panel-2)" stroke="var(--rf-border-strong)" strokeWidth="2" />
      {zones.map((z, i) => <rect key={i} x={z.x * 100} y={H - (z.y + z.h) * 100} width={z.w * 100} height={z.h * 100} rx="6" fill="var(--rf-hot)" fillOpacity="0.16" stroke="var(--rf-hot)" strokeWidth="2.5" strokeDasharray="8 7" />)}
      {arena.obstacles.map((o, i) =>
        o.kind === "box" ? (
          <rect key={i} x={o.x * 100} y={H - (o.y + o.h) * 100} width={o.w * 100} height={o.h * 100} rx="4" fill="var(--rf-border)" />
        ) : (
          <circle key={i} cx={o.x * 100} cy={H - o.y * 100} r={o.r * 100} fill="var(--rf-border)" />
        ),
      )}
      {children}
    </svg>
  );
}
