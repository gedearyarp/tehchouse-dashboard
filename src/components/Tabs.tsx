"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";

type Ctx = { active: string; go: (tab: string, href: string) => void };

const TabsContext = createContext<Ctx | null>(null);

/**
 * Every tab's content is already rendered on the page, so switching tabs only
 * toggles visibility and updates the URL. No server round trip.
 */
export function TabsProvider({
  initial,
  tabs,
  defaultTab,
  children,
}: {
  initial: string;
  tabs: readonly string[];
  /** Tab shown when the URL has no ?tab. Defaults to the first tab. */
  defaultTab?: string;
  children: React.ReactNode;
}) {
  const [active, setActive] = useState(initial);

  const go = useCallback((tab: string, href: string) => {
    setActive(tab);
    window.history.pushState(null, "", href);
    window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    const onPop = () => {
      const t = new URLSearchParams(window.location.search).get("tab");
      setActive(t && tabs.includes(t) ? t : (defaultTab ?? tabs[0]));
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [tabs, defaultTab]);

  return <TabsContext.Provider value={{ active, go }}>{children}</TabsContext.Provider>;
}

export function useTabs() {
  return useContext(TabsContext);
}

export function TabPanel({ tab, children }: { tab: string; children: React.ReactNode }) {
  const ctx = useTabs();
  return <div hidden={ctx ? ctx.active !== tab : false}>{children}</div>;
}

/** A link to another tab on the same page. Falls back to normal navigation outside a TabsProvider. */
export function TabLink({ tab, href, className, children }: { tab: string; href: string; className?: string; children: React.ReactNode }) {
  const ctx = useTabs();
  return (
    <a
      href={href}
      className={className}
      onClick={(e) => {
        if (!ctx || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        ctx.go(tab, href);
      }}
    >
      {children}
    </a>
  );
}
