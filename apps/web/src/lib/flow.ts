// Copyright (c) 2026 Janat Yasser. All rights reserved.
import type { Node } from "@xyflow/react";

/**
 * Nodes rebuilt from the spec have no size yet, and React Flow hides a node until it is measured.
 * It only measures again when the element changes size, so without carrying the known sizes over,
 * nodes could stay invisible after an edit.
 */
export function keepMeasured<N extends Node>(next: N[], previous: N[]): N[] {
  const measured = new Map(previous.map((n) => [n.id, n.measured]));
  return next.map((n) => (measured.get(n.id) ? { ...n, measured: measured.get(n.id) } : n));
}
