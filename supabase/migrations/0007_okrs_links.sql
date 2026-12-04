-- Requirements become OKRs: objectives (with dates for the timeline) group key results.
-- Key results stay in dash_requirements so reviews, sign-off and task links carry over.
create table if not exists public.dash_objectives (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.dash_workspaces(id) on delete cascade,
  title text not null,
  description text not null default '',
  start_date date,
  end_date date,
  sort_order integer not null default 0,
  updated_by text not null default 'team',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint dash_objectives_dates check (end_date is null or start_date is null or end_date >= start_date)
);
create index if not exists dash_objectives_ws_idx on public.dash_objectives (workspace_id, sort_order);
alter table public.dash_objectives enable row level security;

alter table public.dash_requirements
  add column if not exists objective_id uuid references public.dash_objectives(id) on delete cascade,
  add column if not exists progress_override smallint check (progress_override between 0 and 100);
alter table public.dash_requirements alter column module set default '';
create index if not exists dash_requirements_objective_idx on public.dash_requirements (objective_id);

-- A task links to a key result (requirement_id) or straight to an objective; objective_id is set either way.
alter table public.dash_tasks
  add column if not exists objective_id uuid references public.dash_objectives(id) on delete set null;
create index if not exists dash_tasks_objective_idx on public.dash_tasks (objective_id);

create table if not exists public.dash_links (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.dash_workspaces(id) on delete cascade,
  label text not null,
  url text not null,
  client_visible boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists dash_links_ws_idx on public.dash_links (workspace_id, sort_order);
alter table public.dash_links enable row level security;

-- Convert: one objective per existing module (same title, so '1.1'-style references still line up).
insert into public.dash_objectives (workspace_id, title, sort_order, updated_by)
select r.workspace_id,
       r.module,
       (row_number() over (partition by r.workspace_id order by min(r.sort_order))) * 10,
       'team'
from public.dash_requirements r
where r.objective_id is null and not exists (
  select 1 from public.dash_objectives o
  where o.workspace_id = r.workspace_id and o.title = r.module
)
group by r.workspace_id, r.module;

update public.dash_requirements r
set objective_id = o.id
from public.dash_objectives o
where r.objective_id is null and o.workspace_id = r.workspace_id
  and o.title = r.module;

update public.dash_tasks t
set objective_id = r.objective_id
from public.dash_requirements r
where t.requirement_id = r.id and t.objective_id is null;
