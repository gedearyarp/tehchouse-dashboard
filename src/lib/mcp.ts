import "server-only";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import * as data from "./data";
import { DETAIL_FIELDS, baseUrl } from "./constants";

const INSTRUCTIONS = `TehcHouse client dashboard. One workspace per client.
- Client page: <base>/<slug> (Onboarding, PRD). Team page: <base>/<slug>/dev.
- Meeting flow: add_meeting (or use an existing meeting), get_workspace to see the current state, then update via upsert_requirement, upsert_question, update_onboarding. Always set source_meeting_id.
- Every requirement you write becomes "Needs review" and must be approved by the client. You cannot change confirmed items; tell the team instead.
- The dashboard is in English. Write all titles, descriptions, and questions in English, even if the meeting was in another language.
- Requirement descriptions are read by the client: plain business language, short. Put technical detail in tech_notes.
- Before adding a requirement, check get_workspace to avoid duplicates; update existing items by id.
- Client details (update_onboarding): fields marked public are shown to the client; keep internal notes in the private fields.
- Kanban (upsert_task): break requirements into concrete build tasks linked by requirement_id. Statuses: backlog (not planned yet), todo (ready to pick up), in_progress, done. Assign tasks by team member name; call list_team to see who is on the team.
- Weekly reports (draft_weekly_report): write drafts only; the team reviews and publishes them. Use short bullet lines starting with "- ". Base "done" and "in_progress" on the board.`;

function ok(value: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }] };
}

async function safe(fn: () => Promise<unknown>) {
  try {
    return ok(await fn());
  } catch (e) {
    const message = e instanceof data.UserError ? e.message : "Server error";
    if (!(e instanceof data.UserError)) console.error(e);
    return { content: [{ type: "text" as const, text: message }], isError: true };
  }
}

function links(slug: string) {
  return { client_url: `${baseUrl()}/${slug}`, dev_url: `${baseUrl()}/${slug}/dev` };
}

const slugArg = z.string().describe("Workspace slug, e.g. jiss-7f3k9q2m");

export function buildMcpServer(): McpServer {
  const server = new McpServer({ name: "tehchouse-dashboard", version: "1.0.0" }, { instructions: INSTRUCTIONS });

  server.registerTool(
    "create_workspace",
    {
      title: "Create client workspace",
      description: "Create a new client workspace. Returns the slug, client link, and dev link. The client can't open their page until the team sets a password on the dashboard home page.",
      inputSchema: {
        client_name: z.string().describe("Client name, e.g. PT JISS Indonesia Sejahtera"),
        slug: z.string().optional().describe("Link, e.g. jiss-sejahtera. Defaults to one made from the client name."),
        logo_url: z.string().url().optional(),
      },
    },
    ({ client_name, slug, logo_url }) =>
      safe(async () => {
        const ws = await data.createWorkspace(client_name, logo_url, { slug });
        return { slug: ws.slug, client_name: ws.client_name, ...links(ws.slug), note: "Set the client password on the dashboard home page (Clients > Set password) before sharing the link." };
      }),
  );

  server.registerTool(
    "list_workspaces",
    { title: "List workspaces", description: "All active workspaces with their links.", inputSchema: {} },
    () =>
      safe(async () =>
        (await data.listWorkspaces()).map((w) => ({
          slug: w.slug,
          client_name: w.client_name,
          signed_off: !!w.signoff,
          has_client_password: !!w.password_hash,
          ...links(w.slug),
        })),
      ),
  );

  server.registerTool(
    "get_workspace",
    {
      title: "Read workspace",
      description:
        "Full contents of one workspace: onboarding, requirements (with id, status, tech notes, latest change request), questions, documents, and meetings (without transcripts).",
      inputSchema: { slug: slugArg },
    },
    ({ slug }) =>
      safe(async () => {
        const b = await data.getWorkspaceBundle(slug, { includeMeetings: true });
        if (!b) throw new data.UserError(`Workspace "${slug}" not found`);
        const lastReview = new Map<string, (typeof b.reviews)[number]>();
        for (const r of b.reviews) if (!lastReview.has(r.requirement_id)) lastReview.set(r.requirement_id, r);
        return {
          slug,
          client_name: b.workspace.client_name,
          ...links(slug),
          client_details: DETAIL_FIELDS.map((f) => ({
            key: f.key,
            label: f.label,
            shown_to_client: f.public,
            value: b.workspace.onboarding[f.key] ?? null,
          })),
          signoff: b.workspace.signoff ? { name: b.workspace.signoff.name, at: b.workspace.signoff.at } : null,
          requirements: b.requirements.map((r) => {
            const rv = lastReview.get(r.id);
            return {
              id: r.id,
              module: r.module,
              title: r.title,
              description: r.description,
              tech_notes: r.tech_notes,
              status: r.status,
              sort_order: r.sort_order,
              last_review: rv ? { action: rv.action, comment: rv.comment, by: rv.reviewer_name } : null,
            };
          }),
          questions: b.questions.map((q) => ({ id: q.id, question: q.question, answer: q.answer, answered_by: q.answered_by })),
          documents: b.documents.map((d) => ({ name: d.name, uploaded_by: d.uploaded_by })),
          meetings: b.meetings.map((m) => ({ id: m.id, title: m.title, date: m.meeting_date })),
          tasks: b.tasks.map((t) => ({
            id: t.id,
            title: t.title,
            status: t.status,
            assignees: t.assignee ? t.assignee.split(", ") : [],
            due_date: t.due_date,
            requirement_id: t.requirement_id,
            completed_at: t.completed_at,
          })),
          weekly_reports: b.weeklyReports.slice(0, 4).map((r) => ({
            id: r.id,
            week_start: r.week_start,
            status: r.status,
            summary: r.summary,
          })),
        };
      }),
  );

  server.registerTool(
    "add_meeting",
    {
      title: "Save meeting",
      description: "Save a meeting transcript or notes to the workspace. Use the returned id as source_meeting_id.",
      inputSchema: {
        slug: slugArg,
        title: z.string(),
        transcript: z.string(),
        meeting_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("YYYY-MM-DD, defaults to today"),
      },
    },
    ({ slug, ...input }) =>
      safe(async () => {
        const m = await data.addMeeting(slug, input);
        return { meeting_id: m.id, title: m.title, date: m.meeting_date };
      }),
  );

  server.registerTool(
    "get_meeting",
    {
      title: "Read meeting transcript",
      description: "Get the full transcript of one meeting.",
      inputSchema: { slug: slugArg, meeting_id: z.string().uuid() },
    },
    ({ slug, meeting_id }) => safe(() => data.getMeeting(slug, meeting_id)),
  );

  server.registerTool(
    "upsert_requirement",
    {
      title: "Add or update requirement",
      description:
        "Without id: add a new requirement (module and title required). With id: update only the fields you send. The result needs client review again, unless only tech_notes changed. Confirmed items cannot be changed.",
      inputSchema: {
        slug: slugArg,
        id: z.string().uuid().optional(),
        module: z.string().optional().describe("Module name, e.g. 'Work Orders' or 'Attendance'"),
        title: z.string().optional(),
        description: z.string().optional().describe("Read by the client, plain business language"),
        tech_notes: z.string().optional().describe("Internal, never shown to the client"),
        sort_order: z.number().int().optional(),
        source_meeting_id: z.string().uuid().optional(),
      },
    },
    ({ slug, ...input }) =>
      safe(async () => {
        const r = await data.upsertRequirement(slug, input, "ai");
        return { id: r.id, module: r.module, title: r.title, status: r.status };
      }),
  );

  server.registerTool(
    "upsert_question",
    {
      title: "Add or answer question",
      description:
        "Without id: add a question for the client. With id: edit the question or record an answer (e.g. the client answered it in a meeting).",
      inputSchema: {
        slug: slugArg,
        id: z.string().uuid().optional(),
        question: z.string().optional(),
        answer: z.string().optional(),
        source_meeting_id: z.string().uuid().optional(),
      },
    },
    ({ slug, answer, ...input }) =>
      safe(async () => {
        const q = await data.upsertQuestion(slug, {
          ...input,
          ...(answer !== undefined ? { answer, answered_by: "from meeting (AI)" } : {}),
        });
        return { id: q.id, question: q.question, answer: q.answer };
      }),
  );

  server.registerTool(
    "update_onboarding",
    {
      title: "Update onboarding details",
      description: `Fill in client details. Public keys (shown to the client): ${DETAIL_FIELDS.filter((f) => f.public).map((f) => f.key).join(", ")}. Team-only keys: ${DETAIL_FIELDS.filter((f) => !f.public).map((f) => f.key).join(", ")}. An empty string clears the field.`,
      inputSchema: { slug: slugArg, fields: z.record(z.string(), z.string()) },
    },
    ({ slug, fields }) =>
      safe(async () => {
        const ws = await data.updateOnboarding(slug, fields);
        return ws.onboarding;
      }),
  );

  server.registerTool(
    "upsert_task",
    {
      title: "Add or update Kanban task",
      description:
        "Without id: add a task (title required, defaults to todo). With id: update only the fields you send, including moving it between columns via status.",
      inputSchema: {
        slug: slugArg,
        id: z.string().uuid().optional(),
        title: z.string().optional(),
        description: z.string().optional(),
        status: z.enum(["backlog", "todo", "in_progress", "done"]).optional(),
        assignees: z
          .array(z.string())
          .optional()
          .describe("Team member names from list_team. Replaces everyone assigned; an empty list unassigns."),
        assignee: z.string().optional().describe("Single team member name (older form). Empty string unassigns."),
        due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("YYYY-MM-DD"),
        requirement_id: z.string().uuid().optional(),
      },
    },
    ({ slug, ...input }) =>
      safe(async () => {
        const t = await data.upsertTask(slug, input, "ai");
        return { id: t.id, title: t.title, status: t.status };
      }),
  );

  server.registerTool(
    "list_team",
    {
      title: "List team members",
      description: "TehcHouse team members who can be assigned Kanban tasks, with their open task count across all clients.",
      inputSchema: {},
    },
    () =>
      safe(async () => {
        const [team, overview] = await Promise.all([data.listTeam(), data.getStudioOverview(data.weekStartOf())]);
        return team.map((m) => ({
          name: m.name,
          role: m.role,
          open_tasks: overview.openTasks.filter((t) => t.assignee_ids.includes(m.id)).length,
        }));
      }),
  );

  server.registerTool(
    "draft_weekly_report",
    {
      title: "Draft weekly report",
      description:
        "Create or update the draft report for a week (Monday-based). Only fields you send are changed. Published reports can't be edited by AI. The team publishes it to the client.",
      inputSchema: {
        slug: slugArg,
        week_start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("Any date in the week, defaults to this week"),
        summary: z.string().optional(),
        done: z.string().optional(),
        in_progress: z.string().optional(),
        needs_from_client: z.string().optional().describe("Highlighted to the client. Leave empty if nothing is needed."),
        next_week: z.string().optional(),
      },
    },
    ({ slug, ...input }) =>
      safe(async () => {
        const r = await data.saveWeeklyReport(slug, input, "ai");
        return { id: r.id, week_start: r.week_start, status: r.status, dev_url: `${links(slug).dev_url}?tab=reports` };
      }),
  );

  return server;
}
