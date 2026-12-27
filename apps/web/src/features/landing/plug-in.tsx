// Copyright (c) 2026 Janat Yasser. All rights reserved.
"use client";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import clsx from "clsx";

/** The pack is a 2S LiPo: 7.4 V nominal, 8.4 V full. Limits are the ones in the parts library. */
const SOCKETS: { id: string; pin: string; part: string; refusal?: string }[] = [
  { id: "3v3", pin: "3V3", part: "ESP32", refusal: "That rail is 3.3 V. A full pack is 8.4 V, and the ESP32 would not survive it." },
  { id: "vin", pin: "VIN", part: "5 V converter" },
  { id: "gpio", pin: "GPIO21", part: "ESP32", refusal: "GPIO21 tolerates 3.6 V. This pack reaches 8.4 V when it is full." },
  { id: "gnd", pin: "GND", part: "ESP32", refusal: "Battery plus straight to ground is a dead short. LiPo packs catch fire that way." },
];

/**
 * The page's opening move: put the battery lead on the right pin. Wrong pins refuse for the same
 * reasons the validation engine would give. Drag the plug, or press a pin.
 */
export function PlugIn({ onPowered }: { onPowered: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const terminal = useRef<HTMLSpanElement>(null);
  const holes = useRef(new Map<string, HTMLElement>());
  const still = useReducedMotion();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const origin = useRef({ x: 0, y: 0 });
  const grab = useRef<{ dx: number; dy: number } | null>(null);
  const [near, setNear] = useState<string | null>(null);
  const [refused, setRefused] = useState<(typeof SOCKETS)[number] | null>(null);
  const [done, setDone] = useState(false);

  const centre = (el: Element) => {
    const a = el.getBoundingClientRect();
    const b = (box.current ?? el).getBoundingClientRect();
    return { x: a.left + a.width / 2 - b.left, y: a.top + a.height / 2 - b.top };
  };
  /** Where the loose plug hangs: beside the battery, or to its left when the screen ends there. */
  const rest = () => {
    const o = origin.current;
    const room = (box.current?.clientWidth ?? 0) - o.x > 110;
    return { x: o.x + (room ? 74 : -84), y: o.y - (room ? 58 : 34) };
  };
  const go = (to: { x: number; y: number }) => {
    const how = still ? { duration: 0 } : ({ type: "spring", stiffness: 260, damping: 22 } as const);
    animate(y, to.y, how);
    return animate(x, to.x, how);
  };

  useEffect(() => {
    const place = () => {
      if (!box.current || !terminal.current) return;
      origin.current = centre(terminal.current!);
      x.set(rest().x);
      y.set(rest().y);
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(box.current!);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const wire = useTransform([x, y], ([px, py]: number[]) => {
    const o = origin.current;
    // Slack hangs down; once stretched the lead arches over the labels.
    const sag = Math.max(-80, 110 - Math.hypot(px! - o.x, py! - o.y) * 0.8);
    return `M${o.x} ${o.y} C ${o.x + 30} ${o.y + sag}, ${px! - 34} ${py! + sag}, ${px} ${py}`;
  });

  async function connect(s: (typeof SOCKETS)[number]) {
    if (done) return;
    setNear(null);
    await go(centre(holes.current.get(s.id)!));
    if (s.refusal) {
      setRefused(s);
      setTimeout(() => go(rest()), still ? 0 : 260);
      return;
    }
    setRefused(null);
    setDone(true);
    setTimeout(onPowered, still ? 0 : 420);
  }
  const closest = () => {
    let best: { s: (typeof SOCKETS)[number]; d: number } | null = null;
    for (const s of SOCKETS) {
      const c = centre(holes.current.get(s.id)!);
      const d = Math.hypot(c.x - x.get(), c.y - y.get());
      if (d < 58 && (!best || d < best.d)) best = { s, d };
    }
    return best?.s ?? null;
  };

  return (
    <div ref={box} className="relative mx-auto select-none max-w-[980px]">
      <div className="grid gap-3 sm:grid-cols-[190px_1fr]">
        <div className="glass flex items-center justify-between p-4">
          <div>
            <div className="text-[15px]">2S LiPo</div>
            <div className="text-[13px] text-muted">7.4 V, 2200 mAh</div>
          </div>
          <span ref={terminal} className="grid size-7 place-items-center rounded-full border-2 border-hot text-[15px] leading-none text-hot">+</span>
        </div>
        <div className="glass grid grid-cols-4 gap-1 p-2">
          {SOCKETS.map((s) => (
            <button
              key={s.id}
              onClick={() => connect(s)}
              className={clsx("flex flex-col items-center gap-2 rounded-lg px-1 py-3 transition-colors hover:bg-fg/10", near === s.id && "bg-fg/15")}
              aria-label={`Connect battery plus to ${s.part} ${s.pin}`}
            >
              <span ref={(el) => void (el ? holes.current.set(s.id, el) : holes.current.delete(s.id))} className={clsx("size-7 rounded-full border-[3px] bg-bg transition-colors", refused?.id === s.id ? "border-err" : near === s.id || (done && !s.refusal) ? "border-hot" : "border-fg/60")} />
              <span className="text-center leading-tight">
                <span className="block font-mono text-[12.5px]">{s.pin}</span>
                <span className="block text-[11.5px] text-muted">{s.part}</span>
              </span>
            </button>
          ))}
        </div>
      </div>

      <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
        <motion.path d={wire} fill="none" stroke="#000" strokeOpacity={0.35} strokeWidth={9} strokeLinecap="round" transform="translate(0 5)" />
        <motion.path d={wire} fill="none" stroke="var(--rf-hot)" strokeWidth={6} strokeLinecap="round" />
      </svg>
      <motion.div
        style={{ x, y }}
        className="absolute left-0 top-0 z-10 -ml-6 -mt-6 grid size-12 cursor-grab touch-none place-items-center active:cursor-grabbing"
        aria-hidden="true"
        onPointerDown={(e) => {
          if (done) return;
          const b = box.current!.getBoundingClientRect();
          grab.current = { dx: x.get() - (e.clientX - b.left), dy: y.get() - (e.clientY - b.top) };
          e.currentTarget.setPointerCapture(e.pointerId);
          setRefused(null);
        }}
        onPointerMove={(e) => {
          if (!grab.current) return;
          const b = box.current!.getBoundingClientRect();
          x.set(e.clientX - b.left + grab.current.dx);
          y.set(e.clientY - b.top + grab.current.dy);
          setNear(closest()?.id ?? null);
        }}
        onPointerUp={() => {
          if (!grab.current) return;
          grab.current = null;
          const s = closest();
          if (s) void connect(s);
          else go(rest());
        }}
      >
        <span className="grid size-6 place-items-center rounded-full bg-hot shadow-[0_6px_14px_rgb(0_0_0/0.5)] ring-4 ring-hot/25"><span className="size-2 rounded-full bg-ink" /></span>
      </motion.div>

      <div className="mt-4 min-h-[44px] text-center text-[15px]" aria-live="polite">
        <AnimatePresence mode="wait">
          <motion.p key={refused?.id ?? "hint"} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} className={refused ? "text-err" : "text-muted"}>
            {refused?.refusal ?? "Drag the orange lead onto the pin that can take 7.4 V."}
          </motion.p>
        </AnimatePresence>
      </div>
    </div>
  );
}
