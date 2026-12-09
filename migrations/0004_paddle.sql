create table if not exists paddle_subscriptions (
  user_id text primary key,
  customer_id text not null default '',
  subscription_id text not null default '',
  status text not null default '',
  price_id text not null default '',
  updated_at timestamptz not null default now()
);

create index if not exists paddle_subscriptions_customer_idx on paddle_subscriptions (customer_id);
create index if not exists paddle_subscriptions_subscription_idx on paddle_subscriptions (subscription_id);
