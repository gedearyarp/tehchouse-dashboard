"use client";

import { createContext, useContext, useState } from "react";
import { Eye } from "lucide-react";

type Mode = "team" | "client";
const ViewModeContext = createContext<{ mode: Mode; setMode: (m: Mode) => void } | null>(null);

/** /dev only: switch between the team's editing view and a preview of the client page. */
export function ViewModeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<Mode>("team");
  return <ViewModeContext.Provider value={{ mode, setMode }}>{children}</ViewModeContext.Provider>;
}

export function ViewModeToggle() {
  const ctx = useContext(ViewModeContext);
  if (!ctx) return null;
  return (
    <div className="inline-flex border border-line-strong p-0.5" role="group" aria-label="View as">
      {(["team", "client"] as const).map((m) => (
        <button
          key={m}
          type="button"
          onClick={() => ctx.setMode(m)}
          aria-pressed={ctx.mode === m}
          className={`px-3 py-1.5 text-sm transition-colors ${ctx.mode === m ? "bg-surface-2 text-ink" : "text-ink-3 hover:text-ink"}`}
        >
          {m === "team" ? "Team" : "Client view"}
        </button>
      ))}
    </div>
  );
}

/** Shows the team version, or the client version with a note that it's a preview. */
export function ViewSwitch({ team, client, clientName }: { team: React.ReactNode; client: React.ReactNode; clientName: string }) {
  const ctx = useContext(ViewModeContext);
  if (!ctx || ctx.mode === "team") return <>{team}</>;
  return (
    <div>
      <p className="mb-8 flex items-start gap-2 border-l-2 border-blue bg-blue/5 px-4 py-3 text-sm text-ink-2">
        <Eye size={16} className="mt-0.5 shrink-0 text-blue" aria-hidden="true" />
        <span>
          This is what {clientName} sees on this tab. Buttons are turned off in the preview. Switch back to Team to edit.
        </span>
      </p>
      {client}
    </div>
  );
}
