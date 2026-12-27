import "server-only";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import * as data from "./data";
import { DEPARTMENTS, DETAIL_FIELDS, TASK_COLUMNS, baseUrl } from "./constants";
import { groupByObjective } from "@/components/client/format";
import { progressMap } from "./okr";

const INSTRUCTIONS = `TehcHouse client dashboard. One workspace per client.
- Client page: <base>/<slug> (Overview, OKRs, Timeline, Weekly updates). Team page: <base>/<slug>/dev.
- Scope is written as OKRs: objectives (outcomes, with start and end dates for the Timeline) each holding key results (what must be true for the objective to be done). Clients approve or request changes per key result.
- Meeting flow: add_meeting (or use an existing meeting), get_workspace to see the current state, then update via upsert_objective, upsert_key_result, upsert_question, update_onboarding. Always set source_meeting_id on key results.
- Every key result you write becomes "Needs review" and must be approved by the client. You cannot change confirmed key results; tell the team instead.
- The dashboard is in English. Write all titles, descriptions, and questions in English, even if the meeting was in another language.
- Writing good OKRs: 4 to 7 objectives per project. An objective is an outcome for the client's business in plain words ("No site runs for long without a signed SPK"), never a feature or module name. Each objective has 2 to 4 key results; a key result is a checkable result with a number, deadline or pass/fail test ("Finance verifies every SPK within 1 working day"), never a task or a feature list.
- Key result descriptions are read by the client, short, in this shape: "Includes:" bullets (the scope), "Done when:" bullets (UAT checks), and optionally one "To confirm: ..." line for an assumption the client approves with the key result. Put technical detail in tech_notes.
- Things that aren't OKRs go to update_onboarding: out_of_scope (not included), needs_from_client (materials, access, decisions owed), key_terms (glossary).
- Before adding, check get_workspace to avoid duplicates; update existing items by id.
- Important links (upsert_link): Drive, Figma, repos, staging. client_visible defaults to false (team only).
- Client details (update_onboarding): fields marked public are shown to the client; keep internal notes in the private fields.
- Kanban (upsert_task): break key results into concrete build tasks linked by key_result_id (or objective_id when no single key result fits). Linked done tasks drive key result progress. Statuses: backlog (not planned yet), todo (ready to pick up), in_progress, needs_approval (a draft waiting for a person), done. Assign tasks by team member name; call list_team to see who is on the team.
- Agent work: when you act as a department agent, set department on the task, put the full draft and its source links in description, assign the approver, and move it to needs_approval. Only people approve: you can't mark agent tasks done, and you can't change a task that is approved. If a task has a review_note, it was sent back: fix it and move it to needs_approval again.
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
        "Full contents of one workspace: client details, OKRs (objectives with dates and progress, each with key results: id, status, tech notes, progress, latest change request), important links, questions, documents, tasks, and meetings (without transcripts).",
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
          okrs: (() => {
            const progress = progressMap(b.objectives, b.requirements, b.tasks);
            const krOut = (r: (typeof b.requirements)[number]) => {
              const rv = lastReview.get(r.id);
              const p = progress.kr[r.id];
              return {
                id: r.id,
                title: r.title,
                description: r.description,
                tech_notes: r.tech_notes,
                status: r.status,
                progress: p.value,
                progress_source: p.manual ? "manual" : `${p.done}/${p.total} linked tasks done`,
                sort_order: r.sort_order,
                last_review: rv ? { action: rv.action, comment: rv.comment, by: rv.reviewer_name } : null,
              };
            };
            return groupByObjective(b.objectives, b.requirements).map((g) => ({
              objective_id: g.objective?.id ?? null,
              objective: g.title,
              description: g.objective?.description ?? "",
              start_date: g.objective?.start_date ?? null,
              end_date: g.objective?.end_date ?? null,
              progress: g.objective ? progress.objective[g.objective.id].value : null,
              key_results: g.items.map(krOut),
            }));
          })(),
          important_links: b.links.map((l) => ({ id: l.id, label: l.label, url: l.url, client_visible: l.client_visible })),
          questions: b.questions.map((q) => ({ id: q.id, question: q.question, answer: q.answer, answered_by: q.answered_by })),
          documents: b.documents.map((d) => ({ name: d.name, uploaded_by: d.uploaded_by })),
          meetings: b.meetings.map((m) => ({ id: m.id, title: m.title, date: m.meeting_date })),
          tasks: b.tasks.map((t) => ({
            id: t.id,
            title: t.title,
            status: t.status,
            department: t.department,
            approved_at: t.approved_at,
            // Enough for an agent to pick up its own open drafts in a new session.
            ...(t.department && t.status !== "done" ? { description: t.description, review_note: t.review_note } : {}),
            assignees: t.assignee ? t.assignee.split(", ") : [],
            due_date: t.due_date,
            key_result_id: t.requirement_id,
            objective_id: t.objective_id,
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
    "upsert_objective",
    {
      title: "Add or update objective",
      description:
        "An objective is an outcome the project delivers; key results sit under it. Without id: add one (title required). With id: update only the fields you send. Dates place it on the client's Timeline.",
      inputSchema: {
        slug: slugArg,
        id: z.string().uuid().optional(),
        title: z.string().optional().describe("Outcome in plain language, e.g. 'Guests can book and pay on the website'"),
        description: z.string().optional().describe("Shown to the client"),
        start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional().describe("YYYY-MM-DD; null clears"),
        end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional().describe("YYYY-MM-DD; null clears"),
        sort_order: z.number().int().optional(),
      },
    },
    ({ slug, ...input }) =>
      safe(async () => {
        const o = await data.upsertObjective(slug, input, "ai");
        return { id: o.id, title: o.title, start_date: o.start_date, end_date: o.end_date };
      }),
  );

  server.registerTool(
    "upsert_key_result",
    {
      title: "Add or update key result",
      description:
        "A key result is a checkable result under an objective. Without id: add one (objective_id or objective title, plus title). With id: update only the fields you send. Changing title or description sends it back for client review; tech_notes, progress and moving objectives don't. Confirmed key results cannot be changed.",
      inputSchema: {
        slug: slugArg,
        id: z.string().uuid().optional(),
        objective_id: z.string().uuid().optional(),
        objective: z.string().optional().describe("Objective title; created if it doesn't exist yet. Use objective_id when you have it."),
        title: z.string().optional(),
        description: z.string().optional().describe("Read by the client, plain business language"),
        tech_notes: z.string().optional().describe("Internal, never shown to the client"),
        progress_override: z.number().min(0).max(100).nullable().optional().describe("0 to 100 to set progress by hand; null goes back to linked tasks"),
        sort_order: z.number().int().optional(),
        source_meeting_id: z.string().uuid().optional(),
      },
    },
    ({ slug, ...input }) =>
      safe(async () => {
        const r = await data.upsertRequirement(slug, input, "ai");
        return { id: r.id, objective_id: r.objective_id, title: r.title, status: r.status };
      }),
  );

  server.registerTool(
    "upsert_link",
    {
      title: "Add or update important link",
      description: "Links shown on the workspace Overview with the provider's logo (Google Drive, Figma, GitHub...). Without id: add one (url required). client_visible defaults to false.",
      inputSchema: {
        slug: slugArg,
        id: z.string().uuid().optional(),
        url: z.string().optional(),
        label: z.string().optional(),
        client_visible: z.boolean().optional(),
      },
    },
    ({ slug, ...input }) =>
      safe(async () => {
        const l = await data.upsertLink(slug, input);
        return { id: l.id, label: l.label, url: l.url, client_visible: l.client_visible };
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
        status: z.enum(TASK_COLUMNS.map((c) => c.key)).optional(),
        department: z
          .enum(DEPARTMENTS.map((d) => d.key))
          .optional()
          .describe("Set for agent work. Agent tasks go to needs_approval, never straight to done."),
        assignees: z
          .array(z.string())
          .optional()
          .describe("Team member names from list_team. Replaces everyone assigned; an empty list unassigns."),
        assignee: z.string().optional().describe("Single team member name (older form). Empty string unassigns."),
        due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("YYYY-MM-DD"),
        key_result_id: z.string().uuid().nullable().optional().describe("Key result this task delivers; null unlinks"),
        objective_id: z.string().uuid().nullable().optional().describe("Objective, when no single key result fits"),
      },
    },
    ({ slug, ...input }) =>
      safe(async () => {
        const { key_result_id, ...rest } = input;
        const t = await data.upsertTask(slug, { ...rest, ...(key_result_id !== undefined ? { requirement_id: key_result_id } : {}) }, "ai");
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
