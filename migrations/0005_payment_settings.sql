create table if not exists payment_settings (
  id text primary key,
  enabled boolean not null default false,
  environment text not null default 'sandbox',
  client_token text not null default '',
  price_id text not null default '',
  webhook_secret text not null default '',
  api_key text not null default '',
  updated_at timestamptz not null default now()
);
