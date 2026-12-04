"use client";

import { useEffect, useState } from "react";
import { moduleAnchor } from "./format";

export type ModuleSummary = {
  module: string;
  total: number;
  confirmed: number;
  changes: number;
};

function jump(e: React.MouseEvent<HTMLAnchorElement>, module: string) {
  const el = document.getElementById(moduleAnchor(module));
  if (!el) return;
  e.preventDefault();
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
}

/** Tracks which module section is at the top of the viewport. */
function useActiveModule(modules: string[]) {
  const [active, setActive] = useState(modules[0] ?? "");
  const key = modules.join("|");

  useEffect(() => {
    const list = key ? key.split("|") : [];
    const onScroll = () => {
      let current = list[0] ?? "";
      for (const m of list) {
        const el = document.getElementById(moduleAnchor(m));
        // Visible only on the tab that's showing; hidden panels have no layout.
        if (
          el &&
          el.offsetParent !== null &&
          el.getBoundingClientRect().top <= 140
        )
          current = m;
      }
      // At the very bottom, the last short sections can't reach the top; mark the last one.
      if (
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 4
      )
        current = list.at(-1) ?? current;
      setActive(current);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [key]);

  return active;
}

/**
 * Requirements layout: content on the left, a sticky module list on the right (xl and up).
 * Smaller screens get the module chips above the content instead.
 */
export function ModuleLayout({
  modules,
  top,
  children,
}: {
  modules: ModuleSummary[];
  /** Shown above the chips and content, e.g. stats or an Add button. */
  top?: React.ReactNode;
  children: React.ReactNode;
}) {
  const active = useActiveModule(modules.map((m) => m.module));
  const showNav = modules.length > 1;

  return (
    <div
      className={
        showNav ? "xl:grid xl:grid-cols-[minmax(0,1fr)_212px] xl:gap-12" : ""
      }
    >
      <div className="min-w-0">
        {top}
        {showNav && (
          <nav
            className="no-print mb-10 flex flex-wrap gap-2 xl:hidden"
            aria-label="Jump to objective"
          >
            {modules.map((m) => (
              <a
                key={m.module}
                href={`#${moduleAnchor(m.module)}`}
                onClick={(e) => jump(e, m.module)}
                className="border border-line px-3 py-1.5 text-xs text-ink-2 transition-colors hover:border-ink-4 hover:text-ink"
              >
                {m.module}{" "}
                <span className="ml-1 font-mono text-ink-4">{m.total}</span>
              </a>
            ))}
          </nav>
        )}
        {children}
      </div>

      {showNav && (
        <aside className="no-print hidden xl:block">
          <nav
            className="sticky top-10 max-h-[calc(100vh-5rem)] overflow-y-auto"
            aria-label="Objectives"
          >
            <p className="mb-3 pl-4 text-xs text-ink-3">Objectives</p>
            <ul className="border-l border-line">
              {modules.map((m) => {
                const isActive = m.module === active;
                const done = m.total > 0 && m.confirmed === m.total;
                return (
                  <li key={m.module}>
                    <a
                      href={`#${moduleAnchor(m.module)}`}
                      onClick={(e) => jump(e, m.module)}
                      aria-current={isActive ? "location" : undefined}
                      className={`-ml-px flex items-start justify-between gap-3 border-l-2 py-2 pr-1 pl-4 text-[13px] leading-snug transition-colors ${
                        isActive
                          ? "border-orange text-ink"
                          : "border-transparent text-ink-3 hover:text-ink"
                      }`}
                    >
                      <span>{m.module}</span>
                      <span
                        className={`mt-px shrink-0 font-mono text-[11px] ${
                          m.changes
                            ? "text-orange"
                            : done
                              ? "text-blue"
                              : "text-ink-4"
                        }`}
                        title={`${m.confirmed} of ${m.total} confirmed${m.changes ? `, ${m.changes} with changes requested` : ""}`}
                      >
                        {m.confirmed}/{m.total}
                      </span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>
        </aside>
      )}
    </div>
  );
}

export function summarizeModules<T extends { status: string }>(
  groups: [string, T[]][],
): ModuleSummary[] {
  return groups.map(([module, items]) => ({
    module,
    total: items.length,
    confirmed: items.filter((r) => r.status === "confirmed").length,
    changes: items.filter((r) => r.status === "revisi").length,
  }));
}
