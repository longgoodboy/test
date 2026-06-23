alter table user_stats
  add column if not exists streak_goal integer not null default 7,
  add column if not exists streak_freezes integer not null default 0,
  add column if not exists streak_freeze_auto_apply boolean not null default true;

update user_stats
set streak_goal = case
      when coalesce(streak_goal, 0) in (3, 7, 14, 30) then streak_goal
      else 7
    end,
    streak_freezes = greatest(0, least(2, coalesce(streak_freezes, 0))),
    streak_freeze_auto_apply = coalesce(streak_freeze_auto_apply, true);
