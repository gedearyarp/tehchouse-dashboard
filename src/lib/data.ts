import "server-only";
import { customAlphabet } from "nanoid";
import { db, DOCUMENTS_BUCKET } from "./supabase";
import { ONBOARDING_FIELDS } from "./constants";
import type {
  DocumentRow,
  Meeting,
  Question,
  Requirement,
  Review,
  Workspace,
} from "./types";

/** Error yang aman ditampilkan ke user atau ke AI. */
export class UserError extends Error {}

const randomPart = customAlphabet("abcdefghijkmnpqrstuvwxyz23456789", 8);

export function makeSlug(clientName: string): string {
  const base = clientName
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\b(pt|cv|tbk|indonesia)\b/g, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .join("-");
  return `${base || "klien"}-${randomPart()}`;
}

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

// ---------- Workspaces ----------

export async function createWorkspace(clientName: string, logoUrl?: string | null): Promise<Workspace> {
  const name = clientName.trim();
  if (!name) throw new UserError("Nama klien wajib diisi");
  return check(
    await db()
      .from("dash_workspaces")
      .insert({ slug: makeSlug(name), client_name: name, logo_url: logoUrl ?? null })
      .select()
      .single(),
  ) as Workspace;
}

export async function listWorkspaces(includeArchived = false): Promise<Workspace[]> {
  let q = db().from("dash_workspaces").select("*").order("created_at", { ascending: false });
  if (!includeArchived) q = q.eq("archived", false);
  return check(await q) as Workspace[];
}

export async function getWorkspace(slug: string): Promise<Workspace | null> {
  return check(await db().from("dash_workspaces").select("*").eq("slug", slug).maybeSingle()) as Workspace | null;
}

async function requireWorkspace(slug: string): Promise<Workspace> {
  const ws = await getWorkspace(slug);
  if (!ws) throw new UserError(`Workspace "${slug}" tidak ditemukan`);
  return ws;
}

export interface WorkspaceBundle {
  workspace: Workspace;
  requirements: Requirement[];
  reviews: Review[];
  questions: Question[];
  documents: DocumentRow[];
  meetings: Meeting[];
}

export async function getWorkspaceBundle(
  slug: string,
  opts: { includeMeetings?: boolean } = {},
): Promise<WorkspaceBundle | null> {
  const workspace = await getWorkspace(slug);
  if (!workspace) return null;
  const id = workspace.id;
  const [requirements, reviews, questions, documents, meetings] = await Promise.all([
    db()
      .from("dash_requirements")
      .select("*")
      .eq("workspace_id", id)
      .order("module")
      .order("sort_order")
      .order("created_at")
      .then(check),
    db().from("dash_reviews").select("*").eq("workspace_id", id).order("created_at", { ascending: false }).then(check),
    db().from("dash_questions").select("*").eq("workspace_id", id).order("created_at").then(check),
    db().from("dash_documents").select("*").eq("workspace_id", id).order("created_at", { ascending: false }).then(check),
    opts.includeMeetings
      ? db().from("dash_meetings").select("*").eq("workspace_id", id).order("meeting_date", { ascending: false }).then(check)
      : Promise.resolve([]),
  ]);
  return {
    workspace,
    requirements: requirements as Requirement[],
    reviews: reviews as Review[],
    questions: questions as Question[],
    documents: documents as DocumentRow[],
    meetings: meetings as Meeting[],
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
  module?: string;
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
  for (const key of ["module", "title", "description", "tech_notes", "sort_order", "source_meeting_id"] as const) {
    if (input[key] !== undefined) patch[key] = typeof input[key] === "string" ? (input[key] as string).trim() : input[key];
  }

  if (input.id) {
    const existing = check(
      await db().from("dash_requirements").select("*").eq("id", input.id).eq("workspace_id", ws.id).maybeSingle(),
    ) as Requirement | null;
    if (!existing) throw new UserError("Requirement tidak ditemukan di workspace ini");
    if (actor === "ai" && existing.status === "confirmed") {
      throw new UserError(
        `"${existing.title}" sudah Confirmed oleh klien, jadi tidak bisa diubah AI. Minta tim mengubahnya dari halaman /dev supaya klien approve ulang.`,
      );
    }
    // Perubahan yang hanya menyentuh catatan teknis tidak perlu approve ulang dari klien.
    const onlyTech = Object.keys(input).every((k) => k === "id" || k === "tech_notes");
    if (onlyTech) delete patch.status;
    return check(await db().from("dash_requirements").update(patch).eq("id", existing.id).select().single()) as Requirement;
  }

  if (!input.module?.trim() || !input.title?.trim()) throw new UserError("module dan title wajib diisi");
  return check(
    await db()
      .from("dash_requirements")
      .insert({ ...patch, workspace_id: ws.id })
      .select()
      .single(),
  ) as Requirement;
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
  if (!reviewer.name?.trim()) throw new UserError("Isi nama dulu sebelum review");
  if (action === "revisi" && !comment?.trim()) throw new UserError("Tulis dulu apa yang perlu direvisi");
  const req = check(
    await db().from("dash_requirements").select("id").eq("id", id).eq("workspace_id", ws.id).maybeSingle(),
  );
  if (!req) throw new UserError("Requirement tidak ditemukan");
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
}

export async function signOff(slug: string, reviewer: { name: string; title?: string | null }): Promise<void> {
  const ws = await requireWorkspace(slug);
  if (!reviewer.name?.trim()) throw new UserError("Isi nama dulu sebelum sign-off");
  const reqs = check(
    await db().from("dash_requirements").select("*").eq("workspace_id", ws.id).order("module").order("sort_order"),
  ) as Requirement[];
  if (reqs.length === 0) throw new UserError("Belum ada requirement untuk di-sign-off");
  const pending = reqs.filter((r) => r.status !== "confirmed");
  if (pending.length) throw new UserError(`Masih ada ${pending.length} item yang belum Confirmed`);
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
  if (!input.question?.trim()) throw new UserError("Pertanyaan wajib diisi");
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
  if (!input.title?.trim() || !input.transcript?.trim()) throw new UserError("Judul dan transkrip wajib diisi");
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
  if (!m) throw new UserError("Meeting tidak ditemukan");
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
  if (!input.path.startsWith(`${ws.id}/`)) throw new UserError("Path dokumen tidak valid");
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
