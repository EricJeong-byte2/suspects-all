-- Privileged integration check. All fixture rows roll back inside the subtransaction.
do $$
declare u uuid := gen_random_uuid(); answer public.case_answers; result jsonb; v_grade text;
begin
  begin
    perform set_config('request.jwt.claim.sub', u::text, true);
    select * into answer from public.case_answers where case_id='case2' and is_culprit;
    if not found or (select count(*) from public.case_answers where case_id='case2' and is_culprit) <> 1 then raise exception 'Exactly one bar culprit required'; end if;
    if position('얼음' in answer.true_weapon)=0 or position('도로' in answer.true_weapon)=0 or position('녹' in answer.true_weapon)=0 then raise exception 'Ice must melt after disposal onto rainy road'; end if;
    perform public.start_case('case1','easy');
    foreach v_grade in array array['C','F'] loop
      update public.progress set best_grade=v_grade where user_id=u and case_id='case1';
      begin
        perform public.start_case('case2','easy');
        raise exception 'Case2 incorrectly unlocked for %', v_grade;
      exception when others then
        if sqlerrm <> 'case_locked' then raise; end if;
      end;
    end loop;
    foreach v_grade in array array['B','A','S'] loop
      update public.progress set best_grade=v_grade where user_id=u and case_id='case1';
      perform public.start_case('case2','easy');
    end loop;
    update public.progress set rate=100 where user_id=u and case_id='case2';
    result := public.submit_report('case2','h',answer.true_motive,answer.true_weapon,answer.true_method);
    if (result->>'success')::boolean or (result->'scores'->>'culprit')::int<>0 then raise exception 'Wrong bar culprit must fail'; end if;
    perform public.start_case('case2','easy');
    update public.progress set rate=100 where user_id=u and case_id='case2';
    result := public.submit_report('case2',answer.suspect_id,answer.true_motive,answer.true_weapon,answer.true_method);
    if not (result->>'success')::boolean or result->>'line'<>answer.line_a then raise exception 'Single confession required'; end if;
    if (result->'scores'->>'weapon')::numeric<>15 then raise exception 'Ice answer must earn 15 points'; end if;
    raise exception using errcode='ZX002',message='Rollback verified bar case fixtures';
  exception when sqlstate 'ZX002' then null;
  end;
end $$;