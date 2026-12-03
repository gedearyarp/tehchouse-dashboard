"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { CalendarDays, Link2, Plus, Trash2, X } from "lucide-react";
import { TASK_COLUMNS } from "@/lib/constants";
import type { Requirement, Task, TaskStatus, TeamMember } from "@/lib/types";
import { moveTask, removeTask, saveTask } from "@/app/[slug]/actions";
import { formatDate } from "@/components/client/format";
import { MemberBadge } from "@/components/MemberBadge";

type ReqLite = Pick<Requirement, "id" | "title" | "module">;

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
  requirements,
  team,
}: {
  slug: string;
  tasks: Task[];
  requirements: ReqLite[];
  team: MemberLite[];
}) {
  const [local, setLocal] = useState(tasks);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overCol, setOverCol] = useState<TaskStatus | null>(null);
  const [editing, setEditing] = useState<Task | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [, start] = useTransition();

  useEffect(() => setLocal(tasks), [tasks]);

  const reqById = useMemo(() => new Map(requirements.map((r) => [r.id, r])), [requirements]);
  const memberById = useMemo(() => new Map(team.map((m) => [m.id, m])), [team]);
  const byColumn = (status: TaskStatus) => sortTasks(local.filter((t) => t.status === status));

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
          ? { ...t, status, sort_order: sort, completed_at: status === "done" ? (t.completed_at ?? new Date().toISOString()) : null }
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
    <div>
      {err && <p className="mb-4 text-sm text-danger">{err}</p>}
      <div className="-mx-5 flex snap-x gap-4 overflow-x-auto px-5 pb-4 sm:mx-0 sm:px-0 xl:grid xl:grid-cols-4 xl:overflow-visible">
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
                    className={`h-2 w-2 ${col.key === "done" ? "bg-blue" : col.key === "in_progress" ? "bg-orange" : col.key === "todo" ? "bg-ink-2" : "bg-ink-4"}`}
                    aria-hidden="true"
                  />
                  {col.label}
                </h2>
                <span className="font-mono text-xs text-ink-4">{items.length}</span>
              </header>
              <ul className="flex min-h-[120px] flex-1 flex-col gap-2 p-3">
                {items.map((t) => {
                  const req = t.requirement_id ? reqById.get(t.requirement_id) : undefined;
                  return (
                    <li
                      key={t.id}
                      draggable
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
                        className="w-full cursor-grab border border-line bg-bg/80 p-3 text-left transition-colors hover:border-line-strong active:cursor-grabbing"
                        style={t.assignee_id && memberById.get(t.assignee_id)?.color ? { borderLeft: `3px solid ${memberById.get(t.assignee_id)!.color}` } : undefined}
                        onClick={() => setEditing(t)}
                      >
                        <p className={`text-sm leading-snug ${t.status === "done" ? "text-ink-3" : "text-ink"}`}>{t.title}</p>
                        {req && (
                          <p className="mt-2 flex items-center gap-1.5 truncate text-xs text-ink-3">
                            <Link2 size={12} className="shrink-0 text-ink-4" />
                            <span className="truncate">
                              {req.module} / {req.title}
                            </span>
                          </p>
                        )}
                        {(t.assignee || t.due_date || t.created_by === "client") && (
                          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
                            {t.created_by === "client" && <span className="tag border-orange/50 text-orange">Client</span>}
                            {t.due_date && (
                              <span className={`inline-flex items-center gap-1 ${isOverdue(t) ? "text-danger" : "text-ink-3"}`}>
                                <CalendarDays size={12} /> {formatDate(t.due_date)}
                              </span>
                            )}
                            <span className="flex-1" />
                            {t.assignee && <MemberBadge name={t.assignee} color={t.assignee_id ? memberById.get(t.assignee_id)?.color : null} />}
                          </div>
                        )}
                      </button>
                    </li>
                  );
                })}
                <li className="mt-auto">
                  <QuickAdd slug={slug} status={col.key} />
                </li>
              </ul>
            </section>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-ink-4">Drag cards between columns, or open a card to change its status.</p>

      {editing && (
        <TaskEditor
          task={editing}
          requirements={requirements}
          team={team}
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
                      ...(moved ? { sort_order: lastInCol + 1, completed_at: patch.status === "done" ? new Date().toISOString() : null } : {}),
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

function QuickAdd({ slug, status }: { slug: string; status: TaskStatus }) {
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
          const res = await saveTask(slug, { title, status });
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
  requirements,
  team,
  onClose,
  onSubmit,
}: {
  task: Task;
  requirements: ReqLite[];
  team: MemberLite[];
  onClose: () => void;
  /** Applied to the board right away and saved in the background; null deletes the card. */
  onSubmit: (patch: Partial<Task> | null) => void;
}) {
  const [v, setV] = useState({
    title: task.title,
    description: task.description,
    status: task.status,
    assignee_id: task.assignee_id ?? "",
    due_date: task.due_date ?? "",
    requirement_id: task.requirement_id ?? "",
  });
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
            assignee_id: v.assignee_id || null,
            assignee: team.find((m) => m.id === v.assignee_id)?.name ?? null,
            due_date: v.due_date || null,
            requirement_id: v.requirement_id || null,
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
          <label className="block">
            <span className="text-sm font-medium text-ink-2">Assignee</span>
            <select className="input mt-1.5" value={v.assignee_id} onChange={(e) => setV({ ...v, assignee_id: e.target.value })}>
              <option value="">Unassigned</option>
              {team
                .filter((m) => m.active || m.id === task.assignee_id)
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                    {m.role ? ` (${m.role})` : ""}
                    {m.active ? "" : " (inactive)"}
                  </option>
                ))}
            </select>
            {team.length === 0 && (
              <span className="mt-1.5 block text-xs text-ink-4">
                No team members yet.{" "}
                <Link href="/?tab=team" className="underline underline-offset-2 hover:text-ink">
                  Add them on the home page
                </Link>
                .
              </span>
            )}
            {!task.assignee_id && task.assignee && (
              <span className="mt-1.5 block text-xs text-ink-4">Previously assigned to &quot;{task.assignee}&quot;, who isn&apos;t on the team list.</span>
            )}
          </label>
          <label className="block">
            <span className="text-sm font-medium text-ink-2">Linked requirement</span>
            <select className="input mt-1.5" value={v.requirement_id} onChange={(e) => setV({ ...v, requirement_id: e.target.value })}>
              <option value="">None</option>
              {requirements.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.module} / {r.title}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-sm font-medium text-ink-2">Notes</span>
            <textarea rows={6} className="input mt-1.5 resize-y" value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} />
          </label>
          <p className="text-xs text-ink-4">
            Created {formatDate(task.created_at)} by {task.created_by === "client" ? "client change request" : task.created_by === "ai" ? "AI" : "team"}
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
