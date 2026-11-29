import type { WeeklyReport } from "@/lib/types";
import { RichText } from "@/components/RichText";
import { weekLabel } from "./weeks";

const SECTIONS: { key: keyof Pick<WeeklyReport, "done" | "in_progress" | "needs_from_client" | "next_week">; label: string }[] = [
  { key: "done", label: "Done this week" },
  { key: "in_progress", label: "In progress" },
  { key: "needs_from_client", label: "What we need from you" },
  { key: "next_week", label: "Next week" },
];

export function UpdatesTab({ reports }: { reports: WeeklyReport[] }) {
  if (reports.length === 0) {
    return (
      <div className="panel">
        <p className="font-heading text-lg font-semibold">No updates yet</p>
        <p className="mt-2 text-sm leading-relaxed text-ink-2">We post a short update here every week once the build starts.</p>
      </div>
    );
  }
  return (
    <div className="space-y-6">
      {reports.map((r, i) => (
        <UpdateCard key={r.id} report={r} latest={i === 0} />
      ))}
    </div>
  );
}

export function UpdateCard({ report, latest }: { report: WeeklyReport; latest?: boolean }) {
  return (
    <article className={`border p-6 sm:p-8 ${latest ? "border-line-strong bg-surface" : "border-line bg-surface/70"}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-heading text-xl font-semibold">{weekLabel(report.week_start)}</h2>
        {latest && <span className="tag border-orange/50 bg-orange/10 text-orange">Latest</span>}
      </div>
      {report.summary && <RichText text={report.summary} className="mt-3 max-w-[68ch] text-[15px] leading-relaxed text-ink-2" />}
      <div className="mt-6 grid gap-x-8 gap-y-6 sm:grid-cols-2">
        {SECTIONS.filter((s) => report[s.key].trim()).map((s) => (
          <section
            key={s.key}
            className={s.key === "needs_from_client" ? "border-l-2 border-orange pl-4 sm:col-span-2" : ""}
          >
            <h3 className={`text-sm font-semibold ${s.key === "needs_from_client" ? "text-orange" : "text-ink"}`}>{s.label}</h3>
            <RichText text={report[s.key]} className="mt-2 text-sm leading-relaxed text-ink-2" />
          </section>
        ))}
      </div>
    </article>
  );
}
