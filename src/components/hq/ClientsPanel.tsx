"use client";

import { useState, useTransition } from "react";
import { Archive, ArchiveRestore, Check, ChevronDown, Copy, ExternalLink, Eye, EyeOff, KeyRound, Plus, Wand2 } from "lucide-react";
import type { ClientSummary } from "@/lib/data";
import { archiveClientWorkspace, createClientWorkspace, setClientPassword, setClientSlug } from "@/app/hq-actions";
import { generatePassword, suggestSlug } from "@/lib/slug";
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

function PasswordInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="flex gap-2">
      <div className="relative min-w-0 flex-1">
        <input
          type={show ? "text" : "password"}
          autoComplete="new-password"
          className="input pr-10 font-mono"
          placeholder={placeholder ?? "At least 6 characters"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <button
          type="button"
          className="absolute inset-y-0 right-0 px-3 text-ink-4 hover:text-ink"
          onClick={() => setShow(!show)}
          aria-label={show ? "Hide password" : "Show password"}
        >
          {show ? <EyeOff size={15} /> : <Eye size={15} />}
        </button>
      </div>
      <button
        type="button"
        className="btn-secondary shrink-0 px-3"
        onClick={() => {
          onChange(generatePassword());
          setShow(true);
        }}
      >
        <Wand2 size={14} /> Generate
      </button>
    </div>
  );
}

function CreateClient({ origin }: { origin: string }) {
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [password, setPassword] = useState("");
  const [created, setCreated] = useState<{ name: string; clientUrl: string; devUrl: string; password: string } | null>(null);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const shownSlug = slugEdited ? slug : name.trim() ? suggestSlug(name) : "";
  const host = origin.replace(/^https?:\/\//, "");

  return (
    <div>
      <form
        className="border border-line-strong bg-surface p-5 sm:p-6"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const res = await createClientWorkspace(name, shownSlug, password || undefined);
            if (res.ok && res.data) {
              setCreated({ name: name.trim(), clientUrl: `${origin}/${res.data.slug}`, devUrl: `${origin}/${res.data.slug}/dev`, password });
              setName("");
              setSlug("");
              setSlugEdited(false);
              setPassword("");
              setErr(null);
            } else if (!res.ok) setErr(res.error);
          });
        }}
      >
        <p className="label-mono">[ New client workspace ]</p>
        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <label>
            <span className="text-xs text-ink-3">Client name</span>
            <input className="input mt-1" placeholder="e.g. PT Contoh Sejahtera" value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label>
            <span className="text-xs text-ink-3">Link</span>
            <div className="mt-1 flex items-center border border-line bg-bg focus-within:border-orange">
              <span className="shrink-0 pl-3 font-mono text-xs text-ink-4">{host}/</span>
              <input
                className="min-w-0 flex-1 bg-transparent py-2.5 pr-3 font-mono text-sm text-ink outline-none"
                placeholder="client-name"
                value={shownSlug}
                onChange={(e) => {
                  setSlugEdited(true);
                  setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
                }}
              />
            </div>
          </label>
          <label>
            <span className="text-xs text-ink-3">Client password</span>
            <div className="mt-1">
              <PasswordInput value={password} onChange={setPassword} />
            </div>
          </label>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button className="btn-primary" disabled={pending || !name.trim()}>
            <Plus size={15} /> {pending ? "Creating..." : "Create workspace"}
          </button>
          {err ? (
            <span className="text-sm text-danger">{err}</span>
          ) : (
            !password && name.trim() && <span className="text-xs text-ink-4">Without a password, the client can&apos;t open their page yet. You can set it later.</span>
          )}
        </div>
      </form>
      {created && (
        <div className="mt-4 border border-blue/40 bg-blue/5 p-4 text-sm">
          <p className="font-medium text-ink">Workspace for {created.name} is ready.</p>
          <div className="mt-3 space-y-2">
            {[
              { label: "Client link", value: created.clientUrl, note: "send this to the client", link: true },
              ...(created.password ? [{ label: "Password", value: created.password, note: "send separately, it won't be shown again", link: false }] : []),
              { label: "Dev link", value: created.devUrl, note: "team only", link: true },
            ].map((l) => (
              <div key={l.label} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="w-20 shrink-0 text-xs text-ink-3">{l.label}</span>
                {l.link ? (
                  <a href={l.value} target="_blank" rel="noreferrer" className="min-w-0 truncate font-mono text-xs text-ink underline-offset-2 hover:underline">
                    {l.value}
                  </a>
                ) : (
                  <span className="font-mono text-xs text-ink select-all">{l.value}</span>
                )}
                <CopyButton text={l.value} label="Copy" />
                <span className="text-xs text-ink-4">{l.note}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function AccessSettings({ c, origin, onDone }: { c: ClientSummary; origin: string; onDone: () => void }) {
  const w = c.workspace;
  const [slug, setSlug] = useState(w.slug);
  const [password, setPassword] = useState("");
  const [savedPassword, setSavedPassword] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const host = origin.replace(/^https?:\/\//, "");

  const act = (fn: () => Promise<{ ok: boolean; error?: string }>, okText: string, after?: () => void) =>
    start(async () => {
      const res = await fn();
      if (res.ok) {
        setMsg({ tone: "ok", text: okText });
        after?.();
      } else setMsg({ tone: "err", text: res.error ?? "Something went wrong" });
    });

  return (
    <div className="mt-5 grid gap-5 border border-line bg-bg/60 p-4 sm:p-5 lg:grid-cols-2">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          act(() => setClientSlug(w.id, slug), "Link updated. Old links stop working.");
        }}
      >
        <span className="text-xs text-ink-3">Client link</span>
        <div className="mt-1 flex gap-2">
          <div className="flex min-w-0 flex-1 items-center border border-line bg-bg focus-within:border-orange">
            <span className="shrink-0 pl-3 font-mono text-xs text-ink-4">{host}/</span>
            <input
              className="min-w-0 flex-1 bg-transparent py-2.5 pr-3 font-mono text-sm text-ink outline-none"
              value={slug}
              onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
            />
          </div>
          <button className="btn-secondary shrink-0" disabled={pending || slug === w.slug || !slug}>
            Save
          </button>
        </div>
        <p className="mt-1.5 text-xs text-ink-4">Changing the link breaks the old one.</p>
      </form>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const pw = password;
          act(() => setClientPassword(w.id, pw), "Password saved. Anyone using the old one is signed out.", () => {
            setSavedPassword(pw);
            setPassword("");
          });
        }}
      >
        <span className="text-xs text-ink-3">{c.hasPassword ? "New client password" : "Client password"}</span>
        <div className="mt-1 flex gap-2">
          <div className="min-w-0 flex-1">
            <PasswordInput value={password} onChange={setPassword} />
          </div>
          <button className="btn-primary shrink-0" disabled={pending || password.length < 6}>
            Save
          </button>
        </div>
        <p className="mt-1.5 text-xs text-ink-4">
          {c.hasPassword && w.password_updated_at
            ? `Current password set ${formatDate(w.password_updated_at)}. It can't be viewed, only replaced.`
            : "No password yet, so the client can't open their page."}
        </p>
      </form>
      {(msg || savedPassword) && (
        <div className="flex flex-wrap items-center gap-3 text-sm lg:col-span-2">
          {msg && <span className={msg.tone === "err" ? "text-danger" : "text-ink-2"}>{msg.text}</span>}
          {savedPassword && msg?.tone === "ok" && (
            <>
              <span className="font-mono text-xs text-ink select-all">{savedPassword}</span>
              <CopyButton text={`${origin}/${slug}\nPassword: ${savedPassword}`} label="Copy link + password" />
            </>
          )}
        </div>
      )}
      <div className="lg:col-span-2">
        <button className="btn-ghost -ml-2.5 text-xs" onClick={onDone}>
          Close
        </button>
      </div>
    </div>
  );
}

function ClientRow({ c, origin }: { c: ClientSummary; origin: string }) {
  const { workspace: w, requirements: r, tasks: t } = c;
  const [asking, setAsking] = useState(false);
  const [settings, setSettings] = useState(false);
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
            {w.signoff ? ` / OKRs signed off ${formatDate(w.signoff.at)}` : ""}
            {!w.archived && !c.hasPassword && <span className="text-orange"> / No client password yet</span>}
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
          <button
            className={`btn-ghost text-xs ${!c.hasPassword && !w.archived ? "text-orange" : ""}`}
            onClick={() => setSettings(!settings)}
            aria-expanded={settings}
          >
            <KeyRound size={13} /> {c.hasPassword ? "Access" : "Set password"}
          </button>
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

      {settings && <AccessSettings c={c} origin={origin} onDone={() => setSettings(false)} />}

      <div className="mt-5 grid gap-6 sm:grid-cols-2">
        <div>
          <div className="flex items-baseline justify-between text-xs">
            <span className="text-ink-3">Key results confirmed</span>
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
