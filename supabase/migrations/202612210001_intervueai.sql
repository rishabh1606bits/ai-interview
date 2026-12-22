begin;

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text not null default '',
  email text not null default '',
  avatar_url text,
  target_role text not null default 'Frontend Developer',
  experience_level text not null default 'Junior (0–2 years)',
  reminders boolean not null default true,
  summaries boolean not null default false,
  theme text not null default 'Dark' check (theme in ('Dark', 'Light', 'System')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users on delete cascade,
  file_name text not null check (length(file_name) between 1 and 255),
  file_path text not null unique,
  file_type text not null check (file_type in ('application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')),
  file_size integer not null check (file_size between 1 and 4194304),
  extracted_text text not null check (length(extracted_text) <= 30000),
  parsed_data jsonb,
  skills jsonb not null default '[]',
  experience_summary text,
  education jsonb not null default '[]',
  projects jsonb not null default '[]',
  analysis_status text not null default 'processing' check (analysis_status in ('processing', 'ready', 'failed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.interviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  resume_id uuid references public.resumes on delete set null,
  resume_context jsonb,
  job_role text not null check (length(job_role) between 1 and 100),
  company_name text check (length(company_name) <= 80),
  experience_level text not null,
  interview_type text not null check (interview_type in ('Technical','HR','Behavioral','Project-based','Mixed')),
  difficulty text not null check (difficulty in ('Beginner','Intermediate','Advanced')),
  duration_minutes integer not null check (duration_minutes in (15,30,45,60)),
  total_questions integer not null check (total_questions between 3 and 12),
  status text not null default 'preparing' check (status in ('preparing','in_progress','awaiting_report','completed','incomplete','failed')),
  started_at timestamptz,
  completed_at timestamptz,
  overall_score integer check (overall_score between 0 and 100),
  active_question integer not null default 1 check (active_question between 1 and total_questions),
  work_token uuid,
  work_started_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

create table public.interview_questions (
  id uuid primary key default gen_random_uuid(),
  interview_id uuid not null references public.interviews on delete cascade,
  question_number integer not null check (question_number between 1 and 12),
  question_text text not null check (length(question_text) between 1 and 1200),
  question_type text not null check (question_type in ('Technical','HR','Behavioral','Project-based','Mixed')),
  difficulty text not null check (difficulty in ('Beginner','Intermediate','Advanced')),
  expected_topics jsonb not null default '[]',
  created_at timestamptz not null default now(),
  unique (interview_id, question_number),
  unique (interview_id, id)
);

create table public.interview_answers (
  id uuid primary key default gen_random_uuid(),
  interview_id uuid not null,
  question_id uuid not null,
  user_id uuid not null,
  answer_text text not null check (length(answer_text) <= 6000),
  answer_duration_seconds integer not null check (answer_duration_seconds between 0 and 3600),
  transcription_status text not null check (transcription_status in ('text','transcribed','skipped')),
  created_at timestamptz not null default now(),
  foreign key (interview_id, question_id) references public.interview_questions (interview_id,id) on delete cascade,
  foreign key (interview_id, user_id) references public.interviews (id,user_id) on delete cascade,
  unique (question_id)
);

create table public.interview_evaluations (
  id uuid primary key default gen_random_uuid(),
  interview_id uuid not null,
  question_id uuid not null,
  user_id uuid not null,
  relevance_score integer not null check (relevance_score between 0 and 100),
  technical_score integer not null check (technical_score between 0 and 100),
  communication_score integer not null check (communication_score between 0 and 100),
  problem_solving_score integer not null check (problem_solving_score between 0 and 100),
  confidence_score integer not null check (confidence_score between 0 and 100),
  feedback text not null,
  strengths jsonb not null default '[]',
  improvements jsonb not null default '[]',
  suggested_answer text not null,
  created_at timestamptz not null default now(),
  foreign key (interview_id, question_id) references public.interview_questions (interview_id,id) on delete cascade,
  foreign key (interview_id, user_id) references public.interviews (id,user_id) on delete cascade,
  unique (question_id)
);

create table public.interview_reports (
  id uuid primary key default gen_random_uuid(),
  interview_id uuid not null unique,
  user_id uuid not null,
  overall_score integer check (overall_score between 0 and 100),
  category_scores jsonb not null default '{}',
  strengths jsonb not null default '[]',
  weaknesses jsonb not null default '[]',
  recommendations jsonb not null default '[]',
  summary text not null,
  created_at timestamptz not null default now(),
  foreign key (interview_id, user_id) references public.interviews (id,user_id) on delete cascade
);

create table public.user_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  interviews_used integer not null default 0 check (interviews_used >= 0),
  resume_analyses_used integer not null default 0 check (resume_analyses_used >= 0),
  billing_period_start date not null,
  billing_period_end date not null check (billing_period_end > billing_period_start),
  updated_at timestamptz not null default now(),
  unique (user_id, billing_period_start)
);

create index interviews_user_recent on public.interviews (user_id, created_at desc, id);
create index interviews_resume_id on public.interviews (resume_id) where resume_id is not null;
create index interview_answers_owner on public.interview_answers (user_id, interview_id);
create index interview_evaluations_owner on public.interview_evaluations (user_id, interview_id);
create index interview_reports_owner on public.interview_reports (user_id);

create function public.intervue_touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger profiles_updated before update on public.profiles for each row execute function public.intervue_touch_updated_at();
create trigger resumes_updated before update on public.resumes for each row execute function public.intervue_touch_updated_at();
create trigger usage_updated before update on public.user_usage for each row execute function public.intervue_touch_updated_at();

create function public.intervue_sync_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, email)
    values (new.id, left(coalesce(nullif(new.raw_user_meta_data->>'full_name',''), nullif(new.raw_user_meta_data->>'name',''), split_part(new.email,'@',1), 'Candidate'),70), coalesce(new.email,''))
    on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;
create trigger intervue_profile_sync after insert or update of email on auth.users
  for each row execute function public.intervue_sync_profile();
insert into public.profiles (id, full_name, email)
select id, left(coalesce(nullif(raw_user_meta_data->>'full_name',''), nullif(raw_user_meta_data->>'name',''), split_part(email,'@',1), 'Candidate'),70), coalesce(email,'')
from auth.users on conflict (id) do nothing;

do $$
declare t text;
begin
  foreach t in array array['profiles','resumes','interviews','interview_questions','interview_answers','interview_evaluations','interview_reports','user_usage'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
    if t not in ('profiles','interview_questions') then
      execute format('create policy own_rows on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    end if;
  end loop;
end;
$$;
create policy own_profile on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy own_questions on public.interview_questions for select to authenticated
  using (exists (select 1 from public.interviews i where i.id = interview_id and i.user_id = (select auth.uid())));
-- Hide interviewer notes and processing leases from the direct browser data API.
revoke select on public.interview_questions, public.interviews from authenticated;
grant select (id, interview_id, question_number, question_text, question_type, difficulty, created_at)
  on public.interview_questions to authenticated;
grant select (id, user_id, resume_id, job_role, company_name, experience_level, interview_type, difficulty,
  duration_minutes, total_questions, status, started_at, completed_at, overall_score, active_question, created_at)
  on public.interviews to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('intervueai-resumes', 'intervueai-resumes', false, 4194304,
  array['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
create policy own_resume_objects on storage.objects for select to authenticated
  using (bucket_id = 'intervueai-resumes' and (storage.foldername(name))[1] = (select auth.uid())::text);

revoke execute on function public.intervue_sync_profile(), public.intervue_touch_updated_at() from public, anon, authenticated;
commit;
