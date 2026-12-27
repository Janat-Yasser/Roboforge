// Copyright (c) 2026 Janat Yasser. All rights reserved.
"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { ArrowRight } from "lucide-react";
import { RobotPreview } from "@/components/robot3d";
import { builtinCatalog, demoSpec } from "@/lib/demo";
import { ROBOTS } from "@/lib/robots";

/** The example robots as a list; the one you point at stands in the studio next to it. */
export function RobotsIndex() {
  const [seen, setSeen] = useState(ROBOTS[0]!);
  const [mounted, setMounted] = useState(false);
  const { resolvedTheme } = useTheme();
  useEffect(() => setMounted(true), []);
  return (
    <div className="site grid gap-12 lg:grid-cols-[1.15fr_1fr]">
      <ol className="border-b border-border">
        {ROBOTS.map((r) => (
          <li key={r.slug}>
            <Link href={`/robots/${r.slug}`} onMouseEnter={() => setSeen(r)} onFocus={() => setSeen(r)} className="group flex items-center gap-6 border-t border-border py-8 transition-colors hover:border-hot">
              <span className="min-w-0 flex-1">
                <span className="display block text-[34px] transition-colors group-hover:text-hot sm:text-[42px]">{r.name}</span>
                <span className="mt-1 block text-[18px]">{r.tagline}</span>
                <span className="mt-3 block max-w-[56ch] text-[15.5px] leading-relaxed text-muted">{r.summary}</span>
              </span>
              <ArrowRight className="size-6 shrink-0 text-faint transition-all group-hover:translate-x-1 group-hover:text-hot" />
            </Link>
          </li>
        ))}
      </ol>
      <aside className="hidden lg:block" aria-hidden="true">
        <div className="studio sticky top-28 h-[520px] rounded-3xl">
          <div className="studio-room" />
          <div className="studio-robot h-full">
            {mounted && <RobotPreview spec={demoSpec(seen.slug)} catalog={builtinCatalog()} dark={resolvedTheme !== "light"} showSensors turntable={{ yaw: -0.75, pitch: 0.32 }} />}
          </div>
        </div>
      </aside>
    </div>
  );
}
