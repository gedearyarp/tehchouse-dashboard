import { notFound } from "next/navigation";
import { getWorkspace, getWorkspaceBundle, listTeam } from "@/lib/data";
import { DETAIL_FIELDS } from "@/lib/constants";
import { Shell, PageHeader, DevLink, type NavItem } from "@/components/Shell";
import { DevMeetings, DevPrd } from "@/components/dev/DevPanels";
import { DevOverview } from "@/components/dev/DevOverview";
import { Kanban } from "@/components/dev/Kanban";
import { WeeklyReports } from "@/components/dev/WeeklyReports";
import { currentWeekStart } from "@/components/client/weeks";
import { TabPanel, TabsProvider } from "@/components/Tabs";
import { LogoutButton } from "@/components/LogoutButton";
import Link from "next/link";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ws = await getWorkspace(slug);
  return { title: ws ? `[dev] ${ws.client_name}` : "TehcHouse" };
}

const TABS = ["overview", "prd", "kanban", "reports", "meetings"] as const;
type Tab = (typeof TABS)[number];

export default async function DevPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { slug } = await params;
  const { tab: tabParam } = await searchParams;
  const [bundle, team] = await Promise.all([getWorkspaceBundle(slug, { includeMeetings: true }), listTeam(true)]);
  if (!bundle) notFound();
  const { workspace, requirements, reviews, questions, documents, meetings, tasks, weeklyReports } = bundle;
  const tab: Tab = TABS.includes(tabParam as Tab) ? (tabParam as Tab) : "prd";

  const confirmed = requirements.filter((r) => r.status === "confirmed").length;
  const revisi = requirements.filter((r) => r.status === "revisi").length;
  const draft = requirements.length - confirmed - revisi;
  const openQuestions = questions.filter((q) => !q.answer).length;
  const filled = DETAIL_FIELDS.filter((f) => workspace.onboarding[f.key]?.trim()).length;
  const tasksDone = tasks.filter((t) => t.status === "done").length;
  const thisWeekReport = weeklyReports.find((r) => r.week_start === currentWeekStart());

  const items: NavItem[] = [
    { key: "overview", label: "Overview", href: `/${slug}/dev?tab=overview`, meta: `${filled}/${DETAIL_FIELDS.length}`, attention: openQuestions > 0 },
    { key: "prd", label: "Requirements", href: `/${slug}/dev?tab=prd`, meta: requirements.length ? `${confirmed}/${requirements.length}` : undefined, attention: revisi > 0 },
    { key: "kanban", label: "Kanban", href: `/${slug}/dev?tab=kanban`, meta: tasks.length ? `${tasksDone}/${tasks.length}` : undefined },
    {
      key: "reports",
      label: "Weekly reports",
      href: `/${slug}/dev?tab=reports`,
      meta: weeklyReports.length ? String(weeklyReports.length) : undefined,
      attention: thisWeekReport?.status !== "published",
    },
    { key: "meetings", label: "Meetings", href: `/${slug}/dev?tab=meetings`, meta: meetings.length ? String(meetings.length) : undefined },
  ];

  const footer = (
    <div className="space-y-3">
      <DevLink href={`/${slug}`} />
      <Link href="/" className="block text-xs text-ink-3 transition-colors hover:text-ink">
        All clients
      </Link>
      <LogoutButton />
    </div>
  );

  return (
    <TabsProvider initial={tab} tabs={TABS} defaultTab="prd">
      <Shell clientName={workspace.client_name} mode="dev" items={items} active={tab} footer={footer} wideTabs={["kanban"]}>
        <TabPanel tab="overview">
          <PageHeader label="[ Overview ]" title="Client details" description="What the client sees on their Overview, plus team-only notes, questions, and documents." />
          <DevOverview slug={slug} details={workspace.onboarding} questions={questions} documents={documents} />
        </TabPanel>
        <TabPanel tab="prd">
          <PageHeader
            label="[ Requirements ]"
            title="Requirements"
            description={
              requirements.length
                ? `${draft} waiting for client review, ${revisi} with change requests, ${confirmed} confirmed${workspace.signoff ? `. Signed off by ${workspace.signoff.name}.` : "."}`
                : "No requirements yet."
            }
          />
          <DevPrd slug={slug} requirements={requirements} reviews={reviews} meetings={meetings} />
        </TabPanel>
        <TabPanel tab="kanban">
          <PageHeader
            label="[ Kanban ]"
            title="Build board"
            description={tasks.length ? `${tasksDone} of ${tasks.length} tasks done. Client change requests land in To do automatically.` : "Add tasks, or ask Claude to break a module into tasks."}
          />
          <Kanban slug={slug} tasks={tasks} requirements={requirements.map((r) => ({ id: r.id, title: r.title, module: r.module }))}
            team={team.map((m) => ({ id: m.id, name: m.name, role: m.role, active: m.active, color: m.color }))}
          />
        </TabPanel>
        <TabPanel tab="reports">
          <PageHeader
            label="[ Weekly reports ]"
            title="Weekly reports"
            description="Drafts stay private. Publishing sends the report to the client's Weekly updates tab."
          />
          <WeeklyReports slug={slug} reports={weeklyReports} clientHref={`/${slug}`} />
        </TabPanel>
        <TabPanel tab="meetings">
          <PageHeader label="[ Meetings ]" title="Meeting transcripts" description="Source material Claude uses to draft the PRD, questions, and client details." />
          <DevMeetings slug={slug} meetings={meetings} />
        </TabPanel>
      </Shell>
    </TabsProvider>
  );
}
