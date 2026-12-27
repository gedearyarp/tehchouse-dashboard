"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { CalendarDays, Check, ListChecks, Plus, Target, Trash2, X } from "lucide-react";
import { DEPARTMENTS, TASK_COLUMNS, TASK_DOT } from "@/lib/constants";
import { approvalOnMove, awaitingApproval } from "@/lib/approval";
import type { Department, Requirement, Task, TaskStatus, TeamMember } from "@/lib/types";
import { bulkDeleteTasksAction, bulkUpdateTasksAction, moveTask, removeTask, reviewTaskAction, saveTask } from "@/app/[slug]/actions";
import { formatDate } from "@/components/client/format";
import { MemberBadge } from "@/components/MemberBadge";
import { AssigneePicker, AssigneesPicker } from "./AssigneePicker";

type ReqLite = Pick<Requirement, "id" | "title" | "objective_id">;
type ObjectiveLite = { id: string; title: string };

/** Select value for a task's OKR link: "o:<objective id>", "k:<key result id>", or "" for none. */
function linkValue(t: Pick<Task, "requirement_id" | "objective_id">) {
  return t.requirement_id ? `k:${t.requirement_id}` : t.objective_id ? `o:${t.objective_id}` : "";
}
function parseLink(v: string, krs: ReqLite[]): { requirement_id: string | null; objective_id: string | null } {
  if (v.startsWith("k:")) {
    const kr = krs.find((k) => k.id === v.slice(2));
    return { requirement_id: v.slice(2), objective_id: kr?.objective_id ?? null };
  }
  if (v.startsWith("o:")) return { requirement_id: null, objective_id: v.slice(2) };
  return { requirement_id: null, objective_id: null };
}

/** Options grouped by objective: the objective itself, then its key results. */
function OkrOptions({ objectives, requirements }: { objectives: ObjectiveLite[]; requirements: ReqLite[] }) {
  return (
    <>
      {objectives.map((o) => (
        <optgroup key={o.id} label={o.title}>
          <option value={`o:${o.id}`}>{o.title} (whole objective)</option>
          {requirements
            .filter((k) => k.objective_id === o.id)
            .map((k) => (
              <option key={k.id} value={`k:${k.id}`}>
                {k.title}
              </option>
            ))}
        </optgroup>
      ))}
    </>
  );
}

/** Left border in the first assignee's color. */
function cardBorder(t: Task, members: Map<string, { color: string | null }>): React.CSSProperties | undefined {
  const color = t.assignee_ids.map((id) => members.get(id)?.color).find(Boolean);
  return color ? { borderLeft: `3px solid ${color}` } : undefined;
}

function sortTasks(list: Task[]) {
  return [...list].sort((a, b) => a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at));
}

function isOverdue(t: Task) {
  if (!t.due_date || t.status === "done") return false;
  return t.due_date < new Date().toISOString().slice(0, 10);
}

type MemberLite = Pick<TeamMember, "id" | "name" | "role" | "active" | "color">;

export function Kanban({
  slug,
  tasks,
  objectives,
  requirements,
  team,
}: {
  slug: string;
  tasks: Task[];
  objectives: ObjectiveLite[];
  requirements: ReqLite[];
  team: MemberLite[];
}) {
  const [local, setLocal] = useState(tasks);
  /** "" = all, "none" = no OKR, "o:<id>" = an objective and its key results. */
  const [okrFilter, setOkrFilter] = useState("");
  const [deptFilter, setDeptFilter] = useState("");
  const [dragId, setDragId] = useState<string | null>(null);
  const [overCol, setOverCol] = useState<TaskStatus | null>(null);
  const [editing, setEditing] = useState<Task | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [, start] = useTransition();
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);

  useEffect(() => setLocal(tasks), [tasks]);
  // Drop selections for tasks that no longer exist (e.g. deleted elsewhere).
  useEffect(() => setSelected((sel) => sel.filter((id) => tasks.some((t) => t.id === id))), [tasks]);

  const exitSelect = () => {
    setSelecting(false);
    setSelected([]);
  };
  useEffect(() => {
    if (!selecting) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !editing && exitSelect();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selecting, editing]);

  const toggle = (id: string) => setSelected((sel) => (sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]));
  const toggleColumn = (ids: string[]) =>
    setSelected((sel) => (ids.every((id) => sel.includes(id)) ? sel.filter((id) => !ids.includes(id)) : [...sel, ...ids.filter((id) => !sel.includes(id))]));

  const applyBulk = (patch: { status?: TaskStatus; add_assignee_id?: string; clear_assignees?: boolean; due_date?: string | null; link?: { requirement_id: string | null; objective_id: string | null } } | null) => {
    const ids = selected;
    if (!ids.length) return;
    const before = local;
    if (patch === null) {
      setLocal((l) => l.filter((t) => !ids.includes(t.id)));
      setSelected([]);
    } else {
      setLocal((l) => {
        let sort = patch.status ? Math.max(0, ...l.filter((t) => t.status === patch.status).map((t) => t.sort_order)) + 1 : 0;
        const now = new Date().toISOString();
        return l.map((t) => {
          if (!ids.includes(t.id)) return t;
          const next = { ...t };
          if (patch.clear_assignees || patch.add_assignee_id) {
            const ids = patch.clear_assignees ? [] : Array.from(new Set([...t.assignee_ids, patch.add_assignee_id!]));
            next.assignee_ids = ids;
            next.assignee_id = ids[0] ?? null;
            next.assignee = ids.map((id) => memberById.get(id)?.name).filter(Boolean).join(", ") || null;
          }
          if (patch.due_date !== undefined) next.due_date = patch.due_date;
          if (patch.link) {
            next.requirement_id = patch.link.requirement_id;
            next.objective_id = patch.link.objective_id;
          }
          if (patch.status && patch.status !== t.status) {
            next.status = patch.status;
            next.sort_order = sort++;
            next.completed_at = patch.status === "done" ? now : null;
            Object.assign(next, approvalOnMove(t.status, patch.status));
          }
          return next;
        });
      });
    }
    start(async () => {
      const res = patch === null ? await bulkDeleteTasksAction(slug, ids) : await bulkUpdateTasksAction(slug, ids, patch);
      if (!res.ok) {
        setLocal(before);
        setErr(res.error);
      } else setErr(null);
    });
  };

  const reqById = useMemo(() => new Map(requirements.map((r) => [r.id, r])), [requirements]);
  const objById = useMemo(() => new Map(objectives.map((o) => [o.id, o])), [objectives]);
  const matchesFilter = (t: Task) =>
    (!deptFilter || t.department === deptFilter) &&
    (!okrFilter || (okrFilter === "none" ? !t.objective_id && !t.requirement_id : t.objective_id === okrFilter.slice(2)));
  const memberById = useMemo(() => new Map(team.map((m) => [m.id, m])), [team]);
  const byColumn = (status: TaskStatus) => sortTasks(local.filter((t) => t.status === status && matchesFilter(t)));

  const move = (id: string, status: TaskStatus, beforeId: string | null) => {
    const col = byColumn(status).filter((t) => t.id !== id);
    const idx = beforeId ? col.findIndex((t) => t.id === beforeId) : col.length;
    const prev = col[idx - 1]?.sort_order;
    const next = col[idx]?.sort_order;
    const sort =
      prev === undefined && next === undefined ? 1 : prev === undefined ? next! - 1 : next === undefined ? prev + 1 : (prev + next) / 2;
    const before = local;
    setLocal((l) =>
      l.map((t) =>
        t.id === id
          ? { ...t, status, ...approvalOnMove(t.status, status), sort_order: sort, completed_at: status === "done" ? (t.completed_at ?? new Date().toISOString()) : null }
          : t,
      ),
    );
    start(async () => {
      const res = await moveTask(slug, id, status, sort);
      if (!res.ok) {
        setLocal(before);
        setErr(res.error);
      } else setErr(null);
    });
  };

  return (
    <div className={selecting && selected.length ? "pb-24" : ""}>
      {err && <p className="mb-4 text-sm text-danger">{err}</p>}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        {selecting ? (
          <>
            <button className="btn-ghost text-sm" onClick={exitSelect}>
              <X size={15} /> Done selecting
            </button>
            <span className="text-sm text-ink-3">Click cards to select them, or use Select all on a column.</span>
          </>
        ) : (
          <button className="btn-ghost text-sm" onClick={() => setSelecting(true)} disabled={local.length === 0}>
            <ListChecks size={15} /> Select tasks
          </button>
        )}
        <span className="flex-1" />
        {(deptFilter || local.some((t) => t.department)) && (
          <select
            className="input w-auto py-1.5 text-sm"
            aria-label="Show tasks for department"
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
          >
            <option value="">All departments</option>
            {DEPARTMENTS.map((d) => (
              <option key={d.key} value={d.key}>
                {d.label}
              </option>
            ))}
          </select>
        )}
        {objectives.length > 0 && (
          <label className="flex items-center gap-2 text-sm text-ink-3">
            <Target size={14} aria-hidden="true" />
            <span className="sr-only">Show tasks for</span>
            <select className="input w-auto max-w-[280px] py-1.5 text-sm" value={okrFilter} onChange={(e) => setOkrFilter(e.target.value)}>
              <option value="">All tasks</option>
              <option value="none">Not linked to an OKR</option>
              {objectives.map((o) => (
                <option key={o.id} value={`o:${o.id}`}>
                  {o.title}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div className="-mx-5 flex snap-x gap-4 overflow-x-auto px-5 pb-4 sm:mx-0 sm:px-0 xl:grid xl:grid-cols-[repeat(5,minmax(180px,1fr))]">
        {TASK_COLUMNS.map((col) => {
          const items = byColumn(col.key);
          return (
            <section
              key={col.key}
              aria-label={col.label}
              className={`flex w-[82vw] max-w-[360px] shrink-0 snap-start flex-col border bg-surface/70 transition-colors sm:w-[300px] xl:w-auto xl:max-w-none ${
                overCol === col.key ? "border-orange/60" : "border-line"
              }`}
              onDragOver={(e) => {
                e.preventDefault();
                setOverCol(col.key);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) setOverCol(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setOverCol(null);
                const id = e.dataTransfer.getData("text/plain") || dragId;
                if (id) move(id, col.key, null);
                setDragId(null);
              }}
            >
              <header className="flex items-center justify-between border-b border-line px-4 py-3">
                <h2 className="flex items-center gap-2 text-sm font-semibold">
                  <span
                    className={`h-2 w-2 ${TASK_DOT[col.key]}`}
                    aria-hidden="true"
                  />
                  {col.label}
                </h2>
                {selecting && items.length > 0 ? (
                  <button className="text-xs text-ink-3 hover:text-ink" onClick={() => toggleColumn(items.map((t) => t.id))}>
                    {items.every((t) => selected.includes(t.id)) ? "Clear" : "Select all"}
                  </button>
                ) : (
                  <span className="font-mono text-xs text-ink-4">{items.length}</span>
                )}
              </header>
              <ul className="flex min-h-[120px] flex-1 flex-col gap-2 p-3">
                {items.map((t) => {
                  const req = t.requirement_id ? reqById.get(t.requirement_id) : undefined;
                  const obj = t.objective_id ? objById.get(t.objective_id) : req?.objective_id ? objById.get(req.objective_id) : undefined;
                  return (
                    <li
                      key={t.id}
                      draggable={!selecting}
                      onDragStart={(e) => {
                        e.dataTransfer.setData("text/plain", t.id);
                        e.dataTransfer.effectAllowed = "move";
                        setDragId(t.id);
                      }}
                      onDragEnd={() => setDragId(null)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setOverCol(null);
                        const id = e.dataTransfer.getData("text/plain") || dragId;
                        if (id && id !== t.id) move(id, col.key, t.id);
                        setDragId(null);
                      }}
                      className={dragId === t.id ? "opacity-40" : ""}
                    >
                      <button
                        className={`relative w-full border bg-bg/80 p-3 text-left transition-colors ${
                          selecting
                            ? selected.includes(t.id)
                              ? "cursor-pointer border-orange bg-orange/[0.06]"
                              : "cursor-pointer border-line hover:border-line-strong"
                            : "cursor-grab border-line hover:border-line-strong active:cursor-grabbing"
                        }`}
                        style={cardBorder(t, memberById)}
                        onClick={() => (selecting ? toggle(t.id) : setEditing(t))}
                        aria-pressed={selecting ? selected.includes(t.id) : undefined}
                      >
                        {selecting && (
                          <span
                            className={`absolute top-3 right-3 inline-flex h-4 w-4 items-center justify-center border ${
                              selected.includes(t.id) ? "border-orange bg-orange text-bg" : "border-line-strong"
                            }`}
                            aria-hidden="true"
                          >
                            {selected.includes(t.id) && <Check size={12} strokeWidth={3} />}
                          </span>
                        )}
                        <p className={`text-sm leading-snug ${selecting ? "pr-6" : ""} ${t.status === "done" ? "text-ink-3" : "text-ink"}`}>{t.title}</p>
                        {(req || obj) && (
                          <p className="mt-2 flex items-start gap-1.5 text-xs text-ink-3" title={[obj?.title, req?.title].filter(Boolean).join(" / ")}>
                            <Target size={12} className="mt-px shrink-0 text-ink-4" />
                            <span className="line-clamp-2">
                              {req ? (
                                <>
                                  {obj && <span className="text-ink-4">{obj.title} / </span>}
                                  {req.title}
                                </>
                              ) : (
                                obj!.title
                              )}
                            </span>
                          </p>
                        )}
                        {(t.assignee_ids.length > 0 || t.due_date || t.created_by === "client" || t.department || t.approved_at || t.review_note) && (
                          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
                            {t.created_by === "client" && <span className="tag border-orange/50 text-orange">Client</span>}
                            {t.department && <span className="tag border-line-strong text-ink-3">{t.department}</span>}
                            {t.approved_at && <span className="tag border-blue/50 text-blue">Approved</span>}
                            {t.review_note && t.status !== "done" && <span className="tag border-orange/50 text-orange">Changes</span>}
                            {t.due_date && (
                              <span className={`inline-flex items-center gap-1 ${isOverdue(t) ? "text-danger" : "text-ink-3"}`}>
                                <CalendarDays size={12} /> {formatDate(t.due_date)}
                              </span>
                            )}
                            <span className="flex-1" />
                            {t.assignee_ids.length > 0 && (
                              <span className="flex -space-x-1" title={t.assignee ?? undefined}>
                                {t.assignee_ids.map((id) => {
                                  const m = memberById.get(id);
                                  return m ? <MemberBadge key={id} name={m.name} color={m.color} /> : null;
                                })}
                              </span>
                            )}
                          </div>
                        )}
                      </button>
                    </li>
                  );
                })}
                <li className="mt-auto">
                  <QuickAdd slug={slug} status={col.key} objectiveId={okrFilter.startsWith("o:") ? okrFilter.slice(2) : undefined} />
                </li>
              </ul>
            </section>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-ink-4">Drag cards between columns, or open a card to change its status.</p>

      {selecting && selected.length > 0 && (
        <BulkBar
          count={selected.length}
          team={team}
          objectives={objectives}
          requirements={requirements}
          onApply={applyBulk}
          onClear={() => setSelected([])}
        />
      )}

      {editing && (
        <TaskEditor
          task={editing}
          objectives={objectives}
          requirements={requirements}
          team={team}
          onReview={(decision, note) => {
            const { id, updated_at } = editing;
            setEditing(null);
            start(async () => {
              const res = await reviewTaskAction(slug, id, { decision, note, seen_updated_at: updated_at });
              setErr(res.ok ? null : res.error);
            });
          }}
          onClose={() => setEditing(null)}
          onSubmit={(patch) => {
            const before = local;
            const id = editing.id;
            setLocal((l) =>
              patch === null
                ? l.filter((t) => t.id !== id)
                : l.map((t) => {
                    if (t.id !== id) return t;
                    const moved = !!patch.status && patch.status !== t.status;
                    const lastInCol = Math.max(0, ...l.filter((x) => x.status === patch.status).map((x) => x.sort_order));
                    return {
                      ...t,
                      ...patch,
                      ...(moved ? { ...approvalOnMove(t.status, patch.status!), sort_order: lastInCol + 1, completed_at: patch.status === "done" ? new Date().toISOString() : null } : {}),
                    };
                  }),
            );
            setEditing(null);
            start(async () => {
              const res = patch === null ? await removeTask(slug, id) : await saveTask(slug, { id, ...patch });
              if (!res.ok) {
                setLocal(before);
                setErr(res.error);
              } else setErr(null);
            });
          }}
        />
      )}
    </div>
  );
}

function BulkBar({
  count,
  team,
  objectives,
  requirements,
  onApply,
  onClear,
}: {
  count: number;
  team: MemberLite[];
  objectives: ObjectiveLite[];
  requirements: ReqLite[];
  onApply: (patch: { status?: TaskStatus; add_assignee_id?: string; clear_assignees?: boolean; due_date?: string | null; link?: { requirement_id: string | null; objective_id: string | null } } | null) => void;
  onClear: () => void;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  useEffect(() => setConfirmDelete(false), [count]);

  return (
    <div className="no-print fixed inset-x-0 bottom-4 z-40 flex justify-center px-4 md:left-[264px]" role="region" aria-label="Bulk actions">
      <div className="flex max-w-full flex-wrap items-center gap-2 border border-line-strong bg-surface px-3 py-2.5 shadow-2xl shadow-black/50">
        <span className="px-2 text-sm font-medium text-ink">
          {count} selected
        </span>
        <span className="h-5 w-px bg-line" aria-hidden="true" />
        {confirmDelete ? (
          <>
            <span className="px-1 text-sm text-ink-2">
              Delete {count} task{count === 1 ? "" : "s"}? This can&apos;t be undone.
            </span>
            <button className="btn-ghost text-sm text-danger" onClick={() => onApply(null)}>
              <Trash2 size={15} /> Delete
            </button>
            <button className="btn-ghost text-sm" onClick={() => setConfirmDelete(false)}>
              Keep
            </button>
          </>
        ) : (
          <>
            <label className="sr-only" htmlFor="bulk-status">
              Move to
            </label>
            <select
              id="bulk-status"
              className="input w-auto py-1.5 text-sm"
              value=""
              onChange={(e) => e.target.value && onApply({ status: e.target.value as TaskStatus })}
            >
              <option value="">Move to…</option>
              {TASK_COLUMNS.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>
            {objectives.length > 0 && (
              <>
                <label className="sr-only" htmlFor="bulk-okr">
                  Link to OKR
                </label>
                <select
                  id="bulk-okr"
                  className="input w-auto max-w-[200px] py-1.5 text-sm"
                  value=""
                  onChange={(e) => e.target.value && onApply({ link: parseLink(e.target.value === "none" ? "" : e.target.value, requirements) })}
                >
                  <option value="">Link to OKR…</option>
                  <option value="none">Remove OKR link</option>
                  <OkrOptions objectives={objectives} requirements={requirements} />
                </select>
              </>
            )}
            <AssigneePicker
              value={null}
              members={team.filter((m) => m.active)}
              onChange={(id) => onApply(id ? { add_assignee_id: id } : { clear_assignees: true })}
              buttonLabel={<span className="text-ink-2">Add assignee…</span>}
              placement="up"
              className="w-[170px] [&>button]:py-1.5 [&>button]:text-sm"
            />
            <label className="flex items-center gap-2 text-sm text-ink-3">
              <span className="sr-only sm:not-sr-only">Due</span>
              <input
                type="date"
                className="input w-auto py-1.5 text-sm [color-scheme:dark]"
                onChange={(e) => onApply({ due_date: e.target.value || null })}
                aria-label="Set due date"
              />
            </label>
            <button className="btn-ghost text-sm text-ink-2 hover:text-danger" onClick={() => setConfirmDelete(true)}>
              <Trash2 size={15} /> Delete
            </button>
          </>
        )}
        <span className="h-5 w-px bg-line" aria-hidden="true" />
        <button className="btn-ghost text-sm" onClick={onClear} aria-label="Clear selection">
          <X size={15} />
        </button>
      </div>
    </div>
  );
}

function QuickAdd({ slug, status, objectiveId }: { slug: string; status: TaskStatus; objectiveId?: string }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);

  if (!open) {
    return (
      <button className="btn-ghost w-full justify-start text-xs" onClick={() => setOpen(true)}>
        <Plus size={14} /> Add task
      </button>
    );
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!title.trim()) return;
        start(async () => {
          const res = await saveTask(slug, { title, status, objective_id: objectiveId });
          if (res.ok) {
            setTitle("");
            setErr(null);
          } else setErr(res.error);
        });
      }}
    >
      <input
        autoFocus
        className="input"
        placeholder="Task title, then Enter"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
        disabled={pending}
      />
      <div className="mt-2 flex gap-2">
        <button className="btn-primary px-3 py-1.5 text-xs" disabled={pending || !title.trim()}>
          Add
        </button>
        <button type="button" className="btn-ghost text-xs" onClick={() => setOpen(false)}>
          Done
        </button>
      </div>
      {err && <p className="mt-2 text-xs text-danger">{err}</p>}
    </form>
  );
}

function TaskEditor({
  task,
  objectives,
  requirements,
  team,
  onReview,
  onClose,
  onSubmit,
}: {
  task: Task;
  objectives: ObjectiveLite[];
  requirements: ReqLite[];
  team: MemberLite[];
  onReview: (decision: "approve" | "changes", note?: string) => void;
  onClose: () => void;
  /** Applied to the board right away and saved in the background; null deletes the card. */
  onSubmit: (patch: Partial<Task> | null) => void;
}) {
  const [v, setV] = useState({
    title: task.title,
    description: task.description,
    status: task.status,
    assignee_ids: task.assignee_ids,
    due_date: task.due_date ?? "",
    link: linkValue(task),
    department: task.department ?? "",
  });
  const [note, setNote] = useState("");
  /** Approve exactly what is stored: unsaved edits have to be saved first. */
  const dirty = v.title !== task.title || v.description !== task.description || v.status !== task.status;
  const [asking, setAsking] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    titleRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Edit task">
      <button className="absolute inset-0 bg-black/70" onClick={onClose} aria-label="Close" />
      <form
        className="relative flex h-full w-full max-w-[460px] flex-col border-l border-line bg-surface"
        onSubmit={(e) => {
          e.preventDefault();
          const patch = {
            title: v.title.trim(),
            description: v.description,
            status: v.status,
            assignee_ids: v.assignee_ids,
            assignee_id: v.assignee_ids[0] ?? null,
            assignee: v.assignee_ids.map((id) => team.find((m) => m.id === id)?.name).filter(Boolean).join(", ") || null,
            due_date: v.due_date || null,
            ...parseLink(v.link, requirements),
            department: (v.department || null) as Department | null,
          };
          onSubmit(patch);
        }}
      >
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <p className="label-mono">[ Task ]</p>
          <button type="button" className="btn-ghost -mr-2" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-6">
          {task.review_note && (
            <div className="border border-orange/50 p-4 text-sm">
              <p className="font-medium text-ink">Changes requested</p>
              <p className="mt-1 whitespace-pre-wrap text-ink-2">{task.review_note}</p>
            </div>
          )}
          {awaitingApproval(task) && (
            <div className="space-y-3 border border-line-strong p-4">
              <p className="text-sm font-medium text-ink">Waiting for approval</p>
              {task.description && (
                <div className="max-h-[40vh] overflow-y-auto whitespace-pre-wrap break-words bg-bg p-3 text-sm leading-relaxed text-ink-2">{task.description}</div>
              )}
              <p className="text-xs text-ink-3">
                {dirty ? "Save your edits first, then approve." : "Approving doesn't send or post anything. Move the card to Done once that's finished."}
              </p>
              <textarea
                rows={2}
                className="input resize-y"
                aria-label="What needs to change"
                placeholder="What needs to change (only to send it back)"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-primary" disabled={dirty || !!note.trim()} onClick={() => onReview("approve")}>
                  <Check size={15} /> Approve
                </button>
                <button type="button" className="btn-ghost" disabled={dirty || !note.trim()} onClick={() => onReview("changes", note)}>
                  Request changes
                </button>
              </div>
            </div>
          )}
          <label className="block">
            <span className="text-sm font-medium text-ink-2">Title</span>
            <input ref={titleRef} className="input mt-1.5" value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} required />
          </label>
          <div className="grid grid-cols-2 gap-4">
            <label>
              <span className="text-sm font-medium text-ink-2">Status</span>
              <select className="input mt-1.5" value={v.status} onChange={(e) => setV({ ...v, status: e.target.value as TaskStatus })}>
                {TASK_COLUMNS.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="text-sm font-medium text-ink-2">Due date</span>
              <input type="date" className="input mt-1.5 [color-scheme:dark]" value={v.due_date} onChange={(e) => setV({ ...v, due_date: e.target.value })} />
            </label>
          </div>
          <div>
            <span id="task-assignee-label" className="text-sm font-medium text-ink-2">
              Assignees
            </span>
            <AssigneesPicker
              labelId="task-assignee-label"
              value={v.assignee_ids}
              members={team.filter((m) => m.active || task.assignee_ids.includes(m.id))}
              onChange={(ids) => setV({ ...v, assignee_ids: ids })}
            />
            {team.length === 0 && (
              <span className="mt-1.5 block text-xs text-ink-4">
                No team members yet.{" "}
                <Link href="/?tab=team" className="underline underline-offset-2 hover:text-ink">
                  Add them on the home page
                </Link>
                .
              </span>
            )}
            {task.assignee_ids.length === 0 && task.assignee && (
              <span className="mt-1.5 block text-xs text-ink-4">Previously assigned to &quot;{task.assignee}&quot;, who isn&apos;t on the team list.</span>
            )}
          </div>
          <label className="block">
            <span className="text-sm font-medium text-ink-2">OKR</span>
            <span className="ml-2 text-xs text-ink-4">optional</span>
            <select className="input mt-1.5" value={v.link} onChange={(e) => setV({ ...v, link: e.target.value })}>
              <option value="">Not linked</option>
              <OkrOptions objectives={objectives} requirements={requirements} />
            </select>
            <span className="mt-1.5 block text-xs text-ink-4">Done tasks count toward the key result&apos;s progress.</span>
          </label>
          <label className="block">
            <span className="text-sm font-medium text-ink-2">Department</span>
            <span className="ml-2 text-xs text-ink-4">for agent work</span>
            <select className="input mt-1.5" value={v.department} onChange={(e) => setV({ ...v, department: e.target.value as Department | "" })}>
              <option value="">None</option>
              {DEPARTMENTS.map((d) => (
                <option key={d.key} value={d.key}>
                  {d.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-sm font-medium text-ink-2">Notes</span>
            <textarea rows={task.department ? 14 : 6} className="input mt-1.5 resize-y" value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} />
          </label>
          <p className="text-xs text-ink-4">
            Created {formatDate(task.created_at)} by {task.created_by === "client" ? "client change request" : task.created_by === "ai" ? "AI" : "team"}
            {task.approved_at ? ` / approved ${formatDate(task.approved_at)}` : ""}
            {task.completed_at ? ` / done ${formatDate(task.completed_at)}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-2 border-t border-line px-6 py-4">
          <button className="btn-primary" disabled={!v.title.trim()}>
            Save task
          </button>
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <span className="flex-1" />
          {asking ? (
            <span className="inline-flex items-center gap-1 text-xs">
              <span className="text-ink-3">Delete?</span>
              <button type="button" className="btn-ghost text-danger" onClick={() => onSubmit(null)}>
                Yes
              </button>
              <button type="button" className="btn-ghost" onClick={() => setAsking(false)}>
                No
              </button>
            </span>
          ) : (
            <button type="button" className="btn-ghost" onClick={() => setAsking(true)} aria-label="Delete task">
              <Trash2 size={15} />
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
