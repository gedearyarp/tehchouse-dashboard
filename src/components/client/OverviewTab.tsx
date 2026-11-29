import { TabLink } from "@/components/Tabs";
import { ArrowUpRight } from "lucide-react";
import { DETAIL_FIELDS } from "@/lib/constants";
import type { Requirement, Signoff, WeeklyReport } from "@/lib/types";
import { RichText } from "@/components/RichText";
import { weekLabel } from "./weeks";
import { formatDate } from "./format";

export function OverviewTab({
  slug,
  details,
  requirements,
  signoff,
  latestReport,
}: {
  slug: string;
  /** Public fields only. */
  details: Record<string, string>;
  requirements: Pick<Requirement, "status">[];
  signoff: Pick<Signoff, "name" | "at"> | null;
  latestReport: WeeklyReport | null;
}) {
  const total = requirements.length;
  const confirmed = requirements.filter((r) => r.status === "confirmed").length;
  const toReview = requirements.filter((r) => r.status === "draft").length;
  const facts = DETAIL_FIELDS.filter((f) => f.public && f.key !== "project_summary" && details[f.key]);

  return (
    <div className="space-y-12">
      {details.project_summary && (
        <section>
          <RichText text={details.project_summary} className="max-w-[62ch] text-lg leading-relaxed text-ink" />
        </section>
      )}

      <section className="grid gap-px border border-line bg-line sm:grid-cols-2">
        <TabLink tab="prd" href={`/${slug}?tab=prd`} className="group bg-surface p-6 transition-colors hover:bg-surface-2">
          <div className="flex items-start justify-between">
            <p className="text-sm font-medium text-ink-2">Requirements</p>
            <ArrowUpRight size={16} className="text-ink-4 transition-colors group-hover:text-orange" />
          </div>
          {total === 0 ? (
            <p className="mt-3 text-sm text-ink-3">We&apos;re drafting them now.</p>
          ) : (
            <>
              <p className="mt-3 font-heading text-3xl font-bold">
                {confirmed}
                <span className="text-ink-4">/{total}</span>
              </p>
              <p className="mt-1 text-xs text-ink-3">confirmed</p>
              <div className="mt-4 h-[3px] bg-line" aria-hidden="true">
                <div className="h-full bg-blue" style={{ width: `${(confirmed / total) * 100}%` }} />
              </div>
              <p className={`mt-3 text-sm ${toReview ? "text-orange" : "text-ink-3"}`}>
                {signoff
                  ? `Signed off by ${signoff.name}, ${formatDate(signoff.at)}`
                  : toReview
                    ? `${toReview} item(s) waiting for your review`
                    : "Nothing waiting for you"}
              </p>
            </>
          )}
        </TabLink>

        <TabLink tab="updates" href={`/${slug}?tab=updates`} className="group bg-surface p-6 transition-colors hover:bg-surface-2">
          <div className="flex items-start justify-between">
            <p className="text-sm font-medium text-ink-2">Latest update</p>
            <ArrowUpRight size={16} className="text-ink-4 transition-colors group-hover:text-orange" />
          </div>
          {latestReport ? (
            <>
              <p className="mt-3 font-heading text-lg font-semibold">{weekLabel(latestReport.week_start)}</p>
              <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-ink-2">
                {latestReport.summary || latestReport.done || latestReport.in_progress}
              </p>
              {latestReport.needs_from_client.trim() && (
                <p className="mt-3 text-sm text-orange">We need something from you this week</p>
              )}
            </>
          ) : (
            <p className="mt-3 text-sm text-ink-3">Weekly updates start once the build begins.</p>
          )}
        </TabLink>
      </section>

      {facts.length > 0 && (
        <section>
          <h2 className="mb-4 font-heading text-xl font-semibold">About {details.company_name || "your company"}</h2>
          <dl className="grid gap-px border border-line bg-line sm:grid-cols-2">
            {facts.map((f) => (
              <div key={f.key} className={`bg-surface px-5 py-4 ${f.long ? "sm:col-span-2" : ""}`}>
                <dt className="text-xs text-ink-4">{f.label}</dt>
                <dd className="mt-1 text-sm whitespace-pre-wrap text-ink">{details[f.key]}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-xs text-ink-4">
            Something wrong here? Let us know at{" "}
            <a href="mailto:team@tehchouse.com" className="underline underline-offset-2 hover:text-ink">
              team@tehchouse.com
            </a>
            .
          </p>
        </section>
      )}
    </div>
  );
}
