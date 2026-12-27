// Copyright (c) 2026 Janat Yasser. All rights reserved.
"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useTheme } from "next-themes";
import { ArrowLeft, Play } from "lucide-react";
import { aggregateBom, generateProject } from "@roboforge/codegen";
import { PartGlyph } from "@/components/parts/part-glyph";
import { RobotPreview } from "@/components/robot3d";
import { SimIllustration } from "@/components/site/landing/illustrations";
import { batteryHours } from "@/components/studio/facts";
import { builtinCatalog, demoSpec } from "@/lib/demo";
import { keyFigure } from "@/lib/part-facts";
import type { ExampleRobot } from "@/lib/robots";
import { useProject } from "@/lib/store";

export function RobotView({ robot, signedIn }: { robot: ExampleRobot; signedIn: boolean }) {
  const router = useRouter();
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const catalog = builtinCatalog();
  const { bom, figures } = useMemo(() => {
    const { analysis, files } = generateProject(demoSpec(robot.slug), builtinCatalog());
    const hours = batteryHours(analysis.ir);
    const items: [string, string][] = [
      ["Parts", String(analysis.ir.hardware.components.length)],
      ["Controller pins in use", String(analysis.ir.hardware.pinAssignments.length)],
      ["Behavior blocks", String(analysis.ir.behavior.nodes.length)],
      ["Battery at typical load", hours ? `${hours.toFixed(1)} h` : "—"],
      ["Generated files", String(files.length)],
    ];
    return { bom: aggregateBom(analysis.ir), figures: items };
  }, [robot.slug]);

  const project = `/projects?new=${robot.slug}`;
  const open = (section: string) => {
    useProject.getState().loadDemo(robot.slug);
    router.push(`/demo/${section}`);
  };

  return (
    <div className="pb-28">
      <section className="studio">
        <div className="studio-room" />
        <div className="site relative flex flex-col lg:h-[640px]">
          <Link href="/robots" className="relative z-10 mt-8 inline-flex items-center gap-1.5 self-start text-[14px] text-muted hover:text-fg"><ArrowLeft className="size-4" /> Example robots</Link>
          <div className="studio-robot order-last h-[320px] lg:absolute lg:inset-y-0 lg:right-0 lg:h-full lg:w-[58%]">
            {mounted && <RobotPreview spec={demoSpec(robot.slug)} catalog={catalog} dark={resolvedTheme !== "light"} showSensors turntable={{ yaw: -0.75, pitch: 0.32 }} />}
          </div>
          <div className="relative z-10 my-auto max-w-[480px] py-8">
            <h1 className="display text-[clamp(52px,8vw,116px)]">{robot.name}</h1>
            <p className="mt-3 text-[24px] tracking-[-0.015em]">{robot.tagline}</p>
            <p className="mt-4 text-[17px] leading-relaxed text-muted">{robot.summary}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button className="btn-ink" onClick={() => open("simulate")}><Play className="size-4" /> Drive it</button>
              <button className="btn-line" onClick={() => open("overview")}>Take it apart</button>
              <Link className="btn-line" href={signedIn ? project : `/signup?next=${encodeURIComponent(project)}`}>Start a project from it</Link>
            </div>
          </div>
        </div>
      </section>

      <div className="site">
        <dl className="grid grid-cols-2 gap-x-10 border-b border-border sm:grid-cols-3 lg:grid-cols-5">
          {figures.map(([k, v]) => (
            <div key={k} className="py-7"><dd className="text-[40px] font-[350] leading-none tracking-[-0.03em]">{v}</dd><dt className="mt-2 text-[14px] text-muted">{k}</dt></div>
          ))}
        </dl>

        <div className="mt-20 grid items-start gap-14 lg:grid-cols-[1fr_1.25fr]">
          <section>
            <h2 className="display text-[clamp(30px,3.6vw,48px)]">How it decides</h2>
            <ol className="mt-8">
              {robot.thinks.map((t, i) => (
                <li key={t} className="relative flex gap-5 pb-7 text-[18px] leading-snug last:pb-0">
                  {i < robot.thinks.length - 1 && <span className="absolute bottom-0 left-[15px] top-8 w-px bg-border-strong" />}
                  <span className="grid size-8 shrink-0 place-items-center rounded-full border border-border-strong text-[14px]">{i + 1}</span>
                  <span className="pt-1">{t}</span>
                </li>
              ))}
            </ol>
          </section>
          <SimIllustration example={robot.slug} name={robot.name} tall />
        </div>

        <section className="mt-24">
          <h2 className="display text-[clamp(30px,3.6vw,48px)]">Try this</h2>
          <ul className="mt-8 grid gap-6 md:grid-cols-2">
            {robot.tryThis.map((t) => <li key={t} className="rounded-3xl bg-panel p-7 text-[19px] leading-relaxed tracking-[-0.01em]">{t}</li>)}
          </ul>
        </section>

        <section className="mt-24">
          <h2 className="display text-[clamp(30px,3.6vw,48px)]">What it is made of</h2>
          <ul className="mt-8 grid gap-x-10 sm:grid-cols-2">
            {bom.map((b) => {
              const def = catalog.get(b.catalogId);
              return (
                <li key={b.catalogId} className="border-t border-border">
                  <Link href={`/parts/${b.catalogId}`} className="group flex items-center gap-5 py-4">
                    {def && <PartGlyph def={def} size={64} />}
                    <span className="min-w-0">
                      <span className="block text-[18px] tracking-[-0.01em] group-hover:text-hot">{b.quantity > 1 && `${b.quantity} × `}{b.name}</span>
                      {def && <span className="mt-0.5 block text-[14.5px] text-muted">{keyFigure(def)}</span>}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}
