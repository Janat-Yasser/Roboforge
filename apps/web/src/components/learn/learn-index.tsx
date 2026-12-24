// Copyright (c) 2026 Janat Yasser. All rights reserved.
"use client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PageHead } from "@/components/ui/page-head";
import { TUTORIALS } from "@/lib/tutorials";

export function LearnIndex() {
  return (
    <div className="pb-28">
      <PageHead title="Four sittings, one working robot.">
        <p>{TUTORIALS.reduce((a, t) => a + t.minutes, 0)} minutes in total. Each tutorial picks up where the last one stopped, and you can follow along in the demo without an account.</p>
      </PageHead>
      <ol className="site">
        {TUTORIALS.map((t, i) => (
          <li key={t.slug}>
            <Link href={`/learn/${t.slug}`} className="group grid gap-x-10 gap-y-4 border-t border-border py-10 transition-colors hover:border-hot lg:grid-cols-[90px_1.2fr_1fr_24px]">
              <span className="text-[44px] font-[300] leading-none tracking-[-0.04em] text-faint transition-colors group-hover:text-hot">{i + 1}</span>
              <span>
                <span className="display block text-[30px] sm:text-[36px]">{t.title}</span>
                <span className="mt-3 block max-w-[52ch] text-[16.5px] leading-relaxed text-muted">{t.summary}</span>
                <span className="mt-4 block text-[14px] text-faint">{t.level}, {t.minutes} minutes</span>
              </span>
              <span className="grid content-start gap-1.5 text-[15px] text-muted">{t.sections.map((s) => <span key={s.id}>{s.heading}</span>)}</span>
              <ArrowRight className="hidden size-6 self-center text-faint transition-all group-hover:translate-x-1 group-hover:text-hot lg:block" />
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
