-- =============================================================================
-- Padikkalam 12 — Phase 1 RLS policies: Student Management & Vocabulary
--
-- Run after Alembic migration 2a7b8c9d0e1f.
-- =============================================================================

-- Extend profile privilege trigger to prevent students from reactivating themselves.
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
    if new.is_active is distinct from old.is_active then
      raise exception 'Only the backend may change account active status';
    end if;
    if new.email is distinct from old.email or new.id is distinct from old.id then
      raise exception 'Profile email and id cannot be changed by clients';
    end if;
  end if;
  return new;
end;
$$;

-- Pre-registered students: admin visibility only (writes go through backend).
alter table public.pre_registered_students enable row level security;

drop policy if exists "pre_registered_students_admin_select" on public.pre_registered_students;
create policy "pre_registered_students_admin_select"
  on public.pre_registered_students for select
  to authenticated
  using (public.is_admin());

-- Vocabulary words: admin only direct access; students receive exercises via FastAPI.
alter table public.vocabulary_words enable row level security;

drop policy if exists "vocabulary_words_admin_select" on public.vocabulary_words;
create policy "vocabulary_words_admin_select"
  on public.vocabulary_words for select
  to authenticated
  using (public.is_admin());

-- Vocabulary attempts: read own records; writes go through FastAPI backend.
alter table public.vocabulary_attempts enable row level security;

drop policy if exists "vocabulary_attempts_select_own" on public.vocabulary_attempts;
create policy "vocabulary_attempts_select_own"
  on public.vocabulary_attempts for select
  to authenticated
  using (student_id = auth.uid());

drop policy if exists "vocabulary_attempts_admin_select" on public.vocabulary_attempts;
create policy "vocabulary_attempts_admin_select"
  on public.vocabulary_attempts for select
  to authenticated
  using (public.is_admin());
