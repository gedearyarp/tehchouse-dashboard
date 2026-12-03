"use client";

import { useState, useTransition } from "react";
import { ChevronDown, Lock, Pencil, Trash2, UserPlus } from "lucide-react";
import type { TeamMember } from "@/lib/types";
import { removeTeamMember, saveTeamMember } from "@/app/hq-actions";
import { MemberBadge } from "@/components/MemberBadge";
import { MEMBER_COLORS } from "@/lib/colors";

type Form = { name: string; role: string; email: string; phone: string; nik: string; address: string; bank_account: string; color: string };
const empty: Form = { name: "", role: "", email: "", phone: "", nik: "", address: "", bank_account: "", color: "" };

function toForm(m: TeamMember): Form {
  return {
    name: m.name,
    role: m.role ?? "",
    email: m.email ?? "",
    phone: m.phone ?? "",
    nik: m.nik ?? "",
    address: m.address ?? "",
    bank_account: m.bank_account ?? "",
    color: m.color ?? "",
  };
}

function Fields({ v, setV, autoFocus }: { v: Form; setV: (f: Form) => void; autoFocus?: boolean }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <label>
        <span className="text-xs text-ink-3">Name</span>
        <input autoFocus={autoFocus} className="input mt-1" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} required />
      </label>
      <label>
        <span className="text-xs text-ink-3">Role</span>
        <input className="input mt-1" placeholder="e.g. Backend engineer" value={v.role} onChange={(e) => setV({ ...v, role: e.target.value })} />
      </label>
      <label>
        <span className="text-xs text-ink-3">Email</span>
        <input type="email" className="input mt-1" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} />
      </label>
      <label>
        <span className="text-xs text-ink-3">WhatsApp</span>
        <input className="input mt-1" placeholder="+62 8xx" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} />
      </label>
      <fieldset className="sm:col-span-2 lg:col-span-4">
        <legend className="text-xs text-ink-3">Color on the Kanban</legend>
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          {MEMBER_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setV({ ...v, color: c })}
              aria-label={`Color ${c}`}
              aria-pressed={v.color.toUpperCase() === c.toUpperCase()}
              className={`h-7 w-7 border transition-transform ${v.color.toUpperCase() === c.toUpperCase() ? "scale-110 border-ink" : "border-transparent hover:scale-105"}`}
              style={{ backgroundColor: c }}
            />
          ))}
          <span className="ml-1 text-xs text-ink-4">{v.color ? "" : "Picked automatically if left empty"}</span>
        </div>
      </fieldset>
      <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-ink-3 sm:col-span-2 lg:col-span-4">
        <Lock size={12} /> Private details
      </p>
      <label>
        <span className="text-xs text-ink-3">NIK</span>
        <input inputMode="numeric" className="input mt-1 font-mono" value={v.nik} onChange={(e) => setV({ ...v, nik: e.target.value })} />
      </label>
      <label>
        <span className="text-xs text-ink-3">Bank account</span>
        <input className="input mt-1" placeholder="e.g. BCA 1234567890 a/n Name" value={v.bank_account} onChange={(e) => setV({ ...v, bank_account: e.target.value })} />
      </label>
      <label className="sm:col-span-2">
        <span className="text-xs text-ink-3">Address</span>
        <textarea rows={2} className="input mt-1 resize-y" value={v.address} onChange={(e) => setV({ ...v, address: e.target.value })} />
      </label>
    </div>
  );
}

export function TeamPanel({ team, openCounts }: { team: TeamMember[]; openCounts: Record<string, number> }) {
  const [v, setV] = useState<Form>(empty);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const active = team.filter((m) => m.active);
  const inactive = team.filter((m) => !m.active);

  return (
    <div className="space-y-10">
      <form
        className="border border-line-strong bg-surface p-5 sm:p-6"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const res = await saveTeamMember(v);
            if (res.ok) {
              setV(empty);
              setErr(null);
            } else setErr(res.error);
          });
        }}
      >
        <p className="label-mono">[ Add team member ]</p>
        <div className="mt-4">
          <Fields v={v} setV={setV} />
        </div>
        <div className="mt-4 flex items-center gap-3">
          <button className="btn-primary" disabled={pending || !v.name.trim()}>
            <UserPlus size={15} /> {pending ? "Adding..." : "Add member"}
          </button>
          {err && <span className="text-sm text-danger">{err}</span>}
        </div>
      </form>

      <section>
        <h2 className="mb-4 font-heading text-xl font-semibold">Active</h2>
        {active.length === 0 ? (
          <p className="panel text-sm text-ink-3">No team members yet. Everyone you add here shows up in the Kanban assignee list.</p>
        ) : (
          <ul className="divide-y divide-line border border-line bg-surface/80">
            {active.map((m) => (
              <MemberRow key={m.id} m={m} open={openCounts[m.id] ?? 0} />
            ))}
          </ul>
        )}
      </section>

      {inactive.length > 0 && (
        <section>
          <h2 className="mb-1 font-heading text-xl font-semibold">Inactive</h2>
          <p className="mb-4 text-sm text-ink-3">Hidden from the assignee list. Their past tasks keep their name.</p>
          <ul className="divide-y divide-line border border-line bg-surface/50">
            {inactive.map((m) => (
              <MemberRow key={m.id} m={m} open={openCounts[m.id] ?? 0} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function MemberRow({ m, open }: { m: TeamMember; open: number }) {
  const [editing, setEditing] = useState(false);
  const [v, setV] = useState<Form>(toForm(m));
  const [showPrivate, setShowPrivate] = useState(false);
  const hasPrivate = !!(m.nik || m.address || m.bank_account);
  const [asking, setAsking] = useState(false);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);

  const act = (fn: () => Promise<{ ok: boolean; error?: string }>, after?: () => void) =>
    start(async () => {
      const res = await fn();
      if (res.ok) {
        setErr(null);
        after?.();
      } else setErr(res.error ?? "Something went wrong");
    });

  if (editing) {
    return (
      <li className="p-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            act(() => saveTeamMember({ id: m.id, ...v }), () => setEditing(false));
          }}
        >
          <Fields v={v} setV={setV} autoFocus />
          <div className="mt-4 flex items-center gap-2">
            <button className="btn-primary" disabled={pending || !v.name.trim()}>
              {pending ? "Saving..." : "Save"}
            </button>
            <button type="button" className="btn-ghost" onClick={() => setEditing(false)}>
              Cancel
            </button>
            {err && <span className="text-sm text-danger">{err}</span>}
          </div>
        </form>
      </li>
    );
  }

  return (
    <li className="grid items-center gap-x-6 gap-y-2 p-5 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_auto]">
      <div className="flex min-w-0 items-center gap-3">
        <MemberBadge name={m.name} color={m.color} size="md" />
        <div className="min-w-0">
          <p className={`font-medium leading-snug ${m.active ? "text-ink" : "text-ink-3"}`}>{m.name}</p>
          <p className="truncate text-xs text-ink-4">{m.role || "No role set"}</p>
        </div>
      </div>
      <div className="min-w-0 text-xs text-ink-3">
        {m.email && (
          <a href={`mailto:${m.email}`} className="block truncate hover:text-ink">
            {m.email}
          </a>
        )}
        {m.phone && (
          <a href={`https://wa.me/${m.phone.replace(/[^\d]/g, "")}`} target="_blank" rel="noreferrer" className="block truncate hover:text-ink">
            {m.phone}
          </a>
        )}
        {!m.email && !m.phone && <span className="text-ink-4">No contact details</span>}
      </div>
      <div className="flex flex-wrap items-center gap-1 sm:justify-end">
        <span className="mr-2 font-mono text-xs text-ink-4">{open} open</span>
        {asking ? (
          <span className="inline-flex items-center gap-1 text-xs">
            <span className="text-ink-3">{open ? `Delete? ${open} task(s) become unassigned.` : "Delete?"}</span>
            <button className="btn-ghost text-danger" disabled={pending} onClick={() => act(() => removeTeamMember(m.id))}>
              Yes
            </button>
            <button className="btn-ghost" onClick={() => setAsking(false)}>
              No
            </button>
          </span>
        ) : (
          <>
            <button className="btn-ghost text-xs" disabled={pending} onClick={() => act(() => saveTeamMember({ id: m.id, active: !m.active }))}>
              {m.active ? "Deactivate" : "Reactivate"}
            </button>
            <button
              className="btn-ghost text-xs"
              onClick={() => setShowPrivate(!showPrivate)}
              aria-expanded={showPrivate}
              disabled={!hasPrivate}
              title={hasPrivate ? "Show NIK, address, and bank account" : "No private details yet"}
            >
              <Lock size={13} /> Details <ChevronDown size={13} className={`transition-transform ${showPrivate ? "rotate-180" : ""}`} />
            </button>
            <button
              className="btn-ghost"
              onClick={() => {
                setV(toForm(m));
                setEditing(true);
              }}
              aria-label={`Edit ${m.name}`}
            >
              <Pencil size={14} />
            </button>
            <button className="btn-ghost" onClick={() => setAsking(true)} aria-label={`Delete ${m.name}`}>
              <Trash2 size={14} />
            </button>
          </>
        )}
      </div>
      {showPrivate && hasPrivate && (
        <dl className="grid gap-px border border-line bg-line text-sm sm:col-span-3 sm:grid-cols-2">
          <div className="bg-bg/70 px-4 py-3">
            <dt className="text-xs text-ink-4">NIK</dt>
            <dd className="mt-1 font-mono text-ink select-all">{m.nik || "Not set"}</dd>
          </div>
          <div className="bg-bg/70 px-4 py-3">
            <dt className="text-xs text-ink-4">Bank account</dt>
            <dd className="mt-1 text-ink select-all">{m.bank_account || "Not set"}</dd>
          </div>
          <div className="bg-bg/70 px-4 py-3 sm:col-span-2">
            <dt className="text-xs text-ink-4">Address</dt>
            <dd className="mt-1 whitespace-pre-wrap text-ink">{m.address || "Not set"}</dd>
          </div>
        </dl>
      )}
      {err && <p className="text-sm text-danger sm:col-span-3">{err}</p>}
    </li>
  );
}
