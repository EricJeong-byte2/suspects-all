-- Run in a privileged migration session; the deliberate exception rolls back fixtures.
do $$
declare test_user uuid := gen_random_uuid(); answer public.case_answers; result jsonb;
begin
  begin
    perform set_config('request.jwt.claim.sub', test_user::text, true);
    select * into answer from public.case_answers where case_id = 'case1' and is_culprit;
    if not found then raise exception 'Missing fixed culprit'; end if;
    if (select count(*) from public.case_answers where case_id = 'case1' and is_culprit) <> 1 then
      raise exception 'Exactly one culprit required';
    end if;
    perform public.start_case('case1', 'easy');
    update public.progress set rate = 100 where user_id = test_user;
    result := public.submit_report('case1', 'l', answer.true_motive, answer.true_weapon, answer.true_method);
    if (result->>'success')::boolean or (result->'scores'->>'culprit')::int <> 0 then
      raise exception 'Wrong culprit must fail and receive zero culprit points';
    end if;
    if exists(select 1 from public.leaderboard_entries where user_id = test_user) then
      raise exception 'Wrong culprit must not reach leaderboard';
    end if;
    perform public.start_case('case1', 'easy');
    update public.progress set rate = 100 where user_id = test_user;
    result := public.submit_report('case1', answer.suspect_id, answer.true_motive, answer.true_weapon, answer.true_method);
    if not (result->>'success')::boolean or (result->'scores'->>'culprit')::int <> 25 then
      raise exception 'Correct fixed culprit with complete evidence must succeed';
    end if;
    if not exists(select 1 from public.case_completions where user_id = test_user and suspect_id = answer.suspect_id) then
      raise exception 'Successful fixed culprit must be recorded';
    end if;
    raise exception using errcode = 'ZX001', message = 'Rollback successful test fixtures';
  exception when sqlstate 'ZX001' then null;
  end;
end $$;