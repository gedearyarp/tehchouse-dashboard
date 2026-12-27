import { notFound } from "next/navigation";
import { getWorkspace, getWorkspaceBundle, listTeam } from "@/lib/data";
import { awaitingApproval } from "@/lib/approval";
import { DETAIL_FIELDS } from "@/lib/constants";
import { Shell, PageHeader, DevLink, type NavItem } from "@/components/Shell";
import { DevMeetings } from "@/components/dev/DevPanels";
import { DevOkrs } from "@/components/dev/DevOkrs";
import { Timeline } from "@/components/Timeline";
import { OverviewTab } from "@/components/client/OverviewTab";
import { OkrTab } from "@/components/client/OkrTab";
import { UpdatesTab } from "@/components/client/UpdatesTab";
import { ReviewerProvider } from "@/components/ReviewerProvider";
import { ViewModeProvider, ViewModeToggle, ViewSwitch } from "@/components/ViewMode";
import { toClientView } from "@/lib/client-view";
import { progressMap } from "@/lib/okr";
import { DevOverview } from "@/components/dev/DevOverview";
import { Kanban } from "@/components/dev/Kanban";
import { WeeklyReports } from "@/components/dev/WeeklyReports";
import { currentWeekStart } from "@/components/client/weeks";
import { TabPanel, TabsProvider } from "@/components/Tabs";
import Link from "next/link";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ws = await getWorkspace(slug);
  return { title: ws ? `[dev] ${ws.client_name}` : "TehcHouse" };
}

const TABS = ["overview", "okrs", "kanban", "timeline", "reports", "meetings"] as const;
type Tab = (typeof TABS)[number];

export default async function DevPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { slug } = await params;
  const { tab: rawTab } = await searchParams;
  const tabParam = rawTab === "prd" ? "okrs" : rawTab;
  const [bundle, team] = await Promise.all([getWorkspaceBundle(slug, { includeMeetings: true }), listTeam(true)]);
  if (!bundle) notFound();
  const { workspace, objectives, requirements, links, reviews, questions, documents, meetings, tasks, weeklyReports } = bundle;
  const tab: Tab = TABS.includes(tabParam as Tab) ? (tabParam as Tab) : "okrs";
  const progress = progressMap(objectives, requirements, tasks);
  // Owners of a key result = everyone assigned to its linked tasks.
  const memberById = new Map(team.map((m) => [m.id, m]));
  const krOwners: Record<string, { id: string; name: string; color: string | null }[]> = {};
  for (const t of tasks) {
    if (!t.requirement_id) continue;
    const list = (krOwners[t.requirement_id] ??= []);
    for (const id of t.assignee_ids) {
      const m = memberById.get(id);
      if (m && !list.some((x) => x.id === id)) list.push({ id: m.id, name: m.name, color: m.color });
    }
  }
  // The client preview uses exactly what the client page gets.
  const cv = toClientView(bundle);
  const clientName = workspace.client_name;
  const dated = objectives.filter((o) => o.start_date || o.end_date).length;

  const confirmed = requirements.filter((r) => r.status === "confirmed").length;
  const revisi = requirements.filter((r) => r.status === "revisi").length;
  const draft = requirements.length - confirmed - revisi;
  const openQuestions = questions.filter((q) => !q.answer).length;
  const filled = DETAIL_FIELDS.filter((f) => workspace.onboarding[f.key]?.trim()).length;
  const tasksDone = tasks.filter((t) => t.status === "done").length;
  const toApprove = tasks.some(awaitingApproval);
  const thisWeekReport = weeklyReports.find((r) => r.week_start === currentWeekStart());

  const items: NavItem[] = [
    { key: "overview", label: "Overview", href: `/${slug}/dev?tab=overview`, meta: `${filled}/${DETAIL_FIELDS.length}`, attention: openQuestions > 0 },
    { key: "okrs", label: "OKRs", href: `/${slug}/dev?tab=okrs`, meta: requirements.length ? `${confirmed}/${requirements.length}` : undefined, attention: revisi > 0 },
    { key: "kanban", label: "Kanban", href: `/${slug}/dev?tab=kanban`, meta: tasks.length ? `${tasksDone}/${tasks.length}` : undefined, attention: toApprove },
    { key: "timeline", label: "Timeline", href: `/${slug}/dev?tab=timeline`, meta: objectives.length ? `${dated}/${objectives.length}` : undefined, attention: objectives.length > dated },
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
    </div>
  );

  return (
    <ViewModeProvider>
    <ReviewerProvider>
    <TabsProvider initial={tab} tabs={TABS} defaultTab="okrs">
      <Shell clientName={workspace.client_name} mode="dev" items={items} active={tab} footer={footer} wideTabs={["kanban", "timeline", "okrs"]}>
        <TabPanel tab="overview">
          <PageHeader
            label="[ Overview ]"
            title="Client details"
            description="What the client sees on their Overview, plus links, team-only notes, questions, and documents."
            actions={<ViewModeToggle />}
          />
          <ViewSwitch
            clientName={clientName}
            team={<DevOverview slug={slug} details={workspace.onboarding} questions={questions} documents={documents} links={links} />}
            client={
              <OverviewTab
                slug={slug}
                basePath={`/${slug}/dev`}
                details={cv.details}
                requirements={cv.requirements}
                signoff={cv.signoff}
                latestReport={cv.reports[0] ?? null}
                progress={cv.progress}
                objectiveCount={cv.objectives.length}
                links={cv.links}
              />
            }
          />
        </TabPanel>
        <TabPanel tab="okrs">
          <PageHeader
            label="[ OKRs ]"
            title="Objectives and key results"
            description={
              requirements.length
                ? `${objectives.length} objectives and ${requirements.length} key results. The client approves each key result; linked Kanban tasks drive progress.${workspace.signoff ? ` Signed off by ${workspace.signoff.name}.` : ""}`
                : "No OKRs yet."
            }
            actions={<ViewModeToggle />}
          />
          <ViewSwitch
            clientName={clientName}
            team={<DevOkrs slug={slug} objectives={objectives} requirements={requirements} reviews={reviews} meetings={meetings} progress={progress} owners={krOwners} />}
            client={
              <OkrTab
                slug={slug}
                clientName={clientName}
                objectives={cv.objectives}
                requirements={cv.requirements}
                reviews={cv.reviews}
                signoff={cv.signoff}
                progress={cv.progress}
                preview
              />
            }
          />
        </TabPanel>
        <TabPanel tab="kanban">
          <PageHeader
            label="[ Kanban ]"
            title="Build board"
            description={tasks.length ? `${tasksDone} of ${tasks.length} tasks done. Client change requests land in To do automatically.` : "Add tasks, or ask Claude to break a module into tasks."}
          />
          <Kanban
            slug={slug}
            tasks={tasks}
            objectives={objectives.map((o) => ({ id: o.id, title: o.title }))}
            requirements={requirements.map((r) => ({ id: r.id, title: r.title, objective_id: r.objective_id }))}
            team={team.map((m) => ({ id: m.id, name: m.name, role: m.role, active: m.active, color: m.color }))}
          />
        </TabPanel>
        <TabPanel tab="timeline">
          <PageHeader
            label="[ Timeline ]"
            title="Timeline"
            description="Each objective on a calendar. Set or change dates right here; the client sees the same timeline."
            actions={<ViewModeToggle />}
          />
          <ViewSwitch
            clientName={clientName}
            team={<Timeline slug={slug} objectives={objectives} progress={progress} editable />}
            client={<Timeline slug={slug} objectives={cv.objectives} progress={cv.progress} />}
          />
        </TabPanel>
        <TabPanel tab="reports">
          <PageHeader
            label="[ Weekly reports ]"
            title="Weekly reports"
            description="Drafts stay private. Publishing sends the report to the client's Weekly updates tab."
            actions={<ViewModeToggle />}
          />
          <ViewSwitch
            clientName={clientName}
            team={<WeeklyReports slug={slug} reports={weeklyReports} clientHref={`/${slug}`} />}
            client={<UpdatesTab reports={cv.reports} />}
          />
        </TabPanel>
        <TabPanel tab="meetings">
          <PageHeader label="[ Meetings ]" title="Meeting transcripts" description="Source material Claude uses to draft OKRs, questions, and client details." />
          <DevMeetings slug={slug} meetings={meetings} />
        </TabPanel>
      </Shell>
    </TabsProvider>
    </ReviewerProvider>
    </ViewModeProvider>
  );
}
