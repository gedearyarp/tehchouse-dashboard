"use client";

import { useState, useTransition } from "react";
import { ArrowUpRight, Eye, EyeOff, Pencil, Plus, Trash2 } from "lucide-react";
import type { ImportantLink } from "@/lib/types";
import { linkProvider } from "@/lib/link-providers";
import { removeLink, saveLink } from "@/app/[slug]/actions";
import { LinkLogo } from "./LinkLogo";

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** Read-only grid of links, used on the client overview. */
export function LinksList({ links }: { links: ImportantLink[] }) {
  if (!links.length) return null;
  return (
    <ul className="grid gap-px border border-line bg-line sm:grid-cols-2">
      {links.map((l) => (
        <li key={l.id} className="sm:last:odd:col-span-2">
          <a
            href={l.url}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex h-full items-center gap-3 bg-surface px-4 py-3.5 transition-colors hover:bg-surface-2"
          >
            <LinkLogo url={l.url} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-ink">{l.label}</span>
              <span className="block truncate text-xs text-ink-4">{linkProvider(l.url).name}</span>
            </span>
            <ArrowUpRight size={15} className="shrink-0 text-ink-4 transition-colors group-hover:text-orange" aria-hidden="true" />
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Team editor: add, rename, show or hide for the client, delete. */
export function LinksEditor({ slug, links }: { slug: string; links: ImportantLink[] }) {
  const [adding, setAdding] = useState(false);
  return (
    <div>
      {links.length > 0 && (
        <ul className="divide-y divide-line border border-line bg-surface/80">
          {links.map((l) => (
            <LinkRow key={l.id} slug={slug} link={l} />
          ))}
        </ul>
      )}
      {links.length === 0 && !adding && (
        <p className="border border-dashed border-line p-5 text-sm text-ink-3">
          Add the places this project lives: Google Drive folder, Figma file, GitHub repo, staging site.
        </p>
      )}
      <div className="mt-3">
        {adding ? (
          <LinkForm slug={slug} onDone={() => setAdding(false)} />
        ) : (
          <button className="btn-ghost text-sm" onClick={() => setAdding(true)}>
            <Plus size={14} /> Add link
          </button>
        )}
      </div>
    </div>
  );
}

function LinkRow({ slug, link }: { slug: string; link: ImportantLink }) {
  const [editing, setEditing] = useState(false);
  const [asking, setAsking] = useState(false);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const act = (fn: () => ReturnType<typeof saveLink>) =>
    start(async () => {
      const res = await fn();
      setErr(res.ok ? null : res.error);
    });

  if (editing) {
    return (
      <li className="p-4">
        <LinkForm slug={slug} link={link} onDone={() => setEditing(false)} />
      </li>
    );
  }
  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3">
      <LinkLogo url={link.url} />
      <a href={link.url} target="_blank" rel="noopener noreferrer" className="group min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-ink group-hover:underline">{link.label}</span>
        <span className="block truncate text-xs text-ink-4">{hostOf(link.url)}</span>
      </a>
      <button
        className={`inline-flex items-center gap-1.5 border px-2 py-1 text-xs transition-colors ${
          link.client_visible ? "border-blue/50 text-blue" : "border-line-strong text-ink-3 hover:text-ink"
        }`}
        disabled={pending}
        onClick={() => act(() => saveLink(slug, { id: link.id, client_visible: !link.client_visible }))}
        aria-pressed={link.client_visible}
        title={link.client_visible ? "Shown on the client page. Click to hide." : "Team only. Click to show on the client page."}
      >
        {link.client_visible ? <Eye size={13} /> : <EyeOff size={13} />}
        {link.client_visible ? "Client sees it" : "Team only"}
      </button>
      <button className="btn-ghost text-xs" onClick={() => setEditing(true)} aria-label={`Edit ${link.label}`}>
        <Pencil size={13} />
      </button>
      {asking ? (
        <span className="inline-flex items-center gap-1 text-xs">
          <button className="btn-ghost text-danger" disabled={pending} onClick={() => act(() => removeLink(slug, link.id))}>
            Delete
          </button>
          <button className="btn-ghost" onClick={() => setAsking(false)}>
            Keep
          </button>
        </span>
      ) : (
        <button className="btn-ghost text-xs" onClick={() => setAsking(true)} aria-label={`Delete ${link.label}`}>
          <Trash2 size={13} />
        </button>
      )}
      {err && <p className="w-full text-xs text-danger">{err}</p>}
    </li>
  );
}

function LinkForm({ slug, link, onDone }: { slug: string; link?: ImportantLink; onDone: () => void }) {
  const [url, setUrl] = useState(link?.url ?? "");
  const [label, setLabel] = useState(link?.label ?? "");
  const [visible, setVisible] = useState(link?.client_visible ?? false);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const provider = url.trim() ? linkProvider(/^[a-z]+:\/\//i.test(url.trim()) ? url.trim() : `https://${url.trim()}`) : null;

  return (
    <form
      className="border border-line-strong bg-surface p-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await saveLink(slug, { id: link?.id, url, label: label || undefined, client_visible: visible });
          if (res.ok) onDone();
          else setErr(res.error);
        });
      }}
    >
      <div className="grid gap-3 sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <label>
          <span className="text-sm font-medium text-ink-2">Link</span>
          <div className="mt-1.5 flex items-center gap-2">
            {provider && <LinkLogo url={/^[a-z]+:\/\//i.test(url.trim()) ? url.trim() : `https://${url.trim()}`} size={38} />}
            <input
              className="input"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://drive.google.com/..."
              required
              autoFocus
              inputMode="url"
            />
          </div>
        </label>
        <label>
          <span className="text-sm font-medium text-ink-2">Name</span>
          <input
            className="input mt-1.5"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder={provider && provider.name !== "Link" ? `e.g. ${provider.name} folder` : "e.g. Design files"}
          />
        </label>
      </div>
      <label className="mt-3 inline-flex items-center gap-2 text-sm text-ink-2">
        <input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} className="accent-[var(--color-orange)]" />
        Show on the client page
      </label>
      <div className="mt-4 flex flex-wrap gap-2">
        <button className="btn-primary" disabled={pending}>
          {pending ? "Saving..." : link ? "Save link" : "Add link"}
        </button>
        <button type="button" className="btn-ghost" onClick={onDone}>
          Cancel
        </button>
      </div>
      {err && <p className="mt-2 text-sm text-danger">{err}</p>}
    </form>
  );
}
