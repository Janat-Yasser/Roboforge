// Copyright (c) 2026 Janat Yasser. All rights reserved.
"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import clsx from "clsx";
import { Boxes, Bot, Cable, Code2, FileText, Gauge, Hammer, Loader2, Package, Play, ShoppingCart, Sparkles, Workflow, Wand2, Zap } from "lucide-react";
import { api } from "@/lib/api";
import { flushCommands, useBasePath, useProject } from "@/lib/store";
import { toast } from "@/lib/toast";
import { Logo } from "@/components/ui/logo";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { AssistantPanel } from "./assistant-panel";
import { SignInGate, useSignInGate } from "./sign-in-gate";
import { ValidationBar } from "./validation-bar";

const NAV = [
  { href: "overview", label: "Overview", icon: Gauge },
  { href: "robot", label: "Robot", icon: Bot },
  { href: "hardware", label: "Hardware", icon: Boxes },
  { href: "wiring", label: "Wiring", icon: Cable },
  { href: "power", label: "Power", icon: Zap },
  { href: "behavior", label: "Behavior", icon: Workflow },
  { href: "simulate", label: "Simulate", icon: Play },
  { href: "code", label: "Code", icon: Code2 },
  { href: "build", label: "Build & Tests", icon: Hammer },
  { href: "parts", label: "Parts list", icon: ShoppingCart },
  { href: "docs", label: "Docs", icon: FileText },
];

/** Workspace chrome for a saved project (`projectId`) or the public demo (`demo`). */
export function IdeShell({ projectId, demo, children }: { projectId?: string; demo?: boolean; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { project, spec, load, loadDemo, loadError, pending, revision, mode } = useProject();
  const setGenerated = useProject((s) => s.setGeneratedRevision);
  const base = useBasePath();
  const gate = useSignInGate((s) => s.open);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    const st = useProject.getState();
    if (demo) {
      if (st.mode !== "demo" || !st.spec) loadDemo();
    } else if (projectId && (st.mode !== "project" || st.project?.id !== projectId)) load(projectId);
  }, [projectId, demo, load, loadDemo]);

  const ready = !!spec && (demo ? mode === "demo" : mode === "project" && project?.id === projectId);

  async function generate() {
    if (demo) return gate("generate code");
    setGenerating(true);
    try {
      await flushCommands();
      const r = await api<{ ok: boolean; revision: number; changes: { action: string }[]; blockedBy: { message: string }[] }>(`/api/projects/${projectId}/generate`, { method: "POST", json: {} });
      if (!r.ok) {
        toast.error(`Generation blocked by ${r.blockedBy.length} validation error(s): ${r.blockedBy[0]?.message ?? ""}`);
        return;
      }
      setGenerated(r.revision);
      const count = (a: string) => r.changes.filter((c) => c.action === a).length;
      toast.ok(`Generated rev ${r.revision}: ${count("added")} added, ${count("updated")} updated, ${count("merged")} merged, ${count("preserved")} preserved, ${count("removed")} removed.`);
      if (!pathname.endsWith("/code")) router.push(`${base}/code`);
      else window.dispatchEvent(new Event("roboforge:files-changed"));
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setGenerating(false);
    }
  }

  async function exportZip() {
    if (demo) return gate("export your project");
    await flushCommands();
    const res = await fetch(`/api/projects/${projectId}/export`).catch(() => null);
    if (!res) {
      toast.error("Could not reach the server.");
      return;
    }
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      toast.error(j?.error?.message ?? "Export failed");
      return;
    }
    const blob = await res.blob();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = res.headers.get("content-disposition")?.match(/filename="(.+)"/)?.[1] ?? "robot.zip";
    a.click();
    URL.revokeObjectURL(a.href);
    toast.ok("Exported project (Git-ready zip).");
  }

  if (loadError && !demo) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-muted">
        <p>Could not open project: {loadError}.</p>
        <Link href="/projects" className="btn">Back to projects</Link>
      </div>
    );
  }

  const stale = !demo && project && project.generatedRevision !== revision;
  const section = pathname.split("/").pop();

  return (
    <div className="flex h-full flex-col bg-bg">
      <header className="relative z-10 flex h-16 shrink-0 items-center gap-3 px-3 sm:px-4">
        <Link href={demo ? "/" : "/projects"} className="grid size-9 shrink-0 place-items-center" title={demo ? "Home" : "All projects"} aria-label={demo ? "Home" : "All projects"}><Logo size={26} /></Link>
        <div className="min-w-0 leading-tight">
          <div className="truncate text-[16px] tracking-[-0.01em]">{project?.name ?? "…"}</div>
          <div className="truncate text-[12px] text-muted" aria-live="polite">{demo ? "Demo, nothing is saved" : pending > 0 ? "Saving…" : project ? `Saved, revision ${revision}` : ""}</div>
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <button className="btn btn-ghost" onClick={() => (demo ? gate("use the AI assistant") : setAssistantOpen((v) => !v))} aria-pressed={assistantOpen} title="Ask for a change; you review it before it is applied">
            <Sparkles className="size-4" /> <span className="hidden sm:inline">Assistant</span>
          </button>
          <ThemeToggle />
          <button className="btn" onClick={generate} disabled={generating || !spec} title={stale ? "The design changed since the code was last generated" : "Generate code from the design"}>
            {generating ? <Loader2 className="size-4 animate-spin" /> : <Wand2 className="size-4" />} <span className="hidden sm:inline">Generate</span>
            {stale && <span className="size-1.5 rounded-full bg-hot" />}
          </button>
          {demo ? (
            <Link href="/signup" className="btn btn-primary">Save it</Link>
          ) : (
            <button className="btn btn-primary" onClick={exportZip} disabled={!spec}><Package className="size-4" /> <span className="hidden sm:inline">Export</span></button>
          )}
        </div>
      </header>

      <div className="ide-body flex min-h-0 flex-1 border-t border-border">
        <nav className="ide-rail no-scrollbar flex w-[92px] shrink-0 flex-col gap-1 overflow-y-auto border-r border-border p-2" aria-label="Workspace">
          {NAV.map((n) => {
            const active = section === n.href;
            const Icon = n.icon;
            return (
              <Link key={n.href} href={`${base}/${n.href}`} aria-current={active ? "page" : undefined} className={clsx("group relative flex flex-col items-center gap-1 rounded-xl px-1.5 py-2 text-[11.5px] transition-colors", active ? "text-fg" : "text-muted hover:text-fg")}>
                <span className={clsx("relative grid h-8 w-12 place-items-center rounded-lg", !active && "group-hover:bg-raised")}>
                  {active && <motion.span layoutId="ide-nav" className="absolute inset-0 rounded-lg bg-hot" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
                  <Icon className={clsx("relative size-[18px]", active && "text-ink")} />
                </span>
                <span className="whitespace-nowrap">{n.label}</span>
              </Link>
            );
          })}
        </nav>
        <main className="ide-main relative flex min-h-0 min-w-0 flex-1 flex-col">
          {ready ? (
            // Enter-only transition: exit animations don't work with App Router page swaps.
            <motion.div key={section} className="flex min-h-0 flex-1 flex-col" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: "easeOut" }}>
              {children}
            </motion.div>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 text-muted">
              <motion.div animate={{ rotate: [0, -8, 8, 0], y: [0, -4, 0] }} transition={{ repeat: Infinity, duration: 1.6 }}><Logo size={44} /></motion.div>
              <span className="text-[13px]">Loading {demo ? "demo robot" : "project"}…</span>
            </div>
          )}
        </main>
        <AnimatePresence>
          {assistantOpen && spec && projectId && (
            <motion.div initial={{ width: 0, opacity: 0 }} animate={{ width: "auto", opacity: 1 }} exit={{ width: 0, opacity: 0 }} className="flex overflow-hidden">
              <AssistantPanel projectId={projectId} onClose={() => setAssistantOpen(false)} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <ValidationBar />
      <SignInGate />
    </div>
  );
}
