// Copyright (c) 2026 Janat Yasser. All rights reserved.
"use client";
import Link from "next/link";
import { useMemo } from "react";
import clsx from "clsx";
import { BatteryMedium, ChevronRight, Code2, ShieldCheck, type LucideIcon } from "lucide-react";
import { generateProject, type Analysis } from "@roboforge/codegen";
import type { Catalog, RobotSpec } from "@roboforge/spec";
import { batteryHours, consumers } from "./facts";

export function GlanceCard({ icon: Icon, title, sub, href, children }: { icon: LucideIcon; title: string; sub: string; href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="glass group block p-4 text-left transition-colors hover:bg-raised">
      <div className="flex items-center gap-3">
        <span className="grid size-9 place-items-center rounded-lg bg-fg/10"><Icon className="size-4" /></span>
        <span className="min-w-0">
          <span className="block text-[15px] leading-tight">{title}</span>
          <span className="block truncate text-[12px] text-muted">{sub}</span>
        </span>
        <span className="ml-auto grid size-7 place-items-center rounded-full border border-fg/25 transition-colors group-hover:border-transparent group-hover:bg-hot group-hover:text-ink"><ChevronRight className="size-3.5" /></span>
      </div>
      <div className="mt-4 flex items-end justify-between gap-5">{children}</div>
    </Link>
  );
}

const Big = ({ children, unit }: { children: React.ReactNode; unit?: string }) => (
  <div className="whitespace-nowrap text-[32px] font-[350] leading-none tracking-[-0.03em]">
    {children}
    {unit && <span className="ml-1 text-[15px] tracking-normal text-muted">{unit}</span>}
  </div>
);

export function BatteryCard({ analysis, href }: { analysis: Analysis; href: string }) {
  const hours = batteryHours(analysis.ir);
  const loads = consumers(analysis.ir).slice(0, 6);
  const max = Math.max(1, ...loads.map((l) => l.ma));
  return (
    <GlanceCard icon={BatteryMedium} title="Battery" sub="At typical load" href={href}>
      <div>
        {hours ? hours >= 1 ? <Big unit="hours">{hours.toFixed(1)}</Big> : <Big unit="min">{Math.round(hours * 60)}</Big> : <Big>No load</Big>}
        <div className="mt-2 text-[12px] text-muted">{loads[0] ? `Most goes to ${loads[0].name.replaceAll("_", " ")}` : "Connect a battery to estimate"}</div>
      </div>
      <div className="flex h-12 items-end gap-1.5" aria-hidden="true">
        {loads.map((l, i) => <span key={l.name} title={`${l.name}: ${Math.round(l.ma)} mA`} className={clsx("w-1.5 rounded-full", i === 0 ? "bg-hot" : "bg-fg/60")} style={{ height: `${Math.max(8, (l.ma / max) * 100)}%` }} />)}
      </div>
    </GlanceCard>
  );
}

const SHORT: Record<string, string> = { "pin-assignment": "pins", communication: "buses", configuration: "config" };

export function ChecksCard({ analysis, href }: { analysis: Analysis; href: string }) {
  const { counts, categories, ok } = analysis.report;
  return (
    <GlanceCard icon={ShieldCheck} title="Design checks" sub="Run on every change" href={href}>
      <div>
        {ok ? <Big>{counts.warning ? "Works" : "All clear"}</Big> : <Big unit={counts.error === 1 ? "error" : "errors"}>{counts.error}</Big>}
        <div className="mt-2 text-[12px] text-muted">{counts.warning ? `${counts.warning} ${counts.warning === 1 ? "warning" : "warnings"} to look at` : ok ? "Nothing left to fix" : "Fix these to generate code"}</div>
      </div>
      <ul className="grid grid-cols-4 gap-x-2 gap-y-1.5">
        {Object.entries(categories).map(([c, s]) => (
          <li key={c} title={`${SHORT[c] ?? c}: ${s === "pass" ? "ok" : s}`} className={clsx("h-1.5 w-7 rounded-full", s === "error" ? "bg-err" : s === "warning" ? "bg-warn" : "bg-ok")}><span className="sr-only">{SHORT[c] ?? c}: {s === "pass" ? "ok" : s}</span></li>
        ))}
      </ul>
    </GlanceCard>
  );
}

export function CodeCard({ spec, catalog, href }: { spec: RobotSpec; catalog: Catalog; href: string }) {
  const { files, lines, share } = useMemo(() => {
    const out = generateProject(spec, catalog).files;
    const count = (prefix: string) => out.filter((f) => f.path.startsWith(prefix)).reduce((a, f) => a + f.content.split("\n").length, 0);
    const total = count("");
    return { files: out.length, lines: total, share: [count("firmware/"), count("ros2_ws/")].map((n) => (total ? n / total : 0)) };
  }, [spec, catalog]);
  return (
    <GlanceCard icon={Code2} title="Generated code" sub="Firmware, ROS 2, tests, docs" href={href}>
      <div>
        {files ? <Big unit="lines">{lines.toLocaleString("en")}</Big> : <Big>Blocked</Big>}
        <div className="mt-2 text-[12px] text-muted">{files ? `${files} files, ready for Git` : "Fix the errors first"}</div>
      </div>
      <div className="flex h-2 w-28 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
        <span className="bg-hot" style={{ width: `${share[0]! * 100}%` }} />
        <span className="bg-fg/70" style={{ width: `${share[1]! * 100}%` }} />
        <span className="flex-1 bg-fg/20" />
      </div>
    </GlanceCard>
  );
}
