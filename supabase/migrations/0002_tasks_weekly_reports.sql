-- v2: Kanban tasks and weekly reports

create table if not exists public.dash_tasks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.dash_workspaces(id) on delete cascade,
  title text not null,
  description text not null default '',
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'done')),
  assignee text,
  due_date date,
  requirement_id uuid references public.dash_requirements(id) on delete set null,
  sort_order double precision not null default 0,
  completed_at timestamptz,
  created_by text not null default 'team',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.dash_weekly_reports (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.dash_workspaces(id) on delete cascade,
  week_start date not null,
  summary text not null default '',
  done text not null default '',
  in_progress text not null default '',
  needs_from_client text not null default '',
  next_week text not null default '',
  status text not null default 'draft' check (status in ('draft', 'published')),
  published_at timestamptz,
  updated_by text not null default 'team',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, week_start)
);

create index if not exists dash_tasks_ws_idx on public.dash_tasks(workspace_id);
create index if not exists dash_tasks_req_idx on public.dash_tasks(requirement_id);
create index if not exists dash_weekly_reports_ws_idx on public.dash_weekly_reports(workspace_id);

alter table public.dash_tasks enable row level security;
alter table public.dash_weekly_reports enable row level security;
