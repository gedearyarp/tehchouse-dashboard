-- Member colors, per-workspace client passwords, Backlog column
alter table public.dash_team_members add column if not exists color text;
alter table public.dash_workspaces
  add column if not exists password_hash text,
  add column if not exists password_updated_at timestamptz;
alter table public.dash_tasks drop constraint if exists dash_tasks_status_check;
alter table public.dash_tasks add constraint dash_tasks_status_check check (status in ('backlog', 'todo', 'in_progress', 'done'));
