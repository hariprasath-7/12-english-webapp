-- =============================================================================
-- Private storage bucket for textbook PDFs.
--
-- The bucket is PRIVATE. There are deliberately no storage.objects policies for
-- anon/authenticated roles: only the backend service role can upload, read or
-- delete textbook files. The frontend never receives public URLs for PDFs.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('textbooks', 'textbooks', false, 104857600, array['application/pdf'])
on conflict (id) do update
  set public = false,
      file_size_limit = 104857600,
      allowed_mime_types = array['application/pdf'];

-- Ensure RLS is active on storage objects (enabled by default on Supabase).
-- On hosted Supabase projects the postgres role may not own storage.objects,
-- so tolerate insufficient_privilege when RLS is already managed by Supabase.
do $$
begin
  alter table storage.objects enable row level security;
exception
  when insufficient_privilege then
    null;
end $$;
