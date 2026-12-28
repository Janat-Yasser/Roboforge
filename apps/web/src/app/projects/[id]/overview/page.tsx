// Copyright (c) 2026 Janat Yasser. All rights reserved.
"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import clsx from "clsx";
import { ArrowRight, Check, Download, RotateCcw } from "lucide-react";
import { specToYaml } from "@roboforge/spec";
import { api } from "@/lib/api";
import { downloadText } from "@/lib/download";
import { useAnalysis, useBasePath, useIsDemo, useProject } from "@/lib/store";
import { toast } from "@/lib/toast";
import { SeverityIcon } from "@/components/ide/validation-bar";
import { BatteryCard, ChecksCard, CodeCard } from "@/components/studio/cards";
import { RobotStudio } from "@/components/studio/robot-studio";

interface Rev { number: number; message: string | null; createdAt: string }

export default function OverviewPage() {
  const project = useProject((s) => s.project)!;
  const spec = useProject((s) => s.spec)!;
  const catalog = useProject((s) => s.catalog);
  const revision = useProject((s) => s.revision);
  const reload = useProject((s) => s.reload);
  const analysis = useAnalysis();
  const base = useBasePath();
  const demo = useIsDemo();
  const { resolvedTheme } = useTheme();
  const [revs, setRevs] = useState<Rev[]>([]);
  const [lastBuild, setLastBuild] = useState<{ status: string; revision: number } | null>(null);

  useEffect(() => {
    if (demo) return;
    api<{ revisions: Rev[] }>(`/api/projects/${project.id}/revisions`).then((r) => setRevs(r.revisions)).catch(() => {});
  }, [project.id, revision, demo]);
  useEffect(() => {
    if (demo) return;
    api<{ builds: { status: string; revision: number }[] }>(`/api/projects/${project.id}/builds`).then((r) => setLastBuild(r.builds[0] ?? null)).catch(() => {});
  }, [project.id, demo]);

  if (!analysis) return null;
  const hw = analysis.ir.hardware;
  const r = analysis.report;
  const cat = r.categories;
  const n = (count: number, one: string) => `${count} ${one}${count === 1 ? "" : "s"}`;
  const steps = [
    { label: "Pick the parts", href: "hardware", done: !!hw.controller && spec.components.length > 1, detail: `${n(spec.components.length, "part")}${hw.controller ? "" : ", no controller yet"}` },
    { label: "Wire them", href: "wiring", done: spec.connections.length > 0 && cat["pin-assignment"] !== "error" && cat.electrical !== "error", detail: `${n(spec.connections.length, "wire")}, ${n(hw.pinAssignments.length, "controller pin")}` },
    { label: "Pass the checks", href: "wiring", done: r.ok, detail: r.ok ? "No errors" : n(r.counts.error, "error") },
    { label: "Teach it to behave", href: "behavior", done: analysis.ir.behavior.fibers.length > 0 && cat.software !== "error", detail: n(spec.behavior.nodes.length, "block") },
    { label: "Generate the code", href: "code", done: project.generatedRevision === revision, detail: demo ? "Needs an account" : project.generatedRevision ? (project.generatedRevision === revision ? "Up to date" : `Made for revision ${project.generatedRevision}`) : "Not generated yet" },
    { label: "Build and test", href: "build", done: lastBuild?.status === "succeeded" && lastBuild.revision === revision, detail: demo ? "Needs an account" : lastBuild ? `Last build ${lastBuild.status}` : "No builds yet" },
  ];
  const next = steps.findIndex((s) => !s.done);

  async function restore(num: number) {
    if (!confirm(`Restore the specification from revision ${num}? This creates a new revision; nothing is lost.`)) return;
    try {
      await api(`/api/projects/${project.id}/revisions/${num}/restore`, { method: "POST" });
      await reload();
      toast.ok(`Restored revision ${num}.`);
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  const severity: Record<string, "error" | "warning" | undefined> = {};
  for (const d of r.diagnostics) for (const id of d.componentIds ?? []) if (d.severity === "error" || (d.severity === "warning" && !severity[id])) severity[id] = d.severity;

  return (
    <div className="flex-1 overflow-auto">
      <RobotStudio
        spec={spec}
        catalog={catalog}
        ir={analysis.ir}
        dark={resolvedTheme === "dark"}
        severity={severity}
        className="min-h-[min(860px,calc(100svh-90px))]"
        title={
          <>
            <h1 className="display text-[clamp(26px,3vw,42px)]">{spec.robot.displayName}</h1>
            {spec.robot.description && <p className="mx-auto mt-2 max-w-[60ch] text-[14px] text-muted">{spec.robot.description}</p>}
          </>
        }
        cards={
          <div className="grid gap-3 md:grid-cols-3">
            <BatteryCard analysis={analysis} href={`${base}/power`} />
            <ChecksCard analysis={analysis} href={`${base}/wiring`} />
            <CodeCard spec={spec} catalog={catalog} href={`${base}/code`} />
          </div>
        }
      />

      <div className="site grid gap-x-14 gap-y-12 py-12 lg:grid-cols-[1.3fr_1fr]">
        <section>
          <h2 className="display text-[28px]">{next === -1 ? "Ready to flash" : `Next: ${steps[next]!.label.toLowerCase()}`}</h2>
          <ol className="mt-5">
            {steps.map((s, i) => (
              <li key={s.label}>
                <Link href={`${base}/${s.href}`} className="group flex items-center gap-4 border-t border-border py-3.5 transition-colors hover:border-hot">
                  <span className={clsx("grid size-7 shrink-0 place-items-center rounded-full text-[13px]", s.done ? "bg-ok/15 text-ok" : i === next ? "bg-hot text-ink" : "border border-border-strong text-muted")}>{s.done ? <Check className="size-3.5" /> : i + 1}</span>
                  <span className={clsx("text-[17px] tracking-[-0.01em]", !s.done && i !== next && "text-muted")}>{s.label}</span>
                  <span className="ml-auto text-right text-[13px] text-muted">{s.detail}</span>
                  <ArrowRight className="size-4 shrink-0 text-faint transition-all group-hover:translate-x-0.5 group-hover:text-hot" />
                </Link>
              </li>
            ))}
          </ol>
        </section>

        <div className="space-y-12">
          <section>
            <h2 className="display text-[28px]">What the checks say</h2>
            {r.diagnostics.length === 0 ? (
              <p className="mt-5 text-[15px] text-muted">Nothing. Hardware, wiring and behavior agree with each other.</p>
            ) : (
              <ul className="mt-5">
                {r.diagnostics.slice(0, 12).map((d, i) => (
                  <li key={i} className="flex gap-3 border-t border-border py-3 text-[14px] leading-relaxed"><SeverityIcon s={d.severity} className="mt-1" /><span>{d.message}{d.hint && <span className="block text-muted">{d.hint}</span>}</span></li>
                ))}
              </ul>
            )}
          </section>
          <section>
            <h2 className="display text-[28px]">Take the design with you</h2>
            <p className="mt-4 max-w-[52ch] text-[15px] leading-relaxed text-muted">The whole robot fits in one readable file. {demo ? "Import it after you make an account and carry on from here." : "Import it on the Projects page to get the robot back, or give it to someone else."}</p>
            <button className="btn mt-4" onClick={() => downloadText(`${spec.robot.name}.robot.yaml`, specToYaml(spec), "application/yaml")}><Download className="size-4" /> Download robot.yaml</button>
          </section>
          {!demo && revs.length > 0 && (
            <section>
              <h2 className="display text-[28px]">History</h2>
              <ul className="mt-5 max-h-72 overflow-auto">
                {revs.map((v) => (
                  <li key={v.number} className="group flex items-center gap-3 border-t border-border py-2.5 text-[13.5px]">
                    <span className={clsx("w-9 tabular-nums", v.number === revision ? "text-hot" : "text-faint")}>{v.number}</span>
                    <span className="flex-1 truncate" title={v.message ?? ""}>{v.message}</span>
                    {v.number === revision ? <span className="text-muted">current</span> : <button className="btn btn-ghost !px-2 !py-1" onClick={() => restore(v.number)}><RotateCcw className="size-3.5" /> Restore</button>}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
