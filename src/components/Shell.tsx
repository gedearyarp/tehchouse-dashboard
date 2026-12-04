"use client";
/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import { useEffect, useState } from "react";
import { useTabs } from "./Tabs";
import { Building2, ChartBar, ClipboardList, GanttChart, LayoutGrid, Menu, MessagesSquare, Newspaper, SquareKanban, Target, Users, X, ExternalLink } from "lucide-react";

const ICONS = {
  overview: LayoutGrid,
  onboarding: ClipboardList,
  okrs: Target,
  timeline: GanttChart,
  updates: Newspaper,
  kanban: SquareKanban,
  reports: Newspaper,
  meetings: MessagesSquare,
  clients: Building2,
  workload: ChartBar,
  team: Users,
} as const;

export type NavItem = {
  key: keyof typeof ICONS;
  label: string;
  href: string;
  /** Short progress on the right, e.g. "3/10" */
  meta?: string;
  /** Orange dot: something is waiting for action */
  attention?: boolean;
};

export function Shell({
  clientName,
  mode,
  items,
  active: activeProp,
  footer,
  wideTabs = [],
  railTabs = [],
  children,
}: {
  /** Tabs with a right-hand rail (the OKR objective list); wider on xl screens. */
  railTabs?: string[];
  /** Tabs that use the wide content column (e.g. Kanban). */
  wideTabs?: string[];
  clientName: string;
  mode: "client" | "dev" | "studio";
  items: NavItem[];
  active: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  const tabs = useTabs();
  const active = tabs?.active ?? activeProp;
  const wide = wideTabs.includes(active);
  const rail = railTabs.includes(active);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [active]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="border-b border-line px-6 py-6">
        <img src="/logo.svg" alt="TehcHouse" className="h-[22px] w-auto" />
        <p className="label-mono mt-6">{mode === "dev" ? "[ Dev workspace ]" : mode === "studio" ? "[ Studio ]" : "[ Client workspace ]"}</p>
        <p className="mt-2 font-heading text-lg leading-snug font-semibold text-ink">{clientName}</p>
      </div>

      <nav className="flex-1 px-3 py-4" aria-label="Workspace navigation">
        <ul className="space-y-1">
          {items.map((item) => {
            const Icon = ICONS[item.key];
            const isActive = item.key === active;
            return (
              <li key={item.key}>
                <Link
                  href={item.href}
                  onClick={(e) => {
                    if (!tabs || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                    e.preventDefault();
                    tabs.go(item.key, item.href);
                    setOpen(false);
                  }}
                  aria-current={isActive ? "page" : undefined}
                  className={`group relative flex items-center gap-3 px-3 py-2.5 text-sm transition-colors duration-150 ${
                    isActive ? "bg-surface-2 text-ink" : "text-ink-2 hover:bg-surface-2/60 hover:text-ink"
                  }`}
                >
                  <span
                    className={`absolute inset-y-0 left-0 w-[2px] ${isActive ? "bg-orange" : "bg-transparent"}`}
                    aria-hidden="true"
                  />
                  <Icon size={16} strokeWidth={1.75} className={isActive ? "text-orange" : "text-ink-4 group-hover:text-ink-2"} />
                  <span className="flex-1 font-medium">{item.label}</span>
                  {item.attention && <span className="h-1.5 w-1.5 bg-orange" aria-label="Needs action" />}
                  {item.meta && <span className="font-mono text-[11px] text-ink-4">{item.meta}</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {footer && <div className="border-t border-line px-6 py-5">{footer}</div>}
    </div>
  );

  return (
    <div className="app-shell min-h-screen md:grid md:grid-cols-[264px_minmax(0,1fr)]">
      {/* Desktop sidebar */}
      <aside className="no-print sticky top-0 hidden h-screen border-r border-line bg-surface/70 backdrop-blur-sm md:block">
        {sidebar}
      </aside>

      {/* Mobile top bar */}
      <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-surface/90 px-4 backdrop-blur-sm md:hidden">
        <img src="/logo.svg" alt="TehcHouse" className="h-[18px] w-auto" />
        <button
          className="btn-ghost -mr-2"
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          aria-expanded={open}
        >
          <span className="max-w-[180px] truncate text-ink-2">{items.find((i) => i.key === active)?.label}</span>
          <Menu size={18} />
        </button>
      </header>

      {/* Mobile drawer */}
      {open && (
        <div className="no-print fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true">
          <button className="absolute inset-0 bg-black/70" onClick={() => setOpen(false)} aria-label="Close menu" />
          <div className="absolute inset-y-0 left-0 w-[84%] max-w-[300px] border-r border-line bg-surface">
            <button className="btn-ghost absolute top-4 right-3" onClick={() => setOpen(false)} aria-label="Close menu">
              <X size={18} />
            </button>
            {sidebar}
          </div>
        </div>
      )}

      <main className="min-w-0 px-5 pt-8 pb-24 sm:px-8 md:px-12 md:pt-14 lg:px-16">
        <div className={`mx-auto ${wide ? "max-w-[1200px]" : rail ? "max-w-[820px] xl:max-w-[1080px]" : "max-w-[820px]"}`}>{children}</div>
      </main>
    </div>
  );
}

export function PageHeader({
  label,
  title,
  description,
  actions,
}: {
  label: string;
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <header className="mb-10 flex flex-wrap items-end justify-between gap-6 border-b border-line pb-8">
      <div className="max-w-[560px]">
        <p className="label-mono">{label}</p>
        <h1 className="mt-3 font-heading text-[32px] leading-[1.1] font-bold tracking-[-0.01em] text-ink sm:text-[40px]">
          {title}
        </h1>
        {description && <div className="mt-3 text-[15px] leading-relaxed text-ink-2">{description}</div>}
      </div>
      {actions && <div className="no-print flex shrink-0 items-center gap-2">{actions}</div>}
    </header>
  );
}

export function DevLink({ href }: { href: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs text-ink-3 transition-colors hover:text-ink">
      View client page <ExternalLink size={12} />
    </a>
  );
}
