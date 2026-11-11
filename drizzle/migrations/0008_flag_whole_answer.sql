create or replace function public.flag_answer(p_case text, p_question text)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare r progress; v_id text;
begin
  select * into r from progress where user_id = auth.uid() and case_id = p_case;
  if not found then raise exception 'no_active_case'; end if;
  if exists (select 1 from jsonb_object_keys(r.flagged) k where split_part(k, '-', 1) = p_question) then raise exception 'already_flagged'; end if;
  select statement_id into v_id from case_lies where case_id = p_case and split_part(statement_id, '-', 1) = p_question order by statement_id limit 1;
  return public.flag_statement(p_case, coalesce(v_id, p_question || '-1'));
end $$;
revoke all on function public.flag_answer(text, text) from public, anon;
grant execute on function public.flag_answer(text, text) to authenticated;