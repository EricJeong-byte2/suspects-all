
-- ===== profiles =====
create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  tag integer not null,
  created_at timestamptz not null default now(),
  unique (name, tag)
);
grant select on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "own profile read" on public.profiles for select to authenticated using (auth.uid() = user_id);

-- ===== private case content (no client grants) =====
create table public.case_questions (
  case_id text not null, suspect_id text not null, question_id text not null, tier int not null,
  primary key (case_id, question_id)
);
create table public.case_lies (
  case_id text not null, statement_id text not null, suspect_id text not null, level int not null,
  field text not null, struck text not null, truth text not null,
  primary key (case_id, statement_id)
);
create table public.case_answers (
  case_id text not null, suspect_id text not null,
  motive_kw jsonb not null, weapon_kw jsonb not null, method_kw jsonb not null,
  true_motive text not null, true_weapon text not null, true_method text not null,
  line_a text not null, line_b text not null, line_c text not null,
  primary key (case_id, suspect_id)
);
grant all on public.case_questions, public.case_lies, public.case_answers to service_role;
alter table public.case_questions enable row level security;
alter table public.case_lies enable row level security;
alter table public.case_answers enable row level security;

-- ===== progress =====
create table public.progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  case_id text not null,
  status text not null default 'in_progress' check (status in ('in_progress','completed','failed')),
  difficulty text not null default 'normal' check (difficulty in ('easy','normal','hard')),
  rate numeric not null default 30,
  questions_left jsonb not null default '{}'::jsonb,
  asked jsonb not null default '[]'::jsonb,
  flagged jsonb not null default '{}'::jsonb,
  clues jsonb not null default '[]'::jsonb,
  notes text not null default '',
  time_left integer not null default 1800,
  last_saved_at timestamptz not null default now(),
  started_at timestamptz not null default now(),
  selected_culprit text,
  report_answers jsonb,
  result jsonb,
  grade text,
  best_score numeric,
  best_grade text,
  best_rate numeric,
  version integer not null default 0,
  updated_at timestamptz not null default now(),
  unique (user_id, case_id)
);
grant select on public.progress to authenticated;
grant all on public.progress to service_role;
alter table public.progress enable row level security;
create policy "own progress read" on public.progress for select to authenticated using (auth.uid() = user_id);

-- ===== completions =====
create table public.case_completions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null, case_id text not null, suspect_id text not null,
  best_grade text not null, best_score numeric not null,
  first_cleared_at timestamptz not null default now(),
  unique (user_id, case_id, suspect_id)
);
grant select on public.case_completions to authenticated;
grant all on public.case_completions to service_role;
alter table public.case_completions enable row level security;
create policy "own completions read" on public.case_completions for select to authenticated using (auth.uid() = user_id);

-- ===== leaderboard =====
create table public.leaderboard_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null, case_id text not null,
  score numeric not null, grade text not null, elapsed_seconds integer not null,
  suspect_id text not null,
  completed_at timestamptz not null default now(),
  unique (user_id, case_id)
);
grant select on public.leaderboard_entries to authenticated;
grant all on public.leaderboard_entries to service_role;
alter table public.leaderboard_entries enable row level security;
create policy "own lb read" on public.leaderboard_entries for select to authenticated using (auth.uid() = user_id);

-- ===== helpers =====
create or replace function public._norm(t text) returns text language sql immutable as $$
  select lower(regexp_replace(coalesce(t,''), '[[:space:][:punct:]·~“”‘’]', '', 'g'))
$$;

create or replace function public._kw_score(answer text, groups jsonb) returns numeric language plpgsql immutable as $$
declare g jsonb; kw text; total int := 0; hit int := 0; n text := public._norm(answer); matched bool;
begin
  if n = '' then return 0; end if;
  for g in select * from jsonb_array_elements(groups) loop
    total := total + 1; matched := false;
    for kw in select * from jsonb_array_elements_text(g) loop
      if position(public._norm(kw) in n) > 0 then matched := true; exit; end if;
    end loop;
    if matched then hit := hit + 1; end if;
  end loop;
  if total = 0 then return 0; end if;
  return round(15.0 * hit / total, 1);
end $$;

create or replace function public._remaining(p public.progress) returns integer language sql stable as $$
  select (p.time_left - floor(extract(epoch from (now() - p.last_saved_at))))::int
$$;

create or replace function public._public_state(p public.progress) returns jsonb language sql stable as $$
  select jsonb_build_object(
    'case_id', p.case_id, 'status', p.status, 'difficulty', p.difficulty, 'rate', p.rate,
    'questions_left', p.questions_left, 'asked', p.asked, 'flagged', p.flagged, 'clues', p.clues,
    'notes', p.notes, 'remaining', public._remaining(p), 'result', p.result,
    'best_score', p.best_score, 'best_grade', p.best_grade, 'version', p.version)
$$;

-- ===== RPC: detective name =====
create or replace function public.claim_detective_name(p_name text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_tag int; v_name text := btrim(p_name);
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if v_name !~ '^[가-힣A-Za-z]{2,8}$' then raise exception 'invalid_name'; end if;
  if exists (select 1 from profiles where user_id = auth.uid()) then raise exception 'already_named'; end if;
  perform pg_advisory_xact_lock(hashtext('detective:' || v_name));
  select coalesce(max(tag), 0) + 1 into v_tag from profiles where name = v_name;
  insert into profiles(user_id, name, tag) values (auth.uid(), v_name, v_tag);
  return jsonb_build_object('name', v_name, 'tag', v_tag);
end $$;

-- ===== RPC: start / state =====
create or replace function public.start_case(p_case text, p_difficulty text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_q int; v_rate numeric; v_left jsonb; r progress;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if p_difficulty not in ('easy','normal','hard') then raise exception 'invalid_difficulty'; end if;
  if not exists (select 1 from case_questions where case_id = p_case) then raise exception 'unknown_case'; end if;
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
end $$;

create or replace function public.get_case_state(p_case text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r progress;
begin
  select * into r from progress where user_id = auth.uid() and case_id = p_case;
  if not found then return null; end if;
  return public._public_state(r);
end $$;

create or replace function public.save_progress(p_case text, p_notes text, p_time_left int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r progress; v_srv int;
begin
  select * into r from progress where user_id = auth.uid() and case_id = p_case for update;
  if not found then raise exception 'no_progress'; end if;
  if r.status <> 'in_progress' then return public._public_state(r); end if;
  v_srv := public._remaining(r);
  update progress set notes = coalesce(left(p_notes, 20000), notes),
    time_left = greatest(-180, least(coalesce(p_time_left, v_srv), v_srv + 2)),
    last_saved_at = now(), version = version + 1, updated_at = now()
  where id = r.id returning * into r;
  return public._public_state(r);
end $$;

-- ===== RPC: ask question =====
create or replace function public.ask_question(p_case text, p_question text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r progress; q case_questions; v_level int; v_left int;
begin
  select * into r from progress where user_id = auth.uid() and case_id = p_case for update;
  if not found or r.status <> 'in_progress' then raise exception 'no_active_case'; end if;
  if public._remaining(r) <= 0 then raise exception 'time_up'; end if;
  select * into q from case_questions where case_id = p_case and question_id = p_question;
  if not found then raise exception 'unknown_question'; end if;
  if r.asked ? p_question then raise exception 'already_asked'; end if;
  v_left := coalesce((r.questions_left ->> q.suspect_id)::int, 0);
  if v_left <= 0 then raise exception 'no_questions_left'; end if;
  select 1 + count(*) into v_level from jsonb_array_elements(r.clues) c where c->>'suspect_id' = q.suspect_id;
  if q.tier > v_level then raise exception 'locked_question'; end if;
  update progress set asked = asked || to_jsonb(p_question),
    questions_left = jsonb_set(questions_left, array[q.suspect_id], to_jsonb(v_left - 1)),
    version = version + 1, updated_at = now()
  where id = r.id returning * into r;
  return public._public_state(r);
end $$;

-- ===== RPC: flag statement =====
create or replace function public.flag_statement(p_case text, p_statement text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r progress; l case_lies; v_hit bool; v_delta numeric; v_clue jsonb := null; v_q text := split_part(p_statement, '-', 1);
begin
  select * into r from progress where user_id = auth.uid() and case_id = p_case for update;
  if not found or r.status <> 'in_progress' then raise exception 'no_active_case'; end if;
  if public._remaining(r) <= 0 then raise exception 'time_up'; end if;
  if not (r.asked ? v_q) then raise exception 'not_asked'; end if;
  if r.flagged ? p_statement then raise exception 'already_flagged'; end if;
  select * into l from case_lies where case_id = p_case and statement_id = p_statement;
  v_hit := found;
  if v_hit then
    v_delta := case r.difficulty when 'hard' then 10 else 15 end;
    v_clue := jsonb_build_object('statement_id', l.statement_id, 'suspect_id', l.suspect_id, 'level', l.level, 'field', l.field, 'struck', l.struck, 'truth', l.truth);
  else
    v_delta := case r.difficulty when 'easy' then -3 when 'normal' then -5 else -7 end;
  end if;
  update progress set rate = greatest(0, least(100, rate + v_delta)),
    flagged = jsonb_set(flagged, array[p_statement], to_jsonb(case when v_hit then 'hit' else 'miss' end)),
    clues = case when v_hit then clues || jsonb_build_array(v_clue) else clues end,
    version = version + 1, updated_at = now()
  where id = r.id returning * into r;
  return jsonb_build_object('hit', v_hit, 'delta', v_delta, 'clue', v_clue, 'state', public._public_state(r));
end $$;

-- ===== RPC: submit report =====
create or replace function public.submit_report(p_case text, p_suspect text, p_motive text, p_weapon text, p_method text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r progress; a case_answers; v_rem int; v_grace bool; v_m numeric; v_w numeric; v_me numeric;
  v_report numeric; v_rate_score numeric; v_tb numeric; v_qb numeric; v_bonus numeric; v_final numeric;
  v_qleft int; v_n int; v_factor numeric; g1 bool; g2 bool; g3 bool; v_grade text; v_state text; v_line text;
  v_elapsed int; v_result jsonb; v_success bool;
begin
  select * into r from progress where user_id = auth.uid() and case_id = p_case for update;
  if not found then raise exception 'no_progress'; end if;
  if r.status <> 'in_progress' then
    if r.result is not null then return r.result; end if;
    raise exception 'no_active_case';
  end if;
  select * into a from case_answers where case_id = p_case and suspect_id = p_suspect;
  if not found then raise exception 'culprit_required'; end if;

  v_rem := greatest(-180, public._remaining(r));
  v_grace := v_rem <= 0;
  v_m := public._kw_score(p_motive, a.motive_kw);
  v_w := public._kw_score(p_weapon, a.weapon_kw);
  v_me := public._kw_score(p_method, a.method_kw);
  v_report := 25 + v_m + v_w + v_me;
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
  v_success := g1 and g2 and g3;
  if not v_success then v_grade := 'F';
  elsif v_final >= 95 then v_grade := 'S';
  elsif v_final >= 85 then v_grade := 'A';
  elsif v_final >= 75 then v_grade := 'B';
  else v_grade := 'C'; end if;
  v_state := case when not v_success then 'C' when v_grade in ('S','A') then 'A' else 'B' end;
  v_line := case v_state when 'A' then a.line_a when 'B' then a.line_b else a.line_c end;
  v_elapsed := 1800 - v_rem;

  v_result := jsonb_build_object(
    'success', v_success, 'grade', v_grade, 'state', v_state, 'line', v_line,
    'suspect_id', p_suspect, 'final', v_final,
    'scores', jsonb_build_object('culprit', 25, 'motive', v_m, 'weapon', v_w, 'method', v_me, 'report', v_report,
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

-- ===== RPC: leaderboard =====
create or replace function public.get_leaderboard(p_case text)
returns table(rank bigint, name text, tag int, grade text, score numeric, elapsed_seconds int, completed_at timestamptz, is_me boolean)
language sql stable security definer set search_path = public as $$
  select row_number() over (order by l.score desc, l.elapsed_seconds asc, l.completed_at asc),
    p.name, p.tag, l.grade, l.score, l.elapsed_seconds, l.completed_at, l.user_id = auth.uid()
  from leaderboard_entries l join profiles p on p.user_id = l.user_id
  where l.case_id = p_case
  order by l.score desc, l.elapsed_seconds asc, l.completed_at asc
  limit 10
$$;

revoke all on function public.claim_detective_name(text), public.start_case(text,text), public.get_case_state(text),
  public.save_progress(text,text,int), public.ask_question(text,text), public.flag_statement(text,text),
  public.submit_report(text,text,text,text,text), public.get_leaderboard(text) from public, anon;
grant execute on function public.claim_detective_name(text), public.start_case(text,text), public.get_case_state(text),
  public.save_progress(text,text,int), public.ask_question(text,text), public.flag_statement(text,text),
  public.submit_report(text,text,text,text,text), public.get_leaderboard(text) to authenticated;

-- ===== CONTENT: case1 =====
insert into public.case_questions(case_id, suspect_id, question_id, tier) values
('case1','p','p1',1),('case1','p','p2',1),('case1','p','p3',1),('case1','p','p4',2),('case1','p','p5',2),('case1','p','p6',2),('case1','p','p7',3),('case1','p','p8',3),
('case1','l','l1',1),('case1','l','l2',1),('case1','l','l3',1),('case1','l','l4',2),('case1','l','l5',2),('case1','l','l6',2),('case1','l','l7',3),('case1','l','l8',3),
('case1','m','m1',1),('case1','m','m2',1),('case1','m','m3',1),('case1','m','m4',2),('case1','m','m5',2),('case1','m','m6',2),('case1','m','m7',3),('case1','m','m8',3),
('case1','j','j1',1),('case1','j','j2',1),('case1','j','j3',1),('case1','j','j4',2),('case1','j','j5',2),('case1','j','j6',2),('case1','j','j7',3),('case1','j','j8',3);

insert into public.case_lies(case_id, statement_id, suspect_id, level, field, struck, truth) values
('case1','p2-2','p',1,'alibi','21:00~22:30 7층 회의실에서 분기 자료 정리','21:52 14층 출입 기록! 회의실 PC 21:45~22:15 입력 없음'),
('case1','p5-1','p',2,'motive','상무와 업무상 의견 차이 정도','서랍 속 인사명령서 초안 — 박진우 팀장 지방 물류센터 전보, 상무 서명 완료'),
('case1','p7-2','p',3,'evidence','소지품 특이사항 없음','크리스털 상패 모서리 혈흔 반응 + 닦아낸 자국 사이 박진우 지문 검출'),
('case1','l3-1','l',1,'alibi','21:15 퇴근 후 택시로 귀가','택시 호출 21:24 승객 취소! 22:03 비상계단 14층 문 개방 기록'),
('case1','l4-2','l',2,'motive','실적 질책을 받은 적 있음','휴대폰 녹취 47개 — 야간 개인 호출, "네가 잘못 기억하는 거야" 반복된 가스라이팅'),
('case1','l8-1','l',3,'evidence','소지품 특이사항 없음','사물함 파우치 속 코르크스크루(와인 오프너) — 나선 끝 혈흔, 경부 찰과상과 형태 일치'),
('case1','m1-2','m',1,'alibi','21:00~23:00 지하 문서고에서 결산','회계 로그 21:58~22:27 입력 공백! 문서고 문 21:56 외부 개방'),
('case1','m6-1','m',2,'motive','피해자와 업무상 접점 적음','상무 메일 임시보관함 — 최민호 3억 2천 횡령 정황, 감사팀 발송 예약. 최민호 계정 21:40 열람'),
('case1','m7-2','m',3,'evidence','소지품 특이사항 없음','칼날 빠진 대형 커터칼 본체 — 슬라이더 홈 혈흔, 파쇄기에서 부러진 칼날 회수'),
('case1','j2-1','j',1,'alibi','21:00~23:00 13층 서버실 정기 점검','서버실 CCTV 21:40~22:20 동일 프레임 반복(루프)! 13층 비상구 22:05 출입'),
('case1','j5-2','j',2,'motive','외부 업체 직원, 피해자와 직접 관계 적음','상무 지시로 협력사 소스코드 무단 복제 → 다음 달 계약 해지 통보. 정재훈 회사 도산 위기'),
('case1','j8-2','j',3,'evidence','공구가방 특이사항 없음','공구가방 안주머니의 절단된 랜선 케이블 1.2m — 피복에 피부조직, 경부 압박흔 폭과 일치');

insert into public.case_answers values
('case1','p',
 '[["인사","좌천","전보","발령","명령서","물류센터"],["원한","분노","배신","굴욕","모욕","해고","내쫓","밀려"]]',
 '[["상패","트로피","크리스털","크리스탈","영업왕"],["둔기","유리","모서리"]]',
 '[["14층","출입기록","회의실","pc","알리바이","자리"],["후두부","머리","가격","내리","때려","닦"]]',
 '15년을 바친 회사에서 상무가 서명한 지방 전보 인사명령서를 발견하고 분노',
 '임원실 진열장의 크리스털 "올해의 영업왕" 상패',
 '회의실 PC를 켜둔 채 21:52 14층으로 올라가 상패로 후두부를 가격, 상패를 닦아 진열장에 되돌려 놓음',
 '"15년이었습니다… 그 종이 한 장이면 끝나는 사람이었어요, 제가." 박진우는 고개를 떨군 채 어깨를 떨었다.',
 '"…변호사 오기 전엔 더 할 말 없습니다." 그는 형사의 눈을 끝내 피했다.',
 '"소설 잘 들었습니다, 형사님. 상패 하나로 사람을 잡으시게?"'),
('case1','l',
 '[["가스라이팅","녹취","녹음","폭언","괴롭힘"],["기억","협박","지우","공개","미친"]]',
 '[["코르크스크루","와인오프너","오프너","따개"],["와인","나선","스크루"]]',
 '[["택시","취소","비상계단","퇴근","알리바이"],["찔","목","경부","찰과상","와인잔"]]',
 '수년간 이어진 가스라이팅과 녹취 파일 삭제 강요에 대한 절망과 분노',
 '상무실 접대용 와인을 따던 코르크스크루(와인 오프너)',
 '택시를 호출했다 취소하고 22:03 비상계단으로 복귀, 와인을 함께 마시던 중 코르크스크루로 목을 찌르고 오프너를 사물함에 숨김',
 '"이제야… 제 기억이 맞았다는 걸 누가 믿어주네요." 이소연은 소리 없이 눈물을 흘렸다.',
 '"…제 변호사랑 먼저 이야기할게요." 그녀는 창밖만 바라보았다.',
 '"소설 잘 들었습니다. 녹음 파일이 살인 증거가 되나요?" 그녀가 작게 웃었다.'),
('case1','m',
 '[["횡령","공금","3억","비자금","유용"],["감사","메일","고발","발각","협박"]]',
 '[["커터칼","커터","칼"],["본체","칼날","파쇄기","문구"]]',
 '[["로그","공백","문서고","결산","알리바이"],["베","그어","찰과상","파쇄","칼날"]]',
 '3억 2천만 원 횡령이 담긴 감사팀 발송 예약 메일을 열람하고 발각을 막으려 함',
 '재무팀 공용 문구함의 대형 커터칼 (칼날은 파쇄기에 폐기, 본체는 문구함에 반납)',
 '결산 로그를 켜둔 채 21:56 문서고를 빠져나가 상무를 커터칼로 공격, 칼날을 부러뜨려 파쇄기에 넣고 본체를 되돌려 놓음',
 '"숫자는… 한 번 틀어지면 다시는 안 맞더군요." 최민호는 차갑게 실망한 얼굴로 안경을 벗었다.',
 '"제 변호사를 통해서만 답변하겠습니다." 그는 서류철만 만지작거렸다.',
 '"소설 잘 들었습니다. 커터칼은 재무팀 사람 전부가 씁니다만?"'),
('case1','j',
 '[["소스코드","코드","탈취","복제","솔루션"],["계약","해지","도산","하청","회사"]]',
 '[["랜선","케이블","lan","선"],["절단","잘린","줄"]]',
 '[["cctv","루프","서버실","비상구","알리바이"],["목","조르","압박","교살","질식"]]',
 '상무가 협력사 소스코드를 무단 복제하고 계약 해지를 통보해 회사가 도산 위기에 몰림',
 '공구가방 속 절단된 랜선(LAN) 케이블',
 '서버실 CCTV를 루프 영상으로 바꿔놓고 22:05 비상구로 14층에 올라가 랜선으로 목을 조른 뒤 케이블을 절단해 공구가방에 숨김',
 '"대표님이 3년을 밤새웠습니다. 그걸 하룻밤에 훔쳐 가더군요." 정재훈은 냉소적으로 웃다 이내 고개를 숙였다.',
 '"…회사 법무팀이랑 통화하게 해주세요." 그는 공구가방만 내려다보았다.',
 '"소설 잘 들었습니다. 케이블이요? 그건 제 밥벌이 도구인데요."');
