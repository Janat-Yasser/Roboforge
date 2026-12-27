// Copyright (c) 2026 Janat Yasser. All rights reserved.
import type { RobotIR } from "@roboforge/ir";

export interface BomItem {
  catalogId: string;
  version: string;
  name: string;
  manufacturer: string;
  category: string;
  quantity: number;
  designators: string[];
  datasheet?: string;
}

/** Bill of materials: one line per kind of part, with the names it has in this robot. */
export function aggregateBom(ir: RobotIR): BomItem[] {
  const map = new Map<string, BomItem>();
  for (const rc of ir.hardware.components) {
    const key = `${rc.def.id}@${rc.def.version}`;
    const e = map.get(key) ?? {
      catalogId: rc.def.id,
      version: rc.def.version,
      name: rc.def.name,
      manufacturer: rc.def.manufacturer,
      category: rc.def.category,
      quantity: 0,
      designators: [],
      ...(rc.def.datasheetUrl ? { datasheet: rc.def.datasheetUrl } : {}),
    };
    e.quantity++;
    e.designators.push(rc.instance.name);
    map.set(key, e);
  }
  return [...map.values()].sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
}
