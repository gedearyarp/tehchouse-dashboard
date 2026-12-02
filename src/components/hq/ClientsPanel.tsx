"use client";

import { useState, useTransition } from "react";
import { Archive, ArchiveRestore, Check, ChevronDown, Copy, ExternalLink, Plus } from "lucide-react";
import type { ClientSummary } from "@/lib/data";
import { archiveClientWorkspace, createClientWorkspace } from "@/app/hq-actions";
import { formatDate } from "@/components/client/format";

function Bar({ value, total, tone }: { value: number; total: number; tone: string }) {
  return (
    <div className="h-[3px] w-full bg-line" aria-hidden="true">
      <div className={`h-full ${tone}`} style={{ width: total ? `${(value / total) * 100}%` : 0 }} />
    </div>
  );
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      className="btn-ghost text-xs"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        } catch {
          window.prompt("Copy this link:", text);
        }
      }}
    >
      {done ? <Check size={13} /> : <Copy size={13} />} {done ? "Copied" : label}
    </button>
  );
}

export function ClientsPanel({ clients, origin }: { clients: ClientSummary[]; origin: string }) {
  const active = clients.filter((c) => !c.workspace.archived);
  const archived = clients.filter((c) => c.workspace.archived);
  const [showArchived, setShowArchived] = useState(false);

  return (
    <div className="space-y-10">
      <CreateClient origin={origin} />

      {active.length === 0 ? (
        <p className="panel text-sm text-ink-3">No active clients yet. Create the first workspace above.</p>
      ) : (
        <ul className="divide-y divide-line border border-line bg-surface/80">
          {active.map((c) => (
            <ClientRow key={c.workspace.id} c={c} origin={origin} />
          ))}
        </ul>
      )}

      {archived.length > 0 && (
        <section>
          <button className="btn-ghost -ml-2.5" onClick={() => setShowArchived(!showArchived)} aria-expanded={showArchived}>
            <ChevronDown size={15} className={`transition-transform ${showArchived ? "rotate-180" : ""}`} />
            Archived ({archived.length})
          </button>
          {showArchived && (
            <ul className="mt-3 divide-y divide-line border border-line bg-surface/50">
              {archived.map((c) => (
                <ClientRow key={c.workspace.id} c={c} origin={origin} />
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

function CreateClient({ origin }: { origin: string }) {
  const [name, setName] = useState("");
  const [created, setCreated] = useState<{ name: string; clientUrl: string; devUrl: string } | null>(null);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);

  return (
    <div>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const res = await createClientWorkspace(name);
            if (res.ok && res.data) {
              setCreated({ name: name.trim(), clientUrl: `${origin}/${res.data.slug}`, devUrl: `${origin}/${res.data.slug}/dev` });
              setName("");
              setErr(null);
            } else if (!res.ok) setErr(res.error);
          });
        }}
      >
        <input
          className="input min-w-0 flex-1 basis-64"
          placeholder="New client name, e.g. PT Contoh Sejahtera"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button className="btn-primary shrink-0" disabled={pending || !name.trim()}>
          <Plus size={15} /> {pending ? "Creating..." : "Create workspace"}
        </button>
      </form>
      {err && <p className="mt-2 text-sm text-danger">{err}</p>}
      {created && (
        <div className="mt-4 border border-blue/40 bg-blue/5 p-4 text-sm">
          <p className="font-medium text-ink">Workspace for {created.name} is ready.</p>
          <div className="mt-3 space-y-2">
            {[
              { label: "Client link", url: created.clientUrl, note: "send this to the client" },
              { label: "Dev link", url: created.devUrl, note: "team only" },
            ].map((l) => (
              <div key={l.label} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="w-20 shrink-0 text-xs text-ink-3">{l.label}</span>
                <a href={l.url} target="_blank" rel="noreferrer" className="min-w-0 truncate font-mono text-xs text-ink underline-offset-2 hover:underline">
                  {l.url}
                </a>
                <CopyButton text={l.url} label="Copy" />
                <span className="text-xs text-ink-4">{l.note}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function ClientRow({ c, origin }: { c: ClientSummary; origin: string }) {
  const { workspace: w, requirements: r, tasks: t } = c;
  const [asking, setAsking] = useState(false);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);

  const archive = (value: boolean) =>
    start(async () => {
      const res = await archiveClientWorkspace(w.id, value);
      if (!res.ok) setErr(res.error);
      setAsking(false);
    });

  return (
    <li className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 flex-1 basis-64">
          <a href={`/${w.slug}/dev`} className="font-heading text-[17px] font-semibold text-ink hover:text-orange">
            {w.client_name}
          </a>
          <p className="mt-1 text-xs text-ink-4">
            Created {formatDate(w.created_at)}
            {w.signoff ? ` / PRD signed off ${formatDate(w.signoff.at)}` : ""}
            {!w.archived && (
              <>
                {" / "}
                {c.thisWeekReport === "published" ? (
                  <span className="text-blue">This week&apos;s report published</span>
                ) : c.thisWeekReport === "draft" ? (
                  <span className="text-orange">This week&apos;s report is still a draft</span>
                ) : (
                  <span>No report this week yet</span>
                )}
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <a href={`/${w.slug}/dev`} className="btn-secondary px-3 py-1.5 text-xs">
            Open
          </a>
          <a href={`/${w.slug}`} target="_blank" rel="noreferrer" className="btn-ghost text-xs" title="Client page">
            <ExternalLink size={13} /> Client
          </a>
          <CopyButton text={`${origin}/${w.slug}`} label="Link" />
          {asking ? (
            <span className="inline-flex items-center gap-1 text-xs">
              <span className="text-ink-3">Archive?</span>
              <button className="btn-ghost text-danger" disabled={pending} onClick={() => archive(true)}>
                Yes
              </button>
              <button className="btn-ghost" onClick={() => setAsking(false)}>
                No
              </button>
            </span>
          ) : w.archived ? (
            <button className="btn-ghost text-xs" disabled={pending} onClick={() => archive(false)}>
              <ArchiveRestore size={13} /> Restore
            </button>
          ) : (
            <button className="btn-ghost" onClick={() => setAsking(true)} aria-label={`Archive ${w.client_name}`} title="Archive">
              <Archive size={14} />
            </button>
          )}
        </div>
      </div>

      <div className="mt-5 grid gap-6 sm:grid-cols-2">
        <div>
          <div className="flex items-baseline justify-between text-xs">
            <span className="text-ink-3">Requirements confirmed</span>
            <span className="font-mono text-ink-2">
              {r.confirmed}/{r.total}
            </span>
          </div>
          <div className="mt-2">
            <Bar value={r.confirmed} total={r.total} tone="bg-blue" />
          </div>
          <p className={`mt-2 text-xs ${r.revisi ? "text-orange" : "text-ink-4"}`}>
            {r.total === 0
              ? "None yet"
              : [r.draft && `${r.draft} awaiting client`, r.revisi && `${r.revisi} change request${r.revisi > 1 ? "s" : ""}`].filter(Boolean).join(" / ") ||
                "All confirmed"}
          </p>
        </div>
        <div>
          <div className="flex items-baseline justify-between text-xs">
            <span className="text-ink-3">Tasks done</span>
            <span className="font-mono text-ink-2">
              {t.done}/{t.total}
            </span>
          </div>
          <div className="mt-2">
            <Bar value={t.done} total={t.total} tone="bg-orange" />
          </div>
          <p className={`mt-2 text-xs ${t.overdue ? "text-danger" : "text-ink-4"}`}>
            {t.total === 0 ? "None yet" : t.overdue ? `${t.overdue} overdue` : "Nothing overdue"}
          </p>
        </div>
      </div>
      {err && <p className="mt-3 text-sm text-danger">{err}</p>}
    </li>
  );
}
