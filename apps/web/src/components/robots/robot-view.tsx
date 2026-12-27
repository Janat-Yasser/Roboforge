// Copyright (c) 2026 Janat Yasser. All rights reserved.
"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useTheme } from "next-themes";
import { ArrowLeft, Play } from "lucide-react";
import { aggregateBom, generateProject } from "@roboforge/codegen";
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
    <div className="site pb-28">
      <Link href="/robots" className="mt-8 inline-flex items-center gap-1.5 text-[14px] text-muted hover:text-fg"><ArrowLeft className="size-4" /> Example robots</Link>
      <div className="mt-8 grid items-center gap-12 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <h1 className="display text-[clamp(44px,6vw,88px)]">{robot.name}</h1>
          <p className="mt-3 text-[22px]">{robot.tagline}</p>
          <p className="mt-5 max-w-[56ch] text-[17px] leading-relaxed text-muted">{robot.summary}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <button className="btn-ink" onClick={() => open("simulate")}><Play className="size-4" /> Drive it</button>
            <button className="btn-line" onClick={() => open("overview")}>Take it apart</button>
            <Link className="btn-line" href={signedIn ? project : `/signup?next=${encodeURIComponent(project)}`}>Start a project from it</Link>
          </div>
        </div>
        <div className="studio h-[420px] rounded-3xl">
          <div className="studio-room" />
          <div className="studio-robot h-full">
            {mounted && <RobotPreview spec={demoSpec(robot.slug)} catalog={catalog} dark={resolvedTheme !== "light"} showSensors turntable={{ yaw: -0.75, pitch: 0.32 }} />}
          </div>
        </div>
      </div>

      <dl className="mt-16 grid gap-x-10 border-b border-border sm:grid-cols-2 lg:grid-cols-5">
        {figures.map(([k, v]) => (
          <div key={k} className="border-t border-border py-5"><dt className="text-[14px] text-muted">{k}</dt><dd className="mt-1 text-[32px] font-[350] tracking-[-0.03em]">{v}</dd></div>
        ))}
      </dl>

      <div className="mt-16 grid gap-14 lg:grid-cols-2">
        <section>
          <h2 className="display text-[30px]">How it decides</h2>
          <ol className="mt-5">
            {robot.thinks.map((t, i) => (
              <li key={t} className="flex gap-5 border-t border-border py-3.5 text-[17px]"><span className="w-4 shrink-0 text-faint">{i + 1}</span>{t}</li>
            ))}
          </ol>
          <h2 className="display mt-14 text-[30px]">Try this</h2>
          <ul className="mt-5">
            {robot.tryThis.map((t) => <li key={t} className="max-w-[60ch] border-t border-border py-3.5 text-[16px] leading-relaxed text-muted">{t}</li>)}
          </ul>
        </section>
        <div>
          <SimIllustration example={robot.slug} name={robot.name} />
          <h2 className="display mt-14 text-[30px]">What it is made of</h2>
          <ul className="mt-5">
            {bom.map((b) => {
              const def = catalog.get(b.catalogId);
              return (
                <li key={b.catalogId}>
                  <Link href={`/parts/${b.catalogId}`} className="flex flex-wrap items-baseline justify-between gap-x-6 border-t border-border py-3 text-[15.5px] transition-colors hover:border-hot hover:text-hot">
                    <span>{b.quantity > 1 && `${b.quantity} × `}{b.name}</span>
                    {def && <span className="text-[14px] text-muted">{keyFigure(def)}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}
