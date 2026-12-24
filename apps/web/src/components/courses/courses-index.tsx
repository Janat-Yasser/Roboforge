// Copyright (c) 2026 Janat Yasser. All rights reserved.
"use client";
import Link from "next/link";
import clsx from "clsx";
import { Check } from "lucide-react";
import { PageHead } from "@/components/ui/page-head";
import { MODULES, lessonKey, totalLessons, totalMinutes } from "@/lib/courses";
import { useProgress } from "./progress";

export function CoursesIndex() {
  const { done } = useProgress();
  const all = MODULES.flatMap((m) => m.lessons.map((l) => ({ m, l, done: !!done[lessonKey(m.slug, l.slug)] })));
  const completed = all.filter((x) => x.done).length;
  const next = all.find((x) => !x.done);

  return (
    <div className="pb-28">
      <PageHead title="From “what is a robot?” to driving one.">
        <p>A free course in {MODULES.length} modules and {totalLessons} lessons, about {Math.round(totalMinutes / 60)} hours. Every lesson has a worked example, an exercise with its solution, and a quiz.</p>
        <Link href={next ? `/courses/${next.m.slug}/${next.l.slug}` : "/signup"} className="btn-ink mt-6">{!next ? "Build your robot" : completed ? `Continue: ${next.l.title}` : "Start lesson 1"}</Link>
      </PageHead>

      {/* One tick per lesson: the same dial the studio uses. */}
      <div className="site">
        <div className="flex h-14">
          {all.map((x) => (
            <Link key={lessonKey(x.m.slug, x.l.slug)} href={`/courses/${x.m.slug}/${x.l.slug}`} title={x.l.title} aria-label={`${x.l.title}${x.done ? ", done" : ""}`} className="group flex h-full flex-1 items-end justify-center">
              <span className={clsx("w-[3px] rounded-full transition-all group-hover:h-full", x.done ? "h-full bg-hot" : x === next ? "h-3/4 bg-fg" : "h-2/5 bg-border-strong")} />
            </Link>
          ))}
        </div>
        <p className="mt-3 text-[14px] text-muted">{completed} of {totalLessons} lessons done. Progress is kept in this browser.</p>
      </div>

      <div id="modules" className="site mt-20 scroll-mt-24 space-y-20">
        {MODULES.map((m) => (
          <section key={m.slug} className="grid gap-8 border-t border-border-strong pt-8 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <h2 className="display text-[clamp(30px,3.4vw,46px)]"><Link href={`/courses/${m.slug}`} className="hover:text-hot">{m.title}</Link></h2>
              <p className="mt-4 max-w-[46ch] text-[16.5px] leading-relaxed text-muted">{m.description}</p>
              <p className="mt-4 text-[14px] text-faint">Module {m.n}, {m.lessons.reduce((a, l) => a + l.minutes, 0)} minutes</p>
            </div>
            <ol>
              {m.lessons.map((l, i) => {
                const isDone = !!done[lessonKey(m.slug, l.slug)];
                return (
                  <li key={l.slug}>
                    <Link href={`/courses/${m.slug}/${l.slug}`} className="group flex gap-5 border-b border-border py-5 transition-colors hover:border-hot">
                      <span className={clsx("mt-0.5 grid size-8 shrink-0 place-items-center rounded-full text-[14px]", isDone ? "bg-hot text-ink" : "border border-border-strong text-muted")}>{isDone ? <Check className="size-4" /> : i + 1}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[20px] tracking-[-0.015em] group-hover:text-hot">{l.title}</span>
                        <span className="mt-0.5 block text-[15px] leading-relaxed text-muted">{l.summary}</span>
                      </span>
                      <span className="shrink-0 pt-1 text-[14px] text-faint">{l.minutes} min</span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
      </div>
    </div>
  );
}
