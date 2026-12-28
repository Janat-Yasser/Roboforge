// Copyright (c) 2026 Janat Yasser. All rights reserved.
import type { BomItem } from "@roboforge/codegen";

/** Quotes a CSV cell, and stops spreadsheets from running text that starts like a formula. */
function cell(v: string | number): string {
  const s = String(v);
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function bomCsv(items: BomItem[]): string {
  const rows = [
    ["Quantity", "Part", "Maker", "Category", "Used as", "Datasheet"],
    ...items.map((i) => [i.quantity, i.name, i.manufacturer, i.category.replace("_", " "), i.designators.join(", "), i.datasheet ?? ""]),
  ];
  // The byte order mark makes Excel read the file as UTF-8.
  return `\uFEFF${rows.map((r) => r.map(cell).join(",")).join("\r\n")}\r\n`;
}
