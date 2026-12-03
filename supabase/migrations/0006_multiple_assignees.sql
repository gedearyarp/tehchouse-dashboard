-- Tasks can have several assignees. assignee_id / assignee stay as the first assignee
-- and the joined names, so older readers keep working.
alter table public.dash_tasks
  add column if not exists assignee_ids uuid[] not null default '{}';

update public.dash_tasks
  set assignee_ids = array[assignee_id]
  where assignee_id is not null and assignee_ids = '{}';

create index if not exists dash_tasks_assignee_ids_idx on public.dash_tasks using gin (assignee_ids);
