// Copyright (c) 2026 Janat Yasser. All rights reserved.
import Link from "next/link";
import clsx from "clsx";
import { ALL_CATEGORIES, createDefaultRegistry } from "@roboforge/codegen";
import { MistakeDrawing } from "@/features/checks/mistake-drawing";
import { SeverityIcon } from "@/features/ide/validation-bar";
import { PageHead } from "@/components/ui/page-head";
import { diagnose, MISTAKES } from "@/features/checks/broken";

export const metadata = { title: "What it checks" };

const LABEL: Record<string, string> = {
  hardware: "Parts and motors",
  electrical: "Voltages and signals",
  power: "Power",
  "pin-assignment": "Controller pins",
  communication: "Buses",
  software: "Behavior",
  safety: "Safety",
  configuration: "Settings",
};
const WORST = { error: "Stops code generation", warning: "Worth a look", info: "Good to know" } as const;

export default function ChecksPage() {
  const rules = createDefaultRegistry().list();
  return (
    <div className="pb-28">
      <PageHead title="Mistakes are cheaper on screen.">
        <p>{rules.length} rules read the design after every change. An error stops code generation, a warning leaves the decision to you.</p>
      </PageHead>

      <section className="site">
        <h2 className="display text-[clamp(30px,3.6vw,48px)]">{MISTAKES.length} ways to break Scout</h2>
        <p className="mt-4 max-w-[62ch] text-[17px] leading-relaxed text-muted">Each mistake below was made in the <Link href="/robots/obstacle-avoider" className="link-line text-fg">demo robot</Link>. The answer is what the checks really say about it.</p>
        <ol className="mt-10 grid gap-5 lg:grid-cols-6">
          {MISTAKES.map((m, i) => {
            const d = diagnose(m);
            return (
              <li key={m.code} className={clsx("flex flex-col overflow-hidden rounded-3xl bg-panel lg:row-span-3 lg:grid lg:grid-rows-subgrid lg:gap-0", i < 2 ? "lg:col-span-3" : "lg:col-span-2")}>
                <div className="flex flex-1 flex-col justify-center px-5 py-8 sm:px-8"><MistakeDrawing code={m.code} /></div>
                <div className="px-6 pb-6 sm:px-8">
                  <h3 className="text-[25px] leading-tight tracking-[-0.02em]">{m.title}</h3>
                  <p className="mt-2 max-w-[54ch] text-[16px] leading-relaxed text-muted">{m.consequence}</p>
                </div>
                {d && (
                  <div className="flex gap-3 bg-panel-2 px-6 py-5 text-[15px] leading-relaxed sm:px-8">
                    <SeverityIcon s={d.severity} className="mt-1.5" />
                    <div className="min-w-0"><p className="break-words">{d.message}</p>{d.hint && <p className="mt-1 break-words text-muted">{d.hint}</p>}</div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      <section className="site mt-24">
        <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-4">
          <h2 className="display text-[clamp(30px,3.6vw,48px)]">Every rule</h2>
          <ul className="flex flex-wrap gap-x-7 gap-y-2 text-[14px] text-muted">
            {(["error", "warning", "info"] as const).map((s) => <li key={s} className="flex items-center gap-2"><SeverityIcon s={s} /> {WORST[s]}</li>)}
          </ul>
        </div>
        <div className="mt-10 gap-x-14 lg:columns-2">
          {ALL_CATEGORIES.map((c) => ({ c, items: rules.filter((r) => r.category === c) })).filter((g) => g.items.length).map(({ c, items }) => (
            <section key={c} className="mb-12 break-inside-avoid">
              <h3 className="border-b border-border-strong pb-3 text-[22px] tracking-[-0.015em]">{LABEL[c] ?? c}</h3>
              <ul>
                {items.map((r) => (
                  <li key={r.id} className="flex gap-3 border-b border-border py-3 text-[15.5px] leading-relaxed">
                    <span title={WORST[r.severity]}><SeverityIcon s={r.severity} className="mt-1.5" /><span className="sr-only">{WORST[r.severity]}: </span></span>
                    {r.description}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <Link href="/demo/wiring" className="btn-ink mt-6">Try to break it yourself</Link>
      </section>
    </div>
  );
}
