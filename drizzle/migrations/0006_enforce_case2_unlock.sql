CREATE OR REPLACE FUNCTION public.start_case(p_case text, p_difficulty text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
declare v_q int; v_rate numeric; v_left jsonb; r progress;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if p_difficulty not in ('easy','normal','hard') then raise exception 'invalid_difficulty'; end if;
  if not exists (select 1 from case_questions where case_id = p_case) then raise exception 'unknown_case'; end if;
  if p_case = 'case2' and not exists (select 1 from progress where user_id = auth.uid() and case_id = 'case1' and best_grade in ('S','A','B')) then raise exception 'case_locked'; end if;
  if (select count(*) from case_answers where case_id=p_case and is_culprit) <> 1 then raise exception 'case_not_configured'; end if;
  v_q := case p_difficulty when 'easy' then 10 when 'normal' then 8 else 6 end;
  v_rate := case p_difficulty when 'easy' then 40 when 'normal' then 30 else 20 end;
  select jsonb_object_agg(suspect_id, v_q) into v_left from (select distinct suspect_id from case_questions where case_id = p_case) s;
  insert into progress(user_id, case_id, status, difficulty, rate, questions_left, asked, flagged, clues, notes, time_left, last_saved_at, started_at, selected_culprit, report_answers, result, grade, version, updated_at)
  values (auth.uid(), p_case, 'in_progress', p_difficulty, v_rate, v_left, '[]', '{}', '[]', '', 1800, now(), now(), null, null, null, null, 0, now())
  on conflict (user_id, case_id) do update set status='in_progress', difficulty=excluded.difficulty, rate=excluded.rate,
    questions_left=excluded.questions_left, asked='[]', flagged='{}', clues='[]', notes='', time_left=1800,
    last_saved_at=now(), started_at=now(), selected_culprit=null, report_answers=null, result=null, grade=null,
    version=progress.version+1, updated_at=now()
  returning * into r;
  return public._public_state(r);
end $function$;
REVOKE ALL ON FUNCTION public.start_case(text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_case(text,text) TO authenticated;