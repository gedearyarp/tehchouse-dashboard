import "server-only";
import { cache } from "react";
import { db, DOCUMENTS_BUCKET } from "./supabase";
import { DEPARTMENTS, ONBOARDING_FIELDS, TASK_COLUMNS } from "./constants";
import { aiBlockReason, approvalOnMove, awaitingApproval } from "./approval";
import { isMemberColor, nextMemberColor } from "./colors";
import { suggestSlug } from "./slug";
import { MIN_WORKSPACE_PASSWORD, hashPassword } from "./workspace-auth";
import type {
  Department,
  DocumentRow,
  ImportantLink,
  Meeting,
  Objective,
  Question,
  Requirement,
  Review,
  Task,
  TaskStatus,
  TeamMember,
  WeeklyReport,
  Workspace,
} from "./types";

/** Error yang aman ditampilkan ke user atau ke AI. */
export class UserError extends Error {}


const RESERVED_SLUGS = new Set(["login", "api", "dev", "_next", "favicon.ico", "robots.txt", "logo.svg"]);

export function makeSlug(clientName: string): string {
  return suggestSlug(clientName);
}

export function validateSlug(slug: string): string {
  const s = slug.trim().toLowerCase();
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(s) || s.length < 2 || s.length > 48) {
    throw new UserError("Link must be 2-48 characters: lowercase letters, numbers, and single dashes, e.g. jiss-sejahtera");
  }
  if (RESERVED_SLUGS.has(s)) throw new UserError(`"${s}" is reserved, pick another link`);
  return s;
}

/** Adds -2, -3, ... when the slug is already taken. */
async function uniqueSlug(base: string, exceptId?: string): Promise<string> {
  const rows = check(await db().from("dash_workspaces").select("id, slug").like("slug", `${base}%`)) as { id: string; slug: string }[];
  const taken = new Set(rows.filter((r) => r.id !== exceptId).map((r) => r.slug));
  if (!taken.has(base)) return base;
  for (let i = 2; ; i++) if (!taken.has(`${base}-${i}`)) return `${base}-${i}`;
}

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

// ---------- Workspaces ----------

export async function createWorkspace(
  clientName: string,
  logoUrl?: string | null,
  opts: { slug?: string | null; password?: string | null } = {},
): Promise<Workspace> {
  const name = clientName.trim();
  if (!name) throw new UserError("Client name is required");
  let slug: string;
  if (opts.slug?.trim()) {
    slug = validateSlug(opts.slug);
    const clash = check(await db().from("dash_workspaces").select("id").eq("slug", slug).maybeSingle());
    if (clash) throw new UserError(`The link "${slug}" is already used by another client`);
  } else {
    slug = await uniqueSlug(validateSlug(makeSlug(name)));
  }
  const pw = await passwordFields(opts.password);
  return check(
    await db()
      .from("dash_workspaces")
      .insert({ slug, client_name: name, logo_url: logoUrl ?? null, ...(pw ?? {}) })
      .select()
      .single(),
  ) as Workspace;
}

async function passwordFields(password: string | null | undefined) {
  if (!password) return null;
  if (password.length < MIN_WORKSPACE_PASSWORD) throw new UserError(`Password must be at least ${MIN_WORKSPACE_PASSWORD} characters`);
  return { password_hash: await hashPassword(password), password_updated_at: new Date().toISOString() };
}

/** Sets or clears the client password. Changing it signs out everyone using the old one. */
export async function setWorkspacePassword(id: string, password: string | null): Promise<void> {
  const fields = (await passwordFields(password)) ?? { password_hash: null, password_updated_at: null };
  check(await db().from("dash_workspaces").update(fields).eq("id", id));
}

export async function setWorkspaceSlug(id: string, slug: string): Promise<string> {
  const s = validateSlug(slug);
  const clash = check(await db().from("dash_workspaces").select("id").eq("slug", s).neq("id", id).maybeSingle());
  if (clash) throw new UserError(`The link "${s}" is already used by another client`);
  check(await db().from("dash_workspaces").update({ slug: s }).eq("id", id));
  return s;
}

export async function setWorkspaceArchived(id: string, archived: boolean): Promise<void> {
  check(await db().from("dash_workspaces").update({ archived }).eq("id", id));
}

export async function listWorkspaces(includeArchived = false): Promise<Workspace[]> {
  let q = db().from("dash_workspaces").select("*").order("created_at", { ascending: false });
  if (!includeArchived) q = q.eq("archived", false);
  return check(await q) as Workspace[];
}

/** Cached per request, so the page and its metadata share one query. */
export const getWorkspace = cache(async (slug: string): Promise<Workspace | null> => {
  return check(await db().from("dash_workspaces").select("*").eq("slug", slug).maybeSingle()) as Workspace | null;
});

async function requireWorkspace(slug: string): Promise<Workspace> {
  const ws = await getWorkspace(slug);
  if (!ws) throw new UserError(`Workspace "${slug}" not found`);
  return ws;
}

export interface WorkspaceBundle {
  workspace: Workspace;
  objectives: Objective[];
  /** Key results. */
  requirements: Requirement[];
  links: ImportantLink[];
  reviews: Review[];
  questions: Question[];
  documents: DocumentRow[];
  meetings: Meeting[];
  tasks: Task[];
  weeklyReports: WeeklyReport[];
}

export async function getWorkspaceBundle(
  slug: string,
  opts: { includeMeetings?: boolean } = {},
): Promise<WorkspaceBundle | null> {
  const workspace = await getWorkspace(slug);
  if (!workspace) return null;
  const id = workspace.id;
  const [objectives, requirements, links, reviews, questions, documents, meetings, tasks, weeklyReports] = await Promise.all([
    db().from("dash_objectives").select("*").eq("workspace_id", id).order("sort_order").order("created_at").then(check),
    db().from("dash_requirements").select("*").eq("workspace_id", id).order("sort_order").order("created_at").then(check),
    db().from("dash_links").select("*").eq("workspace_id", id).order("sort_order").order("created_at").then(check),
    db().from("dash_reviews").select("*").eq("workspace_id", id).order("created_at", { ascending: false }).then(check),
    db().from("dash_questions").select("*").eq("workspace_id", id).order("created_at").then(check),
    db().from("dash_documents").select("*").eq("workspace_id", id).order("created_at", { ascending: false }).then(check),
    opts.includeMeetings
      ? db().from("dash_meetings").select("*").eq("workspace_id", id).order("meeting_date", { ascending: false }).then(check)
      : Promise.resolve([]),
    db().from("dash_tasks").select("*").eq("workspace_id", id).order("sort_order").order("created_at").then(check),
    db().from("dash_weekly_reports").select("*").eq("workspace_id", id).order("week_start", { ascending: false }).then(check),
  ]);
  return {
    workspace,
    objectives: objectives as Objective[],
    requirements: requirements as Requirement[],
    links: links as ImportantLink[],
    reviews: reviews as Review[],
    questions: questions as Question[],
    documents: documents as DocumentRow[],
    meetings: meetings as Meeting[],
    tasks: tasks as Task[],
    weeklyReports: weeklyReports as WeeklyReport[],
  };
}

// ---------- Onboarding ----------

const ALLOWED_ONBOARDING_KEYS = new Set(ONBOARDING_FIELDS.map((f) => f.key));

export async function updateOnboarding(slug: string, fields: Record<string, string>): Promise<Workspace> {
  const ws = await requireWorkspace(slug);
  const next = { ...ws.onboarding };
  for (const [k, v] of Object.entries(fields)) {
    if (!ALLOWED_ONBOARDING_KEYS.has(k)) continue;
    const val = String(v ?? "").trim();
    if (val) next[k] = val;
    else delete next[k];
  }
  return check(
    await db().from("dash_workspaces").update({ onboarding: next }).eq("id", ws.id).select().single(),
  ) as Workspace;
}

// ---------- Requirements ----------

export interface RequirementInput {
  id?: string;
  objective_id?: string;
  /** Objective title (used by AI). Matched case-insensitively; created if missing. */
  objective?: string;
  /** Legacy name for `objective`. */
  module?: string;
  /** 0 to 100, or null to go back to progress from linked tasks. */
  progress_override?: number | null;
  title?: string;
  description?: string;
  tech_notes?: string;
  sort_order?: number;
  source_meeting_id?: string | null;
}

/**
 * Tambah atau ubah requirement. Setiap perubahan mengembalikan status ke Draft.
 * AI tidak boleh mengubah item yang sudah Confirmed.
 */
export async function upsertRequirement(
  slug: string,
  input: RequirementInput,
  actor: "ai" | "tim",
): Promise<Requirement> {
  const ws = await requireWorkspace(slug);
  const patch: Record<string, unknown> = { updated_by: actor, updated_at: new Date().toISOString(), status: "draft" };
  for (const key of ["title", "description", "tech_notes", "sort_order", "source_meeting_id"] as const) {
    if (input[key] !== undefined) patch[key] = typeof input[key] === "string" ? (input[key] as string).trim() : input[key];
  }
  if (input.progress_override !== undefined) {
    const v = input.progress_override;
    if (v !== null && (!Number.isFinite(v) || v < 0 || v > 100)) throw new UserError("Progress must be between 0 and 100");
    patch.progress_override = v === null ? null : Math.round(v);
  }
  const objective = await resolveObjective(ws.id, input, actor);
  if (objective) {
    patch.objective_id = objective.id;
    patch.module = objective.title;
  }

  if (input.id) {
    const existing = check(
      await db().from("dash_requirements").select("*").eq("id", input.id).eq("workspace_id", ws.id).maybeSingle(),
    ) as Requirement | null;
    if (!existing) throw new UserError("Requirement not found in this workspace");
    if (actor === "ai" && existing.status === "confirmed") {
      throw new UserError(
        `"${existing.title}" is already confirmed by the client, so AI can't change it. Ask the team to edit it on the /dev page so the client can approve it again.`,
      );
    }
    // Tech notes, progress and moving between objectives don't change what the client agreed to.
    const internalOnly = Object.keys(input).every((k) =>
      ["id", "tech_notes", "progress_override", "objective_id", "objective", "module", "sort_order"].includes(k),
    );
    if (internalOnly) delete patch.status;
    const updated = check(await db().from("dash_requirements").update(patch).eq("id", existing.id).select().single()) as Requirement;
    if (objective && objective.id !== existing.objective_id) {
      check(await db().from("dash_tasks").update({ objective_id: objective.id }).eq("requirement_id", existing.id));
    }
    return updated;
  }

  if (!objective || !input.title?.trim()) throw new UserError("objective and title are required");
  return check(
    await db()
      .from("dash_requirements")
      .insert({ ...patch, workspace_id: ws.id })
      .select()
      .single(),
  ) as Requirement;
}

async function resolveObjective(workspaceId: string, input: RequirementInput, actor: string): Promise<Objective | null> {
  if (input.objective_id) {
    const o = check(
      await db().from("dash_objectives").select("*").eq("id", input.objective_id).eq("workspace_id", workspaceId).maybeSingle(),
    ) as Objective | null;
    if (!o) throw new UserError("Objective not found in this workspace");
    return o;
  }
  const title = (input.objective ?? input.module)?.trim();
  if (!title) return null;
  const all = check(await db().from("dash_objectives").select("*").eq("workspace_id", workspaceId)) as Objective[];
  const found = all.find((o) => o.title.toLowerCase() === title.toLowerCase());
  if (found) return found;
  const sort = Math.max(0, ...all.map((o) => o.sort_order)) + 10;
  return check(
    await db().from("dash_objectives").insert({ workspace_id: workspaceId, title, sort_order: sort, updated_by: actor }).select().single(),
  ) as Objective;
}

// ---------- Objectives ----------

export interface ObjectiveInput {
  id?: string;
  title?: string;
  description?: string;
  /** YYYY-MM-DD, or null to clear. */
  start_date?: string | null;
  end_date?: string | null;
  sort_order?: number;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export async function upsertObjective(slug: string, input: ObjectiveInput, actor: "ai" | "team"): Promise<Objective> {
  const ws = await requireWorkspace(slug);
  const patch: Record<string, unknown> = { updated_by: actor, updated_at: new Date().toISOString() };
  if (input.title !== undefined) {
    if (!input.title.trim()) throw new UserError("Objective title is required");
    patch.title = input.title.trim();
  }
  if (input.description !== undefined) patch.description = input.description.trim();
  for (const k of ["start_date", "end_date"] as const) {
    if (input[k] === undefined) continue;
    const v = input[k] || null;
    if (v && !DATE_RE.test(v)) throw new UserError(`${k} must be YYYY-MM-DD`);
    patch[k] = v;
  }
  if (input.sort_order !== undefined) patch.sort_order = input.sort_order;

  if (input.id) {
    const existing = check(
      await db().from("dash_objectives").select("*").eq("id", input.id).eq("workspace_id", ws.id).maybeSingle(),
    ) as Objective | null;
    if (!existing) throw new UserError("Objective not found in this workspace");
    const start = (patch.start_date !== undefined ? patch.start_date : existing.start_date) as string | null;
    const end = (patch.end_date !== undefined ? patch.end_date : existing.end_date) as string | null;
    if (start && end && end < start) throw new UserError("End date can't be before the start date");
    const o = check(await db().from("dash_objectives").update(patch).eq("id", existing.id).select().single()) as Objective;
    if (patch.title && patch.title !== existing.title) {
      check(await db().from("dash_requirements").update({ module: o.title }).eq("objective_id", o.id));
    }
    return o;
  }
  if (!patch.title) throw new UserError("Objective title is required");
  if (patch.start_date && patch.end_date && (patch.end_date as string) < (patch.start_date as string)) {
    throw new UserError("End date can't be before the start date");
  }
  if (patch.sort_order === undefined) {
    const last = check(
      await db().from("dash_objectives").select("sort_order").eq("workspace_id", ws.id).order("sort_order", { ascending: false }).limit(1).maybeSingle(),
    ) as { sort_order: number } | null;
    patch.sort_order = (last?.sort_order ?? 0) + 10;
  }
  return check(await db().from("dash_objectives").insert({ ...patch, workspace_id: ws.id }).select().single()) as Objective;
}

export async function deleteObjective(slug: string, id: string): Promise<void> {
  const ws = await requireWorkspace(slug);
  const krs = check(await db().from("dash_requirements").select("id").eq("objective_id", id).eq("workspace_id", ws.id)) as { id: string }[];
  if (krs.length) throw new UserError(`This objective still has ${krs.length} key result(s). Move or delete them first.`);
  check(await db().from("dash_objectives").delete().eq("id", id).eq("workspace_id", ws.id));
}

// ---------- Important links ----------

export interface LinkInput {
  id?: string;
  label?: string;
  url?: string;
  client_visible?: boolean;
  sort_order?: number;
}

function normalizeUrl(raw: string): string {
  const v = raw.trim();
  const withScheme = /^[a-z]+:\/\//i.test(v) ? v : `https://${v}`;
  let u: URL;
  try {
    u = new URL(withScheme);
  } catch {
    throw new UserError("Enter a valid link");
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") throw new UserError("Links must start with http or https");
  return u.toString();
}

export async function upsertLink(slug: string, input: LinkInput): Promise<ImportantLink> {
  const ws = await requireWorkspace(slug);
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (input.url !== undefined) patch.url = normalizeUrl(input.url);
  if (input.label !== undefined) patch.label = input.label.trim();
  if (input.client_visible !== undefined) patch.client_visible = input.client_visible;
  if (input.sort_order !== undefined) patch.sort_order = input.sort_order;
  if (input.id) {
    if (patch.label === "") throw new UserError("Give the link a name");
    return check(await db().from("dash_links").update(patch).eq("id", input.id).eq("workspace_id", ws.id).select().single()) as ImportantLink;
  }
  if (!patch.url) throw new UserError("Enter a link");
  if (!patch.label) patch.label = new URL(patch.url as string).hostname.replace(/^www\./, "");
  if (patch.sort_order === undefined) {
    const last = check(
      await db().from("dash_links").select("sort_order").eq("workspace_id", ws.id).order("sort_order", { ascending: false }).limit(1).maybeSingle(),
    ) as { sort_order: number } | null;
    patch.sort_order = (last?.sort_order ?? 0) + 10;
  }
  return check(await db().from("dash_links").insert({ ...patch, workspace_id: ws.id }).select().single()) as ImportantLink;
}

export async function deleteLink(slug: string, id: string): Promise<void> {
  const ws = await requireWorkspace(slug);
  check(await db().from("dash_links").delete().eq("id", id).eq("workspace_id", ws.id));
}

export async function deleteRequirement(slug: string, id: string): Promise<void> {
  const ws = await requireWorkspace(slug);
  check(await db().from("dash_requirements").delete().eq("id", id).eq("workspace_id", ws.id));
}

export async function reviewRequirement(
  slug: string,
  id: string,
  action: "setuju" | "revisi",
  reviewer: { name: string; title?: string | null },
  comment?: string | null,
): Promise<void> {
  const ws = await requireWorkspace(slug);
  if (!reviewer.name?.trim()) throw new UserError("Enter your name before reviewing");
  if (action === "revisi" && !comment?.trim()) throw new UserError("Describe what needs to change");
  const req = check(
    await db().from("dash_requirements").select("id, title, objective_id").eq("id", id).eq("workspace_id", ws.id).maybeSingle(),
  ) as { id: string; title: string; objective_id: string | null } | null;
  if (!req) throw new UserError("Key result not found");
  check(
    await db().from("dash_reviews").insert({
      workspace_id: ws.id,
      requirement_id: id,
      action,
      comment: comment?.trim() || null,
      reviewer_name: reviewer.name.trim(),
      reviewer_title: reviewer.title?.trim() || null,
    }),
  );
  check(
    await db()
      .from("dash_requirements")
      .update({ status: action === "setuju" ? "confirmed" : "revisi" })
      .eq("id", id),
  );
  // A change request from the client lands on the team's board automatically.
  if (action === "revisi") {
    await insertTask(ws.id, {
      title: `Revise: ${req.title}`,
      description: `${reviewer.name.trim()}${reviewer.title?.trim() ? ` (${reviewer.title.trim()})` : ""} requested changes:\n${comment!.trim()}`,
      requirement_id: id,
      objective_id: req.objective_id,
      created_by: "client",
    });
  }
}

export async function signOff(slug: string, reviewer: { name: string; title?: string | null }): Promise<void> {
  const ws = await requireWorkspace(slug);
  if (!reviewer.name?.trim()) throw new UserError("Enter your name before signing off");
  const reqs = check(
    await db().from("dash_requirements").select("*").eq("workspace_id", ws.id).order("sort_order"),
  ) as Requirement[];
  if (reqs.length === 0) throw new UserError("There are no key results to sign off yet");
  const pending = reqs.filter((r) => r.status !== "confirmed");
  if (pending.length) throw new UserError(`${pending.length} item(s) are not confirmed yet`);
  check(
    await db()
      .from("dash_workspaces")
      .update({
        signoff: {
          name: reviewer.name.trim(),
          title: reviewer.title?.trim() || null,
          at: new Date().toISOString(),
          snapshot: reqs,
        },
      })
      .eq("id", ws.id),
  );
}

// ---------- Questions ----------

export interface QuestionInput {
  id?: string;
  question?: string;
  answer?: string | null;
  answered_by?: string | null;
  source_meeting_id?: string | null;
}

export async function upsertQuestion(slug: string, input: QuestionInput): Promise<Question> {
  const ws = await requireWorkspace(slug);
  const patch: Record<string, unknown> = {};
  if (input.question !== undefined) patch.question = input.question.trim();
  if (input.source_meeting_id !== undefined) patch.source_meeting_id = input.source_meeting_id;
  if (input.answer !== undefined) {
    const a = input.answer?.trim() || null;
    patch.answer = a;
    patch.answered_by = a ? input.answered_by?.trim() || null : null;
    patch.answered_at = a ? new Date().toISOString() : null;
  }
  if (input.id) {
    return check(
      await db().from("dash_questions").update(patch).eq("id", input.id).eq("workspace_id", ws.id).select().single(),
    ) as Question;
  }
  if (!input.question?.trim()) throw new UserError("Question is required");
  return check(
    await db()
      .from("dash_questions")
      .insert({ ...patch, workspace_id: ws.id })
      .select()
      .single(),
  ) as Question;
}

export async function deleteQuestion(slug: string, id: string): Promise<void> {
  const ws = await requireWorkspace(slug);
  check(await db().from("dash_questions").delete().eq("id", id).eq("workspace_id", ws.id));
}

// ---------- Meetings ----------

export async function addMeeting(
  slug: string,
  input: { title: string; transcript: string; meeting_date?: string },
): Promise<Meeting> {
  const ws = await requireWorkspace(slug);
  if (!input.title?.trim() || !input.transcript?.trim()) throw new UserError("Title and transcript are required");
  return check(
    await db()
      .from("dash_meetings")
      .insert({
        workspace_id: ws.id,
        title: input.title.trim(),
        transcript: input.transcript,
        ...(input.meeting_date ? { meeting_date: input.meeting_date } : {}),
      })
      .select()
      .single(),
  ) as Meeting;
}

export async function getMeeting(slug: string, id: string): Promise<Meeting> {
  const ws = await requireWorkspace(slug);
  const m = check(
    await db().from("dash_meetings").select("*").eq("id", id).eq("workspace_id", ws.id).maybeSingle(),
  ) as Meeting | null;
  if (!m) throw new UserError("Meeting not found");
  return m;
}

// ---------- Documents ----------

export async function createUploadUrl(slug: string, filename: string): Promise<{ path: string; token: string }> {
  const ws = await requireWorkspace(slug);
  const safe = filename.replace(/[^\w.\- ]+/g, "_").slice(-120) || "file";
  const path = `${ws.id}/${Date.now()}-${safe}`;
  const res = await db().storage.from(DOCUMENTS_BUCKET).createSignedUploadUrl(path);
  if (res.error) throw new Error(res.error.message);
  return { path, token: res.data.token };
}

export async function registerDocument(
  slug: string,
  input: { name: string; path: string; uploaded_by?: string | null },
): Promise<void> {
  const ws = await requireWorkspace(slug);
  if (!input.path.startsWith(`${ws.id}/`)) throw new UserError("Invalid document path");
  check(
    await db().from("dash_documents").insert({
      workspace_id: ws.id,
      name: input.name,
      storage_path: input.path,
      uploaded_by: input.uploaded_by?.trim() || null,
    }),
  );
}

export async function documentDownloadUrl(slug: string, id: string): Promise<string | null> {
  const ws = await getWorkspace(slug);
  if (!ws) return null;
  const doc = check(
    await db().from("dash_documents").select("*").eq("id", id).eq("workspace_id", ws.id).maybeSingle(),
  ) as DocumentRow | null;
  if (!doc) return null;
  const res = await db().storage.from(DOCUMENTS_BUCKET).createSignedUrl(doc.storage_path, 60, { download: doc.name });
  if (res.error) return null;
  return res.data.signedUrl;
}

// ---------- Tasks (Kanban) ----------

export interface TaskInput {
  id?: string;
  title?: string;
  description?: string;
  status?: TaskStatus;
  /** Team member ids; replaces all assignees. Takes precedence over the other assignee fields. */
  assignee_ids?: string[];
  /** Team member names (used by AI); replaces all assignees. */
  assignees?: string[];
  /** Single team member id (older callers). */
  assignee_id?: string | null;
  /** Team member name (used by AI). Resolved to a member; null clears. */
  assignee?: string | null;
  due_date?: string | null;
  /** Key result to link; also sets the objective. */
  requirement_id?: string | null;
  /** Objective to link when there's no key result. */
  objective_id?: string | null;
  /** Marks agent work; null clears. */
  department?: Department | null;
  sort_order?: number;
}

const TASK_STATUSES: TaskStatus[] = TASK_COLUMNS.map((c) => c.key);

async function nextSortOrder(workspaceId: string, status: TaskStatus): Promise<number> {
  const last = check(
    await db()
      .from("dash_tasks")
      .select("sort_order")
      .eq("workspace_id", workspaceId)
      .eq("status", status)
      .order("sort_order", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ) as { sort_order: number } | null;
  return (last?.sort_order ?? 0) + 1;
}

type AssigneeFields = { assignee_ids: string[]; assignee_id: string | null; assignee: string | null };

function assigneeFields(members: Pick<TeamMember, "id" | "name">[]): AssigneeFields {
  return {
    assignee_ids: members.map((m) => m.id),
    assignee_id: members[0]?.id ?? null,
    assignee: members.length ? members.map((m) => m.name).join(", ") : null,
  };
}

function findByName(team: TeamMember[], raw: string): TeamMember {
  const name = raw.trim().toLowerCase();
  const m = team.find((x) => x.name.toLowerCase() === name) ?? team.find((x) => x.name.toLowerCase().startsWith(name));
  if (!m) {
    throw new UserError(
      team.length
        ? `"${raw.trim()}" is not on the team. Team members: ${team.map((x) => x.name).join(", ")}.`
        : "No team members yet. Add them on the dashboard home page first.",
    );
  }
  return m;
}

/**
 * Turns assignee_ids / assignees / assignee_id / assignee into the stored fields.
 * Returns undefined when the input doesn't touch assignees.
 */
async function resolveAssignee(input: TaskInput): Promise<AssigneeFields | undefined> {
  let ids: string[] | undefined;
  let names: string[] | undefined;
  if (input.assignee_ids !== undefined) ids = input.assignee_ids;
  else if (input.assignees !== undefined) names = input.assignees;
  else if (input.assignee_id !== undefined) ids = input.assignee_id ? [input.assignee_id] : [];
  else if (input.assignee !== undefined) names = input.assignee?.trim() ? [input.assignee] : [];
  else return undefined;

  const team = await listTeam(true);
  let members: TeamMember[];
  if (ids) {
    members = Array.from(new Set(ids.filter(Boolean))).map((id) => {
      const m = team.find((x) => x.id === id);
      if (!m) throw new UserError("Team member not found");
      return m;
    });
  } else {
    const active = team.filter((m) => m.active);
    members = [];
    for (const n of names!.filter((x) => x.trim())) {
      const m = findByName(active, n);
      if (!members.includes(m)) members.push(m);
    }
  }
  return assigneeFields(members);
}

/** Recompute the stored names (or drop a member) on every task that has this member. */
async function syncMemberOnTasks(memberId: string, remove: boolean): Promise<void> {
  const [tasks, team] = await Promise.all([
    db().from("dash_tasks").select("id, assignee_ids").contains("assignee_ids", [memberId]).then(check) as Promise<
      Pick<Task, "id" | "assignee_ids">[]
    >,
    listTeam(true),
  ]);
  for (const t of tasks) {
    const ids = remove ? t.assignee_ids.filter((x) => x !== memberId) : t.assignee_ids;
    const members = ids.map((id) => team.find((m) => m.id === id)).filter((m): m is TeamMember => !!m && m.id !== (remove ? memberId : ""));
    check(await db().from("dash_tasks").update(assigneeFields(members)).eq("id", t.id));
  }
}

async function insertTask(
  workspaceId: string,
  input: TaskInput & { title: string; created_by: string },
): Promise<Task> {
  const status = input.status ?? "todo";
  const who = (await resolveAssignee(input)) ?? assigneeFields([]);
  return check(
    await db()
      .from("dash_tasks")
      .insert({
        workspace_id: workspaceId,
        title: input.title.trim(),
        description: input.description?.trim() ?? "",
        status,
        ...who,
        due_date: input.due_date || null,
        requirement_id: input.requirement_id || null,
        objective_id: input.objective_id || null,
        department: input.department || null,
        sort_order: input.sort_order ?? (await nextSortOrder(workspaceId, status)),
        completed_at: status === "done" ? new Date().toISOString() : null,
        created_by: input.created_by,
      })
      .select()
      .single(),
  ) as Task;
}

export async function upsertTask(slug: string, input: TaskInput, actor: "ai" | "team"): Promise<Task> {
  const ws = await requireWorkspace(slug);
  if (input.status && !TASK_STATUSES.includes(input.status)) throw new UserError(`status must be one of: ${TASK_STATUSES.join(", ")}`);
  if (input.department && !DEPARTMENTS.some((d) => d.key === input.department)) throw new UserError("Unknown department");
  input = await resolveTaskLink(ws.id, input);
  if (!input.id) {
    if (!input.title?.trim()) throw new UserError("Task title is required");
    const blocked = actor === "ai" && aiBlockReason(null, input);
    if (blocked) throw new UserError(blocked);
    return insertTask(ws.id, { ...input, title: input.title, created_by: actor });
  }
  const existing = check(
    await db().from("dash_tasks").select("*").eq("id", input.id).eq("workspace_id", ws.id).maybeSingle(),
  ) as Task | null;
  if (!existing) throw new UserError("Task not found in this workspace");
  const blocked = actor === "ai" && aiBlockReason(existing, input);
  if (blocked) throw new UserError(blocked);
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (input.title !== undefined) {
    if (!input.title.trim()) throw new UserError("Task title is required");
    patch.title = input.title.trim();
  }
  if (input.description !== undefined) patch.description = input.description.trim();
  // An approval covers the text that was read; new text needs a new look.
  if (
    (patch.title !== undefined && patch.title !== existing.title) ||
    (patch.description !== undefined && patch.description !== existing.description)
  ) {
    patch.approved_at = null;
  }
  const who = await resolveAssignee(input);
  if (who) Object.assign(patch, who);
  if (input.due_date !== undefined) patch.due_date = input.due_date || null;
  if (input.requirement_id !== undefined) patch.requirement_id = input.requirement_id || null;
  if (input.objective_id !== undefined) patch.objective_id = input.objective_id || null;
  if (input.department !== undefined) patch.department = input.department || null;
  if (input.sort_order !== undefined) patch.sort_order = input.sort_order;
  if (input.status !== undefined && input.status !== existing.status) {
    patch.status = input.status;
    patch.completed_at = input.status === "done" ? new Date().toISOString() : null;
    Object.assign(patch, approvalOnMove(existing.status, input.status));
    if (input.sort_order === undefined) patch.sort_order = await nextSortOrder(ws.id, input.status);
  }
  let query = db().from("dash_tasks").update(patch).eq("id", existing.id);
  // If someone approved or edited it while the agent was working, the agent's version loses.
  if (actor === "ai") query = query.eq("updated_at", existing.updated_at);
  const saved = check(await query.select().maybeSingle()) as Task | null;
  if (!saved) throw new UserError("This task just changed. Read the workspace again before updating it.");
  return saved;
}

/** A team member approves a draft, or sends it back to In progress with a note. Never exposed to AI. */
export async function reviewTask(
  slug: string,
  id: string,
  input: { decision: "approve" | "changes"; note?: string; seen_updated_at: string },
): Promise<void> {
  const ws = await requireWorkspace(slug);
  const t = check(await db().from("dash_tasks").select("*").eq("id", id).eq("workspace_id", ws.id).maybeSingle()) as Task | null;
  if (!t) throw new UserError("Task not found in this workspace");
  const changed = "This task changed since you opened it. Refresh and read it again.";
  if (!awaitingApproval(t) || t.updated_at !== input.seen_updated_at) throw new UserError(changed);
  const now = new Date().toISOString();
  const patch: Record<string, unknown> = { updated_at: now };
  if (input.decision === "approve") {
    patch.approved_at = now;
  } else {
    const note = input.note?.trim();
    if (!note) throw new UserError("Say what needs to change");
    Object.assign(patch, { status: "in_progress", review_note: note, sort_order: await nextSortOrder(ws.id, "in_progress") });
  }
  const saved = check(await db().from("dash_tasks").update(patch).eq("id", id).eq("updated_at", t.updated_at).select("id").maybeSingle());
  if (!saved) throw new UserError(changed);
}

/** Checks the linked key result or objective and fills in objective_id from the key result. */
async function resolveTaskLink(workspaceId: string, input: TaskInput): Promise<TaskInput> {
  if (input.requirement_id) {
    const r = check(
      await db().from("dash_requirements").select("id, objective_id").eq("id", input.requirement_id).eq("workspace_id", workspaceId).maybeSingle(),
    ) as { id: string; objective_id: string | null } | null;
    if (!r) throw new UserError("Linked key result not found in this workspace");
    return { ...input, objective_id: r.objective_id };
  }
  if (input.objective_id) {
    const o = check(
      await db().from("dash_objectives").select("id").eq("id", input.objective_id).eq("workspace_id", workspaceId).maybeSingle(),
    );
    if (!o) throw new UserError("Linked objective not found in this workspace");
    // Linking straight to an objective drops any key result link.
    return { ...input, requirement_id: null };
  }
  // Clearing the key result while keeping no objective clears both.
  if (input.requirement_id === null && input.objective_id === undefined) return { ...input, objective_id: null };
  return input;
}

export async function deleteTask(slug: string, id: string): Promise<void> {
  const ws = await requireWorkspace(slug);
  check(await db().from("dash_tasks").delete().eq("id", id).eq("workspace_id", ws.id));
}

export interface BulkTaskPatch {
  status?: TaskStatus;
  /** Add this team member to every selected task. */
  add_assignee_id?: string;
  /** Remove everyone assigned. */
  clear_assignees?: boolean;
  due_date?: string | null;
  /** Link every task to this key result or objective; both null removes the link. */
  link?: { requirement_id: string | null; objective_id: string | null };
}

/** Apply the same change to several tasks. Tasks moving column go to the end of it, in the given order. */
export async function bulkUpdateTasks(slug: string, ids: string[], input: BulkTaskPatch): Promise<number> {
  const ws = await requireWorkspace(slug);
  const unique = Array.from(new Set(ids));
  if (!unique.length) throw new UserError("Select at least one task");
  if (unique.length > 200) throw new UserError("Update at most 200 tasks at a time");
  if (input.status && !TASK_STATUSES.includes(input.status)) throw new UserError(`status must be one of: ${TASK_STATUSES.join(", ")}`);
  const tasks = check(await db().from("dash_tasks").select("*").eq("workspace_id", ws.id).in("id", unique)) as Task[];
  if (tasks.length !== unique.length) throw new UserError("Some tasks weren't found in this workspace. Refresh and try again.");

  const now = new Date().toISOString();
  const base: Record<string, unknown> = { updated_at: now };
  if (input.due_date !== undefined) base.due_date = input.due_date || null;
  if (input.clear_assignees) Object.assign(base, assigneeFields([]));
  if (input.link) {
    const resolved = await resolveTaskLink(ws.id, { requirement_id: input.link.requirement_id, objective_id: input.link.objective_id });
    base.requirement_id = resolved.requirement_id ?? null;
    base.objective_id = resolved.objective_id ?? null;
  }

  const team = input.add_assignee_id ? await listTeam(true) : [];
  const adding = input.add_assignee_id ? team.find((m) => m.id === input.add_assignee_id) : undefined;
  if (input.add_assignee_id && !adding) throw new UserError("Team member not found");

  const ordered = unique.map((id) => tasks.find((t) => t.id === id)!);
  let sort = input.status ? await nextSortOrder(ws.id, input.status) : 0;
  const perTask = !!adding || !!input.status;

  if (!perTask) {
    if (Object.keys(base).length > 1) check(await db().from("dash_tasks").update(base).in("id", unique));
    return unique.length;
  }
  for (const t of ordered) {
    const patch: Record<string, unknown> = { ...base };
    if (adding && !t.assignee_ids.includes(adding.id)) {
      const members = [...t.assignee_ids, adding.id]
        .map((id) => team.find((m) => m.id === id))
        .filter((m): m is TeamMember => !!m);
      Object.assign(patch, assigneeFields(members));
    }
    if (input.status && input.status !== t.status) {
      Object.assign(patch, { status: input.status, sort_order: sort++, completed_at: input.status === "done" ? now : null, ...approvalOnMove(t.status, input.status) });
    }
    if (Object.keys(patch).length > 1) check(await db().from("dash_tasks").update(patch).eq("id", t.id));
  }
  return unique.length;
}

export async function bulkDeleteTasks(slug: string, ids: string[]): Promise<number> {
  const ws = await requireWorkspace(slug);
  const unique = Array.from(new Set(ids));
  if (!unique.length) throw new UserError("Select at least one task");
  check(await db().from("dash_tasks").delete().eq("workspace_id", ws.id).in("id", unique));
  return unique.length;
}

// ---------- Weekly reports ----------

/** Monday of the week containing the given date, as YYYY-MM-DD (UTC). */
export function weekStartOf(date: Date | string = new Date()): string {
  const d = typeof date === "string" ? new Date(`${date}T00:00:00Z`) : new Date(date);
  const day = d.getUTCDay(); // 0 = Sunday
  d.setUTCDate(d.getUTCDate() - ((day + 6) % 7));
  return d.toISOString().slice(0, 10);
}

export interface WeeklyReportInput {
  week_start?: string;
  summary?: string;
  done?: string;
  in_progress?: string;
  needs_from_client?: string;
  next_week?: string;
}

const REPORT_FIELDS = ["summary", "done", "in_progress", "needs_from_client", "next_week"] as const;

/** Bullet lists pulled from the board: tasks finished this week and tasks in progress. */
export async function suggestWeeklyReport(slug: string, weekStart?: string): Promise<Required<Pick<WeeklyReportInput, "done" | "in_progress">>> {
  const ws = await requireWorkspace(slug);
  const start = weekStartOf(weekStart ?? new Date());
  const end = new Date(`${start}T00:00:00Z`);
  end.setUTCDate(end.getUTCDate() + 7);
  const tasks = check(await db().from("dash_tasks").select("*").eq("workspace_id", ws.id)) as Task[];
  const done = tasks.filter(
    (t) => t.status === "done" && t.completed_at && t.completed_at >= `${start}T00:00:00Z` && t.completed_at < end.toISOString(),
  );
  const doing = tasks.filter((t) => t.status === "in_progress");
  return {
    done: done.map((t) => `- ${t.title}`).join("\n"),
    in_progress: doing.map((t) => `- ${t.title}`).join("\n"),
  };
}

/** Create or update the draft for a week. Published reports can only be edited by the team. */
export async function saveWeeklyReport(slug: string, input: WeeklyReportInput, actor: "ai" | "team"): Promise<WeeklyReport> {
  const ws = await requireWorkspace(slug);
  const week = weekStartOf(input.week_start ?? new Date());
  const existing = check(
    await db().from("dash_weekly_reports").select("*").eq("workspace_id", ws.id).eq("week_start", week).maybeSingle(),
  ) as WeeklyReport | null;
  if (existing?.status === "published" && actor === "ai") {
    throw new UserError(`The report for the week of ${week} is already published. Ask the team to unpublish it first.`);
  }
  const patch: Record<string, unknown> = { updated_by: actor, updated_at: new Date().toISOString() };
  for (const k of REPORT_FIELDS) if (input[k] !== undefined) patch[k] = (input[k] ?? "").trim();
  if (existing) {
    return check(await db().from("dash_weekly_reports").update(patch).eq("id", existing.id).select().single()) as WeeklyReport;
  }
  return check(
    await db()
      .from("dash_weekly_reports")
      .insert({ ...patch, workspace_id: ws.id, week_start: week })
      .select()
      .single(),
  ) as WeeklyReport;
}

export async function setWeeklyReportPublished(slug: string, id: string, published: boolean): Promise<void> {
  const ws = await requireWorkspace(slug);
  const report = check(
    await db().from("dash_weekly_reports").select("*").eq("id", id).eq("workspace_id", ws.id).maybeSingle(),
  ) as WeeklyReport | null;
  if (!report) throw new UserError("Report not found");
  if (published && !REPORT_FIELDS.some((k) => report[k].trim())) throw new UserError("Write something before publishing");
  check(
    await db()
      .from("dash_weekly_reports")
      .update({ status: published ? "published" : "draft", published_at: published ? new Date().toISOString() : null })
      .eq("id", id),
  );
}

export async function deleteWeeklyReport(slug: string, id: string): Promise<void> {
  const ws = await requireWorkspace(slug);
  check(await db().from("dash_weekly_reports").delete().eq("id", id).eq("workspace_id", ws.id));
}

// ---------- Team ----------

export async function listTeam(includeInactive = false): Promise<TeamMember[]> {
  let q = db().from("dash_team_members").select("*").order("name");
  if (!includeInactive) q = q.eq("active", true);
  return check(await q) as TeamMember[];
}

export interface TeamMemberInput {
  id?: string;
  name?: string;
  role?: string | null;
  email?: string | null;
  phone?: string | null;
  nik?: string | null;
  address?: string | null;
  bank_account?: string | null;
  color?: string | null;
  active?: boolean;
}

export async function upsertTeamMember(input: TeamMemberInput): Promise<TeamMember> {
  const patch: Record<string, unknown> = {};
  if (input.name !== undefined) {
    if (!input.name.trim()) throw new UserError("Name is required");
    patch.name = input.name.trim();
  }
  for (const k of ["role", "email", "phone", "nik", "address", "bank_account"] as const) if (input[k] !== undefined) patch[k] = input[k]?.trim() || null;
  if (input.active !== undefined) patch.active = input.active;
  if (input.color !== undefined) {
    if (input.color && !isMemberColor(input.color)) throw new UserError("Invalid color");
    patch.color = input.color || null;
  }
  if (input.id) {
    const m = check(await db().from("dash_team_members").update(patch).eq("id", input.id).select().single()) as TeamMember;
    // Keep the display name on tasks in sync after a rename.
    if (patch.name) await syncMemberOnTasks(m.id, false);
    return m;
  }
  if (!patch.name) throw new UserError("Name is required");
  if (!patch.color) {
    const used = check(await db().from("dash_team_members").select("color").eq("active", true)) as { color: string | null }[];
    patch.color = nextMemberColor(used.map((x) => x.color));
  }
  return check(await db().from("dash_team_members").insert(patch).select().single()) as TeamMember;
}

export async function deleteTeamMember(id: string): Promise<void> {
  await syncMemberOnTasks(id, true);
  check(await db().from("dash_team_members").delete().eq("id", id));
}

// ---------- Studio overview (home page) ----------

export interface ClientSummary {
  /** password_hash is always null here; use hasPassword. */
  workspace: Workspace;
  hasPassword: boolean;
  requirements: { total: number; confirmed: number; draft: number; revisi: number };
  tasks: { total: number; done: number; overdue: number };
  thisWeekReport: "published" | "draft" | null;
}

export interface WorkloadTask extends Task {
  client_name: string;
  slug: string;
}

export async function getStudioOverview(weekStart: string): Promise<{
  clients: ClientSummary[];
  team: TeamMember[];
  openTasks: WorkloadTask[];
}> {
  const [workspaces, reqs, tasks, reports, team] = await Promise.all([
    db().from("dash_workspaces").select("*").order("created_at", { ascending: false }).then(check),
    db().from("dash_requirements").select("workspace_id, status").then(check),
    db().from("dash_tasks").select("*").then(check),
    db().from("dash_weekly_reports").select("workspace_id, status").eq("week_start", weekStart).then(check),
    listTeam(true),
  ]);
  const today = new Date().toISOString().slice(0, 10);
  const wsList = workspaces as Workspace[];
  const byId = new Map(wsList.map((w) => [w.id, w]));
  const reqRows = reqs as { workspace_id: string; status: string }[];
  const taskRows = tasks as Task[];
  const reportRows = reports as { workspace_id: string; status: "published" | "draft" }[];

  const clients = wsList.map((w) => {
    const r = reqRows.filter((x) => x.workspace_id === w.id);
    const t = taskRows.filter((x) => x.workspace_id === w.id);
    return {
      workspace: { ...w, password_hash: null },
      hasPassword: !!w.password_hash,
      requirements: {
        total: r.length,
        confirmed: r.filter((x) => x.status === "confirmed").length,
        draft: r.filter((x) => x.status === "draft").length,
        revisi: r.filter((x) => x.status === "revisi").length,
      },
      tasks: {
        total: t.length,
        done: t.filter((x) => x.status === "done").length,
        overdue: t.filter((x) => x.status !== "done" && x.due_date && x.due_date < today).length,
      },
      thisWeekReport: reportRows.find((x) => x.workspace_id === w.id)?.status ?? null,
    };
  });

  const openTasks = taskRows
    .filter((t) => t.status !== "done" && byId.get(t.workspace_id) && !byId.get(t.workspace_id)!.archived)
    .map((t) => ({ ...t, client_name: byId.get(t.workspace_id)!.client_name, slug: byId.get(t.workspace_id)!.slug }));

  return { clients, team: team, openTasks };
}
