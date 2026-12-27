// Copyright (c) 2026 Janat Yasser. All rights reserved.
"use client";
import { create } from "zustand";
import { useEffect } from "react";
import { ChallengeRun, isBetter, scoreOf, type Score } from "@roboforge/ir";

export interface BestRun {
  score: Score;
  robot: string;
}

const KEY = "roboforge:challenges";
const OPEN = "roboforge:open-challenge";

/** Only well-formed entries: storage can hold anything. */
export function parseRecords(text: string | null): Record<string, BestRun> {
  try {
    const saved: unknown = JSON.parse(text ?? "{}");
    if (typeof saved !== "object" || !saved) return {};
    return Object.fromEntries(Object.entries(saved).filter(([, v]) => typeof v?.robot === "string" && typeof v.score?.value === "number" && ["s", "m"].includes(v.score.unit)));
  } catch {
    return {};
  }
}

const useStore = create<{ records: Record<string, BestRun>; loaded: boolean }>(() => ({ records: {}, loaded: false }));

function load() {
  if (useStore.getState().loaded) return;
  let text: string | null = null;
  try {
    text = localStorage.getItem(KEY);
  } catch {
    // Storage is blocked: results last until the page is closed.
  }
  useStore.setState({ records: parseRecords(text), loaded: true });
}

/** The best run per challenge. They are kept in this browser only. */
export function useRecords(): Record<string, BestRun> {
  useEffect(load, []);
  return useStore((s) => s.records);
}

export function keepScore(run: ChallengeRun, robot: string): void {
  load();
  const { records } = useStore.getState();
  const score = scoreOf(run);
  if (!isBetter(score, records[run.challenge.id]?.score)) return;
  const next = { ...records, [run.challenge.id]: { score, robot } };
  useStore.setState({ records: next });
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // As above.
  }
}

export function scoreText(of: ChallengeRun | BestRun): string {
  const { value, unit } = of instanceof ChallengeRun ? scoreOf(of) : of.score;
  return unit === "s" ? `${value.toFixed(1)} seconds` : `${value.toFixed(1)} metres`;
}

/** Remembers the open challenge for this tab, so that a trip to the Behavior page comes back to it. */
export function rememberChallenge(id: string | null): void {
  try {
    if (id) sessionStorage.setItem(OPEN, id);
    else sessionStorage.removeItem(OPEN);
  } catch {
    // As above.
  }
  const url = new URL(location.href);
  if (id) url.searchParams.set("challenge", id);
  else url.searchParams.delete("challenge");
  history.replaceState(history.state, "", url);
}

export function askedChallenge(): string | null {
  const asked = new URLSearchParams(location.search).get("challenge");
  try {
    if (asked) sessionStorage.setItem(OPEN, asked);
    return asked ?? sessionStorage.getItem(OPEN);
  } catch {
    return asked;
  }
}
