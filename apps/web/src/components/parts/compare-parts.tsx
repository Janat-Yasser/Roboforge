// Copyright (c) 2026 Janat Yasser. All rights reserved.
"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import clsx from "clsx";
import { X } from "lucide-react";
import type { ComponentDefinition } from "@roboforge/spec";
import { CATEGORIES, compareParts } from "@/lib/part-facts";
import { PartGlyph } from "./part-glyph";

const MAX = 4;
const STARTERS: { label: string; ids: string[] }[] = [
  { label: "Four ways to measure distance", ids: ["vl53l0x-breakout", "hc-sr04", "us-100", "sharp-gp2y0a21"] },
  { label: "ESP32, Arduino or STM32", ids: ["esp32-devkitc", "arduino-uno-r3", "stm32-nucleo-f446re"] },
  { label: "Two motor drivers", ids: ["tb6612fng-breakout", "l298n-module"] },
  { label: "Small gearmotors", ids: ["dc-gearmotor-tt", "n20-micro-gearmotor-6v", "jga25-370-12v"] },
];

/** Side-by-side table. The selection lives in the address, so a comparison can be shared. */
export function ComparePartsView({ parts }: { parts: ComponentDefinition[] }) {
  const router = useRouter();
  const asked = (useSearchParams().get("ids") ?? "").split(",");
  const [onlyDifferent, setOnlyDifferent] = useState(false);
  const chosen = [...new Set(asked)].map((id) => parts.find((p) => p.id === id)).filter((p): p is ComponentDefinition => !!p).slice(0, MAX);
  const show = (ids: string[]) => router.replace(ids.length ? `/parts/compare?ids=${ids.join(",")}` : "/parts/compare", { scroll: false });
  const ids = chosen.map((p) => p.id);
  const rows = compareParts(chosen).filter((r) => !onlyDifferent || r.differs);
  // The kind already on the table comes first in the menu: those are the useful comparisons.
  const groups = [...CATEGORIES].sort((a, b) => Number(b[0] === chosen[0]?.category) - Number(a[0] === chosen[0]?.category));

  const add = (
    <label className="block">
      <span className="mb-1.5 block text-[14px] text-muted">{chosen.length ? "Add another part" : "Pick a part"}</span>
      <select className="input !rounded-xl !py-2.5 !text-[15px]" value="" onChange={(e) => e.target.value && show([...ids, e.target.value])}>
        <option value="">Choose…</option>
        {groups.map(([cat, label]) => {
          const items = parts.filter((p) => p.category === cat && !ids.includes(p.id));
          return items.length ? <optgroup key={cat} label={label}>{items.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</optgroup> : null;
        })}
      </select>
    </label>
  );

  if (!chosen.length) {
    return (
      <div className="site grid gap-12 lg:grid-cols-[1fr_1.4fr]">
        <div className="max-w-sm">{add}</div>
        <ul className="border-b border-border">
          {STARTERS.map((s) => (
            <li key={s.label}><button onClick={() => show(s.ids)} className="w-full border-t border-border py-5 text-left text-[21px] tracking-[-0.012em] transition-colors hover:border-hot hover:text-hot">{s.label}</button></li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className="site">
      <div className="flex flex-wrap items-end justify-between gap-5">
        {chosen.length < MAX ? <div className="w-full max-w-sm">{add}</div> : <p className="text-[14px] text-muted">Four is the limit. Remove one to add another.</p>}
        <div className="flex items-center gap-5 text-[14px]">
          {chosen.length > 1 && <label className="flex cursor-pointer items-center gap-2"><input type="checkbox" className="size-4 accent-[var(--rf-hot)]" checked={onlyDifferent} onChange={(e) => setOnlyDifferent(e.target.checked)} /> Only the differences</label>}
          <button className="link-line text-muted hover:text-fg" onClick={() => show([])}>Clear</button>
        </div>
      </div>
      <div className="mt-8 overflow-x-auto rounded-3xl bg-panel">
        <table className="w-full min-w-[640px] table-fixed text-left text-[15px]">
          <thead>
            <tr className="align-top">
              <th className="w-40 p-5"><span className="sr-only">Fact</span></th>
              {chosen.map((p) => (
                <th key={p.id} scope="col" className="p-5 font-normal">
                  <div className="flex items-start justify-between">
                    <PartGlyph def={p} size={92} />
                    <button className="grid size-9 place-items-center rounded-xl text-faint hover:bg-raised hover:text-fg" onClick={() => show(ids.filter((x) => x !== p.id))} aria-label={`Remove ${p.name}`}><X className="size-4" /></button>
                  </div>
                  <Link href={`/parts/${p.id}`} className="mt-3 block text-[17px] leading-snug hover:text-hot">{p.name}</Link>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label} className="border-t border-border align-top">
                <th scope="row" className="px-5 py-3 font-normal text-muted">{r.label}</th>
                {r.values.map((v, i) => <td key={ids[i]} className={clsx("break-words px-5 py-3", (!v || (!r.differs && chosen.length > 1)) && "text-faint")}>{v ?? "—"}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!rows.length && <p className="mt-6 text-[16px] text-muted">These parts have the same numbers in the library.</p>}
    </div>
  );
}
