create table if not exists admin_grants (
  email text primary key,
  user_id text,
  granted_by text not null,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
