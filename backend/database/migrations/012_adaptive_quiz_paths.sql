create table if not exists user_adaptive_quiz_paths (
  user_id uuid not null references profiles(id) on delete cascade,
  mode text not null default 'vocabulary',
  topic_key text not null default 'all',
  topic_id uuid null references quiz_topics(id) on delete set null,
  base_cefr text not null default 'A1',
  probe_cefr text,
  probe_ratio numeric not null default 0,
  strong_streak integer not null default 0,
  weak_streak integer not null default 0,
  total_auto_quizzes integer not null default 0,
  last_accuracy numeric,
  last_probe_accuracy numeric,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, mode, topic_key)
);

create index if not exists user_adaptive_quiz_paths_user_idx
  on user_adaptive_quiz_paths(user_id, mode);
