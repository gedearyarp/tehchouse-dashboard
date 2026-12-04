import type { Objective, Requirement } from "./types";

type TaskLite = { status: string; requirement_id: string | null; objective_id: string | null };

export interface KrProgress {
  /** 0 to 100, or null when nothing is linked and there's no manual value. */
  value: number | null;
  done: number;
  total: number;
  manual: boolean;
}

export interface ObjectiveProgress {
  /** Average of its key results (a key result with no progress counts as 0). */
  value: number | null;
  krs: number;
  /** Tasks linked straight to the objective, not to a key result. */
  directDone: number;
  directTotal: number;
}

export function krProgress(kr: Pick<Requirement, "id" | "progress_override">, tasks: TaskLite[]): KrProgress {
  const linked = tasks.filter((t) => t.requirement_id === kr.id);
  const done = linked.filter((t) => t.status === "done").length;
  if (kr.progress_override !== null && kr.progress_override !== undefined) {
    return { value: kr.progress_override, done, total: linked.length, manual: true };
  }
  return { value: linked.length ? Math.round((done / linked.length) * 100) : null, done, total: linked.length, manual: false };
}

export function objectiveProgress(
  objective: Pick<Objective, "id">,
  krs: Pick<Requirement, "id" | "objective_id" | "progress_override">[],
  tasks: TaskLite[],
): ObjectiveProgress {
  const mine = krs.filter((k) => k.objective_id === objective.id);
  const direct = tasks.filter((t) => t.objective_id === objective.id && !t.requirement_id);
  const directDone = direct.filter((t) => t.status === "done").length;
  let value: number | null = null;
  if (mine.length) {
    const values = mine.map((k) => krProgress(k, tasks).value);
    value = values.some((v) => v !== null) ? Math.round(values.reduce<number>((a, v) => a + (v ?? 0), 0) / mine.length) : null;
  } else if (direct.length) {
    value = Math.round((directDone / direct.length) * 100);
  }
  return { value, krs: mine.length, directDone, directTotal: direct.length };
}

/** Progress for every objective and key result, keyed by id. Safe to send to the client page. */
export function progressMap(objectives: Pick<Objective, "id">[], krs: Requirement[], tasks: TaskLite[]) {
  const kr: Record<string, KrProgress> = {};
  for (const k of krs) kr[k.id] = krProgress(k, tasks);
  const objective: Record<string, ObjectiveProgress> = {};
  for (const o of objectives) objective[o.id] = objectiveProgress(o, krs, tasks);
  return { kr, objective };
}

export type ProgressMap = ReturnType<typeof progressMap>;
