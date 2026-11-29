import "server-only";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import * as data from "./data";
import { ONBOARDING_FIELDS, baseUrl } from "./constants";

const INSTRUCTIONS = `TehcHouse client dashboard. One workspace per client.
- Client page: <base>/<slug> (Onboarding, PRD). Team page: <base>/<slug>/dev.
- Meeting flow: add_meeting (or use an existing meeting), get_workspace to see the current state, then update via upsert_requirement, upsert_question, update_onboarding. Always set source_meeting_id.
- Every requirement you write becomes "Needs review" and must be approved by the client. You cannot change confirmed items; tell the team instead.
- The dashboard is in English. Write all titles, descriptions, and questions in English, even if the meeting was in another language.
- Requirement descriptions are read by the client: plain business language, short. Put technical detail in tech_notes.
- Before adding a requirement, check get_workspace to avoid duplicates; update existing items by id.`;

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
      description: "Create a new client workspace. Returns the slug, client link, and dev link.",
      inputSchema: {
        client_name: z.string().describe("Client name, e.g. PT JISS Indonesia Sejahtera"),
        logo_url: z.string().url().optional(),
      },
    },
    ({ client_name, logo_url }) =>
      safe(async () => {
        const ws = await data.createWorkspace(client_name, logo_url);
        return { slug: ws.slug, client_name: ws.client_name, ...links(ws.slug) };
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
          onboarding_fields: ONBOARDING_FIELDS.map((f) => ({
            key: f.key,
            label: f.label,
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
      description: `Fill in the client's company details. Valid keys: ${ONBOARDING_FIELDS.map((f) => f.key).join(", ")}. An empty string clears the field.`,
      inputSchema: { slug: slugArg, fields: z.record(z.string(), z.string()) },
    },
    ({ slug, fields }) =>
      safe(async () => {
        const ws = await data.updateOnboarding(slug, fields);
        return ws.onboarding;
      }),
  );

  return server;
}
