// Copyright (c) 2026 Janat Yasser. All rights reserved.
"use client";
import Link from "next/link";
import { motion } from "motion/react";
import clsx from "clsx";
import { ArrowLeft, CheckCircle2, Clock, Target } from "lucide-react";
import { Photo } from "@/components/editorial/photo";
import { MODULES, lessonKey, type Module } from "@/lib/courses";
import { PHOTOS } from "@/lib/photos";
import { useProgress } from "./progress";

export function ModuleView({ m }: { m: Module }) {
  const { done } = useProgress();
  const doneCount = m.lessons.filter((l) => done[lessonKey(m.slug, l.slug)]).length;
  const next = m.lessons.find((l) => !done[lessonKey(m.slug, l.slug)]) ?? m.lessons[0]!;
  const nextModule = MODULES[m.n];
  return (
    <div className="site pb-28">
      <Link href="/courses" className="mt-8 inline-flex items-center gap-1.5 text-[14px] text-muted hover:text-fg"><ArrowLeft className="size-4" /> The course</Link>
      <div className="mt-6 grid gap-10 lg:grid-cols-[1.3fr_1fr]">
        <div>
          <h1 className="display text-[clamp(36px,5vw,68px)]">{m.title}</h1>
          <p className="mt-5 max-w-[56ch] text-[17px] leading-relaxed text-muted">{m.description}</p>
          <Link href={`/courses/${m.slug}/${next.slug}`} className="btn-ink mt-7">{doneCount === 0 ? "Start lesson 1" : doneCount === m.lessons.length ? "Review lessons" : `Continue: ${next.title}`}</Link>
        </div>
        <figure>
          <Photo photo={m.photo} className="rounded-3xl" aspect="aspect-[16/10]" priority sizes="(min-width: 1024px) 40vw, 100vw" />
          <figcaption className="mt-2 text-[12px] text-faint">Photo: {PHOTOS[m.photo].author} / Unsplash</figcaption>
        </figure>
      </div>

      <div className="mt-12 grid gap-10 lg:grid-cols-[1fr_340px]">
        <div>
          <h2 className="display text-[28px]">Lessons</h2>
          <ol className="relative mt-6 space-y-4 before:absolute before:bottom-6 before:left-[27px] before:top-6 before:w-0.5 before:bg-border">
            {m.lessons.map((l, i) => {
              const isDone = !!done[lessonKey(m.slug, l.slug)];
              return (
                <motion.li key={l.slug} initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.05 * i }} className="relative">
                  <Link href={`/courses/${m.slug}/${l.slug}`} className="group flex items-start gap-5">
                    <span className={clsx("relative z-10 grid size-14 shrink-0 place-items-center rounded-2xl border-4 border-bg text-[17px] font-medium transition-transform group-hover:scale-105", isDone ? "text-white" : "bg-panel shadow-[var(--rf-shadow)]")} style={isDone ? { background: "var(--rf-green)" } : { color: "var(--rf-module-text)" }}>
                      {isDone ? <CheckCircle2 className="size-6" /> : `${m.n}.${i + 1}`}
                    </span>
                    <div className="card-pop flex-1 p-5">
                      <div className="flex items-center justify-between gap-3">
                        <h3 className="text-[18px] font-medium group-hover:text-accent">{l.title}</h3>
                        <span className="flex shrink-0 items-center gap-1 text-[13px] font-semibold text-faint"><Clock className="size-3.5" />{l.minutes} min</span>
                      </div>
                      <p className="mt-1 text-[14.5px] leading-relaxed text-muted">{l.summary}</p>
                    </div>
                  </Link>
                </motion.li>
              );
            })}
          </ol>
        </div>
        <aside className="space-y-5">
          <div className="rounded-3xl border border-border bg-panel p-6 shadow-[var(--rf-shadow)]">
            <div className="flex items-center gap-2 text-[16px] font-medium"><Target className="size-5" style={{ color: "var(--rf-module-text)" }} /> You will learn to</div>
            <ul className="mt-4 space-y-3">
              {m.outcomes.map((o) => (
                <li key={o} className="flex gap-3 text-[14.5px]"><CheckCircle2 className="mt-0.5 size-4 shrink-0" style={{ color: "var(--rf-module-text)" }} />{o}</li>
              ))}
            </ul>
          </div>
          {nextModule && (
            <Link href={`/courses/${nextModule.slug}`} className="card-pop block p-6">
              <div className="text-[13px] font-medium text-muted">Up next</div>
              <div className="mt-1 text-[18px] font-medium" style={{ color: "var(--rf-module-text)" }}>Module {nextModule.n}: {nextModule.title}</div>
              <div className="mt-1 text-[14px] text-muted">{nextModule.tagline}</div>
            </Link>
          )}
        </aside>
      </div>
    </div>
  );
}
