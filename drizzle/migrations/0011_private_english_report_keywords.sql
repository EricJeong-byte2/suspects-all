alter table public.case_answers add column english_keywords jsonb not null default '{}'::jsonb;
comment on column public.case_answers.english_keywords is 'Private grouped English scoring equivalents. Never readable by players.';
create or replace function public._kw_score(answer text, groups jsonb) returns numeric language plpgsql stable security definer set search_path = public as $$
declare translated jsonb; g jsonb; kw text; total int := 0; hit int := 0; n text := public._norm(answer); matched bool;
begin
 if n = '' then return 0; end if;
 select synonym into translated from (
   select motive_kw as original, english_keywords->'motive' as synonym from case_answers
   union all select weapon_kw, english_keywords->'weapon' from case_answers
   union all select method_kw, english_keywords->'method' from case_answers
 ) mapping where original = groups and jsonb_typeof(synonym) = 'array' limit 1;
 for g in select value from jsonb_array_elements(groups) loop
   g := g || coalesce(translated->total, '[]'::jsonb);
   total := total + 1; matched := false;
   for kw in select value from jsonb_array_elements_text(g) loop
     if position(public._norm(kw) in n) > 0 then matched := true; exit; end if;
   end loop;
   if matched then hit := hit + 1; end if;
 end loop;
 if total = 0 then return 0; end if;
 return round(15.0 * hit / total, 1);
end $$;
revoke all on function public._kw_score(text,jsonb) from public, anon, authenticated;
grant execute on function public._kw_score(text,jsonb) to service_role;