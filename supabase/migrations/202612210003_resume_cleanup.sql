begin;
create table public.intervue_resume_cleanup (
  file_path text primary key,
  user_id uuid not null,
  created_at timestamptz not null default now()
);
create index intervue_resume_cleanup_owner on public.intervue_resume_cleanup (user_id);
alter table public.intervue_resume_cleanup enable row level security;
revoke all on public.intervue_resume_cleanup from public, anon, authenticated;
grant select, insert, delete on public.intervue_resume_cleanup to service_role;

create function public.intervue_queue_resume_cleanup() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.intervue_resume_cleanup (file_path, user_id)
    values (old.file_path, old.user_id) on conflict do nothing;
  update public.interviews set resume_context = null where user_id = old.user_id and resume_id is null;
  return old;
end;
$$;
create trigger intervue_resume_cleanup after delete on public.resumes
  for each row execute function public.intervue_queue_resume_cleanup();
revoke execute on function public.intervue_queue_resume_cleanup() from public, anon, authenticated;
drop policy own_resume_objects on storage.objects;
create policy own_resume_objects on storage.objects for select to authenticated
using (bucket_id = 'intervueai-resumes' and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (select 1 from public.resumes r where r.file_path = name and r.user_id = (select auth.uid())));
commit;
