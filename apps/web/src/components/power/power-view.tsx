// Copyright (c) 2026 Janat Yasser. All rights reserved.
"use client";
import Link from "next/link";
import { useState } from "react";
import clsx from "clsx";
import { SeverityIcon } from "@/components/ide/validation-bar";
import { batteryHours, consumers, currentAt } from "@/components/studio/facts";
import { BatteryDrawing } from "@/components/tools/drawings";
import { useAnalysis, useBasePath } from "@/lib/store";

const fmt = (ma: number) => (ma >= 1000 ? `${(ma / 1000).toFixed(2)} A` : `${Math.round(ma)} mA`);
const EFFORT = ["Wheels turning freely", "Driving on a flat floor", "Pushing hard", "Nearly blocked", "Every motor stalled"];

/** Where the current goes: supplies, what hangs on them, and how long the battery lasts under load. */
export function PowerView() {
  const analysis = useAnalysis();
  const base = useBasePath();
  const [percent, setPercent] = useState(0);
  if (!analysis) return null;
  const { ir, report } = analysis;
  const hw = ir.hardware;
  const effort = percent / 100;
  const hours = batteryHours(ir, effort);
  const loads = consumers(ir, effort);
  const total = loads.reduce((a, l) => a + l.ma, 0);
  const name = (id: string) => hw.byId.get(id)?.instance.name ?? id;
  const findings = report.diagnostics.filter((d) => d.category === "power" && d.severity !== "info");
  const life = hours === undefined ? "No battery" : hours >= 1 ? `${hours.toFixed(1)} hours` : `${Math.round(hours * 60)} minutes`;

  if (!hw.power.length) {
    return (
      <div className="site max-w-[1100px] flex-1 py-10">
        <h1 className="display text-[clamp(30px,3.6vw,48px)]">No power yet</h1>
        <p className="mt-4 text-[16px] text-muted">Add a battery and wire it on the <Link href={`${base}/wiring`} className="link-line text-fg">Wiring page</Link> to see where the current goes.</p>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-auto">
      <div className="site max-w-[1100px] py-10">
        <div className="grid gap-10 lg:grid-cols-2">
          <div>
            <h1 className="text-[14px] text-muted">Battery life</h1>
            <p className="display mt-1 text-[clamp(44px,5.4vw,76px)]" aria-live="polite">{life}</p>
            <p className="mt-3 max-w-[48ch] text-[14.5px] leading-relaxed text-muted">{hours === undefined ? "Connect a battery to estimate how long the robot runs." : "Until the battery is empty. Plan with four fifths of it, because draining a lithium pack completely damages it."}</p>
          </div>
          <div className="self-end">
            <label htmlFor="effort" className="text-[16px]">{EFFORT[Math.min(4, Math.floor(percent / 21))]}</label>
            <input id="effort" type="range" min={0} max={100} value={percent} onChange={(e) => setPercent(Number(e.target.value))} className="mt-3 w-full accent-[var(--rf-hot)]" aria-valuetext={`${percent} percent of the way from typical to peak current`} />
            <div className="mt-1 flex justify-between text-[13px] text-muted"><span>Typical current</span><span>Peak current</span></div>
          </div>
        </div>

        {hours !== undefined && <div className="mt-10 rounded-3xl bg-panel p-6 sm:p-8" aria-hidden="true"><div className="sm:hidden"><BatteryDrawing hours={hours * 0.8} usable={0.8} /></div><div className="hidden sm:block"><BatteryDrawing hours={hours * 0.8} usable={0.8} wide /></div></div>}

        {findings.length > 0 && (
          <ul className="mt-10 rounded-2xl bg-panel px-5 py-2">
            {findings.map((d, i) => <li key={i} className={clsx("flex gap-3 py-3 text-[14.5px] leading-relaxed", i > 0 && "border-t border-border")}><SeverityIcon s={d.severity} className="mt-1" /><span>{d.message}{d.hint && <span className="block text-muted">{d.hint}</span>}</span></li>)}
          </ul>
        )}

        <section className="mt-14">
          <h2 className="display text-[28px]">Who uses it</h2>
          <ul className="mt-5">
            {loads.map((l) => (
              <li key={l.name} className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-2 border-t border-border py-3 sm:grid-cols-[180px_1fr_90px]">
                <span className="truncate text-[15.5px]">{l.name.replaceAll("_", " ")}</span>
                <span className="order-last col-span-2 h-2 overflow-hidden rounded-full bg-raised sm:order-none sm:col-span-1"><span className="block h-full rounded-full bg-hot" style={{ width: `${(l.ma / total) * 100}%` }} /></span>
                <span className="text-right text-[15px] tabular-nums text-muted">{fmt(l.ma)}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-14">
          <h2 className="display text-[28px]">Supplies</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {hw.power.map((p) => {
              const load = currentAt(p.loadTypicalMa, p.loadPeakMa, effort);
              const limit = p.sources[0]?.maxCurrentMa;
              const share = limit ? load / limit : undefined;
              return (
                <article key={p.netId} className="rounded-2xl bg-panel p-5">
                  <div className="flex items-baseline justify-between gap-4">
                    <h3 className="min-w-0 truncate text-[18px]">{p.sources.length ? p.sources.map((s) => name(s.componentId).replaceAll("_", " ")).join(" + ") : "No supply"}</h3>
                    <span className="shrink-0 text-[18px] tabular-nums">{p.voltage !== undefined ? `${p.voltage} V` : "—"}</span>
                  </div>
                  <p className={clsx("mt-1 text-[14px]", share && share > 1 ? "text-err" : "text-muted")}>{fmt(load)}{limit ? ` of ${fmt(limit)}${share! > 1 ? ", more than it can deliver" : ""}` : ", limit not known"}</p>
                  {share !== undefined && <div className="mt-3 h-2 overflow-hidden rounded-full bg-raised"><div className={clsx("h-full rounded-full", share > 1 ? "bg-err" : share > 0.8 ? "bg-warn" : "bg-ok")} style={{ width: `${Math.min(100, share * 100)}%` }} /></div>}
                  <ul className="mt-4 text-[14px]">
                    {p.sinks.map((s) => (
                      <li key={`${s.componentId}.${s.pin}`} className="flex justify-between gap-4 border-t border-border py-2"><span className="truncate font-mono text-[12.5px]">{name(s.componentId)}.{s.pin}</span><span className="tabular-nums text-muted">{fmt(currentAt(s.typicalMa, s.peakMa, effort))}</span></li>
                    ))}
                    {!p.sinks.length && <li className="border-t border-border py-2 text-muted">Nothing connected</li>}
                  </ul>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
