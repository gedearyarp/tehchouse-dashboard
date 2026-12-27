-- Agent work: a "Needs approval" column, a department label, and a human approval stamp.
-- Safe to apply before the new code is deployed: existing rows and older code keep working.
alter table public.dash_tasks drop constraint if exists dash_tasks_status_check;
alter table public.dash_tasks add constraint dash_tasks_status_check
  check (status in ('backlog', 'todo', 'in_progress', 'needs_approval', 'done'));

alter table public.dash_tasks
  add column if not exists department text,
  add column if not exists approved_at timestamptz,
  add column if not exists review_note text not null default '';

alter table public.dash_tasks drop constraint if exists dash_tasks_department_check;
alter table public.dash_tasks add constraint dash_tasks_department_check
  check (department in ('sales', 'delivery', 'content', 'research', 'finance', 'support'));
