-- Private team details. Only shown behind the studio password.
alter table public.dash_team_members
  add column if not exists nik text,
  add column if not exists address text,
  add column if not exists bank_account text;
