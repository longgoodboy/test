# Supabase auth and permissions

## Roles

- `student`: learner account. Owns profile, buddy, quiz attempts, mission progress, progress records, and claimed rewards.
- `teacher`: manages published learning content and assigned students through `teacher_students`.
- `admin`: manages all users, roles, assignments, learning content, and user data.

## Core tables

- `auth.users`: Supabase Auth source of truth for login.
- `public.users`: app account row, role, email, status. One row per `auth.users.id`.
- `public.profiles`: user-facing profile fields. One row per `users.id`.
- `public.teacher_students`: connects a teacher to students they can manage.
- `public.buddies`: learner buddy state, owned by one user.
- `public.quizzes`: quiz metadata, created by teacher/admin.
- `public.questions`: questions under a quiz.
- `public.quiz_attempts`: a student's submitted quiz result.
- `public.missions`: mission templates, created by teacher/admin.
- `public.user_missions`: per-user mission progress and claim state.
- `public.progress`: per-user XP/coin/study records.
- `public.rewards`: reward catalog, created by teacher/admin.
- `public.user_rewards`: rewards claimed by users.

## Relationships

- `auth.users.id` -> `users.id`
- `users.id` -> `profiles.user_id`
- `users.id` -> `buddies.user_id`
- `users.id` -> `quiz_attempts.user_id`
- `users.id` -> `user_missions.user_id`
- `users.id` -> `progress.user_id`
- `users.id` -> `user_rewards.user_id`
- `users.id` -> `teacher_students.teacher_id`
- `users.id` -> `teacher_students.student_id`
- `quizzes.id` -> `questions.quiz_id`
- `quizzes.id` -> `quiz_attempts.quiz_id`
- `missions.id` -> `user_missions.mission_id`
- `missions.id` -> `progress.mission_id`
- `rewards.id` -> `user_rewards.reward_id`

## Student access

Students can read and update their own:

- `users` row, except role changes are blocked by RLS.
- `profiles` row.
- `buddies` rows.
- `quiz_attempts` rows.
- `user_missions` rows.
- `progress` rows.
- `user_rewards` rows.

Students can read shared published content:

- `quizzes` where `status = 'published'`.
- `questions` belonging to published quizzes.
- `missions` where `status = 'published'`.
- `rewards` where `status = 'published'`.

## Teacher access

Teachers can manage learning content:

- Create/update/archive `quizzes`.
- Create/update/archive `questions`.
- Create/update/archive `missions`.
- Create/update/archive `rewards`.

Teachers can read student-owned data only when the student is assigned in `teacher_students`:

- `users`
- `profiles`
- `buddies`
- `quiz_attempts`
- `user_missions`
- `progress`
- `user_rewards`

Teachers cannot update user roles or arbitrary student-owned rows unless a specific admin policy allows it later.

## Admin access

Admins can:

- Read and update all `users`, including role/status.
- Manage `teacher_students`.
- Manage all content tables.
- Read and manage user-owned learning data where policies allow admin writes.

## Current implementation notes

- New Supabase Auth signups automatically create `public.users`, `public.profiles`, and a default `public.buddies` row through `public.handle_new_auth_user()`.
- Frontend guest mode is local-only. It does not create Supabase rows and should not persist real learning records.
- The migration lives at `supabase/migrations/20260605120000_auth_learning_schema.sql`.
