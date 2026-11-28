-- TEHC HOUSE Client Dashboard, v1 schema
-- Semua akses lewat server (service role). RLS aktif tanpa policy = anon tidak bisa baca/tulis apa pun.

create table if not exists public.dash_workspaces (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  client_name text not null,
  logo_url text,
  onboarding jsonb not null default '{}'::jsonb,
  signoff jsonb,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.dash_meetings (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.dash_workspaces(id) on delete cascade,
  meeting_date date not null default current_date,
  title text not null,
  transcript text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.dash_requirements (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.dash_workspaces(id) on delete cascade,
  module text not null,
  title text not null,
  description text not null default '',
  tech_notes text not null default '',
  status text not null default 'draft' check (status in ('draft', 'confirmed', 'revisi')),
  sort_order int not null default 0,
  source_meeting_id uuid references public.dash_meetings(id) on delete set null,
  updated_by text not null default 'tim',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.dash_reviews (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.dash_workspaces(id) on delete cascade,
  requirement_id uuid not null references public.dash_requirements(id) on delete cascade,
  action text not null check (action in ('setuju', 'revisi')),
  comment text,
  reviewer_name text not null,
  reviewer_title text,
  created_at timestamptz not null default now()
);

create table if not exists public.dash_questions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.dash_workspaces(id) on delete cascade,
  question text not null,
  answer text,
  answered_by text,
  answered_at timestamptz,
  source_meeting_id uuid references public.dash_meetings(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.dash_documents (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.dash_workspaces(id) on delete cascade,
  name text not null,
  storage_path text not null,
  uploaded_by text,
  created_at timestamptz not null default now()
);

create index if not exists dash_requirements_ws_idx on public.dash_requirements(workspace_id);
create index if not exists dash_reviews_req_idx on public.dash_reviews(requirement_id);
create index if not exists dash_reviews_ws_idx on public.dash_reviews(workspace_id);
create index if not exists dash_questions_ws_idx on public.dash_questions(workspace_id);
create index if not exists dash_documents_ws_idx on public.dash_documents(workspace_id);
create index if not exists dash_meetings_ws_idx on public.dash_meetings(workspace_id);
create index if not exists dash_requirements_meeting_idx on public.dash_requirements(source_meeting_id);
create index if not exists dash_questions_meeting_idx on public.dash_questions(source_meeting_id);

alter table public.dash_workspaces enable row level security;
alter table public.dash_meetings enable row level security;
alter table public.dash_requirements enable row level security;
alter table public.dash_reviews enable row level security;
alter table public.dash_questions enable row level security;
alter table public.dash_documents enable row level security;

-- Bucket privat untuk dokumen klien. Upload lewat signed upload URL dari server.
insert into storage.buckets (id, name, public)
values ('dash-documents', 'dash-documents', false)
on conflict (id) do nothing;
