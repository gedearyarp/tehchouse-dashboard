"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

export type Reviewer = { name: string; title: string };

type Ctx = {
  reviewer: Reviewer | null;
  /** Mengembalikan identitas, atau menampilkan form nama dulu kalau belum ada. */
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
    // localStorage bisa tidak tersedia, identitas tetap dipakai di memori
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

  const close = (r: Reviewer | null) => {
    setOpen(false);
    resolver.current?.(r);
    resolver.current = null;
  };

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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={submit} className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-semibold">Sebelum lanjut</h2>
            <p className="mt-1 text-sm text-neutral-600">
              Nama dan jabatan kamu dicatat di setiap jawaban dan persetujuan. Cukup isi sekali.
            </p>
            <label className="mt-4 block text-sm font-medium">Nama</label>
            <input autoFocus className="input mt-1" value={name} onChange={(e) => setName(e.target.value)} required />
            <label className="mt-3 block text-sm font-medium">Jabatan</label>
            <input className="input mt-1" value={title} onChange={(e) => setTitle(e.target.value)} />
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => close(null)}>
                Batal
              </button>
              <button type="submit" className="btn-primary">
                Simpan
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
  if (!ctx) throw new Error("useReviewer harus di dalam ReviewerProvider");
  return ctx;
}

export function ReviewerBadge() {
  const { reviewer, clearReviewer } = useReviewer();
  if (!reviewer) return null;
  return (
    <span className="no-print text-xs text-neutral-500">
      Masuk sebagai <span className="font-medium text-neutral-800">{reviewer.name}</span>{" "}
      <button className="underline hover:text-neutral-800" onClick={clearReviewer}>
        ganti
      </button>
    </span>
  );
}
