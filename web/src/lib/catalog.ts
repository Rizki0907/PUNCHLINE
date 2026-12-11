import fightersCatalogRaw from "@/data/fighters_catalog.json";
import type { FighterRecord, FightersCatalog } from "./types";

const catalog = fightersCatalogRaw as unknown as FightersCatalog;

const fighterByU = new Map<number, FighterRecord>();
const fighterById = new Map<string, FighterRecord>();
for (const f of catalog.fighters) {
  fighterByU.set(f.u, f);
  fighterById.set(f.id, f);
}

export function getCatalog(): FightersCatalog {
  return catalog;
}

export function getFighterByU(u: number): FighterRecord | undefined {
  return fighterByU.get(u);
}

export function getFighterById(id: string): FighterRecord | undefined {
  return fighterById.get(id);
}
