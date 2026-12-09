create table if not exists client_accounts (
  user_id text primary key,
  status text not null default 'active',
  company text not null default '',
  note text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists billing_invoices (
  id text primary key,
  user_id text not null,
  amount_cents integer not null,
  currency text not null default 'usd',
  status text not null,
  period text not null,
  note text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists billing_invoices_user_idx on billing_invoices (user_id);
