// Copyright (c) 2026 Janat Yasser. All rights reserved.
"use client";
import { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import clsx from "clsx";
import { BatteryMedium, ChevronLeft, ChevronRight, Cpu, Disc3, Radar } from "lucide-react";
import type { Catalog, RobotSpec } from "@roboforge/spec";
import type { RobotIR } from "@roboforge/ir";
import { RobotPreview } from "@/components/robot3d";
import { SYSTEMS, systemFacts, systemPartIds, type SystemId } from "./facts";

const ICON = { power: BatteryMedium, sense: Radar, think: Cpu, move: Disc3 };
/** Angle that shows each system best. */
const VIEW: Record<SystemId | "all", { yaw: number; pitch: number }> = {
  all: { yaw: -0.55, pitch: 0.3 },
  power: { yaw: 0.5, pitch: 0.75 },
  sense: { yaw: -1.05, pitch: 0.25 },
  think: { yaw: -0.2, pitch: 0.95 },
  move: { yaw: 0, pitch: 0.12 },
};
const TICKS = 88;
const deg = (yaw: number) => ((Math.round((yaw * 180) / Math.PI) % 360) + 360) % 360;

function Dial({ yaw, turn }: { yaw: number; turn: (by: number) => void }) {
  const at = Math.round((deg(yaw) / 360) * TICKS) % TICKS;
  return (
    <div className="relative mx-auto w-full max-w-[980px]">
      <svg viewBox="0 0 980 92" className="w-full text-fg" aria-hidden="true">
        {Array.from({ length: TICKS }, (_, i) => {
          const f = i / (TICKS - 1);
          if (Math.abs(f - 0.5) < 0.115) return null;
          const a = Math.PI * (1 - f);
          const x = 490 + Math.cos(a) * 480;
          const y = 4 + Math.sin(a) * 66;
          const gap = Math.min(Math.abs(i - at), TICKS - Math.abs(i - at));
          return <line key={i} x1={x} y1={y} x2={x} y2={y + 6 + Math.sin(a) * 7} strokeWidth={1.6} stroke={gap < 3 ? "var(--rf-hot)" : "currentColor"} opacity={gap < 3 ? 1 : 0.25 + Math.sin(a) * 0.35} />;
        })}
      </svg>
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-5">
        <button className="grid size-9 place-items-center rounded-full pointer-events-auto border border-fg/50 transition-colors hover:bg-fg hover:text-bg" onClick={() => turn(-Math.PI / 4)} aria-label="Turn left"><ChevronLeft className="size-4" /></button>
        <div
          role="slider"
          tabIndex={0}
          aria-label="Robot rotation"
          aria-valuemin={0}
          aria-valuemax={359}
          aria-valuenow={deg(yaw)}
          onKeyDown={(e) => {
            const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
            if (!by) return;
            e.preventDefault();
            turn((by * Math.PI) / 18);
          }}
          className="pointer-events-auto w-16 rounded-md text-center text-[20px] tabular-nums"
        >
          {deg(yaw)}°
        </div>
        <button className="grid size-9 place-items-center rounded-full pointer-events-auto border border-fg/50 transition-colors hover:bg-fg hover:text-bg" onClick={() => turn(Math.PI / 4)} aria-label="Turn right"><ChevronRight className="size-4" /></button>
      </div>
    </div>
  );
}

function Facts({ facts }: { facts: [string, string][] }) {
  if (!facts.length) return <p className="glass p-4 text-[13px] text-muted">Nothing here yet. Add parts on the Hardware page.</p>;
  return (
    <dl className="glass p-4 text-[13px]">
      {facts.map(([name, value], i) => (
        <div key={`${name}${i}`} className={clsx("py-2", i > 0 && "border-t border-fg/15")}>
          <dt className="font-medium">{name}</dt>
          <dd className="text-muted">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * The robot, centre stage: drag it or use the dial to turn it, pick a system on the rail to see
 * which parts belong to it. Everything shown is derived from the spec. While `lit` is false the
 * studio is dark and only the robot's outline is visible.
 */
export function RobotStudio({ spec, catalog, ir, lit = true, dark = true, severity, title, cards, className }: { spec: RobotSpec; catalog: Catalog; ir: RobotIR; lit?: boolean; dark?: boolean; severity?: Record<string, "error" | "warning" | undefined>; title: React.ReactNode; cards: React.ReactNode; className?: string }) {
  const [system, setSystem] = useState<SystemId | null>(null);
  const [view, setView] = useState(VIEW.all);
  const drag = useRef<{ x: number; yaw: number } | null>(null);
  const highlight = useMemo(() => new Set(system ? systemPartIds(ir, system) : []), [ir, system]);
  const facts = useMemo(() => (system ? systemFacts(ir, system) : []), [ir, system]);
  const turn = (by: number) => setView((v) => ({ ...v, yaw: v.yaw + by }));
  const pick = (id: SystemId) => {
    const next = system === id ? null : id;
    setSystem(next);
    setView(VIEW[next ?? "all"]);
  };

  return (
    <section className={clsx("studio flex flex-col text-fg", className)} data-lit={lit}>
      <div className="studio-room" />
      <div className="site relative z-10 pt-6 text-center">{title}</div>

      <div className="relative min-h-[300px] flex-1">
        <div
          className="studio-robot absolute inset-x-0 -bottom-24 -top-24 cursor-grab md:-bottom-32 md:-top-32 touch-pan-y active:cursor-grabbing"
          onPointerDown={(e) => {
            drag.current = { x: e.clientX, yaw: view.yaw };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (d) setView((v) => ({ ...v, yaw: d.yaw + (e.clientX - d.x) * 0.008 }));
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
        >
          <RobotPreview spec={spec} catalog={catalog} dark={dark} spinWheels={lit} showSensors={lit && system === "sense"} turntable={view} highlightIds={highlight} severity={severity} />
        </div>

        {lit && (
          <div className="pointer-events-none absolute inset-0">
            <div className="site relative h-full">
              <motion.div initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.4, duration: 0.5 }} className="pointer-events-auto absolute bottom-6 left-0 right-0 flex justify-center gap-5 sm:bottom-auto sm:left-8 sm:right-auto sm:justify-start sm:top-1/2 sm:-translate-y-1/2 sm:flex-col sm:gap-2" role="group" aria-label="Systems">
                {SYSTEMS.map((s) => {
                  const Icon = ICON[s.id];
                  const on = system === s.id;
                  return (
                    <button key={s.id} onClick={() => pick(s.id)} aria-pressed={on} className="group flex flex-col items-center gap-1 text-left sm:flex-row sm:gap-3">
                      <span className={clsx("grid size-10 place-items-center rounded-xl transition-colors", on ? "bg-hot text-ink" : "bg-[var(--studio-glass)] backdrop-blur group-hover:bg-raised")}><Icon className="size-[18px]" /></span>
                      <span className={clsx("origin-left text-[12px] transition-all duration-200 sm:text-[14px]", on ? "text-fg sm:text-[22px]" : "text-fg/75")}>{s.label}</span>
                    </button>
                  );
                })}
              </motion.div>
              <AnimatePresence mode="wait">
                {system && (
                  <motion.div key={system} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 16 }} transition={{ duration: 0.25 }} className="pointer-events-auto absolute right-8 top-1/2 hidden w-[270px] -translate-y-1/2 sm:block">
                    <Facts facts={facts} />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        )}
      </div>

      <div className={clsx("site pointer-events-none relative z-10 -mt-3 transition-opacity duration-700", !lit && "invisible opacity-0")}><Dial yaw={view.yaw} turn={turn} /></div>
      {lit && system && <div className="site relative z-10 pt-4 sm:hidden"><Facts facts={facts} /></div>}
      <div className="site relative z-10 pb-6 pt-4">{cards}</div>
    </section>
  );
}
