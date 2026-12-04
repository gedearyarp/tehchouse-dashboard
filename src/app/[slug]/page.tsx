import { notFound } from "next/navigation";
import { getWorkspace, getWorkspaceBundle } from "@/lib/data";
import { toClientView } from "@/lib/client-view";
import { ReviewerBadge, ReviewerProvider } from "@/components/ReviewerProvider";
import { Shell, PageHeader, type NavItem } from "@/components/Shell";
import { OverviewTab } from "@/components/client/OverviewTab";
import { OkrTab } from "@/components/client/OkrTab";
import { Timeline } from "@/components/Timeline";
import { UpdatesTab } from "@/components/client/UpdatesTab";
import { PrintButton } from "@/components/client/PrintButton";
import { TabPanel, TabsProvider } from "@/components/Tabs";
import { WorkspaceGate } from "@/components/client/WorkspaceGate";
import { hasWorkspaceAccess } from "@/lib/workspace-auth";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ws = await getWorkspace(slug);
  return { title: ws ? `${ws.client_name} / TehcHouse` : "TehcHouse" };
}

const TABS = ["overview", "okrs", "timeline", "updates"] as const;
type Tab = (typeof TABS)[number];

export default async function ClientPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { slug } = await params;
  const { tab: rawTab } = await searchParams;
  // Links shared before the OKR switch used ?tab=prd.
  const tabParam = rawTab === "prd" ? "okrs" : rawTab;
  const ws = await getWorkspace(slug);
  if (!ws || ws.archived) notFound();
  if (!(await hasWorkspaceAccess(ws))) {
    return <WorkspaceGate slug={slug} clientName={ws.client_name} open={!!ws.password_hash} />;
  }
  const bundle = await getWorkspaceBundle(slug);
  if (!bundle) notFound();
  const { workspace } = bundle;

  // Everything passed below is sent to the browser; toClientView strips internal fields.
  const view = toClientView(bundle);
  const { details, objectives, requirements, reviews, progress, signoff, reports, links } = view;
  const dated = objectives.filter((o) => o.start_date || o.end_date).length;

  const toReview = requirements.filter((r) => r.status === "draft").length;
  const confirmed = requirements.filter((r) => r.status === "confirmed").length;
  const tab: Tab = TABS.includes(tabParam as Tab) ? (tabParam as Tab) : "overview";

  const items: NavItem[] = [
    { key: "overview", label: "Overview", href: `/${slug}` },
    {
      key: "okrs",
      label: "OKRs",
      href: `/${slug}?tab=okrs`,
      meta: requirements.length ? `${confirmed}/${requirements.length}` : undefined,
      attention: toReview > 0,
    },
    {
      key: "timeline",
      label: "Timeline",
      href: `/${slug}?tab=timeline`,
      meta: dated ? String(dated) : undefined,
    },
    {
      key: "updates",
      label: "Weekly updates",
      href: `/${slug}?tab=updates`,
      meta: reports.length ? String(reports.length) : undefined,
      attention: !!reports[0]?.needs_from_client.trim(),
    },
  ];

  return (
    <ReviewerProvider>
      <TabsProvider initial={tab} tabs={TABS}>
        <Shell clientName={workspace.client_name} mode="client" items={items} active={tab} footer={<ReviewerBadge />} wideTabs={["okrs", "timeline"]}>
          <TabPanel tab="overview">
            <PageHeader label="[ Overview ]" title={workspace.client_name} />
            <OverviewTab
              slug={slug}
              details={details}
              requirements={requirements}
              signoff={signoff}
              latestReport={reports[0] ?? null}
              progress={progress}
              objectiveCount={objectives.length}
              links={links}
            />
          </TabPanel>
          <TabPanel tab="okrs">
            <PageHeader
              label="[ OKRs ]"
              title="Objectives and key results"
              description={
                toReview > 0
                  ? `${toReview} key result${toReview === 1 ? " is" : "s are"} waiting for your review. Approve the ones that look right, or request changes where something needs to change.`
                  : "What we're delivering: each objective is an outcome, and its key results show when it's done."
              }
              actions={requirements.length > 0 ? <PrintButton /> : undefined}
            />
            <OkrTab
              slug={slug}
              clientName={workspace.client_name}
              objectives={objectives}
              requirements={requirements}
              reviews={reviews}
              signoff={signoff}
              progress={progress}
            />
          </TabPanel>
          <TabPanel tab="timeline">
            <PageHeader label="[ Timeline ]" title="When each objective lands" description="Planned dates for every objective, with progress so far." />
            <Timeline slug={slug} objectives={objectives} progress={progress} />
          </TabPanel>
          <TabPanel tab="updates">
            <PageHeader
              label="[ Weekly updates ]"
              title="Progress, week by week"
              description="What we finished, what we're working on, and anything we need from you."
              actions={reports.length > 0 ? <PrintButton /> : undefined}
            />
            <UpdatesTab reports={reports} />
          </TabPanel>
        </Shell>
      </TabsProvider>
    </ReviewerProvider>
  );
}
