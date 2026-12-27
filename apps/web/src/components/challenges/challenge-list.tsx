// Copyright (c) 2026 Janat Yasser. All rights reserved.
"use client";
import { useRouter } from "next/navigation";
import { Check, Play } from "lucide-react";
import { CHALLENGES, type Challenge } from "@roboforge/ir";
import { FloorPlan } from "@/components/robots/room-plan";
import { scoreText, useRecords } from "@/lib/challenge-records";
import type { ExampleId } from "@/lib/demo";
import { useProject } from "@/lib/store";

const limits = (c: Challenge) =>
  [c.seconds >= 60 ? `${c.seconds / 60} ${c.seconds === 60 ? "minute" : "minutes"}` : `${c.seconds} seconds`, c.maxBumps === 0 && "no bumps", c.without === "distance" && "no distance sensors"].filter(Boolean).join(", ");

export function ChallengeList({ entrants }: { entrants: Record<string, { slug: ExampleId; name: string }[]> }) {
  const router = useRouter();
  const records = useRecords();
  const won = CHALLENGES.filter((c) => records[c.id]).length;
  const enter = (c: Challenge, robot: ExampleId) => {
    useProject.getState().loadDemo(robot);
    router.push(`/demo/simulate?challenge=${c.id}`);
  };
  return (
    <div className="site">
      <p className="text-[15px] text-muted">{won ? `${won} of ${CHALLENGES.length} done in this browser.` : "Results are kept in this browser."} Your own projects can enter too: open Simulate and pick a challenge there.</p>
      <ol className="mt-8 border-b border-border">
        {CHALLENGES.map((c) => {
          const start = c.arena.start;
          const best = records[c.id];
          return (
            <li key={c.id} className="grid items-center gap-x-16 gap-y-6 border-t border-border py-10 lg:grid-cols-[1fr_1.1fr]">
              <FloorPlan arena={c.arena} zones={c.goal.kind === "reach" ? c.goal.zones : []} label={`Floor plan of ${c.title}`} className="max-h-[300px] w-full">
                <g transform={`translate(${start.x * 100} ${(c.arena.height - start.y) * 100})`}>
                  <circle r="12" fill="var(--rf-fg)" />
                  <path d="M20 -7 32 0 20 7" fill="none" stroke="var(--rf-fg)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
                </g>
              </FloorPlan>
              <div>
                <h2 className="display text-[clamp(32px,3.6vw,48px)]">{c.title}</h2>
                <p className="mt-3 max-w-[52ch] text-[17px] leading-relaxed">{c.brief}</p>
                <p className="mt-2 text-[15px] text-muted">{limits(c)}</p>
                <div className="mt-6 flex flex-wrap gap-2.5">
                  {entrants[c.id]!.map((r) => (
                    <button key={r.slug} className="btn-line !px-4 !py-2.5" onClick={() => enter(c, r.slug)} aria-label={`${c.title} with ${r.name}`}><Play className="size-4" /> {r.name}</button>
                  ))}
                </div>
                {best && <p className="mt-5 flex items-center gap-2 text-[15px] text-ok"><Check className="size-4 shrink-0" /> {scoreText(best)}, by {best.robot}</p>}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
