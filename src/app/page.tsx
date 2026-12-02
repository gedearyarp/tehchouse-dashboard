import { getStudioOverview } from "@/lib/data";
import { baseUrl } from "@/lib/constants";
import { Shell, PageHeader, type NavItem } from "@/components/Shell";
import { TabPanel, TabsProvider } from "@/components/Tabs";
import { ClientsPanel } from "@/components/hq/ClientsPanel";
import { WorkloadPanel } from "@/components/hq/WorkloadPanel";
import { TeamPanel } from "@/components/hq/TeamPanel";
import { currentWeekStart } from "@/components/client/weeks";

export const dynamic = "force-dynamic";
export const metadata = { title: "Studio / TehcHouse" };

const TABS = ["clients", "workload", "team"] as const;
type Tab = (typeof TABS)[number];

export default async function StudioHome({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab: tabParam } = await searchParams;
  const tab: Tab = TABS.includes(tabParam as Tab) ? (tabParam as Tab) : "clients";
  const { clients, team, openTasks } = await getStudioOverview(currentWeekStart());

  const activeClients = clients.filter((c) => !c.workspace.archived);
  const activeTeam = team.filter((m) => m.active);
  const openCounts: Record<string, number> = {};
  for (const t of openTasks) if (t.assignee_id) openCounts[t.assignee_id] = (openCounts[t.assignee_id] ?? 0) + 1;
  const unassigned = openTasks.filter((t) => !t.assignee_id || !activeTeam.some((m) => m.id === t.assignee_id)).length;
  const reportsMissing = activeClients.filter((c) => c.thisWeekReport !== "published" && c.tasks.total > 0).length;

  const items: NavItem[] = [
    { key: "clients", label: "Clients", href: "/", meta: String(activeClients.length), attention: reportsMissing > 0 },
    { key: "workload", label: "Workload", href: "/?tab=workload", meta: String(openTasks.length), attention: unassigned > 0 },
    { key: "team", label: "Team", href: "/?tab=team", meta: String(activeTeam.length) },
  ];

  return (
    <TabsProvider initial={tab} tabs={TABS}>
      <Shell
        clientName="TehcHouse"
        mode="studio"
        items={items}
        active={tab}
        footer={<p className="text-xs leading-relaxed text-ink-4">Internal page. Anyone with this URL can see it, so don&apos;t share it outside the team.</p>}
      >
        <TabPanel tab="clients">
          <PageHeader
            label="[ Clients ]"
            title="Client workspaces"
            description={
              activeClients.length
                ? `${activeClients.length} active client${activeClients.length > 1 ? "s" : ""}.${reportsMissing ? ` ${reportsMissing} still need this week's report published.` : ""}`
                : "Create a workspace for each client. You'll get a link for the client and one for the team."
            }
          />
          <ClientsPanel clients={clients} origin={baseUrl()} />
        </TabPanel>
        <TabPanel tab="workload">
          <PageHeader
            label="[ Workload ]"
            title="Who's working on what"
            description={`${openTasks.length} open task${openTasks.length === 1 ? "" : "s"} across all clients${unassigned ? `, ${unassigned} unassigned` : ""}. Sorted by load.`}
          />
          <WorkloadPanel team={team} tasks={openTasks} />
        </TabPanel>
        <TabPanel tab="team">
          <PageHeader
            label="[ Team ]"
            title="Team"
            description="Everyone here appears in the assignee list on every client's Kanban."
          />
          <TeamPanel team={team} openCounts={openCounts} />
        </TabPanel>
      </Shell>
    </TabsProvider>
  );
}
