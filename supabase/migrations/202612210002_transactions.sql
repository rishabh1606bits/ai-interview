begin;

create function public.intervue_charge(p_user uuid, p_kind text) returns void
language plpgsql set search_path = '' as $$
declare
  period date := date_trunc('month', now() at time zone 'UTC')::date;
  usage public.user_usage;
begin
  if p_kind not in ('interview','resume') then raise exception 'invalid_operation'; end if;
  insert into public.user_usage (user_id, billing_period_start, billing_period_end)
    values (p_user, period, (period + interval '1 month')::date)
    on conflict (user_id, billing_period_start) do nothing;
  select * into usage from public.user_usage where user_id = p_user and billing_period_start = period for update;
  if (p_kind = 'interview' and usage.interviews_used >= 20)
    or (p_kind = 'resume' and usage.resume_analyses_used >= 10) then
    raise exception 'usage_limit';
  end if;
  update public.user_usage set
    interviews_used = interviews_used + (p_kind = 'interview')::int,
    resume_analyses_used = resume_analyses_used + (p_kind = 'resume')::int
  where id = usage.id;
end;
$$;

create function public.intervue_store_resume(p_user uuid, p_id uuid, p_file jsonb) returns text
language plpgsql set search_path = '' as $$
declare previous public.resumes;
begin
  -- Serialize replacements and removals for this owner's single resume.
  perform 1 from public.profiles where id = p_user for update;
  select * into previous from public.resumes where user_id = p_user;
  if previous.analysis_status = 'processing' and previous.updated_at > now() - interval '3 minutes' then
    raise exception 'work_in_progress';
  end if;
  perform public.intervue_charge(p_user, 'resume');
  delete from public.resumes where user_id = p_user;
  insert into public.resumes (id,user_id,file_path,file_name,file_type,file_size,extracted_text)
  values (p_id,p_user,p_file->>'path',p_file->>'name',p_file->>'mime',(p_file->>'size')::int,p_file->>'text');
  return previous.file_path;
end;
$$;

create function public.intervue_retry_resume(p_user uuid, p_id uuid) returns void
language plpgsql set search_path = '' as $$
declare resume public.resumes;
begin
  perform 1 from public.profiles where id = p_user for update;
  select * into resume from public.resumes where id = p_id and user_id = p_user;
  if not found then raise exception 'record_missing'; end if;
  if resume.analysis_status = 'ready' or
    (resume.analysis_status = 'processing' and resume.updated_at > now() - interval '3 minutes') then
    raise exception 'work_in_progress';
  end if;
  perform public.intervue_charge(p_user, 'resume');
  update public.resumes set analysis_status = 'processing' where id = p_id and user_id = p_user;
end;
$$;

create function public.intervue_remove_resume(p_user uuid, p_id uuid) returns text
language plpgsql set search_path = '' as $$
declare resume public.resumes;
begin
  perform 1 from public.profiles where id = p_user for update;
  select * into resume from public.resumes where id = p_id and user_id = p_user;
  if not found then raise exception 'record_missing'; end if;
  if resume.analysis_status = 'processing' and resume.updated_at > now() - interval '3 minutes' then
    raise exception 'work_in_progress';
  end if;
  delete from public.resumes where id = p_id and user_id = p_user;
  update public.interviews set resume_context = null where user_id = p_user and resume_id is null;
  return resume.file_path;
end;
$$;

create function public.intervue_create_interview(p_user uuid, p_id uuid, p_config jsonb, p_resume uuid) returns void
language plpgsql set search_path = '' as $$
declare resume public.resumes;
begin
  if p_resume is not null then
    select * into resume from public.resumes where id = p_resume and user_id = p_user and analysis_status = 'ready' for share;
    if not found then raise exception 'resume_unavailable'; end if;
  end if;
  perform public.intervue_charge(p_user,'interview');
  insert into public.interviews (id,user_id,resume_id,resume_context,job_role,company_name,experience_level,
    interview_type,difficulty,duration_minutes,total_questions,work_token,work_started_at)
  values (p_id,p_user,p_resume,resume.parsed_data - 'candidateName' - 'email',p_config->>'role',
    nullif(p_config->>'company',''),p_config->>'level',p_config->>'type',p_config->>'difficulty',
    (p_config->>'duration')::int,(p_config->>'questions')::int,p_id,now());
end;
$$;

create function public.intervue_claim_work(p_user uuid, p_id uuid, p_token uuid, p_status text, p_question integer)
returns void language plpgsql set search_path = '' as $$
declare attempt public.interviews;
begin
  select * into attempt from public.interviews where id = p_id and user_id = p_user for update;
  if not found then raise exception 'record_missing'; end if;
  if attempt.status <> p_status or (p_question is not null and attempt.active_question <> p_question) then
    raise exception 'interview_changed';
  end if;
  if attempt.work_token is not null and attempt.work_started_at > now() - interval '3 minutes' then
    raise exception 'work_in_progress';
  end if;
  update public.interviews set work_token = p_token, work_started_at = now() where id = p_id and user_id = p_user;
end;
$$;

create function public.intervue_commit_turn(p_user uuid, p_id uuid, p_token uuid,
  p_answer jsonb, p_evaluation jsonb, p_next jsonb) returns text
language plpgsql set search_path = '' as $$
declare
  attempt public.interviews;
  current_question uuid;
  next_number int;
begin
  select * into attempt from public.interviews where id = p_id and user_id = p_user for update;
  if not found then raise exception 'record_missing'; end if;
  if attempt.work_token is distinct from p_token or attempt.status not in ('preparing','in_progress') then
    raise exception 'interview_changed';
  end if;

  if attempt.status = 'preparing' then
    if p_next is null then raise exception 'invalid_operation'; end if;
    next_number := 1;
  else
    next_number := attempt.active_question + 1;
    select id into strict current_question from public.interview_questions
      where interview_id = p_id and question_number = attempt.active_question;
    if p_answer is not null then
      insert into public.interview_answers (interview_id,question_id,user_id,answer_text,answer_duration_seconds,transcription_status)
      values (p_id,current_question,p_user,p_answer->>'text',(p_answer->>'seconds')::int,p_answer->>'transcription');
    end if;
    if p_evaluation is not null then
      insert into public.interview_evaluations (interview_id,question_id,user_id,relevance_score,technical_score,
        communication_score,problem_solving_score,confidence_score,feedback,strengths,improvements,suggested_answer)
      values (p_id,current_question,p_user,(p_evaluation->'scores'->>'relevance')::int,(p_evaluation->'scores'->>'technical')::int,
        (p_evaluation->'scores'->>'communication')::int,(p_evaluation->'scores'->>'problemSolving')::int,
        (p_evaluation->'scores'->>'confidence')::int,p_evaluation->>'feedback',p_evaluation->'strengths',
        p_evaluation->'improvements',p_evaluation->>'suggestedAnswer');
    end if;
    if next_number > attempt.total_questions or now() >= attempt.started_at + make_interval(mins => attempt.duration_minutes) then
      p_next := null;
    end if;
  end if;
  if p_next is null then
    update public.interviews set status = 'awaiting_report', completed_at = least(now(),started_at + make_interval(mins => duration_minutes)),
      work_token = null, work_started_at = null where id = p_id and user_id = p_user;
    return 'awaiting_report';
  end if;
  insert into public.interview_questions (interview_id,question_number,question_text,question_type,difficulty,expected_topics)
    values (p_id,next_number,p_next->>'question',p_next->>'type',attempt.difficulty,p_next->'expectedTopics');
  update public.interviews set status = 'in_progress', started_at = coalesce(started_at, now()),
    active_question = next_number, work_token = null, work_started_at = null where id = p_id and user_id = p_user;
  return 'in_progress';
end;
$$;

create function public.intervue_commit_report(p_user uuid, p_id uuid, p_token uuid, p_report jsonb)
returns void language plpgsql set search_path = '' as $$
declare attempt public.interviews;
declare score int := (p_report->>'score')::int;
begin
  select * into attempt from public.interviews where id = p_id and user_id = p_user for update;
  if not found then raise exception 'record_missing'; end if;
  if attempt.work_token is distinct from p_token or attempt.status <> 'awaiting_report' then
    raise exception 'interview_changed';
  end if;
  insert into public.interview_reports (interview_id,user_id,overall_score,category_scores,strengths,weaknesses,recommendations,summary)
    values (p_id,p_user,score,p_report->'categoryScores',p_report->'strengths',p_report->'weaknesses',p_report->'recommendations',p_report->>'summary');
  update public.interviews set overall_score = score, status = case when score is null then 'incomplete' else 'completed' end,
    work_token = null, work_started_at = null where id = p_id and user_id = p_user;
end;
$$;

do $$
declare signature text;
begin
  foreach signature in array array[
    'intervue_charge(uuid,text)', 'intervue_store_resume(uuid,uuid,jsonb)', 'intervue_retry_resume(uuid,uuid)',
    'intervue_remove_resume(uuid,uuid)', 'intervue_create_interview(uuid,uuid,jsonb,uuid)',
    'intervue_claim_work(uuid,uuid,uuid,text,integer)', 'intervue_commit_turn(uuid,uuid,uuid,jsonb,jsonb,jsonb)',
    'intervue_commit_report(uuid,uuid,uuid,jsonb)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', signature);
    execute format('grant execute on function public.%s to service_role', signature);
  end loop;
end;
$$;
commit;
