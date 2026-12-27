// Copyright (c) 2026 Janat Yasser. All rights reserved.
"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import clsx from "clsx";
import { ArrowRight } from "lucide-react";
import { analyzeProject } from "@roboforge/codegen";
import { RobotStudio } from "@/features/studio/robot-studio";
import { BatteryCard, ChecksCard, CodeCard } from "@/features/studio/cards";
import { Reveal } from "@/components/ui/reveal";
import { builtinCatalog, demoSpec } from "@/lib/demo";
import { MODULES, totalLessons } from "@/features/courses/content";
import { TUTORIALS } from "@/features/learn/tutorials";
import { BehaviorIllustration, CodeIllustration, PartsIllustration, SimIllustration, WiringIllustration } from "@/features/illustrations/illustrations";
import { PlugIn } from "./plug-in";

function Hero({ signedIn }: { signedIn: boolean }) {
  const [mounted, setMounted] = useState(false);
  const [powered, setPowered] = useState(false);
  useEffect(() => setMounted(true), []);
  const demo = useMemo(() => {
    if (!mounted) return null;
    const spec = demoSpec();
    const catalog = builtinCatalog();
    return { spec, catalog, analysis: analyzeProject(spec, catalog) };
  }, [mounted]);

  const title = (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div key={String(powered)} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.4 }}>
        {powered ? (
          <>
            <h1 className="display text-[clamp(36px,5vw,68px)]">There it goes.</h1>
            <p className="mx-auto mt-3 max-w-[52ch] text-[16px] text-muted">You just wired a robot. RoboForge checks the rest the same way, then writes the firmware.</p>
            <div className="mt-5 flex justify-center gap-3">
              <Link href={signedIn ? "/projects" : "/signup"} className="btn-ink">{signedIn ? "Open my projects" : "Build your own"}</Link>
              <Link href="/demo/hardware" className="btn-line">Take this one apart</Link>
            </div>
          </>
        ) : (
          <>
            <h1 className="display mx-auto max-w-[17ch] text-[clamp(36px,5vw,68px)]">Nothing moves until the wiring is right.</h1>
            <button className="link-line mt-4 text-[15px] text-muted hover:text-fg" onClick={() => setPowered(true)}>Just switch it on</button>
          </>
        )}
      </motion.div>
    </AnimatePresence>
  );

  if (!demo) {
    return <section className="studio min-h-[calc(100svh-72px)]" data-lit="false"><div className="studio-room" /><div className="site pt-6 text-center">{title}</div></section>;
  }
  return (
    <RobotStudio
      {...demo}
      ir={demo.analysis.ir}
      lit={powered}
      className="min-h-[calc(100svh-72px)]"
      title={title}
      cards={
        <AnimatePresence mode="wait" initial={false}>
          {powered ? (
            <motion.div key="cards" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35, duration: 0.6, ease: [0.2, 0.7, 0.2, 1] }} className="mx-auto grid max-w-[1180px] gap-3 md:grid-cols-3">
              <BatteryCard analysis={demo.analysis} href="/demo/wiring" />
              <ChecksCard analysis={demo.analysis} href="/demo/overview" />
              <CodeCard spec={demo.spec} catalog={demo.catalog} href="/demo/behavior" />
            </motion.div>
          ) : (
            <motion.div key="plug" exit={{ opacity: 0, y: 16 }} transition={{ duration: 0.3 }}><PlugIn onPowered={() => setPowered(true)} /></motion.div>
          )}
        </AnimatePresence>
      }
    />
  );
}

/* ------------------------------------------------------------------------------------------ */

const CATCHES: { mistake: string; why: string; fix: string }[] = [
  { mistake: "A 5 V ultrasonic sensor on an ESP32", why: "ECHO drives 5 V into a pin that tolerates 3.6 V.", fix: "Use a US-100 at 3.3 V, or add a level shifter." },
  { mistake: "Two laser rangefinders on one bus", why: "Every VL53L0X wakes up at address 0x29, so both answer at once.", fix: "Wire XSHUT. The firmware wakes them one at a time." },
  { mistake: "A servo next to motors on an Uno", why: "The Servo library takes Timer1, and PWM on D9 and D10 goes dead.", fix: "Move the motor to another PWM pin." },
  { mistake: "An e-stop nobody connected", why: "The button is in the design, but the controller never sees it.", fix: "Wire it, and the runtime latches every motor off when it trips." },
];

function Catches() {
  return (
    <section className="site py-24 sm:py-32">
      <Reveal className="grid gap-6 lg:grid-cols-[1fr_1.15fr]">
        <h2 className="display text-[clamp(34px,4.2vw,58px)]">It finds the mistake before the smoke does.</h2>
        <p className="max-w-[56ch] self-end text-[17px] leading-relaxed text-muted">Every part in the library knows its voltages, currents, pins and addresses. Each time you move a wire, the whole design is checked again.</p>
      </Reveal>
      <ul className="mt-14">
        {CATCHES.map((c) => (
          <Reveal key={c.mistake} y={14}>
            <li className="group grid gap-x-10 gap-y-2 border-t border-border py-7 md:grid-cols-[1.1fr_1fr_1fr]">
              <h3 className="text-[22px] leading-snug tracking-[-0.015em] sm:text-[25px]">{c.mistake}</h3>
              <p className="text-[16px] leading-relaxed text-err">{c.why}</p>
              <p className="text-[16px] leading-relaxed text-ok">{c.fix}</p>
            </li>
          </Reveal>
        ))}
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------------------------------------ */

const STEPS = [
  { title: "Pick real parts", text: "Boards, drivers, motors, sensors and batteries, each with its datasheet numbers.", ui: <PartsIllustration />, href: "/demo/hardware" },
  { title: "Wire them", text: "Drag pin to pin, or let Auto-wire choose pins that will not fight each other.", ui: <WiringIllustration />, href: "/demo/wiring" },
  { title: "Teach it to behave", text: "Connect events, readings, decisions and motor commands. No code to start with.", ui: <BehaviorIllustration />, href: "/demo/behavior" },
  { title: "Drive it on screen", text: "The simulator runs the same behavior as the firmware. Push boxes in its way.", ui: <SimIllustration />, href: "/demo/simulate" },
  { title: "Take the code home", text: "Firmware and ROS 2 packages in a Git-ready project. What you edit stays yours.", ui: <CodeIllustration />, href: "/demo/code" },
];

function HowItWorks() {
  const [active, setActive] = useState(0);
  const s = STEPS[active]!;
  return (
    <section id="how" className="scroll-mt-20 border-y border-border bg-bg-soft">
      <div className="site grid gap-10 py-24 lg:grid-cols-[1fr_1.1fr] lg:gap-20">
        <div>
          <h2 className="display text-[clamp(34px,4.2vw,58px)]">One design, start to finish.</h2>
          <div className="mt-10" role="tablist" aria-label="Steps">
            {STEPS.map((st, i) => (
              <button key={st.title} role="tab" aria-selected={i === active} onClick={() => setActive(i)} onMouseEnter={() => setActive(i)} className="block w-full border-t border-border py-4 text-left">
                <span className={clsx("block text-[24px] tracking-[-0.02em] transition-colors sm:text-[28px]", i === active ? "text-fg" : "text-faint")}>{st.title}</span>
                <span className={clsx("grid transition-[grid-template-rows] duration-300", i === active ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
                  <span className="overflow-hidden"><span className="block max-w-[46ch] pt-2 text-[16px] leading-relaxed text-muted">{st.text}</span></span>
                </span>
              </button>
            ))}
          </div>
        </div>
        <div className="self-center">
          <div className="min-h-[430px]" role="tabpanel">
            <AnimatePresence mode="wait">
              <motion.div key={active} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.28 }}>{s.ui}</motion.div>
            </AnimatePresence>
          </div>
          <Link href={s.href} className="link-line mt-5 inline-block text-[15px]">Try this step in the demo</Link>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------------------------------ */

function PartsIndex() {
  const parts = useMemo(() => builtinCatalog().all().sort((a, b) => a.name.localeCompare(b.name)), []);
  return (
    <section className="site py-24 sm:py-32">
      <Reveal className="flex flex-wrap items-end justify-between gap-6">
        <h2 className="display max-w-[16ch] text-[clamp(34px,4.2vw,58px)]">{parts.length} parts it knows by heart.</h2>
        <Link href="/parts" className="btn-line">Open the library</Link>
      </Reveal>
      <p className="mt-12 text-[19px] leading-[1.75] text-faint sm:text-[23px]">
        {parts.map((p, i) => (
          <span key={p.id}>
            <Link href={`/parts/${p.id}`} className="transition-colors hover:text-hot focus-visible:text-hot">{p.name}</Link>
            {i < parts.length - 1 && <span className="text-border-strong">, </span>}
          </span>
        ))}
      </p>
    </section>
  );
}

function Learn() {
  return (
    <section className="border-t border-border">
      <div className="site grid gap-12 py-24 lg:grid-cols-[1fr_1.6fr]">
        <Reveal>
          <h2 className="display text-[clamp(34px,4.2vw,58px)]">Never built one?</h2>
          <p className="mt-5 max-w-[42ch] text-[17px] leading-relaxed text-muted">Start with four short tutorials, or take the free course: {MODULES.length} modules and {totalLessons} lessons, from what a robot is to the C++ that drives one.</p>
          <Link href="/courses" className="btn-ink mt-7">Start the course</Link>
        </Reveal>
        <ol>
          {TUTORIALS.map((t) => (
            <li key={t.slug}>
              <Link href={`/learn/${t.slug}`} className="group flex items-baseline gap-6 border-t border-border py-6 transition-colors hover:border-hot">
                <span className="w-16 shrink-0 text-[14px] text-faint">{t.minutes} min</span>
                <span>
                  <span className="block text-[23px] tracking-[-0.015em]">{t.title}</span>
                  <span className="mt-1 block max-w-[60ch] text-[15.5px] leading-relaxed text-muted">{t.summary}</span>
                </span>
                <ArrowRight className="ml-auto size-5 shrink-0 self-center text-faint transition-all group-hover:translate-x-1 group-hover:text-hot" />
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function Landing({ signedIn }: { signedIn: boolean }) {
  return (
    <>
      <Hero signedIn={signedIn} />
      <Catches />
      <HowItWorks />
      <PartsIndex />
      <Learn />
    </>
  );
}
