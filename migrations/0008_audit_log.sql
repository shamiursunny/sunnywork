create table if not exists audit_log (
  id text primary key,
  actor_user_id text,
  actor_email text not null default '',
  action text not null,
  target text not null default '',
  detail text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists audit_log_actor_idx on audit_log (actor_user_id, created_at desc);
create index if not exists audit_log_created_idx on audit_log (created_at desc);
