import { tr, useLang as useLocale, localize } from "@/lib/i18n";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Lock, LogOut, Trophy } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { api, errMsg, type CaseState } from "@/lib/game";
import { CASE_DIFFICULTY, CASE_FILES, QUESTIONS_PER_SUSPECT, canStartCase } from "@/data/cases";
import { TUTORIAL } from "@/data/tutorial";
import { SoundToggle } from "@/components/SoundToggle";
import { LanguageToggle } from "@/components/LanguageToggle";
import { useLang } from "@/lib/i18n";
import { DeskShell, Polaroid, RequireAuth } from "@/components/noir";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "수사본부 — 누구든 범인이 될 수 있다" },
      { name: "description", content: "네 명의 용의자 사이에서 단서와 검시 소견을 연결해 단 한 명의 범인을 밝혀내세요." },
      { property: "og:title", content: "누구든 범인이 될 수 있다 — 한국형 추리 수사 게임" },
      { property: "og:description", content: "네 명의 용의자, 단 한 명의 범인. 30분 안에 사건의 진실을 밝혀내세요." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <RequireAuth needProfile={false}>
      <Hub />
    </RequireAuth>
  ),
});

function Hub() {
  const { lang: locale, tr } = useLocale();
  const { profile, profileLoading } = useAuth();
  if (profileLoading) return null;
  return <DeskShell>{profile ? <Main /> : <NameSetup />}</DeskShell>;
}

function NameSetup() {
  const { lang: locale, tr } = useLocale();
  const { refreshProfile } = useAuth();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const valid = /^[가-힣A-Za-z]{2,8}$/.test(name);
  const go = async () => {
    setBusy(true);
    try {
      const r = await api.claimName(name);
      toast.success(tr("형사 {0} #{1} 발급 완료", r.name, r.tag));
      await refreshProfile();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="relative flex min-h-screen items-center justify-center p-4">
      <div className="absolute right-4 top-4"><LanguageToggle /></div>
      <div className="paper clip w-full max-w-md rotate-1 p-8">
        <p className="font-type text-xs tracking-widest text-muted-foreground">{tr("신분증 발급 신청서")}</p>
        <h1 className="mt-2 font-type text-2xl">{tr("형사 이름을 정하세요")}</h1>
        <p className="mt-1 font-type text-sm text-muted-foreground">{tr("한글·영문 2~8자, 공백·특수문자 불가. 같은 이름은 #번호로 구분됩니다.")}</p>
        <Input value={name} onChange={(e) => setName(e.target.value.trim())} maxLength={8} placeholder={tr("김형사")} className="mt-4 bg-paper font-hand text-2xl" />
        {name && !valid && <p className="mt-1 font-hand text-xl text-redpen">{tr("형식이 맞지 않아요")}</p>}
        <Button className="mt-4 w-full font-type" disabled={!valid || busy} onClick={go}>{tr("신분증 발급")}</Button>
      </div>
    </div>
  );
}

function Main() {
  const { lang: locale, tr } = useLocale();
  const files = localize(CASE_FILES, locale);
  const tutorial = localize(TUTORIAL, locale);
  const { profile } = useAuth();
  const { t } = useLang();
  const nav = useNavigate();
  const [states, setStates] = useState<Record<string, CaseState | null>>({});
  const [selected, setSelected] = useState("case1");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all(CASE_FILES.map(async (item) => [item.id, await api.state(item.id)] as const)).then((entries) => setStates(Object.fromEntries(entries))).catch(() => toast.error(tr("사건 기록을 불러오지 못했습니다.")));
  }, []);

  const isOpen = (id: string) => canStartCase(id);
  const index = CASE_FILES.findIndex((item) => item.id === selected);
  const file = index >= 0 ? files[index] : null;
  const state = file ? states[file.id] : null;

  const start = async () => {
    if (!file) return;
    if (state?.status === "in_progress" && !confirm(tr("진행 중인 수사를 버리고 새로 시작할까요?"))) return;
    setBusy(true);
    try {
      await api.start(file.id);
      nav({ to: "/case/$caseId", params: { caseId: file.id } });
    } catch (e) {
      toast.error(errMsg(e));
      setBusy(false);
    }
  };

  const solved = Object.values(states).filter((item) => item?.best_score != null).length;
  const unlockedCount = CASE_FILES.filter((item) => isOpen(item.id)).length;
  const pick = (id: string) => ({ onMouseEnter: () => setSelected(id), onFocus: () => setSelected(id), onClick: () => setSelected(id) });

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-type text-xs tracking-[0.3em] text-brass">{t("hq")}</p>
          <h1 className="font-type text-3xl text-foreground">{t("title")}</h1>
        </div>
        <div className="flex items-center gap-2">
          <SoundToggle /><LanguageToggle />
          <Button asChild variant="secondary" size="sm" className="font-type">
            <Link to="/leaderboard"><Trophy className="mr-1 h-4 w-4" />{t("hall")}</Link>
          </Button>
          <Button variant="ghost" size="sm" onClick={() => supabase.auth.signOut()} className="text-foreground hover:bg-sidebar-accent hover:text-foreground">
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </header>

      <section className="paper mt-6 grid grid-cols-3 gap-4 p-5 font-type">
        <Stat k={t("detective")} v={`${profile?.name} #${profile?.tag}`} />
        <Stat k={t("solved")} v={`${solved} / ${CASE_FILES.length}`} />
        <Stat k={t("unlocked")} v={`${unlockedCount} / ${CASE_FILES.length}`} />
      </section>

      <div className="mt-6 grid gap-6 md:grid-cols-[300px_1fr]">
        <nav aria-label={tr("사건 목록")} className="flex flex-col gap-2">
          <button type="button" {...pick("case0")} className={cn("border-l-4 bg-sidebar/60 px-4 py-3 text-left font-type transition-colors", selected === "case0" ? "border-redpen bg-sidebar-accent" : "border-transparent hover:bg-sidebar-accent")}>
            <span className="block text-xs text-brass">{tr("사건 #0 · 연습")}</span>
            <span className="block text-base">{tutorial.title}</span>
          </button>
          {files.map((item, i) => {
            const open = isOpen(item.id);
            const best = states[item.id]?.best_grade;
            return (
              <button key={item.id} type="button" {...pick(item.id)} className={cn("border-l-4 bg-sidebar/60 px-4 py-3 text-left font-type transition-colors", selected === item.id ? "border-redpen bg-sidebar-accent" : "border-transparent hover:bg-sidebar-accent", !open && "opacity-60")}>
                <span className="flex items-center justify-between text-xs text-brass">
                  <span>{tr("사건 #")}{i + 1} {tr("· 난이도")} {CASE_DIFFICULTY[item.id] ?? tr("미정")}</span>
                  <span className="flex items-center gap-1">{best && <span className="text-redpen">{best}</span>}{!open && <Lock className="h-3.5 w-3.5" aria-label={tr("봉인됨")} />}</span>
                </span>
                <span className="block text-base">{item.title}</span>
              </button>
            );
          })}
        </nav>

        {selected === "case0" ? (
          <article className="paper clip p-6">
            <p className="font-type text-xs text-muted-foreground">{tr("사건 #0 · 연습 사건 · 점수 기록 없음")}</p>
            <h2 className="mt-1 font-type text-2xl">「{tutorial.title}」</h2>
            <p className="mt-3 text-sm leading-relaxed">{tutorial.summary}</p>
            <p className="mt-3 text-sm text-muted-foreground">{tr("질문하기, 거짓말 지목, 메모, 보고서 제출까지 한 번에 연습합니다.")}</p>
            <Button asChild className="mt-5 w-full font-type"><Link to="/case/$caseId" params={{ caseId: "case0" }}>{tr("튜토리얼 시작")}</Link></Button>
          </article>
        ) : file && (
          <article className="paper clip p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 font-type text-xs text-muted-foreground">
              <span>{file.subtitle}</span>
              <span className="border border-border px-2 py-0.5">{tr("난이도 ·")} {CASE_DIFFICULTY[file.id] ?? tr("미정")}</span>
            </div>
            <h2 className="mt-1 font-type text-2xl">{tr("사건 #")}{index + 1} 「{file.title}」</h2>
            <dl className="mt-3 grid gap-1 font-type text-sm sm:grid-cols-[80px_1fr]">
              <dt className="text-muted-foreground">{tr("피해자")}</dt><dd>{file.victim.name} ({file.victim.age}) · {file.victim.title}</dd>
              <dt className="text-muted-foreground">{tr("장소")}</dt><dd>{file.place}</dd>
              <dt className="text-muted-foreground">{tr("시각")}</dt><dd>{file.time}</dd>
            </dl>
            <p className="mt-3 text-sm leading-relaxed">{file.summary}</p>
            <p className="mt-3 font-sans text-base text-redpen">{tr("네 사람은 비밀을 숨기고 있다. 살인을 저지른 사람은 단 한 명.")}</p>

            <div className="mt-4 grid grid-cols-4 gap-2">
              {file.suspects.map((s) => <Polaroid key={s.id} src={s.img} name={s.name} imgClassName="grayscale brightness-[0.6]" />)}
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 font-type text-sm">
              <Stat k={tr("최고 점수")} v={state?.best_score != null ? Number(state.best_score).toFixed(1) : "—"} />
              <Stat k={tr("최고 등급")} v={state?.best_grade ?? "—"} />
              <Stat k={tr("질문 수")} v={tr("용의자당 {0}회", QUESTIONS_PER_SUSPECT)} />
            </div>

            {isOpen(file.id) ? (
              <>
                {state?.status === "in_progress" && (
                  <Button className="mt-4 w-full font-type" variant="secondary" onClick={() => nav({ to: "/case/$caseId", params: { caseId: file.id } })}>
                    {tr("이어서 수사하기 · 검거확률")} {Number(state.rate)}%
                  </Button>
                )}
                {state && state.status !== "in_progress" && state.result && (
                  <Button className="mt-4 w-full font-type" variant="outline" onClick={() => nav({ to: "/case/$caseId", params: { caseId: file.id } })}>
                    {tr("지난 결과 보기 (")}{state.result.grade === "F" ? tr("영장 기각") : tr("{0}등급", state.result.grade)})
                  </Button>
                )}
                <Button className="mt-3 w-full font-type" disabled={busy} onClick={start}>{state ? tr("새 수사 시작 (재도전)") : tr("수사 개시")}</Button>
              </>
            ) : (
              <div className="mt-4 flex items-center gap-3 border-t border-border pt-4 font-type text-sm">
                <Lock className="h-6 w-6 text-redpen" />
                <div><p>{tr("사건 #")}{index + 1} {tr("— 봉인됨")}</p><p className="text-xs text-muted-foreground">{tr("해금 조건: 사건 #")}{index}{tr("에서 B등급 이상")}</p></div>
              </div>
            )}
          </article>
        )}
      </div>
    </div>
  );
}

function Stat({ k, v }: { k: string; v: string }) {
  const { lang: locale, tr } = useLocale();
  return (
    <div>
      <p className="text-[11px] text-muted-foreground">{k}</p>
      <p className="text-lg">{v}</p>
    </div>
  );
}
