import type { Requirement } from "@/lib/types";

export function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function groupByModule<T extends Pick<Requirement, "module">>(reqs: T[]): [string, T[]][] {
  const map = new Map<string, T[]>();
  for (const r of reqs) {
    const list = map.get(r.module) ?? [];
    list.push(r);
    map.set(r.module, list);
  }
  return Array.from(map.entries());
}

export function moduleAnchor(module: string) {
  return `module-${module.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
}
