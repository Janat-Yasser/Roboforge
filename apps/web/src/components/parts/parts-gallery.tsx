// Copyright (c) 2026 Janat Yasser. All rights reserved.
"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import clsx from "clsx";
import { Search } from "lucide-react";
import type { ComponentDefinition } from "@roboforge/spec";
import { PartGlyph } from "./part-glyph";

const CATS: [string, string][] = [
  ["controller", "Controllers"],
  ["sbc", "Computers"],
  ["sensor", "Sensors"],
  ["switch", "Switches"],
  ["motor_driver", "Motor drivers"],
  ["motor", "Motors"],
  ["servo", "Servos"],
  ["power", "Batteries"],
  ["regulator", "Regulators"],
  ["communication", "Communication"],
];

/** The number an engineer looks for first, per kind of part. */
function keyFigure(p: ComponentDefinition): string {
  if (p.power?.kind === "battery") return `${p.power.nominalV} V, ${p.power.capacityMah} mAh`;
  if (p.motor) return `${p.motor.ratedVoltage.min}–${p.motor.ratedVoltage.max} V, stalls at ${(p.motor.stallCurrentMa / 1000).toFixed(1)} A`;
  if (p.driverChannels) return `${p.driverChannels.length} × ${(p.driverChannels[0]!.continuousCurrentMa / 1000).toFixed(1)} A`;
  if (p.controller) return `${p.controller.logicLevelV} V logic, ${p.pins.filter((x) => x.type === "gpio").length} I/O pins`;
  const range = p.sensor?.channels[0]?.range;
  if (p.sensor?.kind === "distance" && range) return `${Math.round(range[0] * 100)}–${Math.round(range[1] * 100)} cm`;
  const supply = p.pins.find((x) => x.type === "power_in")?.voltage;
  return supply ? `${supply.min}–${supply.max} V supply` : p.interfaces.join(", ");
}

/** The library as an index: grouped by kind, one line per part, the key figure on the right. */
export function PartsGallery({ parts }: { parts: ComponentDefinition[] }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [seen, setSeen] = useState<ComponentDefinition | undefined>(() => parts.find((p) => p.id === "esp32-devkitc") ?? parts[0]);
  const shown = useMemo(() => {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    return parts.filter((p) => (!cat || p.category === cat) && terms.every((t) => [p.name, p.manufacturer, p.description, ...p.tags, ...p.interfaces].join(" ").toLowerCase().includes(t)));
  }, [parts, q, cat]);
  const groups = CATS.map(([id, label]) => ({ id, label, items: shown.filter((p) => p.category === id) })).filter((g) => g.items.length);
  return (
    <div className="site">
      <div className="sticky top-[72px] z-20 -mx-1 flex flex-col gap-3 bg-bg px-1 py-3 md:flex-row md:items-center">
        <label className="relative flex items-center md:w-80">
          <span className="sr-only">Search parts</span>
          <Search className="absolute left-3.5 size-4 text-faint" />
          <input className="input !rounded-xl !py-2.5 !pl-10 !text-[15px]" placeholder="i2c, waterproof, 24 V" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <div className="no-scrollbar flex gap-1 overflow-x-auto">
          {[["", "All"] as [string, string], ...CATS].map(([id, label]) => (
            <button key={id} onClick={() => setCat(id)} aria-pressed={cat === id} className={clsx("shrink-0 rounded-lg px-3 py-2 text-[14px] transition-colors", cat === id ? "bg-raised text-fg" : "text-muted hover:text-fg")}>{label}</button>
          ))}
        </div>
      </div>
      <div className="mt-6 grid gap-12 lg:grid-cols-[1fr_340px]">
        <div className="space-y-14">
          {groups.map((g) => (
            <section key={g.id}>
              <h2 className="display border-b border-border-strong pb-3 text-[28px]">{g.label}</h2>
              <ul>
                {g.items.map((p) => (
                  <li key={p.id}>
                    <Link href={`/parts/${p.id}`} onMouseEnter={() => setSeen(p)} onFocus={() => setSeen(p)} className="group flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-border py-4 transition-colors hover:border-hot">
                      <span className="text-[19px] tracking-[-0.012em] transition-colors group-hover:text-hot sm:text-[21px]">{p.name}</span>
                      <span className="text-[15px] text-muted">{keyFigure(p)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {!groups.length && <p className="py-16 text-[20px] text-muted">Nothing matches “{q}”. Try an interface such as i2c, or a voltage.</p>}
        </div>
        {seen && (
          <aside className="hidden lg:block" aria-hidden="true">
            <div className="sticky top-40 rounded-3xl bg-panel p-6">
              <div className="grid place-items-center py-6"><PartGlyph def={seen} size={210} /></div>
              <div className="text-[18px] leading-snug">{seen.name}</div>
              <p className="mt-2 text-[14.5px] leading-relaxed text-muted">{seen.description}</p>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
