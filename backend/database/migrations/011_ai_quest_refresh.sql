alter table if exists missions
  add column if not exists owner_user_id uuid references profiles(id) on delete cascade,
  add column if not exists generated_by text,
  add column if not exists generated_reason text,
  add column if not exists refresh_cost integer not null default 0,
  add column if not exists refresh_index integer not null default 0,
  add column if not exists quest_scope text,
  add column if not exists period_key text,
  add column if not exists difficulty text,
  add column if not exists buddy_reward text,
  add column if not exists metadata jsonb not null default '{}'::jsonb;

create index if not exists missions_owner_scope_period_idx
  on missions(owner_user_id, type, quest_scope, period_key, is_active);

alter table if exists user_missions
  add column if not exists is_visible boolean not null default true;

create index if not exists user_missions_user_visible_scope_idx
  on user_missions(user_id, date_scope, is_visible, created_at);

create table if not exists quest_refresh_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  quest_scope text not null,
  period_key text not null,
  refresh_index integer not null,
  refresh_cost integer not null default 0,
  status text not null default 'applied',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, quest_scope, period_key, refresh_index)
);

create index if not exists quest_refresh_logs_user_scope_period_idx
  on quest_refresh_logs(user_id, quest_scope, period_key, created_at desc);
