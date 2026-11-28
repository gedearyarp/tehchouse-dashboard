import "server-only";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import * as data from "./data";
import { ONBOARDING_FIELDS, baseUrl } from "./constants";

const INSTRUCTIONS = `TEHC HOUSE client dashboard. Satu workspace per klien.
- Halaman klien: <base>/<slug> (Onboarding, PRD). Halaman tim: <base>/<slug>/dev.
- Alur meeting: add_meeting (atau pakai meeting yang sudah ada), get_workspace untuk lihat isi sekarang, lalu update lewat upsert_requirement, upsert_question, update_onboarding. Isi source_meeting_id.
- Semua requirement yang kamu tulis jadi Draft dan perlu di-approve klien. Item Confirmed tidak bisa kamu ubah; beri tahu tim.
- Deskripsi requirement dibaca klien: bahasa bisnis, singkat, bahasa Indonesia. Detail teknis taruh di tech_notes.
- Sebelum menambah requirement, cek get_workspace supaya tidak duplikat; ubah item yang ada dengan id-nya.`;

function ok(value: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }] };
}

async function safe(fn: () => Promise<unknown>) {
  try {
    return ok(await fn());
  } catch (e) {
    const message = e instanceof data.UserError ? e.message : "Terjadi kesalahan di server";
    if (!(e instanceof data.UserError)) console.error(e);
    return { content: [{ type: "text" as const, text: message }], isError: true };
  }
}

function links(slug: string) {
  return { client_url: `${baseUrl()}/${slug}`, dev_url: `${baseUrl()}/${slug}/dev` };
}

const slugArg = z.string().describe("Slug workspace, misal jiss-7f3k9q2m");

export function buildMcpServer(): McpServer {
  const server = new McpServer({ name: "tehchouse-dashboard", version: "1.0.0" }, { instructions: INSTRUCTIONS });

  server.registerTool(
    "create_workspace",
    {
      title: "Buat workspace klien",
      description: "Bikin workspace baru untuk klien. Mengembalikan slug, link klien, dan link dev.",
      inputSchema: {
        client_name: z.string().describe("Nama klien, misal PT JISS Indonesia Sejahtera"),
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
    { title: "List workspace", description: "Semua workspace aktif beserta link-nya.", inputSchema: {} },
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
      title: "Baca workspace",
      description:
        "Isi lengkap satu workspace: onboarding, requirement (dengan id, status, catatan teknis, komentar revisi terakhir), pertanyaan, dokumen, dan daftar meeting (tanpa transkrip).",
      inputSchema: { slug: slugArg },
    },
    ({ slug }) =>
      safe(async () => {
        const b = await data.getWorkspaceBundle(slug, { includeMeetings: true });
        if (!b) throw new data.UserError(`Workspace "${slug}" tidak ditemukan`);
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
      title: "Simpan meeting",
      description: "Simpan transkrip atau notes meeting ke workspace. Pakai id yang dikembalikan sebagai source_meeting_id.",
      inputSchema: {
        slug: slugArg,
        title: z.string(),
        transcript: z.string(),
        meeting_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("YYYY-MM-DD, default hari ini"),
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
      title: "Baca transkrip meeting",
      description: "Ambil transkrip lengkap satu meeting.",
      inputSchema: { slug: slugArg, meeting_id: z.string().uuid() },
    },
    ({ slug, meeting_id }) => safe(() => data.getMeeting(slug, meeting_id)),
  );

  server.registerTool(
    "upsert_requirement",
    {
      title: "Tambah atau ubah requirement",
      description:
        "Tanpa id: tambah requirement baru (module dan title wajib). Dengan id: ubah field yang dikirim saja. Hasilnya berstatus Draft, kecuali yang diubah cuma tech_notes. Item Confirmed tidak bisa diubah.",
      inputSchema: {
        slug: slugArg,
        id: z.string().uuid().optional(),
        module: z.string().optional().describe("Nama modul, misal 'SPK' atau 'Absensi'"),
        title: z.string().optional(),
        description: z.string().optional().describe("Dibaca klien, bahasa bisnis"),
        tech_notes: z.string().optional().describe("Internal, tidak terlihat klien"),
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
      title: "Tambah atau jawab pertanyaan",
      description:
        "Tanpa id: tambah pertanyaan untuk klien. Dengan id: ubah pertanyaan atau isi jawaban (misal klien sudah menjawab di meeting).",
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
          ...(answer !== undefined ? { answer, answered_by: "dari meeting (AI)" } : {}),
        });
        return { id: q.id, question: q.question, answer: q.answer };
      }),
  );

  server.registerTool(
    "update_onboarding",
    {
      title: "Isi info onboarding",
      description: `Isi field info dasar klien. Key yang valid: ${ONBOARDING_FIELDS.map((f) => f.key).join(", ")}. String kosong menghapus field.`,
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
