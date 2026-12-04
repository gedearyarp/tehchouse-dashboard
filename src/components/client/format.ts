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

/** "3 Dec to 20 Dec 2026", "3 Dec 2026 onwards", "Until 20 Dec 2026", or null when neither is set. */
export function formatRange(start: string | null, end: string | null): string | null {
  if (start && end) {
    const sameYear = start.slice(0, 4) === end.slice(0, 4);
    const s = new Date(start).toLocaleDateString("en-GB", sameYear ? { day: "numeric", month: "short" } : { day: "numeric", month: "short", year: "numeric" });
    return `${s} to ${formatDate(end)}`;
  }
  if (start) return `From ${formatDate(start)}`;
  if (end) return `Until ${formatDate(end)}`;
  return null;
}

/** Key results grouped under their objectives, in objective order. Key results without one go last. */
export function groupByObjective<
  O extends { id: string; title: string },
  K extends { objective_id: string | null; module: string },
>(objectives: O[], krs: K[]): { objective: O | null; title: string; items: K[] }[] {
  const groups: { objective: O | null; title: string; items: K[] }[] = objectives.map((o) => ({
    objective: o,
    title: o.title,
    items: krs.filter((k) => k.objective_id === o.id),
  }));
  const loose = krs.filter((k) => !k.objective_id || !objectives.some((o) => o.id === k.objective_id));
  if (loose.length) groups.push({ objective: null, title: "Other key results", items: loose });
  return groups;
}
