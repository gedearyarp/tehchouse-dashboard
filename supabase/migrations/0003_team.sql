-- v3: TehcHouse team members, used as Kanban assignees

create table if not exists public.dash_team_members (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  role text,
  email text,
  phone text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.dash_tasks
  add column if not exists assignee_id uuid references public.dash_team_members(id) on delete set null;

create index if not exists dash_tasks_assignee_idx on public.dash_tasks(assignee_id);

alter table public.dash_team_members enable row level security;
