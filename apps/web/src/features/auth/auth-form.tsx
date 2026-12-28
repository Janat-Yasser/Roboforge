// Copyright (c) 2026 Janat Yasser. All rights reserved.
"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import clsx from "clsx";
import { AlertCircle, ArrowLeft, ArrowRight, Eye, EyeOff, Loader2 } from "lucide-react";
import { api } from "@/lib/api";
import { safeNextPath } from "@/lib/safe-url";
import { RobotPreview } from "@/features/robot3d";
import { builtinCatalog, demoSpec } from "@/lib/demo";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Logo, Wordmark } from "@/components/ui/logo";

/** The demo robot waiting in its studio: it wakes up while you type. */
function Waiting({ awake }: { awake: boolean }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return (
    <div className="studio dark flex h-full flex-col text-fg" data-lit={awake}>
      <div className="studio-room" />
      <Link href="/" className="flex w-fit items-center gap-2.5 p-8"><Logo size={26} /><Wordmark /></Link>
      <div className="studio-robot min-h-0 flex-1">{mounted && <RobotPreview spec={demoSpec()} catalog={builtinCatalog()} dark spinWheels={awake} showSensors={false} turntable={{ yaw: awake ? -0.9 : -0.4, pitch: 0.24 }} />}</div>
      <p className="display max-w-[18ch] p-8 text-[34px]">{awake ? "That woke it up." : "It is waiting for its engineer."}</p>
    </div>
  );
}

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const signup = mode === "signup";
  const keepNext = params.get("next") ? `?next=${encodeURIComponent(params.get("next")!)}` : "";
  const strength = Math.min(4, [password.length >= 8, /[A-Z]/.test(password) && /[a-z]/.test(password), /\d/.test(password), /[^A-Za-z0-9]/.test(password) || password.length >= 14].filter(Boolean).length);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api(`/api/auth/${mode}`, { method: "POST", json: signup ? { email, name, password } : { email, password } });
      router.push(safeNextPath(params.get("next")));
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  const INPUT = "input !rounded-xl !px-4 !py-3 !text-[16px]";

  return (
    <div className="grid min-h-full bg-bg lg:grid-cols-2">
      <div className="hidden lg:block"><div className="sticky top-0 h-screen"><Waiting awake={email.length > 0} /></div></div>

      <div className="flex min-h-screen flex-col px-6 sm:px-12">
        <div className="flex items-center justify-between py-5">
          <Link href="/" className="inline-flex items-center gap-1.5 text-[14px] text-muted hover:text-fg"><ArrowLeft className="size-4" /> Home</Link>
          <ThemeToggle />
        </div>
        <div className="flex flex-1 items-center">
          <motion.form onSubmit={submit} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1, duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }} className="mx-auto w-full max-w-[420px] pb-16">
            <Link href="/" className="mb-8 flex items-center gap-2.5 lg:hidden"><Logo size={36} /><Wordmark /></Link>
            <h1 className="display text-[36px] sm:text-[42px]">{signup ? "Make an account" : "Welcome back"}</h1>
            <p className="mt-2 text-[16px] text-muted">{signup ? "Free. It keeps your robots, their history and their code." : "Your robots are where you left them."}</p>

            <div className="mt-8 space-y-5">
              {signup && (
                <div>
                  <label className="mb-1.5 block text-[14px] font-medium" htmlFor="name">Name</label>
                  <input id="name" className={INPUT} value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" placeholder="Ada Lovelace" />
                </div>
              )}
              <div>
                <label className="mb-1.5 block text-[14px] font-medium" htmlFor="email">Email</label>
                <input id="email" type="email" className={INPUT} value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" placeholder="you@example.com" />
              </div>
              <div>
                <label className="mb-1.5 block text-[14px] font-medium" htmlFor="password">Password</label>
                <div className="relative">
                  <input id="password" type={show ? "text" : "password"} className={clsx(INPUT, "pr-12")} value={password} onChange={(e) => setPassword(e.target.value)} required minLength={signup ? 8 : 1} autoComplete={signup ? "new-password" : "current-password"} placeholder={signup ? "At least 8 characters" : ""} />
                  <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-2 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-faint hover:bg-raised hover:text-fg" aria-label={show ? "Hide password" : "Show password"}>
                    {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
                {signup && (
                  <div className="mt-2.5 flex items-center gap-3">
                    <div className="flex flex-1 gap-1.5">
                      {[0, 1, 2, 3].map((i) => (
                        <motion.span key={i} className="h-1.5 flex-1 rounded-full" animate={{ backgroundColor: i < strength ? ["var(--rf-err)", "var(--rf-warn)", "var(--rf-info)", "var(--rf-ok)"][strength - 1] : "var(--rf-border)" }} />
                      ))}
                    </div>
                    <span className="whitespace-nowrap text-[12.5px] font-medium text-faint">{password.length < 8 ? "8+ characters" : ["", "Weak", "Okay", "Good", "Strong"][strength]}</span>
                  </div>
                )}
              </div>
            </div>

            <AnimatePresence>
              {error && (
                <motion.p initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0, x: [0, -6, 6, -4, 4, 0] }} exit={{ opacity: 0 }} className="mt-5 flex items-center gap-2 rounded-xl bg-err/10 px-4 py-3 text-[14px] font-medium text-err">
                  <AlertCircle className="size-4 shrink-0" /> {error}
                </motion.p>
              )}
            </AnimatePresence>

            <button className="btn-ink mt-7 w-full !py-3.5 !text-[16px]" disabled={busy}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : null}
              {busy ? "Please wait…" : signup ? "Create account" : "Log in"}
              {!busy && <ArrowRight className="size-4" />}
            </button>
            <p className="mt-6 text-center text-[14.5px] text-muted">
              {signup ? (
                <>Already have an account? <Link className="link-line text-fg" href={`/login${keepNext}`}>Log in</Link></>
              ) : (
                <>New to RoboForge? <Link className="link-line text-fg" href={`/signup${keepNext}`}>Create a free account</Link></>
              )}
            </p>
            <div className="mt-8 flex items-center gap-4 text-[13px] text-faint"><span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" /></div>
            <Link href="/demo/hardware" className="btn-line mt-6 w-full">Try the demo without an account</Link>
          </motion.form>
        </div>
      </div>
    </div>
  );
}
