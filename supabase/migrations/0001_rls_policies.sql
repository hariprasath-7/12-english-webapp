-- =============================================================================
-- Padikkalam 12 — Row Level Security policies (Supabase PostgreSQL)
--
-- Run order:
--   1. Apply the SQLAlchemy/Alembic schema to the Supabase database.
--   2. Execute this file (Supabase SQL editor or `supabase db push`).
--
-- Security model:
--   * The FastAPI backend connects with the database owner / service role and is the
--     ONLY component that reads answer keys (question options/answers, test snapshots)
--     and writes student progress, test scores and generated content.
--   * Students can read published chapters and reading sections directly, and can read
--     their own profile, progress, study records, test sessions and responses.
--   * Students have NO direct access to question tables, answer keys, drafts,
--     generation jobs or textbook files. Study/Test content is served by the backend so
--     that answer keys are stripped before test submission.
--   * Administrators are identified by profiles.role = 'admin'. That role can only be
--     set by the backend (ADMIN_EMAILS allow-list) or the database owner.
-- =============================================================================

-- ----------------------------------------------------------------------------
-- Helpers
-- ----------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated, anon, service_role;

-- Profiles: created by the backend from verified JWTs; never self-assigned roles.
alter table public.profiles enable row level security;

create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using (id = auth.uid());

create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

create policy "profiles_admin_select"
  on public.profiles for select
  to authenticated
  using (public.is_admin());

create policy "profiles_admin_update"
  on public.profiles for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Block role escalation and identity changes from client sessions.
create or replace function public.prevent_profile_privilege_changes()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role'
     and current_user not in ('postgres', 'supabase_admin', 'service_role') then
    if new.role is distinct from old.role then
      raise exception 'Only the backend may change a profile role';
    end if;
    if new.email is distinct from old.email or new.id is distinct from old.id then
      raise exception 'Profile email and id cannot be changed by clients';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_prevent_privilege_changes on public.profiles;
create trigger profiles_prevent_privilege_changes
  before update on public.profiles
  for each row execute function public.prevent_profile_privilege_changes();

-- Note: profiles INSERT is intentionally not granted to clients (backend only).

-- ----------------------------------------------------------------------------
-- Textbooks, chapters and reading content
-- ----------------------------------------------------------------------------
alter table public.textbooks enable row level security;

create policy "textbooks_admin_select"
  on public.textbooks for select
  to authenticated
  using (public.is_admin());

alter table public.chapters enable row level security;

create policy "chapters_read_published_or_admin"
  on public.chapters for select
  to authenticated
  using (status = 'published' or public.is_admin());

create policy "chapters_admin_write"
  on public.chapters for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

alter table public.chapter_content enable row level security;

create policy "chapter_content_read_published_or_admin"
  on public.chapter_content for select
  to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.chapters c
      where c.id = chapter_content.chapter_id
        and c.status = 'published'
    )
  );

create policy "chapter_content_admin_write"
  on public.chapter_content for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ----------------------------------------------------------------------------
-- Questions & answer keys — backend only for students
-- ----------------------------------------------------------------------------
alter table public.questions enable row level security;
alter table public.question_options enable row level security;
alter table public.question_answers enable row level security;

create policy "questions_admin_select"
  on public.questions for select
  to authenticated
  using (public.is_admin());

create policy "question_options_admin_select"
  on public.question_options for select
  to authenticated
  using (public.is_admin());

create policy "question_answers_admin_select"
  on public.question_answers for select
  to authenticated
  using (public.is_admin());

-- There are deliberately NO student SELECT policies on these tables. Direct
-- Supabase client reads return zero rows; students receive study content and test
-- questions only through the FastAPI API, which enforces answer-key protection.

-- ----------------------------------------------------------------------------
-- Processing jobs — admin visibility only (backend writes)
-- ----------------------------------------------------------------------------
alter table public.generation_jobs enable row level security;

create policy "generation_jobs_admin_select"
  on public.generation_jobs for select
  to authenticated
  using (public.is_admin());

-- ----------------------------------------------------------------------------
-- Student-owned data — read your own records; writes go through the backend
-- ----------------------------------------------------------------------------
alter table public.test_sessions enable row level security;

create policy "test_sessions_select_own"
  on public.test_sessions for select
  to authenticated
  using (student_id = auth.uid());

create policy "test_sessions_admin_select"
  on public.test_sessions for select
  to authenticated
  using (public.is_admin());

alter table public.test_responses enable row level security;

create policy "test_responses_select_own"
  on public.test_responses for select
  to authenticated
  using (
    exists (
      select 1 from public.test_sessions s
      where s.id = test_responses.test_session_id
        and s.student_id = auth.uid()
    )
  );

create policy "test_responses_admin_select"
  on public.test_responses for select
  to authenticated
  using (public.is_admin());

alter table public.student_progress enable row level security;

create policy "student_progress_select_own"
  on public.student_progress for select
  to authenticated
  using (student_id = auth.uid());

create policy "student_progress_admin_select"
  on public.student_progress for select
  to authenticated
  using (public.is_admin());

alter table public.study_records enable row level security;

create policy "study_records_select_own"
  on public.study_records for select
  to authenticated
  using (student_id = auth.uid());

create policy "study_records_admin_select"
  on public.study_records for select
  to authenticated
  using (public.is_admin());

-- No client INSERT/UPDATE/DELETE policies exist for test_sessions, test_responses,
-- student_progress or study_records. The backend (which verifies ownership, scores
-- answers and locks submitted tests) performs every write. This prevents a student
-- from forging scores or altering submitted tests through the Supabase client.
