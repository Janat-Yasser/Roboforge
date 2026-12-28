// Copyright (c) 2026 Janat Yasser. All rights reserved.

/** Where to go after signing in. Only paths on this site: a link must not send people elsewhere. */
export function safeNextPath(next: string | null, fallback = "/projects"): string {
  if (!next?.startsWith("/")) return fallback;
  const base = "http://roboforge.invalid";
  try {
    const url = new URL(next, base);
    return url.origin === base ? url.pathname + url.search + url.hash : fallback;
  } catch {
    return fallback;
  }
}

/** Link targets allowed in rendered Markdown: web, mail, and relative links (never javascript:). */
export function safeHref(href: string): string | null {
  try {
    const url = new URL(href, "http://roboforge.invalid");
    return ["http:", "https:", "mailto:"].includes(url.protocol) ? href : null;
  } catch {
    return null;
  }
}
