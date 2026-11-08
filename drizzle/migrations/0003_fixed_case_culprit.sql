alter table public.case_answers add column is_culprit boolean not null default false;
update public.case_answers set is_culprit = true where case_id = 'case1' and suspect_id = 'p';
create unique index one_culprit_per_case on public.case_answers(case_id) where is_culprit;
comment on column public.case_answers.is_culprit is 'Private fixed culprit; never grant client access.';
create or replace function public.submit_report(p_case text, p_suspect text, p_motive text, p_weapon text, p_method text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r progress; a case_answers; v_rem int; v_grace bool; v_m numeric; v_w numeric; v_me numeric;
  v_report numeric; v_rate_score numeric; v_tb numeric; v_qb numeric; v_bonus numeric; v_final numeric;
  v_qleft int; v_n int; v_factor numeric; g1 bool; g2 bool; g3 bool; v_grade text; v_state text; v_line text;
  v_elapsed int; v_result jsonb; v_success bool; v_correct bool; v_culprit_score int; v_failure_line text;
begin
  select * into r from progress where user_id = auth.uid() and case_id = p_case for update;
  if not found then raise exception 'no_progress'; end if;
  if r.status <> 'in_progress' then
    if r.result is not null then return r.result; end if;
    raise exception 'no_active_case';
  end if;
  select line_c into v_failure_line from case_answers where case_id = p_case and suspect_id = p_suspect;
  if not found then raise exception 'culprit_required'; end if;
  select * into a from case_answers where case_id = p_case and is_culprit;
  if not found then raise exception 'case_not_configured'; end if;
  v_correct := p_suspect = a.suspect_id;
  v_culprit_score := case when v_correct then 25 else 0 end;
  v_rem := greatest(-180, public._remaining(r));
  v_grace := v_rem <= 0;
  v_m := public._kw_score(p_motive, a.motive_kw);
  v_w := public._kw_score(p_weapon, a.weapon_kw);
  v_me := public._kw_score(p_method, a.method_kw);
  v_report := v_culprit_score + v_m + v_w + v_me;
  v_rate_score := r.rate * 0.3;
  v_tb := case when v_grace then 0 else floor(v_rem / 60.0) * 0.2 end;
  select coalesce(sum(value::int),0), count(*) into v_qleft, v_n from jsonb_each_text(r.questions_left);
  v_factor := case when v_n <= 4 then 0.5 when v_n = 5 then 0.4 else 0.3 end;
  v_qb := v_qleft * v_factor;
  v_bonus := least(10.0, v_tb + v_qb);
  v_final := least(110.0, round(v_report + v_rate_score + v_bonus, 1));
  g1 := (v_m + v_w + v_me) >= 30;
  g2 := r.rate >= 50;
  g3 := v_final >= 50;
  v_success := v_correct and g1 and g2 and g3;
  if not v_success then v_grade := 'F';
  elsif v_final >= 95 then v_grade := 'S';
  elsif v_final >= 85 then v_grade := 'A';
  elsif v_final >= 75 then v_grade := 'B';
  else v_grade := 'C'; end if;
  v_state := case when not v_success then 'C' when v_grade in ('S','A') then 'A' else 'B' end;
  v_line := case when not v_correct then v_failure_line else case v_state when 'A' then a.line_a when 'B' then a.line_b else a.line_c end end;
  v_elapsed := 1800 - v_rem;
  v_result := jsonb_build_object(
    'success', v_success, 'grade', v_grade, 'state', v_state, 'line', v_line,
    'suspect_id', p_suspect, 'culprit_correct', v_correct, 'final', v_final,
    'scores', jsonb_build_object('culprit', v_culprit_score, 'motive', v_m, 'weapon', v_w, 'method', v_me, 'report', v_report,
      'rate', round(v_rate_score, 1), 'time_bonus', round(v_tb,1), 'question_bonus', round(v_qb,1), 'bonus', round(v_bonus,1)),
    'gates', jsonb_build_object('g1', g1, 'g2', g2, 'g3', g3),
    'rate', r.rate, 'questions_left', v_qleft, 'remaining', greatest(0, v_rem), 'grace', v_grace, 'elapsed', v_elapsed,
    'truth', jsonb_build_object('motive', a.true_motive, 'weapon', a.true_weapon, 'method', a.true_method),
    'answers', jsonb_build_object('motive', p_motive, 'weapon', p_weapon, 'method', p_method),
    'clues', r.clues, 'submitted_at', now());
  update progress set status = case when v_success then 'completed' else 'failed' end,
    selected_culprit = p_suspect,
    report_answers = jsonb_build_object('motive', p_motive, 'weapon', p_weapon, 'method', p_method),
    result = v_result, grade = v_grade, time_left = v_rem, last_saved_at = now(),
    best_score = case when v_success and (best_score is null or v_final > best_score) then v_final else best_score end,
    best_grade = case when v_success and (best_score is null or v_final > best_score) then v_grade else best_grade end,
    best_rate = greatest(coalesce(best_rate, 0), r.rate),
    version = version + 1, updated_at = now()
  where id = r.id;
  if v_success then
    insert into case_completions(user_id, case_id, suspect_id, best_grade, best_score)
    values (auth.uid(), p_case, p_suspect, v_grade, v_final)
    on conflict (user_id, case_id, suspect_id) do update set
      best_grade = case when excluded.best_score > case_completions.best_score then excluded.best_grade else case_completions.best_grade end,
      best_score = greatest(case_completions.best_score, excluded.best_score);
    insert into leaderboard_entries(user_id, case_id, score, grade, elapsed_seconds, suspect_id)
    values (auth.uid(), p_case, v_final, v_grade, v_elapsed, p_suspect)
    on conflict (user_id, case_id) do update set score = excluded.score, grade = excluded.grade,
      elapsed_seconds = excluded.elapsed_seconds, suspect_id = excluded.suspect_id, completed_at = now()
    where excluded.score > leaderboard_entries.score
       or (excluded.score = leaderboard_entries.score and excluded.elapsed_seconds < leaderboard_entries.elapsed_seconds);
  end if;
  return v_result;
end $$;