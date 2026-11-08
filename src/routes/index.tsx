import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Lock, LogOut, Trophy } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { api, errMsg, DIFF_LABEL, type CaseState } from "@/lib/game";
import { CASE1, CASES } from "@/data/case1";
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
  const { profile, profileLoading } = useAuth();
  if (profileLoading) return null;
  return <DeskShell>{profile ? <Main /> : <NameSetup />}</DeskShell>;
}

function NameSetup() {
  const { refreshProfile } = useAuth();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const valid = /^[가-힣A-Za-z]{2,8}$/.test(name);
  const go = async () => {
    setBusy(true);
    try {
      const r = await api.claimName(name);
      toast.success(`형사 ${r.name} #${r.tag} 발급 완료`);
      await refreshProfile();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="paper clip w-full max-w-md rotate-1 p-8">
        <p className="font-type text-xs tracking-widest text-muted-foreground">신분증 발급 신청서</p>
        <h1 className="mt-2 font-type text-2xl">형사 이름을 정하세요</h1>
        <p className="mt-1 font-type text-sm text-muted-foreground">한글·영문 2~8자, 공백·특수문자 불가. 같은 이름은 #번호로 구분됩니다.</p>
        <Input value={name} onChange={(e) => setName(e.target.value.trim())} maxLength={8} placeholder="김형사" className="mt-4 bg-paper font-hand text-2xl" />
        {name && !valid && <p className="mt-1 font-hand text-xl text-redpen">형식이 맞지 않아요</p>}
        <Button className="mt-4 w-full font-type" disabled={!valid || busy} onClick={go}>신분증 발급</Button>
      </div>
    </div>
  );
}

function Main() {
  const { profile } = useAuth();
  const nav = useNavigate();
  const [state, setState] = useState<CaseState | null>(null);
  const [completions, setCompletions] = useState<string[]>([]);
  const [diff, setDiff] = useState<"easy" | "normal" | "hard">("normal");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.state("case1").then(setState).catch(() => {});
    supabase.from("case_completions").select("suspect_id").eq("case_id", "case1").then(({ data }) => setCompletions((data ?? []).map((d) => d.suspect_id)));
  }, []);

  const start = async () => {
    if (state?.status === "in_progress" && !confirm("진행 중인 수사를 버리고 새로 시작할까요?")) return;
    setBusy(true);
    try {
      await api.start("case1", diff);
      nav({ to: "/case/$caseId", params: { caseId: "case1" } });
    } catch (e) {
      toast.error(errMsg(e));
      setBusy(false);
    }
  };

  const solved = state?.best_score != null ? 1 : 0;
  const unlocked = 1 + (state?.best_grade && ["S", "A", "B"].includes(state.best_grade) ? 1 : 0);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-type text-xs tracking-[0.3em] text-brass">수사본부 · HOMICIDE DIVISION</p>
          <h1 className="font-type text-3xl text-foreground">누구든 범인이 될 수 있다</h1>
        </div>
        <div className="flex items-center gap-2">
          <Button asChild variant="secondary" size="sm" className="font-type">
            <Link to="/leaderboard"><Trophy className="mr-1 h-4 w-4" />명예의 전당</Link>
          </Button>
          <Button variant="ghost" size="sm" onClick={() => supabase.auth.signOut()} className="text-foreground hover:bg-sidebar-accent hover:text-foreground">
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </header>

      <section className="paper mt-6 grid grid-cols-2 gap-4 p-5 font-type md:grid-cols-5 md:-rotate-[0.5deg]">
        <Stat k="형사" v={`${profile!.name} #${profile!.tag}`} />
        <Stat k="해결한 사건" v={`${solved} / 1`} />
        <Stat k="최고 점수" v={state?.best_score != null ? Number(state.best_score).toFixed(1) : "—"} />
        <Stat k="최고 등급" v={state?.best_grade ?? "—"} />
        <Stat k="해금 사건" v={`${unlocked} / ${CASES.length}`} />
      </section>

      <div className="mt-8 grid gap-6 md:grid-cols-[1.4fr_1fr]">
        <article className="paper clip rotate-[0.6deg] p-6">
          <p className="font-type text-xs text-muted-foreground">{CASE1.subtitle}</p>
          <h2 className="mt-1 font-type text-2xl">사건 #1 「{CASE1.title}」</h2>
          <p className="mt-3 text-sm leading-relaxed">{CASE1.summary}</p>
          <p className="mt-3 font-sans text-lg text-redpen">네 사람은 비밀을 숨기고 있다. 살인을 저지른 사람은 단 한 명.</p>

          {state?.status === "in_progress" && (
            <Button className="mt-4 w-full font-type" variant="secondary" onClick={() => nav({ to: "/case/$caseId", params: { caseId: "case1" } })}>
              이어서 수사하기 · {DIFF_LABEL[state.difficulty]} · 검거확률 {Number(state.rate)}%
            </Button>
          )}
          {state && state.status !== "in_progress" && state.result && (
            <Button className="mt-4 w-full font-type" variant="outline" onClick={() => nav({ to: "/case/$caseId", params: { caseId: "case1" } })}>
              지난 결과 보기 ({state.result.grade === "F" ? "영장 기각" : `${state.result.grade}등급`})
            </Button>
          )}

          <div className="mt-5 flex gap-2">
            {(["easy", "normal", "hard"] as const).map((d) => (
              <button
                key={d}
                onClick={() => setDiff(d)}
                className={cn("flex-1 border-2 px-2 py-2 font-type text-sm", diff === d ? "border-redpen text-redpen" : "border-border text-muted-foreground")}
              >
                {DIFF_LABEL[d]}
                <span className="block text-[10px]">{d === "easy" ? "질문 10 · 40%" : d === "normal" ? "질문 8 · 30%" : "질문 6 · 20%"}</span>
              </button>
            ))}
          </div>
          <Button className="mt-3 w-full font-type" disabled={busy} onClick={start}>
            {state ? "새 수사 시작 (재도전)" : "수사 개시"}
          </Button>
        </article>

        <div className="space-y-6">
          <section className="paper -rotate-1 p-5">
            <h3 className="font-type text-lg">사건 용의자</h3>
            <div className="mt-3 grid grid-cols-4 gap-2">
              {CASE1.suspects.map((s, i) => {
                const done = solved > 0 && state?.result?.success === true && state.result.suspect_id === s.id;
                return (
                  <Polaroid
                    key={s.id}
                    src={s.img}
                    name={s.name}
                    rotate={[-3, 2, -2, 3][i] ?? 0}
                    className="!p-1 !pb-7"
                    imgClassName={done ? "" : "grayscale brightness-[0.35]"}
                  >
                    {done && <span className="absolute left-1/2 top-1/3 -translate-x-1/2 stamp text-[10px] text-stamp-red">SOLVED</span>}
                  </Polaroid>
                );
              })}
            </div>
          </section>
          <section className="paper rotate-1 flex items-center gap-3 p-5 opacity-80">
            <Lock className="h-6 w-6 text-muted-foreground" />
            <div className="font-type text-sm">
              <p>사건 #2 — 봉인됨</p>
              <p className="text-xs text-muted-foreground">해금 조건: 사건 #1에서 B등급 이상 {unlocked > 1 && "· 조건 달성! 곧 공개"}</p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function Stat({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <p className="text-[11px] text-muted-foreground">{k}</p>
      <p className="text-lg">{v}</p>
    </div>
  );
}
