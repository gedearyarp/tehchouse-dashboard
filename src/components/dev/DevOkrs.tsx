"use client";

import { useState } from "react";
import { CalendarDays, Pencil, Plus } from "lucide-react";
import { STATUS_CLASS, STATUS_LABEL } from "@/lib/constants";
import { RichText } from "@/components/RichText";
import type { Meeting, Objective, Requirement, Review } from "@/lib/types";
import type { KrProgress, ProgressMap } from "@/lib/okr";
import { removeObjective, removeRequirement, saveObjective, saveRequirement } from "@/app/[slug]/actions";
import { formatDate, formatRange, groupByObjective, moduleAnchor } from "@/components/client/format";
import { ModuleLayout } from "@/components/client/ModuleNav";
import { ProgressBar } from "@/components/client/Progress";
import { DeleteButton, useAction } from "./DevPanels";

export function DevOkrs({
  slug,
  objectives,
  requirements,
  reviews,
  meetings,
  progress,
}: {
  slug: string;
  objectives: Objective[];
  requirements: Requirement[];
  reviews: Review[];
  meetings: Meeting[];
  progress: ProgressMap;
}) {
  const [addingObjective, setAddingObjective] = useState(false);
  const [addingKrTo, setAddingKrTo] = useState<string | null>(null);
  const latest = new Map<string, Review>();
  for (const rv of reviews) if (!latest.has(rv.requirement_id)) latest.set(rv.requirement_id, rv);
  const meetingTitle = new Map(meetings.map((m) => [m.id, m.title]));
  const groups = groupByObjective(objectives, requirements);

  return (
    <ModuleLayout
      modules={groups.map((g) => ({
        module: g.title,
        total: g.items.length,
        confirmed: g.items.filter((r) => r.status === "confirmed").length,
        changes: g.items.filter((r) => r.status === "revisi").length,
      }))}
      top={
        <div className="mb-8">
          {addingObjective ? (
            <ObjectiveForm slug={slug} onDone={() => setAddingObjective(false)} />
          ) : (
            <button className="btn-primary" onClick={() => setAddingObjective(true)}>
              <Plus size={15} /> Add objective
            </button>
          )}
        </div>
      }
    >
      {groups.length === 0 && !addingObjective && (
        <div className="panel text-sm leading-relaxed text-ink-2">
          No OKRs yet. Start with an objective (the outcome you&apos;re after), then add the key results that show it&apos;s done.
          You can also save a meeting transcript and ask Claude to draft them.
        </div>
      )}

      <div className="space-y-14">
        {groups.map((g) => (
          <section key={g.objective?.id ?? "loose"} id={moduleAnchor(g.title)} className="scroll-mt-20">
            {g.objective ? (
              <ObjectiveHeader slug={slug} objective={g.objective} progress={progress.objective[g.objective.id]?.value ?? null} krCount={g.items.length} />
            ) : (
              <h2 className="mb-4 font-heading text-xl font-semibold">{g.title}</h2>
            )}

            {g.items.length > 0 && (
              <div className="divide-y divide-line border border-line bg-surface/80">
                {g.items.map((r) => (
                  <DevKeyResult
                    key={r.id}
                    slug={slug}
                    req={r}
                    review={latest.get(r.id)}
                    objectives={objectives}
                    progress={progress.kr[r.id]}
                    source={r.source_meeting_id ? meetingTitle.get(r.source_meeting_id) : undefined}
                  />
                ))}
              </div>
            )}

            {g.objective &&
              (addingKrTo === g.objective.id ? (
                <div className="mt-3">
                  <KeyResultForm slug={slug} objectives={objectives} objectiveId={g.objective.id} onDone={() => setAddingKrTo(null)} />
                </div>
              ) : (
                <button className="btn-ghost mt-3 text-sm" onClick={() => setAddingKrTo(g.objective!.id)}>
                  <Plus size={14} /> Add key result
                </button>
              ))}
          </section>
        ))}
      </div>
    </ModuleLayout>
  );
}

function ObjectiveHeader({ slug, objective, progress, krCount }: { slug: string; objective: Objective; progress: number | null; krCount: number }) {
  const [editing, setEditing] = useState(false);
  const { pending, err, run } = useAction();
  const range = formatRange(objective.start_date, objective.end_date);

  if (editing) {
    return (
      <div className="mb-4">
        <ObjectiveForm slug={slug} objective={objective} onDone={() => setEditing(false)} />
      </div>
    );
  }
  return (
    <header className="mb-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-3">
        <span>Objective</span>
        <span className={`inline-flex items-center gap-1 ${range ? "text-ink-2" : "text-ink-4"}`}>
          <CalendarDays size={12} /> {range ?? "No dates yet"}
        </span>
        <span className="flex-1" />
        <button className="btn-ghost text-xs" onClick={() => setEditing(true)}>
          <Pencil size={13} /> Edit
        </button>
        <DeleteButton disabled={pending} onConfirm={() => run(() => removeObjective(slug, objective.id))} />
      </div>
      <h2 className="mt-1 flex items-baseline gap-3 font-heading text-xl font-semibold">
        <span className="font-mono text-sm font-normal text-orange">{"//"}</span>
        {objective.title}
      </h2>
      {objective.description && <RichText text={objective.description} className="mt-2 max-w-[68ch] text-[15px] leading-relaxed text-ink-2" />}
      {krCount > 0 && <ProgressBar value={progress} size="md" label={`Progress of ${objective.title}`} className="mt-3 max-w-[420px]" />}
      {err && <p className="mt-2 text-sm text-danger">{err}</p>}
    </header>
  );
}

function ObjectiveForm({ slug, objective, onDone }: { slug: string; objective?: Objective; onDone: () => void }) {
  const [v, setV] = useState({
    title: objective?.title ?? "",
    description: objective?.description ?? "",
    start_date: objective?.start_date ?? "",
    end_date: objective?.end_date ?? "",
  });
  const { pending, err, run } = useAction();
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    run(
      () =>
        saveObjective(slug, {
          id: objective?.id,
          title: v.title,
          description: v.description,
          start_date: v.start_date || null,
          end_date: v.end_date || null,
        }),
      onDone,
    );
  };
  return (
    <form onSubmit={submit} className="border border-line-strong bg-surface p-5 sm:p-6">
      <p className="label-mono">{objective ? "[ Edit objective ]" : "[ New objective ]"}</p>
      <label className="mt-4 block">
        <span className="text-sm font-medium text-ink-2">Objective</span>
        <input
          className="input mt-1.5"
          value={v.title}
          onChange={(e) => setV({ ...v, title: e.target.value })}
          placeholder="e.g. Guests can book and pay without leaving the website"
          required
          autoFocus
        />
      </label>
      <label className="mt-4 block">
        <span className="text-sm font-medium text-ink-2">Description</span>
        <span className="ml-2 text-xs text-ink-4">visible to client, optional</span>
        <textarea rows={2} className="input mt-1.5 resize-y" value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} />
      </label>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label>
          <span className="text-sm font-medium text-ink-2">Start</span>
          <input type="date" className="input mt-1.5 [color-scheme:dark]" value={v.start_date} onChange={(e) => setV({ ...v, start_date: e.target.value })} />
        </label>
        <label>
          <span className="text-sm font-medium text-ink-2">End</span>
          <input
            type="date"
            className="input mt-1.5 [color-scheme:dark]"
            value={v.end_date}
            min={v.start_date || undefined}
            onChange={(e) => setV({ ...v, end_date: e.target.value })}
          />
        </label>
      </div>
      <p className="mt-2 text-xs text-ink-4">Dates place this objective on the Timeline.</p>
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <button className="btn-primary" disabled={pending}>
          {pending ? "Saving..." : objective ? "Save objective" : "Add objective"}
        </button>
        <button type="button" className="btn-ghost" onClick={onDone}>
          Cancel
        </button>
      </div>
      {err && <p className="mt-3 text-sm text-danger">{err}</p>}
    </form>
  );
}

function DevKeyResult({
  slug,
  req,
  review,
  objectives,
  progress,
  source,
}: {
  slug: string;
  req: Requirement;
  review?: Review;
  objectives: Objective[];
  progress?: KrProgress;
  source?: string;
}) {
  const [editing, setEditing] = useState(false);
  const { pending, err, run } = useAction();
  if (editing) {
    return (
      <div className="p-4 sm:p-5">
        <KeyResultForm slug={slug} req={req} objectives={objectives} objectiveId={req.objective_id} onDone={() => setEditing(false)} />
      </div>
    );
  }
  return (
    <article className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <h3 className="min-w-0 flex-1 text-[16px] leading-snug font-semibold">{req.title}</h3>
        <span className={`tag shrink-0 ${STATUS_CLASS[req.status]}`}>{STATUS_LABEL[req.status]}</span>
      </div>
      {progress && (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
          <ProgressBar value={progress.value} label={`Progress of ${req.title}`} className="w-full max-w-[320px]" />
          <span className="text-xs text-ink-4">
            {progress.manual
              ? "Set by hand"
              : progress.total
                ? `${progress.done} of ${progress.total} linked task${progress.total === 1 ? "" : "s"} done`
                : "No linked tasks yet"}
          </span>
        </div>
      )}
      {req.description && <RichText text={req.description} className="mt-3 max-w-[68ch] text-[15px] leading-relaxed text-ink-2" />}
      {req.tech_notes && (
        <div className="mt-4 border-l-2 border-blue/60 bg-bg/60 px-4 py-3">
          <p className="label-mono text-blue">Tech notes</p>
          <p className="mt-1.5 font-mono text-xs leading-relaxed whitespace-pre-wrap text-ink-2">{req.tech_notes}</p>
        </div>
      )}
      {review?.action === "revisi" && review.comment && (
        <div className="mt-4 border-l-2 border-orange pl-3">
          <p className="text-sm whitespace-pre-wrap text-ink">{review.comment}</p>
          <p className="mt-1 text-xs text-ink-4">
            Change request from {review.reviewer_name}, {formatDate(review.created_at)}
          </p>
        </div>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-ink-4">
        <span>
          Updated by {req.updated_by === "ai" ? "AI" : "team"}, {formatDate(req.updated_at)}
          {source ? ` / from meeting "${source}"` : ""}
        </span>
        <span className="flex-1" />
        <button className="btn-ghost text-xs" onClick={() => setEditing(true)}>
          <Pencil size={13} /> Edit
        </button>
        <DeleteButton disabled={pending} onConfirm={() => run(() => removeRequirement(slug, req.id))} />
      </div>
      {err && <p className="mt-2 text-sm text-danger">{err}</p>}
    </article>
  );
}

function KeyResultForm({
  slug,
  req,
  objectives,
  objectiveId,
  onDone,
}: {
  slug: string;
  req?: Requirement;
  objectives: Objective[];
  objectiveId: string | null;
  onDone: () => void;
}) {
  const [v, setV] = useState({
    objective_id: objectiveId ?? objectives[0]?.id ?? "",
    title: req?.title ?? "",
    description: req?.description ?? "",
    tech_notes: req?.tech_notes ?? "",
    manual: req?.progress_override !== null && req?.progress_override !== undefined,
    progress: String(req?.progress_override ?? 0),
  });
  const { pending, err, run } = useAction();
  const clientFacingChanged = !!req && (v.title !== req.title || v.description !== req.description);
  const resetsStatus = clientFacingChanged && req!.status !== "draft";

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const override = v.manual ? Math.max(0, Math.min(100, Number(v.progress) || 0)) : null;
    let input: Parameters<typeof saveRequirement>[1];
    if (req) {
      // Only send what changed, so internal edits don't send it back to the client for review.
      input = { id: req.id };
      if (v.title !== req.title) input.title = v.title;
      if (v.description !== req.description) input.description = v.description;
      if (v.tech_notes !== req.tech_notes) input.tech_notes = v.tech_notes;
      if (v.objective_id !== (req.objective_id ?? "")) input.objective_id = v.objective_id;
      if (override !== req.progress_override) input.progress_override = override;
      if (Object.keys(input).length === 1) return onDone();
    } else {
      input = {
        objective_id: v.objective_id,
        title: v.title,
        description: v.description,
        tech_notes: v.tech_notes,
        progress_override: override,
      };
    }
    run(() => saveRequirement(slug, input), onDone);
  };

  return (
    <form onSubmit={submit} className="border border-line-strong bg-surface p-5 sm:p-6">
      <p className="label-mono">{req ? "[ Edit key result ]" : "[ New key result ]"}</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <label>
          <span className="text-sm font-medium text-ink-2">Objective</span>
          <select className="input mt-1.5" value={v.objective_id} onChange={(e) => setV({ ...v, objective_id: e.target.value })} required>
            {objectives.map((o) => (
              <option key={o.id} value={o.id}>
                {o.title}
              </option>
            ))}
          </select>
        </label>
        <label className="sm:col-span-2">
          <span className="text-sm font-medium text-ink-2">Key result</span>
          <input
            className="input mt-1.5"
            value={v.title}
            onChange={(e) => setV({ ...v, title: e.target.value })}
            placeholder="e.g. A real booking goes through payment in production"
            required
            autoFocus={!req}
          />
        </label>
      </div>
      <label className="mt-4 block">
        <span className="text-sm font-medium text-ink-2">Description</span>
        <span className="ml-2 text-xs text-ink-4">visible to client</span>
        <textarea rows={4} className="input mt-1.5 resize-y" value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} />
      </label>
      <label className="mt-4 block">
        <span className="text-sm font-medium text-ink-2">Tech notes</span>
        <span className="ml-2 text-xs text-ink-4">internal only</span>
        <textarea rows={3} className="input mt-1.5 resize-y font-mono text-xs" value={v.tech_notes} onChange={(e) => setV({ ...v, tech_notes: e.target.value })} />
      </label>
      <fieldset className="mt-4">
        <legend className="text-sm font-medium text-ink-2">Progress</legend>
        <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          <label className="inline-flex items-center gap-2">
            <input type="radio" name="progress-mode" checked={!v.manual} onChange={() => setV({ ...v, manual: false })} className="accent-[var(--color-orange)]" />
            From linked tasks
          </label>
          <label className="inline-flex items-center gap-2">
            <input type="radio" name="progress-mode" checked={v.manual} onChange={() => setV({ ...v, manual: true })} className="accent-[var(--color-orange)]" />
            Set by hand
          </label>
          {v.manual && (
            <label className="inline-flex items-center gap-2">
              <input
                type="number"
                min={0}
                max={100}
                step={5}
                className="input w-24 py-1.5"
                value={v.progress}
                onChange={(e) => setV({ ...v, progress: e.target.value })}
                aria-label="Progress percent"
              />
              <span className="text-ink-3">%</span>
            </label>
          )}
        </div>
      </fieldset>
      {resetsStatus && (
        <p className="mt-4 border-l-2 border-orange pl-3 text-xs text-ink-2">
          Changing the title or description sets this back to Needs review, so the client will need to approve it again.
        </p>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <button className="btn-primary" disabled={pending || !v.objective_id}>
          {pending ? "Saving..." : req ? "Save changes" : "Add key result"}
        </button>
        <button type="button" className="btn-ghost" onClick={onDone}>
          Cancel
        </button>
      </div>
      {err && <p className="mt-3 text-sm text-danger">{err}</p>}
    </form>
  );
}
