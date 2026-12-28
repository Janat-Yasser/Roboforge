// Copyright (c) 2026 Janat Yasser. All rights reserved.
"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { Download, ExternalLink } from "lucide-react";
import { aggregateBom } from "@roboforge/codegen";
import { PartGlyph } from "@/features/parts/part-glyph";
import { bomCsv } from "./bom-csv";
import { downloadText } from "@/lib/download";
import { keyFigure } from "@/features/parts/part-facts";
import { useAnalysis, useBasePath, useProject } from "@/lib/store";

/** The bill of materials as a shopping list. What you already have is remembered in this browser. */
export function PartsList() {
  const analysis = useAnalysis();
  const project = useProject((s) => s.project)!;
  const spec = useProject((s) => s.spec)!;
  const catalog = useProject((s) => s.catalog);
  const base = useBasePath();
  const key = `roboforge:have:${project.id}:${spec.robot.name}`;
  const [have, setHave] = useState<string[]>([]);
  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
      setHave(Array.isArray(saved) ? saved.filter((x) => typeof x === "string") : []);
    } catch {
      setHave([]);
    }
  }, [key]);
  const items = useMemo(() => (analysis ? aggregateBom(analysis.ir) : []), [analysis]);
  if (!analysis) return null;

  const toggle = (id: string) => {
    const next = have.includes(id) ? have.filter((x) => x !== id) : [...have, id];
    setHave(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // Private browsing: the ticks last until the page is closed.
    }
  };
  const missing = items.filter((i) => !have.includes(i.catalogId)).reduce((a, i) => a + i.quantity, 0);
  const grams = analysis.ir.hardware.components.reduce((a, c) => a + (c.def.geometry?.massKg ?? 0) * 1000, 0);

  return (
    <div className="flex-1 overflow-auto">
      <div className="site max-w-[1100px] py-10">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <h1 className="display text-[clamp(30px,3.6vw,48px)]">{!items.length ? "Nothing to buy yet" : missing ? `${missing} ${missing === 1 ? "part" : "parts"} to get` : "You have everything"}</h1>
            {items.length > 0 && <p className="mt-3 text-[15px] text-muted">{items.length} kinds of parts, {Math.round(grams)} g together. Chassis, wheels, wire and connectors come on top.</p>}
          </div>
          {items.length > 0 && <button className="btn" onClick={() => downloadText(`${spec.robot.name}-parts.csv`, bomCsv(items), "text/csv")}><Download className="size-4" /> Download CSV</button>}
        </div>
        {!items.length && <p className="mt-5 text-[16px] text-muted">Add parts on the <Link href={`${base}/hardware`} className="link-line text-fg">Hardware page</Link> and they show up here.</p>}
        <ul className="mt-9 border-b border-border">
          {items.map((i) => {
            const def = catalog.get(i.catalogId, i.version);
            const got = have.includes(i.catalogId);
            return (
              <li key={`${i.catalogId}@${i.version}`} className="flex items-center gap-4 border-t border-border py-3">
                <input type="checkbox" className="size-5 shrink-0 cursor-pointer accent-[var(--rf-hot)]" checked={got} onChange={() => toggle(i.catalogId)} aria-label={`I have ${i.name}`} />
                {def && <span className={clsx("shrink-0", got && "opacity-40")}><PartGlyph def={def} size={60} /></span>}
                <div className={clsx("min-w-0 flex-1", got && "opacity-55")}>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-6">
                    <span className="text-[17px]">{i.quantity > 1 && <b className="font-semibold">{i.quantity} × </b>}<Link href={`/parts/${i.catalogId}`} className="hover:text-hot">{i.name}</Link></span>
                    {def && <span className="text-[14px] text-muted">{keyFigure(def)}</span>}
                  </div>
                  <div className="mt-1 flex flex-wrap justify-between gap-x-6 text-[13.5px] text-muted">
                    <span>{i.manufacturer}, used as <span className="font-mono text-[12.5px]">{i.designators.join(", ")}</span></span>
                    {i.datasheet && <a href={i.datasheet} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-fg">Datasheet <ExternalLink className="size-3" /></a>}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
