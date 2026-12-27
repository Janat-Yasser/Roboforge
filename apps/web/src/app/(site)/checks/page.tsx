// Copyright (c) 2026 Janat Yasser. All rights reserved.
import Link from "next/link";
import { ALL_CATEGORIES, createDefaultRegistry } from "@roboforge/codegen";
import { SeverityIcon } from "@/components/ide/validation-bar";
import { PageHead } from "@/components/ui/page-head";
import { diagnose, MISTAKES } from "@/lib/broken";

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
        <ol className="mt-10 border-b border-border">
          {MISTAKES.map((m) => {
            const d = diagnose(m);
            return (
              <li key={m.code} className="grid gap-x-14 gap-y-5 border-t border-border py-8 lg:grid-cols-2">
                <div>
                  <h3 className="text-[24px] tracking-[-0.015em]">{m.title}</h3>
                  <p className="mt-2 max-w-[54ch] text-[16px] leading-relaxed text-muted">{m.consequence}</p>
                </div>
                {d && (
                  <div className="flex gap-3 self-start rounded-2xl bg-panel p-5 text-[15px] leading-relaxed">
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
        <h2 className="display text-[clamp(30px,3.6vw,48px)]">Every rule</h2>
        <div className="mt-10 grid gap-x-14 gap-y-12 lg:grid-cols-2">
          {ALL_CATEGORIES.map((c) => ({ c, items: rules.filter((r) => r.category === c) })).filter((g) => g.items.length).map(({ c, items }) => (
            <section key={c}>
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
        <ul className="mt-8 flex flex-wrap gap-x-7 gap-y-2 text-[14px] text-muted">
          {(["error", "warning", "info"] as const).map((s) => <li key={s} className="flex items-center gap-2"><SeverityIcon s={s} /> {WORST[s]}</li>)}
        </ul>
        <Link href="/demo/wiring" className="btn-ink mt-12">Try to break it yourself</Link>
      </section>
    </div>
  );
}
