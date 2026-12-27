// Copyright (c) 2026 Janat Yasser. All rights reserved.
import { FloorPlan } from "@/components/ui/floor-plan";
import { ROOM, TRACE_SECONDS, type Trace } from "./traces";

/** The simulator's room from above, with the path one robot took through it. */
export function RoomPlan({ trace, name, className }: { trace: Trace; name: string; className?: string }) {
  const hits = trace.bumps.length;
  return (
    <FloorPlan arena={ROOM} className={className} label={`Path of ${name} through a room with boxes in ${TRACE_SECONDS} seconds, ${hits ? `${hits} ${hits === 1 ? "bump" : "bumps"}` : "no bumps"}`}>
      <path d={trace.path} fill="none" stroke="var(--rf-hot)" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round" />
      {trace.bumps.map((b, i) => <circle key={i} cx={b.x} cy={b.y} r="7" fill="var(--rf-panel)" stroke="var(--rf-err)" strokeWidth="3" />)}
      <circle cx={ROOM.start.x * 100} cy={(ROOM.height - ROOM.start.y) * 100} r="6" fill="var(--rf-fg)" />
      <circle cx={trace.end.x} cy={trace.end.y} r="11" fill="var(--rf-hot)" />
    </FloorPlan>
  );
}
