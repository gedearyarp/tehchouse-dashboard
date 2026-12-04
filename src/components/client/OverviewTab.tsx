import { TabLink } from "@/components/Tabs";
import { ArrowUpRight } from "lucide-react";
import { DETAIL_FIELDS } from "@/lib/constants";
import type { ImportantLink, Requirement, Signoff, WeeklyReport } from "@/lib/types";
import type { ProgressMap } from "@/lib/okr";
import { LinksList } from "@/components/Links";
import { RichText } from "@/components/RichText";
import { weekLabel } from "./weeks";
import { formatDate } from "./format";

export function OverviewTab({
  slug,
  details,
  requirements,
  signoff,
  latestReport,
  progress,
  objectiveCount,
  links,
  basePath,
}: {
  /** Where tab links point; /dev passes its own path for the client preview. */
  basePath?: string;
  progress: ProgressMap;
  objectiveCount: number;
  /** Links marked for the client only. */
  links: ImportantLink[];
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
  const base = basePath ?? `/${slug}`;
  const objectiveValues = Object.values(progress.objective).map((p) => p.value).filter((v): v is number => v !== null);
  const overall = objectiveValues.length ? Math.round(objectiveValues.reduce((a, v) => a + v, 0) / objectiveValues.length) : null;
  const facts = DETAIL_FIELDS.filter((f) => f.public && !f.section && f.key !== "project_summary" && details[f.key]);
  const sections = DETAIL_FIELDS.filter((f) => f.public && f.section && details[f.key]?.trim());

  return (
    <div className="space-y-12">
      {details.project_summary && (
        <section>
          <RichText text={details.project_summary} className="max-w-[62ch] text-lg leading-relaxed text-ink" />
        </section>
      )}

      <section className="grid gap-px border border-line bg-line sm:grid-cols-2">
        <TabLink tab="okrs" href={`${base}?tab=okrs`} className="group bg-surface p-6 transition-colors hover:bg-surface-2">
          <div className="flex items-start justify-between">
            <p className="text-sm font-medium text-ink-2">OKRs</p>
            <ArrowUpRight size={16} className="text-ink-4 transition-colors group-hover:text-orange" />
          </div>
          {total === 0 ? (
            <p className="mt-3 text-sm text-ink-3">We&apos;re drafting them now.</p>
          ) : (
            <>
              <p className="mt-3 font-heading text-3xl font-bold">
                {overall ?? 0}
                <span className="text-ink-4">%</span>
              </p>
              <p className="mt-1 text-xs text-ink-3">
                delivered across {objectiveCount} objective{objectiveCount === 1 ? "" : "s"} / {confirmed} of {total} key results confirmed
              </p>
              <div className="mt-4 h-[3px] bg-line" aria-hidden="true">
                <div className={`h-full ${overall === 100 ? "bg-blue" : "bg-orange"}`} style={{ width: `${overall ?? 0}%` }} />
              </div>
              <p className={`mt-3 text-sm ${toReview ? "text-orange" : "text-ink-3"}`}>
                {signoff
                  ? `Signed off by ${signoff.name}, ${formatDate(signoff.at)}`
                  : toReview
                    ? `${toReview} key result${toReview === 1 ? "" : "s"} waiting for your review`
                    : "Nothing waiting for you"}
              </p>
            </>
          )}
        </TabLink>

        <TabLink tab={basePath ? "reports" : "updates"} href={`${base}?tab=${basePath ? "reports" : "updates"}`} className="group bg-surface p-6 transition-colors hover:bg-surface-2">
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

      {links.length > 0 && (
        <section>
          <h2 className="mb-4 font-heading text-xl font-semibold">Important links</h2>
          <LinksList links={links} />
        </section>
      )}

      {sections.map((f) => (
        <section key={f.key}>
          <h2 className="mb-4 font-heading text-xl font-semibold">{f.label}</h2>
          <div className="border border-line bg-surface/80 px-5 py-4 sm:px-6 sm:py-5">
            <RichText text={details[f.key]} className="max-w-[68ch] text-[15px] leading-relaxed text-ink-2" />
          </div>
        </section>
      ))}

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
