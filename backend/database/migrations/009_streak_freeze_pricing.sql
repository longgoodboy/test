alter table user_stats
  add column if not exists streak_freeze_purchase_count integer not null default 0;

update user_stats
set streak_freeze_purchase_count = greatest(0, coalesce(streak_freeze_purchase_count, 0));
