import { notFound } from "next/navigation";
import { getWorkspace, getWorkspaceBundle } from "@/lib/data";
import { publicDetails } from "@/lib/constants";
import { ReviewerBadge, ReviewerProvider } from "@/components/ReviewerProvider";
import { Shell, PageHeader, type NavItem } from "@/components/Shell";
import { OverviewTab } from "@/components/client/OverviewTab";
import { PrdTab } from "@/components/client/PrdTab";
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

const TABS = ["overview", "prd", "updates"] as const;
type Tab = (typeof TABS)[number];

export default async function ClientPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { slug } = await params;
  const { tab: tabParam } = await searchParams;
  const ws = await getWorkspace(slug);
  if (!ws || ws.archived) notFound();
  if (!(await hasWorkspaceAccess(ws))) {
    return <WorkspaceGate slug={slug} clientName={ws.client_name} open={!!ws.password_hash} />;
  }
  const bundle = await getWorkspaceBundle(slug);
  if (!bundle) notFound();
  const { workspace, reviews } = bundle;

  // Everything passed below is sent to the browser, so only public data goes in.
  const details = publicDetails(workspace.onboarding);
  const requirements = bundle.requirements.map((r) => ({
    ...r,
    tech_notes: "",
    source_meeting_id: null,
    updated_by: "",
  }));
  const signoff = workspace.signoff ? { ...workspace.signoff, snapshot: [] } : null;
  const reports = bundle.weeklyReports
    .filter((r) => r.status === "published")
    .map((r) => ({ ...r, updated_by: "" }));

  const toReview = requirements.filter((r) => r.status === "draft").length;
  const confirmed = requirements.filter((r) => r.status === "confirmed").length;
  const tab: Tab = TABS.includes(tabParam as Tab) ? (tabParam as Tab) : "overview";

  const items: NavItem[] = [
    { key: "overview", label: "Overview", href: `/${slug}` },
    {
      key: "prd",
      label: "Requirements",
      href: `/${slug}?tab=prd`,
      meta: requirements.length ? `${confirmed}/${requirements.length}` : undefined,
      attention: toReview > 0,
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
        <Shell clientName={workspace.client_name} mode="client" items={items} active={tab} railTabs={["prd"]} footer={<ReviewerBadge />}>
          <TabPanel tab="overview">
            <PageHeader label="[ Overview ]" title={workspace.client_name} />
            <OverviewTab slug={slug} details={details} requirements={requirements} signoff={signoff} latestReport={reports[0] ?? null} />
          </TabPanel>
          <TabPanel tab="prd">
            <PageHeader
              label="[ Requirements ]"
              title="Product requirements"
              description={
                toReview > 0
                  ? `${toReview} item(s) are waiting for your review. Approve the ones that look right, or request changes where something needs to change.`
                  : "Everything we'll build, grouped by module."
              }
              actions={requirements.length > 0 ? <PrintButton /> : undefined}
            />
            <PrdTab slug={slug} clientName={workspace.client_name} requirements={requirements} reviews={reviews} signoff={signoff} />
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
