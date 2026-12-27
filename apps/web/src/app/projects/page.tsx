// Copyright (c) 2026 Janat Yasser. All rights reserved.
"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import clsx from "clsx";
import { useTheme } from "next-themes";
import { ArrowRight, Copy, FileUp, LogOut, Plus, Search, Trash2, X } from "lucide-react";
import { TEMPLATES, createFromTemplate, type TemplateId } from "@roboforge/ir";
import { api } from "@/lib/api";
import { toast } from "@/lib/toast";
import { Logo, Wordmark } from "@/components/ui/logo";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { RobotPreview } from "@/components/robot3d";
import { builtinCatalog } from "@/lib/demo";


interface ProjectSummary {
  id: string;
  name: string;
  description: string;
  revision: number;
  updatedAt: string;
  componentCount: number;
  robotName: string;
}

function ago(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString();
}

export default function ProjectsPage() {
  const router = useRouter();
  const { resolvedTheme } = useTheme();
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [user, setUser] = useState<{ name: string; email: string } | null>(null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [template, setTemplate] = useState<TemplateId>("obstacle-avoider");
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState("");
  const [working, setWorking] = useState(false);
  const picker = useRef<HTMLInputElement>(null);

  const refresh = () => api<{ projects: ProjectSummary[] }>("/api/projects").then((r) => setProjects(r.projects));
  useEffect(() => {
    refresh().catch((e) => toast.error(e.message));
    api<{ user: { name: string; email: string } }>("/api/auth/me").then((r) => setUser(r.user)).catch(() => {});
    // "Start a project from it" on an example robot leads here with the template to use.
    const wanted = TEMPLATES.find((t) => t.id === new URLSearchParams(window.location.search).get("new"));
    if (wanted) {
      setTemplate(wanted.id);
      setCreating(true);
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await api<{ project: { id: string } }>("/api/projects", { method: "POST", json: { name, description, template } });
      router.push(`/projects/${r.project.id}/overview`);
    } catch (err) {
      toast.error((err as Error).message);
      setBusy(false);
    }
  }

  async function duplicate(p: ProjectSummary) {
    setWorking(true);
    try {
      const r = await api<{ project: { name: string } }>(`/api/projects/${p.id}/duplicate`, { method: "POST" });
      await refresh();
      toast.ok(`Created “${r.project.name}”`);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setWorking(false);
    }
  }

  async function importFile(file: File | undefined) {
    if (!file) return;
    setWorking(true);
    try {
      const r = await api<{ project: { id: string } }>("/api/projects/import", { method: "POST", json: { yaml: await file.text() } });
      router.push(`/projects/${r.project.id}/overview`);
    } catch (e) {
      toast.error((e as Error).message);
      setWorking(false);
    }
  }

  async function remove(p: ProjectSummary) {
    if (!confirm(`Delete project "${p.name}" and all its revisions, files and builds?`)) return;
    try {
      await api(`/api/projects/${p.id}`, { method: "DELETE" });
      toast.ok("Project deleted");
      await refresh();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  async function logout() {
    try {
      await api("/api/auth/logout", { method: "POST" });
    } catch (e) {
      toast.error((e as Error).message);
      return;
    }
    router.push("/");
    router.refresh();
  }

  const shown = (projects ?? []).filter((p) => !q || `${p.name} ${p.robotName} ${p.description}`.toLowerCase().includes(q.toLowerCase()));
  const first = user?.name.split(" ")[0];

  const preview = useMemo(() => createFromTemplate(template, builtinCatalog(), "preview", "Preview"), [template]);

  return (
    <div className="flex min-h-full flex-col bg-bg">
      <header className="site grid h-[72px] shrink-0 grid-cols-[1fr_auto] items-center gap-4 md:grid-cols-[1fr_auto_1fr]">
        <Link href="/" className="flex w-fit items-center gap-2.5" aria-label="RoboForge home"><Logo size={26} /><Wordmark /></Link>
        <nav className="hidden rounded-2xl bg-panel p-1 text-[14px] md:flex" aria-label="Main">
          <span className="rounded-xl bg-raised px-4 py-2">Projects</span>
          <Link href="/parts" className="rounded-xl px-4 py-2 text-muted hover:text-fg">Parts</Link>
          <Link href="/courses" className="rounded-xl px-4 py-2 text-muted hover:text-fg">Course</Link>
          <Link href="/learn" className="rounded-xl px-4 py-2 text-muted hover:text-fg">Tutorials</Link>
        </nav>
        <div className="flex items-center justify-end gap-2">
          <ThemeToggle />
          {user && <span className="hidden text-[14px] sm:inline">{user.name}</span>}
          {user && <button className="grid size-9 place-items-center rounded-xl text-muted hover:bg-raised hover:text-fg" onClick={logout} title="Sign out" aria-label="Sign out"><LogOut className="size-4" /></button>}
        </div>
      </header>

      <main className="site flex-1 pb-28 pt-12 sm:pt-16">
        <div className="flex flex-wrap items-end justify-between gap-8">
          <h1 className="display max-w-[15ch] text-[clamp(40px,6vw,84px)]">{projects?.length === 0 ? "An empty bench. Best kind." : first ? `What are we building, ${first}?` : "What are we building?"}</h1>
          <div className="flex flex-wrap gap-3">
            <input ref={picker} type="file" accept=".yaml,.yml" className="hidden" aria-label="robot.yaml file" onChange={(e) => { void importFile(e.target.files?.[0]); e.target.value = ""; }} />
            <button className="btn-line" disabled={working} onClick={() => picker.current?.click()}><FileUp className="size-4" /> Import robot.yaml</button>
            <button className="btn-ink" onClick={() => setCreating(true)}><Plus className="size-4" /> New project</button>
          </div>
        </div>

        {projects === null ? (
          <div className="mt-16 space-y-px">{[0, 1, 2].map((i) => <div key={i} className="h-24 animate-pulse rounded-xl bg-panel" />)}</div>
        ) : projects.length === 0 ? (
          <div className="mt-14 border-t border-border-strong pt-8">
            <p className="max-w-[52ch] text-[18px] leading-relaxed text-muted">Start from a rover that already drives and avoids walls, or from bare chassis. If this is your first robot, <Link href="/learn/first-robot" className="link-line text-fg">the ten-minute tutorial</Link> goes through it with you.</p>
          </div>
        ) : (
          <>
            {projects.length > 4 && (
              <label className="relative mt-12 flex items-center sm:w-80">
                <span className="sr-only">Search projects</span>
                <Search className="absolute left-3.5 size-4 text-faint" />
                <input className="input !rounded-xl !py-2.5 !pl-10 !text-[15px]" placeholder="Search projects" value={q} onChange={(e) => setQ(e.target.value)} />
              </label>
            )}
            <ul className="mt-12 border-b border-border">
              {shown.map((p) => (
                <li key={p.id} className="group relative grid items-center gap-x-8 gap-y-2 border-t border-border py-7 transition-colors hover:border-hot md:grid-cols-[1.5fr_1fr_auto]">
                  <Link href={`/projects/${p.id}/overview`} className="absolute inset-0" aria-label={`Open ${p.name}`} />
                  <div className="min-w-0">
                    <h2 className="display truncate pb-1 text-[28px] transition-colors group-hover:text-hot sm:text-[36px]">{p.name}</h2>
                    {p.description && <p className="mt-1 line-clamp-1 text-[15px] text-muted">{p.description}</p>}
                  </div>
                  <p className="text-[15px] text-muted">{p.componentCount} {p.componentCount === 1 ? "part" : "parts"}, revision {p.revision}<span className="block text-faint">Changed {ago(p.updatedAt)}</span></p>
                  <div className="flex items-center gap-1">
                    <button className="relative z-[1] grid size-10 place-items-center rounded-xl text-faint transition-colors hover:bg-raised hover:text-fg" disabled={working} onClick={() => duplicate(p)} title="Duplicate project" aria-label={`Duplicate ${p.name}`}><Copy className="size-4" /></button>
                    <button className="relative z-[1] grid size-10 place-items-center rounded-xl text-faint transition-colors hover:bg-raised hover:text-err" onClick={() => remove(p)} title="Delete project" aria-label={`Delete ${p.name}`}><Trash2 className="size-4" /></button>
                    <ArrowRight className="size-6 text-faint transition-all group-hover:translate-x-1 group-hover:text-hot" />
                  </div>
                </li>
              ))}
            </ul>
            {!shown.length && <p className="mt-8 text-[18px] text-muted">No project matches “{q}”.</p>}
          </>
        )}
      </main>

      <AnimatePresence>
        {creating && (
          <motion.div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setCreating(false)}>
            <motion.form
              onSubmit={create}
              onClick={(e) => e.stopPropagation()}
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ duration: 0.6, ease: [0.77, 0, 0.18, 1] }}
              className="flex h-full w-full max-w-[640px] flex-col overflow-y-auto bg-bg"
              role="dialog"
              aria-modal="true"
              aria-label="New project"
            >
              <div className="studio relative h-[34vh] min-h-[230px] shrink-0">
                <div className="studio-room" />
                <div className="studio-robot h-full"><RobotPreview spec={preview} catalog={builtinCatalog()} dark={resolvedTheme !== "light"} showSensors={false} turntable={{ yaw: template === "blank" ? -0.3 : -0.8, pitch: 0.3 }} /></div>
                <button type="button" className="absolute right-5 top-5 grid size-10 place-items-center rounded-xl bg-[var(--studio-glass)] hover:bg-raised" onClick={() => setCreating(false)} aria-label="Close"><X className="size-5" /></button>
              </div>
              <div className="flex-1 space-y-6 px-6 py-8 sm:px-8">
                <fieldset>
                  <legend className="mb-2 text-[14px] text-muted">Start from</legend>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {TEMPLATES.map((t) => (
                      <label key={t.id} className={clsx("cursor-pointer rounded-2xl border p-4 transition-colors focus-within:border-fg", template === t.id ? "border-hot bg-panel" : "border-border hover:border-border-strong")}>
                        <input type="radio" className="sr-only" name="template" checked={template === t.id} onChange={() => setTemplate(t.id)} />
                        <span className="block text-[17px] tracking-[-0.01em]">{t.title}</span>
                        <span className="mt-1 block text-[13.5px] leading-relaxed text-muted">{t.description}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <div>
                  <label htmlFor="project-name" className="mb-2 block text-[14px] text-muted">Project name</label>
                  <input id="project-name" maxLength={80} className="input !rounded-xl !px-4 !py-3 !text-[16px]" autoFocus required value={name} onChange={(e) => setName(e.target.value)} placeholder="My Autonomous Warehouse Robot" />
                </div>
                <div>
                  <label htmlFor="project-description" className="mb-2 block text-[14px] text-muted">What should it do? (optional)</label>
                  <textarea id="project-description" maxLength={500} className="input h-24 resize-none !rounded-xl !px-4 !py-3 !text-[16px]" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Carry parts between two benches without hitting anyone" />
                </div>
              </div>
              <div className="flex justify-end gap-3 border-t border-border px-6 py-5 sm:px-8">
                <button type="button" className="btn-line" onClick={() => setCreating(false)}>Cancel</button>
                <button className="btn-ink" disabled={busy}>{busy ? "Creating…" : "Create project"}</button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
