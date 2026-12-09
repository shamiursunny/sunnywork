create table if not exists workspace_snapshots (
  user_id text primary key,
  plan text not null default 'core',
  payload text not null,
  updated_at timestamptz not null default now()
);
