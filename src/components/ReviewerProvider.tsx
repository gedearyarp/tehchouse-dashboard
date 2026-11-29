"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { UserRound } from "lucide-react";

export type Reviewer = { name: string; title: string };

type Ctx = {
  reviewer: Reviewer | null;
  /** Returns the identity, or asks for a name first if there is none yet. */
  ensureReviewer: () => Promise<Reviewer | null>;
  clearReviewer: () => void;
};

const ReviewerContext = createContext<Ctx | null>(null);
const STORAGE_KEY = "tehc-reviewer";

function load(): Reviewer | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.name ? { name: String(parsed.name), title: String(parsed.title ?? "") } : null;
  } catch {
    return null;
  }
}

function save(r: Reviewer | null) {
  try {
    if (r) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(r));
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // localStorage unavailable: identity is kept while the page is open
  }
}

export function ReviewerProvider({ children }: { children: React.ReactNode }) {
  const [reviewer, setReviewer] = useState<Reviewer | null>(null);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const resolver = useRef<((r: Reviewer | null) => void) | null>(null);

  useEffect(() => {
    setReviewer(load());
  }, []);

  const ensureReviewer = useCallback(() => {
    if (reviewer) return Promise.resolve(reviewer);
    setOpen(true);
    return new Promise<Reviewer | null>((resolve) => {
      resolver.current = resolve;
    });
  }, [reviewer]);

  const close = useCallback((r: Reviewer | null) => {
    setOpen(false);
    resolver.current?.(r);
    resolver.current = null;
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const r = { name: name.trim(), title: title.trim() };
    setReviewer(r);
    save(r);
    close(r);
  };

  const clearReviewer = () => {
    setReviewer(null);
    save(null);
  };

  return (
    <ReviewerContext.Provider value={{ reviewer, ensureReviewer, clearReviewer }}>
      {children}
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="reviewer-title">
          <button className="absolute inset-0 bg-black/75" onClick={() => close(null)} aria-label="Close" />
          <form onSubmit={submit} className="relative w-full max-w-sm border border-line bg-surface p-6">
            <p className="label-mono">[ Your details ]</p>
            <h2 id="reviewer-title" className="mt-3 font-heading text-xl font-bold">
              Who is reviewing?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-2">
              Your name and role are recorded with every answer and approval. You only need to enter them once on this device.
            </p>
            <label className="mt-5 block">
              <span className="text-sm font-medium text-ink-2">Name</span>
              <input autoFocus className="input mt-1.5" value={name} onChange={(e) => setName(e.target.value)} required />
            </label>
            <label className="mt-4 block">
              <span className="text-sm font-medium text-ink-2">Role</span>
              <input className="input mt-1.5" placeholder="e.g. Operations Director" value={title} onChange={(e) => setTitle(e.target.value)} />
            </label>
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" className="btn-secondary" onClick={() => close(null)}>
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={!name.trim()}>
                Continue
              </button>
            </div>
          </form>
        </div>
      )}
    </ReviewerContext.Provider>
  );
}

export function useReviewer() {
  const ctx = useContext(ReviewerContext);
  if (!ctx) throw new Error("useReviewer must be used inside ReviewerProvider");
  return ctx;
}

export function ReviewerBadge() {
  const { reviewer, clearReviewer, ensureReviewer } = useReviewer();
  if (!reviewer) {
    return (
      <button className="inline-flex items-center gap-2 text-xs text-ink-3 transition-colors hover:text-ink" onClick={() => ensureReviewer()}>
        <UserRound size={14} /> Add your name
      </button>
    );
  }
  return (
    <div className="flex items-start gap-3">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center border border-line-strong font-mono text-xs text-ink-2">
        {reviewer.name.slice(0, 1).toUpperCase()}
      </div>
      <div className="min-w-0 text-xs">
        <p className="truncate font-medium text-ink">{reviewer.name}</p>
        {reviewer.title && <p className="truncate text-ink-3">{reviewer.title}</p>}
        <button className="mt-1 text-ink-4 underline-offset-2 transition-colors hover:text-ink hover:underline" onClick={clearReviewer}>
          Not you? Switch
        </button>
      </div>
    </div>
  );
}
