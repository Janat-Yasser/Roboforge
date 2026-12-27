// Copyright (c) 2026 Janat Yasser. All rights reserved.
"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import clsx from "clsx";
import { Menu, X } from "lucide-react";
import { Logo, Wordmark } from "../ui/logo";
import { ThemeToggle } from "../theme/theme-toggle";

const NAV = [
  { href: "/robots", label: "Robots" },
  { href: "/challenges", label: "Challenges" },
  { href: "/parts", label: "Parts" },
  { href: "/courses", label: "Course" },
  { href: "/learn", label: "Tutorials" },
  { href: "/tools", label: "Calculators" },
  { href: "/demo/overview", label: "Demo" },
];

export function SiteHeader({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  useEffect(() => setOpen(false), [pathname]);

  const active = (href: string) => !href.startsWith("/#") && pathname.startsWith(href.split("/").slice(0, 2).join("/"));
  return (
    <header className={clsx("sticky top-0 z-50 border-b bg-bg transition-colors", scrolled ? "border-border" : "border-transparent")}>
      <div className="site grid h-[72px] grid-cols-[1fr_auto] items-center gap-4 lg:grid-cols-[1fr_auto_1fr]">
        <Link href="/" className="flex w-fit items-center gap-2.5" aria-label="RoboForge home"><Logo size={26} /><Wordmark /></Link>
        <nav className="hidden rounded-2xl bg-panel p-1 lg:flex" aria-label="Main">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} aria-current={active(n.href) ? "page" : undefined} className={clsx("rounded-xl px-3 py-2 text-[14px] transition-colors xl:px-4", active(n.href) ? "bg-raised text-fg" : "text-muted hover:text-fg")}>{n.label}</Link>
          ))}
        </nav>
        <div className="flex items-center justify-end gap-2">
          <ThemeToggle />
          {signedIn ? (
            <Link href="/projects" className="btn-ink !hidden !px-4 !py-2 !text-[14px] sm:!inline-flex">My projects</Link>
          ) : (
            <>
              <Link href="/login" className="hidden px-3 py-2 text-[14px] text-muted hover:text-fg xl:inline-flex">Log in</Link>
              <Link href="/signup" className="btn-ink !hidden !px-4 !py-2 !text-[14px] sm:!inline-flex">Start building</Link>
            </>
          )}
          <button className="grid size-10 place-items-center rounded-xl bg-panel lg:hidden" onClick={() => setOpen((v) => !v)} aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open}>
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>
      {open && (
        <nav className="absolute inset-x-0 top-[72px] h-[calc(100svh-72px)] overflow-y-auto bg-bg px-5 lg:hidden" aria-label="Main">
          {[...NAV, ...(signedIn ? [{ href: "/projects", label: "My projects" }] : [{ href: "/login", label: "Log in" }, { href: "/signup", label: "Start building" }])].map((n) => (
            <Link key={n.href} href={n.href} onClick={() => setOpen(false)} className="block border-t border-border py-5 text-[28px] tracking-[-0.02em]">{n.label}</Link>
          ))}
        </nav>
      )}
    </header>
  );
}
