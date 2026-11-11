CREATE OR REPLACE FUNCTION public.start_case(p_case text, p_difficulty text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
declare v_left jsonb; r progress; v_n int; v_prev text;
begin
  -- Difficulty choice removed: every case grants 7 questions per suspect and a 30% starting rate. p_difficulty is ignored.
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from case_questions where case_id = p_case) then raise exception 'unknown_case'; end if;
  if p_case ~ '^case[0-9]+$' then
    v_n := substring(p_case from 5)::int;
    if v_n > 1 then
      v_prev := 'case' || (v_n - 1);
      if not exists (select 1 from progress where user_id = auth.uid() and case_id = v_prev and best_grade in ('S','A','B')) then raise exception 'case_locked'; end if;
    end if;
  end if;
  if (select count(*) from case_answers where case_id=p_case and is_culprit) <> 1 then raise exception 'case_not_configured'; end if;
  select jsonb_object_agg(suspect_id, 7) into v_left from (select distinct suspect_id from case_questions where case_id = p_case) s;
  insert into progress(user_id, case_id, status, difficulty, rate, questions_left, asked, flagged, clues, notes, time_left, last_saved_at, started_at, selected_culprit, report_answers, result, grade, version, updated_at)
  values (auth.uid(), p_case, 'in_progress', 'normal', 30, v_left, '[]', '{}', '[]', '', 1800, now(), now(), null, null, null, null, 0, now())
  on conflict (user_id, case_id) do update set status='in_progress', difficulty='normal', rate=30,
    questions_left=excluded.questions_left, asked='[]', flagged='{}', clues='[]', notes='', time_left=1800,
    last_saved_at=now(), started_at=now(), selected_culprit=null, report_answers=null, result=null, grade=null,
    version=progress.version+1, updated_at=now()
  returning * into r;
  return public._public_state(r);
end $function$;
REVOKE ALL ON FUNCTION public.start_case(text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_case(text,text) TO authenticated;

insert into public.case_questions(case_id,suspect_id,question_id,tier) select 'case3',v.s,v.s||g,case when g<=3 then 1 when g<=6 then 2 else 3 end from (values ('a'),('o'),('c'),('n')) v(s) cross join generate_series(1,8) g on conflict do nothing;
insert into public.case_lies(case_id,statement_id,suspect_id,level,field,struck,truth) select 'case3',v.* from (values
('a1-2','a',1,'alibi','23시 이후 게스트룸에서 취침','새벽 1시경 서재 앞 복도에서 고소 취하를 부탁하려다 문이 잠겨 돌아감'),
('a4-2','a',2,'motive','미술품 거래는 모두 적법','해외 옥션 브로커와 감정서 위조 정황을 주고받은 비밀 이메일 발견'),
('a7-2','a',3,'evidence','주방·식도와 무관','와인 오프너를 찾다 칼꽂이를 열었으나 식도 결손과는 시간대 불일치'),
('o1-2','o',1,'alibi','자정까지 주방 칼꽂이를 혼자 관리','밤 11시경 천동식이 물 마시는 척 칼꽂이 앞을 서성인 것을 목격 — 은식기를 훔치던 중이라 숨김'),
('o4-2','o',2,'motive','대표에 대한 감정은 정리됨','아들 사채 압류에 대한 원망을 적은 메모 발견'),
('o7-2','o',3,'evidence','마스터 태블릿에 손대지 않음','태블릿을 충전기에 꽂아 두었을 뿐 시스템 조작 기록은 없음'),
('c1-2','c',1,'alibi','23시 이후 응접실에서 서류 검토 후 취침','새벽 1시경 2층 서재 복도로 올라가는 모습이 계단 코너 거울에 비쳐 보안 카메라에 기록됨'),
('c4-2','c',2,'motive','회계 감사는 정상 종결','파쇄기에서 복원된 민 대표 친필 메모: ''천동식 50억 횡령·비자금, 15일 검찰 고발'''),
('c7-2','c',3,'evidence','휴대폰 방전으로 앱 접속 불가','관리자 계정으로 01:23 서재 전동 환기창 개방, 02:12 원격 폐쇄 — 창틀 아래 녹은 눈 물웅덩이와 일치'),
('n1-2','n',1,'alibi','22시 다툼 후 방에서 나오지 않음','새벽 1시경 유언장을 훔쳐보려고 서재 앞 복도를 서성인 모습이 확인됨'),
('n4-2','n',2,'motive','유언장 변경을 받아들임','변호사에게 유언 무효 소송을 자문한 통화 녹음 발견'),
('n7-2','n',3,'evidence','서재 열쇠는 오빠만 소지','오빠 재킷에서 몰래 복제한 마그네틱 키가 파우치에서 발견됨')
) v(a,b,c,d,e,f) on conflict do nothing;
insert into public.case_answers(case_id,suspect_id,motive_kw,weapon_kw,method_kw,true_motive,true_weapon,true_method,line_a,line_b,line_c,is_culprit) select 'case3',v.s,'[["횡령", "배임", "50억", "비자금", "고발", "해임", "회계", "감사"]]'::jsonb,'[["식도", "칼", "발골도", "북엔드"]]'::jsonb,'[["환기창", "전동창", "창문", "iot", "앱", "원격"], ["눈", "물웅덩이", "물자국", "영하", "냉각", "체온", "사망시각", "조작"]]'::jsonb,'50억 횡령과 별장 신축비 비자금이 내부 감사에 적발되어 해임·검찰 고발을 앞둠','청동 북엔드로 기절시킨 뒤 주방 식도로 찌름','01:10경 살해 후 관리자 계정으로 서재 전동 환기창을 열어 영하 20도 냉기로 시신을 급랭, 02:12 원격으로 닫아 사망 시각을 앞당겨 보이게 함 — 들이친 눈이 녹아 창틀 아래 물웅덩이로 남음','"서울로 돌아가면 끝이었습니다. 고발장, 해임, 감옥… 하룻밤만 지나면 다 끝날 줄 알았지요. 창문 하나 열어두면 시간이 거꾸로 갈 거라고 생각했습니다. 제가 민태경을 죽였습니다." 천동식은 넥타이를 풀어 쥔 채 고개를 떨궜다.','"서울로 돌아가면 끝이었습니다. 고발장, 해임, 감옥… 하룻밤만 지나면 다 끝날 줄 알았지요. 창문 하나 열어두면 시간이 거꾸로 갈 거라고 생각했습니다. 제가 민태경을 죽였습니다." 천동식은 넥타이를 풀어 쥔 채 고개를 떨궜다.','"물자국 몇 방울로 사람을 잡으시겠다? 형사님, 이 별장은 원래 결로가 심합니다." 천동식이 느긋하게 웃었다.',v.s='c' from (values ('a'),('o'),('c'),('n')) v(s) on conflict do nothing;
insert into public.case_questions(case_id,suspect_id,question_id,tier) select 'case4',v.s,v.s||g,case when g<=3 then 1 when g<=6 then 2 else 3 end from (values ('g'),('z'),('y'),('k')) v(s) cross join generate_series(1,8) g on conflict do nothing;
insert into public.case_lies(case_id,statement_id,suspect_id,level,field,struck,truth) select 'case4',v.* from (values
('g1-2','g',1,'alibi','상영 내내 1층 맨 뒷자리 관람','상영 10분 만에 영사실에 올라가 철거 연기를 애원하다 뺨을 맞고 쫓겨남'),
('g4-2','g',2,'motive','원한을 품을 힘도 없음','피해자의 뺑소니 약점을 쥐고 있었고 분신을 각오한 유서와 신나 통이 발견됨'),
('g7-2','g',3,'evidence','영사실 열쇠 없음','코트 안주머니에서 영사실 비상 스페어 키 발견 — 영사기 조작 흔적은 없음'),
('z1-2','z',1,'alibi','상영 시작 후 1층 매표소 휴게실 대기','상영 20분 전 영사실에서 피해자와 몸싸움 — 목덜미 손톱자국이 아직 선명함'),
('z4-2','z',2,'motive','피해자와 개인적 원한 없음','피해자가 법인 파산으로 아내의 산재 보상금을 가로채 치료비가 끊긴 상태'),
('z7-2','z',3,'evidence','영사기는 무대 설비와 연결 불가','영사기 권취 릴 축에 감겨 끊어진 낚싯줄 파편, 공구함의 빈 에테르 앰플과 동일 규격 슬링 벨트'),
('y1-2','y',1,'alibi','상영 중 2층 복도에서 인터뷰 대기','영사실 환기창 틈으로 쓰러진 피해자를 촬영하고도 특종 욕심에 신고하지 않음'),
('y4-2','y',2,'motive','기록하는 예술가일 뿐','피해자에게 제작비 투자 사기를 당해 영화가 무산될 위기'),
('y7-2','y',3,'evidence','가방엔 렌즈와 삼각대뿐','가방 밑바닥에서 피해자의 지갑과 재개발 비리 녹음 펜 발견'),
('k1-2','k',1,'alibi','22시부터 주차장 컨테이너에서 장비 점검','밤 11시경 쇠파이프를 들고 지하 보일러실에 침입해 배전반을 내리려 함'),
('k4-2','k',2,'motive','돈 문제로 다툰 적 없음','피해자가 인건비 3억을 횡령해 사채업자에게 살해 협박을 받던 상황'),
('k7-2','k',3,'evidence','무대 쪽 출입 없음','무대 뒤 비상구에서 피 묻은 장갑과 쇠지레 발견 — 피해자의 두부 손상 형태와 불일치')
) v(a,b,c,d,e,f) on conflict do nothing;
insert into public.case_answers(case_id,suspect_id,motive_kw,weapon_kw,method_kw,true_motive,true_weapon,true_method,line_a,line_b,line_c,is_culprit) select 'case4',v.s,'[["산재", "보상금", "치료비", "아내", "병원비", "파산", "착복", "가로채"]]'::jsonb,'[["렌즈케이스", "에테르", "마취", "슬링", "벨트", "로프"]]'::jsonb,'[["영사기", "릴", "필름", "오토스톱", "낚싯줄"], ["윈치", "와이어", "배튼", "캣워크", "매달", "추락", "시차"]]'::jsonb,'아내의 산재 보상금을 피해자가 법인 파산으로 가로채 치료비가 끊김','렌즈 케이스 모서리로 기절시키고 에테르로 마취, 슬링 벨트로 결속','상영 전 피해자를 무대 상부 윈치에 매달고 브레이크 레버를 영사기 테이크업 릴에 낚싯줄로 연결 — 마지막 릴이 끝나 오토스톱이 걸리는 순간 추락','"집사람은 이 무대에서 떨어졌습니다. 그 사람은 보상금까지 가져갔고요. 마지막 릴이 끝나면… 이번엔 그 사람이 떨어지게 하고 싶었습니다. 제가 오세범을 죽였습니다." 배정우는 끊어진 필름 조각을 쥔 채 고개를 숙였다.','"집사람은 이 무대에서 떨어졌습니다. 그 사람은 보상금까지 가져갔고요. 마지막 릴이 끝나면… 이번엔 그 사람이 떨어지게 하고 싶었습니다. 제가 오세범을 죽였습니다." 배정우는 끊어진 필름 조각을 쥔 채 고개를 숙였다.','"영사기에 낚싯줄이요? 형사님, 영화를 너무 많이 보셨네요. 그 낡은 기계는 원래 줄이 자주 감깁니다." 배정우가 비웃었다.',v.s='z' from (values ('g'),('z'),('y'),('k')) v(s) on conflict do nothing;
insert into public.case_questions(case_id,suspect_id,question_id,tier) select 'case5',v.s,v.s||g,case when g<=3 then 1 when g<=6 then 2 else 3 end from (values ('s'),('u'),('t'),('x')) v(s) cross join generate_series(1,8) g on conflict do nothing;
insert into public.case_lies(case_id,statement_id,suspect_id,level,field,struck,truth) select 'case5',v.* from (values
('s1-2','s',1,'alibi','02~03시 지하 주차장 차 안에서 취침','지하 비상계단에서 형의 운전기사를 협박해 상속 포기 각서 태블릿을 빼앗으려 몸싸움'),
('s4-2','s',2,'motive','형이 죽어도 이득 없음','형이 동생의 횡령 증거를 검찰에 넘기기로 공증해 상속권 박탈 위기'),
('s7-2','s',3,'evidence','극약·생약 독극물 취급 안 함','코트에서 청산염 시약병 발견 — 밀봉 테이프가 그대로인 미개봉 상태'),
('u1-2','u',1,'alibi','쓰러지기 전 30분간 영정 앞에서 곡','02:40경 화장실 칸에서 위조 여권 브로커와 출국 일정을 통화'),
('u4-2','u',2,'motive','유언대로 재단 이사장이 되면 그만','장남이 혼인신고·유언장 원천 무효 가처분 소송을 제기한 상태'),
('u7-2','u',3,'evidence','한방차는 상조 도우미가 냄','찻주전자에 박하 농축액을 떨어뜨리는 모습이 복도 유리에 반사돼 포착 — 성분은 무독성'),
('t1-2','t',1,'alibi','새벽 내내 접객실에서 부의금 장부 정리','자정 무렵 빈소 뒤 금고실에서 차명 주식 계약서 원본 3부를 파쇄'),
('t4-2','t',2,'motive','해임에 대한 원망 없음','10년간 비자금 80억 유용이 드러나 ''발인 날 아침 구속영장'' 최후통첩을 받음'),
('t7-2','t',3,'evidence','금고 열쇠 외 소지품 없음','양복 안주머니에서 인슐린 주사기와 진정제 앰플 발견 — 사인 성분과 불일치'),
('x1-2','x',1,'alibi','자정 이후 빈소 입구 접수대에서 조문객 응대','00:10경 빈소 내실 휴게실에서 서 대표에게 두통약이라며 캡슐을 건네는 모습이 문틈 사진에 찍힘'),
('x4-2','x',2,'motive','서 대표를 해칠 이유 없음','선대 회장 불법 안락사·프로포폴 대리 처방을 서 대표가 알아채고 면허 박탈·고발을 준비'),
('x7-2','x',3,'evidence','허가받은 비타민·소화제만 처방','진료 가방 히든 포켓에서 아코니틴 장용성 캡슐 여분 1알과 무단 반출 투구꽃 엑스제 시약병 발견')
) v(a,b,c,d,e,f) on conflict do nothing;
insert into public.case_answers(case_id,suspect_id,motive_kw,weapon_kw,method_kw,true_motive,true_weapon,true_method,line_a,line_b,line_c,is_culprit) select 'case5',v.s,'[["불법처방", "안락사", "프로포폴", "면허", "고발", "비리", "대리처방"]]'::jsonb,'[["아코니틴", "투구꽃", "초오", "캡슐", "독"]]'::jsonb,'[["장용성", "캡슐", "두통약", "자정"], ["시차", "지연", "3시간", "소장", "붕해", "한방차", "찻잔"]]'::jsonb,'선대 회장 불법 안락사·프로포폴 대리 처방이 드러나 면허 박탈과 형사 고발을 앞둠','아코니틴(투구꽃 추출 독)을 넣은 장용성 캡슐','자정 무렵 두통약이라며 장용성 캡슐을 먹이고 3시간 뒤 소장에서 녹게 해 접수대 알리바이를 만듦 — 쓰러진 순간 찻잔에 시선이 쏠리도록 연출','"회장님은 고통 속에 계셨습니다. 저는 의사로서 할 일을 한 겁니다. 그런데 그 아들이 제 평생을 범죄로 만들려 하더군요. 캡슐 두 알이면 세 시간을 벌 수 있었습니다. 제가 서진형을 죽였습니다." 조경호는 안경을 벗고 고개를 떨궜다.','"회장님은 고통 속에 계셨습니다. 저는 의사로서 할 일을 한 겁니다. 그런데 그 아들이 제 평생을 범죄로 만들려 하더군요. 캡슐 두 알이면 세 시간을 벌 수 있었습니다. 제가 서진형을 죽였습니다." 조경호는 안경을 벗고 고개를 떨궜다.','"캡슐이요? 형사님, 저는 비타민밖에 처방하지 않습니다. 의학 공부를 좀 더 하고 오시지요." 조경호가 온화하게 웃었다.',v.s='x' from (values ('s'),('u'),('t'),('x')) v(s) on conflict do nothing;