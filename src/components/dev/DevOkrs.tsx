"use client";

import { useState } from "react";
import { Lock, Pencil, Plus } from "lucide-react";
import { RichText } from "@/components/RichText";
import type { Meeting, Objective, Requirement, Review } from "@/lib/types";
import type { KrProgress, ProgressMap } from "@/lib/okr";
import { removeObjective, removeRequirement, saveObjective, saveRequirement } from "@/app/[slug]/actions";
import { formatDate } from "@/components/client/format";
import { OkrTable, RowMenu, type Owner } from "@/components/okr/OkrTable";
import { DeleteButton, useAction } from "./DevPanels";

export function DevOkrs({
  slug,
  objectives,
  requirements,
  reviews,
  meetings,
  progress,
  owners,
}: {
  slug: string;
  objectives: Objective[];
  requirements: Requirement[];
  reviews: Review[];
  meetings: Meeting[];
  progress: ProgressMap;
  owners: Record<string, Owner[]>;
}) {
  const [addingObjective, setAddingObjective] = useState(false);
  const [addingKrTo, setAddingKrTo] = useState<string | null>(null);
  const [editingObjective, setEditingObjective] = useState<string | null>(null);
  const [deletingObjective, setDeletingObjective] = useState<string | null>(null);
  const latest = new Map<string, Review>();
  for (const rv of reviews) if (!latest.has(rv.requirement_id)) latest.set(rv.requirement_id, rv);
  const meetingTitle = new Map(meetings.map((m) => [m.id, m.title]));

  return (
    <div>
      <div className="mb-6">
        {addingObjective ? (
          <ObjectiveForm slug={slug} onDone={() => setAddingObjective(false)} />
        ) : (
          <button className="btn-primary" onClick={() => setAddingObjective(true)}>
            <Plus size={15} /> Add objective
          </button>
        )}
      </div>

      {objectives.length === 0 && requirements.length === 0 ? (
        !addingObjective && (
          <div className="panel text-sm leading-relaxed text-ink-2">
            No OKRs yet. Start with an objective (the outcome the client gets), then add key results that prove it&apos;s done. You can also save a
            meeting transcript and ask Claude to draft them.
          </div>
        )
      ) : (
        <OkrTable
          objectives={objectives}
          requirements={requirements}
          progress={progress}
          owners={owners}
          audience="team"
          renderDetails={(kr) => (
            <DevKeyResultDetails
              slug={slug}
              req={kr}
              review={latest.get(kr.id)}
              objectives={objectives}
              progress={progress.kr[kr.id]}
              source={kr.source_meeting_id ? meetingTitle.get(kr.source_meeting_id) : undefined}
            />
          )}
          renderObjectiveMenu={(o) => (
            <RowMenu
              label={`Actions for ${o.title}`}
              items={[
                { label: "Edit objective", onClick: () => setEditingObjective(o.id) },
                { label: o.start_date || o.end_date ? "Change dates" : "Add dates", onClick: () => setEditingObjective(o.id) },
                { label: "Add key result", onClick: () => setAddingKrTo(o.id) },
                { label: "Delete objective", onClick: () => setDeletingObjective(o.id), danger: true },
              ]}
            />
          )}
          renderObjectiveSlot={(o) =>
            editingObjective === o.id ? (
              <div className="mt-4">
                <ObjectiveForm slug={slug} objective={o} onDone={() => setEditingObjective(null)} />
              </div>
            ) : deletingObjective === o.id ? (
              <ConfirmDeleteObjective slug={slug} objective={o} onDone={() => setDeletingObjective(null)} />
            ) : null
          }
          renderObjectiveFooter={(o) =>
            addingKrTo === o.id ? (
              <KeyResultForm slug={slug} objectives={objectives} objectiveId={o.id} onDone={() => setAddingKrTo(null)} />
            ) : (
              <button className="btn-ghost text-sm" onClick={() => setAddingKrTo(o.id)}>
                <Plus size={14} /> Add key result
              </button>
            )
          }
        />
      )}
    </div>
  );
}

function ConfirmDeleteObjective({ slug, objective, onDone }: { slug: string; objective: Objective; onDone: () => void }) {
  const { pending, err, run } = useAction();
  return (
    <div className="mt-3 border-l-2 border-danger pl-3 text-sm">
      <p className="text-ink-2">Delete this objective? Only objectives without key results can be deleted.</p>
      <div className="mt-2 flex gap-2">
        <button className="btn-ghost text-danger" disabled={pending} onClick={() => run(() => removeObjective(slug, objective.id), onDone)}>
          Delete
        </button>
        <button className="btn-ghost" onClick={onDone}>
          Keep
        </button>
      </div>
      {err && <p className="mt-1 text-danger">{err}</p>}
    </div>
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

function DevKeyResultDetails({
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
    return <KeyResultForm slug={slug} req={req} objectives={objectives} objectiveId={req.objective_id} onDone={() => setEditing(false)} />;
  }
  return (
    <div>
      {progress && (
        <p className="mb-2 text-xs text-ink-4">
          {progress.manual
            ? `Score set by hand (${progress.value}%)`
            : progress.total
              ? `${progress.done} of ${progress.total} linked task${progress.total === 1 ? "" : "s"} done`
              : "No linked tasks yet. Link tasks on the Kanban to score this key result."}
        </p>
      )}
      {req.description ? (
        <RichText text={req.description} className="max-w-[68ch] text-[15px] leading-relaxed text-ink-2" />
      ) : (
        <p className="text-sm text-ink-4">No description.</p>
      )}
      {req.tech_notes && (
        <div className="mt-4 border border-line bg-bg/60 px-4 py-3">
          <p className="flex items-center gap-1.5 text-xs font-medium text-ink-3">
            <Lock size={12} aria-hidden="true" /> Tech notes, team only
          </p>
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
    </div>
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
