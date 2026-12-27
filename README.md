# TEHC HOUSE Client Dashboard

Satu workspace per klien di `dashboard.tehchouse.com`.

| Halaman | Untuk | Isi |
| --- | --- | --- |
| `/:slug` | Klien | Overview (ringkasan proyek, progres, important links, info publik), OKRs (Approve / Request changes per key result, sign-off, PDF), Timeline, Weekly updates |
| `/:slug/dev` | Tim | Overview (links, info klien, open questions, dokumen), OKRs + tech notes, Kanban (link task ke OKR), Timeline (atur tanggal objective), Weekly reports, Meetings. Tombol "Client view" untuk lihat tampilan klien. |
| `/api/mcp` | Claude | MCP server, 1 token untuk semua workspace |

Tanpa login. Slug workspace acak, jadi link = akses. Jangan share link `/dev` ke klien.

## Setup

1. `cp .env.example .env.local`, lalu isi:
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` dan `SUPABASE_SERVICE_ROLE_KEY`: Supabase > Project Settings > API Keys
   - `MCP_TOKEN`: `openssl rand -hex 32`
2. Schema ada di `supabase/migrations/0001_init.sql` (sudah di-apply ke project Supabase). Semua tabel pakai prefix `dash_`, RLS aktif tanpa policy, jadi hanya server (service role) yang bisa akses.
3. `npm install && npm run dev`

## Deploy (Vercel)

1. Import repo ini di Vercel, isi env yang sama.
2. Tambah domain `dashboard.tehchouse.com`, lalu buat record CNAME `dashboard` ke `cname.vercel-dns.com`.

## Pakai MCP

URL: `https://dashboard.tehchouse.com/api/mcp?token=<MCP_TOKEN>`

- **Claude.ai / Claude Desktop**: Settings > Connectors > Add custom connector, tempel URL di atas.
- **Claude Code**: `claude mcp add --transport http tehchouse https://dashboard.tehchouse.com/api/mcp --header "Authorization: Bearer <MCP_TOKEN>"`

Tools: `create_workspace`, `list_workspaces`, `get_workspace`, `add_meeting`, `get_meeting`, `upsert_objective`, `upsert_key_result`, `upsert_link`, `upsert_question`, `update_onboarding`, `upsert_task`, `draft_weekly_report`.

UI dan semua konten dalam bahasa Inggris.

Contoh prompt:

- "Bikin workspace baru buat PT XYZ"
- "Ini transkrip kickoff dengan XYZ, simpan ke workspace-nya lalu update OKR, pertanyaan, dan onboarding"

## Aturan status key result

- Semua tulisan AI dan edit tim (judul, deskripsi, modul) membuat item jadi `Draft`.
- Klien klik Setuju → `Confirmed`, Minta revisi → `Revisi`.
- AI tidak bisa mengubah item `Confirmed`. Edit catatan teknis tidak mengubah status.
- Sign-off bisa setelah semua item `Confirmed`. Item yang berubah setelah sign-off ditandai, klien perlu sign-off ulang.
- Klien klik Request changes → otomatis jadi kartu "Revise: ..." di kolom To do Kanban.

## Approval untuk kerjaan agent

- Kartu dengan `department` = kerjaan agent. Alurnya: In progress > Needs approval > (Approved) > Done.
- Assignee di kolom Needs approval = approver-nya. Muncul juga di Workload sebagai "to approve".
- Approve hanya memberi tanda, tidak mengirim atau memposting apa pun. Pindahkan ke Done setelah beres.
- Request changes wajib pakai catatan, kartu balik ke In progress.
- Judul atau isi yang diubah setelah di-approve harus di-approve ulang.
- AI lewat MCP tidak bisa approve, tidak bisa mengubah kartu yang sudah approved, dan tidak bisa menandai kartu agent jadi Done.
- Halaman `/dev` tidak pakai login, jadi siapa pun yang punya link-nya bisa menekan Approve.

## Weekly reports

- Draft hanya terlihat tim. Publish → muncul di tab Weekly updates klien.
- "Pull from board" mengisi Done (task selesai minggu itu) dan In progress dari Kanban.
- AI hanya bisa bikin/ubah draft, tidak bisa publish.
