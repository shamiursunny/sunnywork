-- Privacy-rights request intake. Requests are queued for manual review;
-- this migration does not automatically export or erase account data.
create table if not exists privacy_requests (
  id text primary key,
  user_id text not null references "user" ("id") on delete cascade,
  request_type text not null check (
    request_type in ('access', 'export', 'rectification', 'erasure', 'restriction', 'objection', 'other')
  ),
  message text not null default '',
  status text not null default 'pending' check (
    status in ('pending', 'in_review', 'fulfilled', 'declined', 'cancelled')
  ),
  reviewed_by text references "user" ("id") on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists privacy_requests_user_created_idx
  on privacy_requests (user_id, created_at desc);
