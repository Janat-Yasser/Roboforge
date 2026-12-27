// Copyright (c) 2026 Janat Yasser. All rights reserved.
"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { ArrowRight } from "lucide-react";
import { RobotPreview } from "@/components/robot3d";
import { builtinCatalog, demoSpec } from "@/lib/demo";
import { ROBOTS } from "@/lib/robots";
import type { Trace } from "@/lib/traces";
import { RoomPlan } from "./room-plan";

/** One robot stands in the studio; below it, the paths all of them took through the same room. */
export function RobotsIndex({ traces }: { traces: Record<string, Trace> }) {
  const [seen, setSeen] = useState(ROBOTS[0]!);
  const [mounted, setMounted] = useState(false);
  const { resolvedTheme } = useTheme();
  useEffect(() => setMounted(true), []);
  return (
    <>
      <section className="studio" aria-labelledby="robots-title">
        <div className="studio-room" />
        <div className="site relative flex flex-col lg:h-[600px]">
          <div className="relative z-10 max-w-[660px] pt-14 sm:pt-20">
            <h1 id="robots-title" className="display text-[clamp(40px,5.6vw,80px)]">Same wheels, different ideas.</h1>
            <p className="mt-6 max-w-[44ch] text-[17px] leading-relaxed text-muted">Four finished robots on one drive base. Drive one, take it apart, or start your own from it.</p>
          </div>
          <div className="studio-robot h-[300px] lg:absolute lg:inset-y-0 lg:right-0 lg:h-full lg:w-[56%]" aria-hidden="true">
            {mounted && <RobotPreview spec={demoSpec(seen.slug)} catalog={builtinCatalog()} dark={resolvedTheme !== "light"} showSensors turntable={{ yaw: -0.75, pitch: 0.32 }} />}
          </div>
          <Link href={`/robots/${seen.slug}`} className="btn-ink relative z-10 mb-10 self-start lg:mt-auto">Meet {seen.name} <ArrowRight className="size-4" /></Link>
        </div>
      </section>

      <section className="site mt-16">
        <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-4">
          <h2 className="display max-w-[18ch] text-[clamp(30px,3.6vw,48px)]">One minute in the same room</h2>
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-[14px] text-muted">
            <li className="flex items-center gap-2"><span className="size-2.5 rounded-full bg-fg" /> Start</li>
            <li className="flex items-center gap-2"><span className="size-3 rounded-full border-2 border-err bg-panel" /> Bump</li>
            <li className="flex items-center gap-2"><span className="size-3.5 rounded-full bg-hot" /> After a minute</li>
          </ul>
        </div>
        <ul className="mt-9 grid gap-x-6 gap-y-10 sm:grid-cols-2 xl:grid-cols-4">
          {ROBOTS.map((r) => (
            <li key={r.slug}>
              <Link href={`/robots/${r.slug}`} onMouseEnter={() => setSeen(r)} onFocus={() => setSeen(r)} className="group block">
                <RoomPlan trace={traces[r.slug]!} name={r.name} className="w-full" />
                <span className="mt-4 flex items-baseline justify-between">
                  <span className="display text-[32px] transition-colors group-hover:text-hot">{r.name}</span>
                  <ArrowRight className="size-5 self-center text-faint transition-all group-hover:translate-x-1 group-hover:text-hot" />
                </span>
                <span className="mt-1 block text-[17px]">{r.tagline}</span>
                <span className="mt-2 block max-w-[48ch] text-[15px] leading-relaxed text-muted">{r.summary}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
