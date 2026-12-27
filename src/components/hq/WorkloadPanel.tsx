import { CalendarDays } from "lucide-react";
import type { TeamMember } from "@/lib/types";
import type { WorkloadTask } from "@/lib/data";
import { awaitingApproval } from "@/lib/approval";
import { TASK_COLUMNS, TASK_DOT } from "@/lib/constants";
import { formatDate } from "@/components/client/format";
import { MemberBadge } from "@/components/MemberBadge";

type Group = { key: string; name: string; role: string | null; color: string | null; tasks: WorkloadTask[] };

const today = () => new Date().toISOString().slice(0, 10);

export function WorkloadPanel({ team, tasks }: { team: TeamMember[]; tasks: WorkloadTask[] }) {
  const t = today();
  const isOverdue = (x: WorkloadTask) => !!x.due_date && x.due_date < t;
  const groups: Group[] = team
    .filter((m) => m.active)
    .map((m) => ({ key: m.id, name: m.name, role: m.role, color: m.color, tasks: tasks.filter((x) => x.assignee_ids.includes(m.id)) }));
  const unassigned = tasks.filter((x) => !x.assignee_ids.some((id) => team.some((m) => m.id === id && m.active)));
  if (unassigned.length) groups.push({ key: "unassigned", name: "Unassigned", role: null, color: null, tasks: unassigned });
  groups.sort((a, b) => (a.key === "unassigned" ? 1 : b.key === "unassigned" ? -1 : b.tasks.length - a.tasks.length));
  const max = Math.max(1, ...groups.map((g) => g.tasks.length));

  if (team.filter((m) => m.active).length === 0 && tasks.length === 0) {
    return (
      <div className="panel text-sm leading-relaxed text-ink-2">
        Add your team in the Team tab, then assign tasks on each client&apos;s Kanban. Open tasks per person show up here.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {groups.map((g) => {
        const sorted = [...g.tasks].sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"));
        const overdue = g.tasks.filter(isOverdue).length;
        const toApprove = g.tasks.filter(awaitingApproval).length;
        const doing = g.tasks.filter((x) => x.status === "in_progress").length;
        return (
          <details key={g.key} className="group border border-line bg-surface/80" open={g.tasks.length > 0 && g.tasks.length <= 6}>
            <summary className="grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-3 p-5 sm:grid-cols-[minmax(0,220px)_minmax(0,1fr)_auto] [&::-webkit-details-marker]:hidden">
              <div className="flex min-w-0 items-center gap-3">
                {g.key !== "unassigned" && <MemberBadge name={g.name} color={g.color} size="md" />}
                <div className="min-w-0">
                  <p className={`truncate font-medium ${g.key === "unassigned" ? "text-ink-3" : "text-ink"}`}>{g.name}</p>
                  {g.role && <p className="truncate text-xs text-ink-4">{g.role}</p>}
                </div>
              </div>
              <div className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto">
                <div className="h-2 w-full bg-line" aria-hidden="true">
                  <div className="flex h-full" style={{ width: `${(g.tasks.length / max) * 100}%` }}>
                    <div className="h-full bg-orange" style={{ flex: doing }} />
                    <div className="h-full bg-ink-4" style={{ flex: g.tasks.length - doing }} />
                  </div>
                </div>
              </div>
              <div className="text-right text-xs">
                <span className="font-mono text-sm text-ink">{g.tasks.length}</span>
                <span className="ml-1 text-ink-4">open</span>
                {toApprove > 0 && <span className="ml-2 text-orange">{toApprove} to approve</span>}
                {overdue > 0 && <span className="ml-2 text-danger">{overdue} overdue</span>}
              </div>
            </summary>
            {sorted.length > 0 && (
              <ul className="divide-y divide-line border-t border-line">
                {sorted.map((x) => (
                  <li key={x.id}>
                    <a
                      href={`/${x.slug}/dev?tab=kanban`}
                      className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-5 py-3 text-sm transition-colors hover:bg-surface-2"
                    >
                      <span
                        className={`h-2 w-2 ${TASK_DOT[x.status]}`}
                        title={x.status === "needs_approval" && x.approved_at ? "Approved" : TASK_COLUMNS.find((c) => c.key === x.status)?.label}
                      />
                      <span className="min-w-0">
                        <span className="block truncate text-ink">{x.title}</span>
                        <span className="block truncate text-xs text-ink-4">
                          {x.client_name}
                          {g.key === "unassigned" && x.assignee ? ` / was "${x.assignee}"` : ""}
                        </span>
                      </span>
                      {x.due_date ? (
                        <span className={`inline-flex items-center gap-1 text-xs ${isOverdue(x) ? "text-danger" : "text-ink-3"}`}>
                          <CalendarDays size={12} /> {formatDate(x.due_date)}
                        </span>
                      ) : (
                        <span />
                      )}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </details>
        );
      })}
      <p className="flex flex-wrap items-center gap-4 text-xs text-ink-4">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 bg-orange" /> In progress
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 border-2 border-orange" /> Needs approval
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 bg-ink-2" /> To do
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 bg-ink-4" /> Backlog
        </span>
        <span>Done tasks aren&apos;t counted. Archived clients are excluded.</span>
      </p>
    </div>
  );
}
