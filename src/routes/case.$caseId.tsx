import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { FileText, NotebookPen, Send, Users, Lock, Clock, Target, GitFork, Settings, Volume2, VolumeX } from "lucide-react";
import { isSoundOn, playClick, playVoice, useSound } from "@/lib/sound";
import { Switch } from "@/components/ui/switch";
import { CASE1, LEVEL_LABEL, type Suspect } from "@/data/case1";
import { api, errMsg, fmtTime, DIFF_LABEL, type CaseState, type Clue } from "@/lib/game";
import { useAuth } from "@/lib/auth";
import { DeskShell, Polaroid, RequireAuth } from "@/components/noir";
import { ResultView } from "@/components/ResultView";
import { SuspectStatement } from "@/components/SuspectStatement";
import { EvidenceBoard } from "@/components/EvidenceBoard";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import { canFlagAnswer, toggleExclusion } from "@/lib/answer-exclusions";

export const Route = createFileRoute("/case/$caseId")({
  head: () => ({
    meta: [
      { title: "사건 「마지막 야근」 수사 중 — 누구든 범인이 될 수 있다" },
      { name: "description", content: "14층 임원실에서 강태석 상무가 숨진 채 발견되었다. 네 명의 용의자를 심문하라." },
      { property: "og:title", content: "사건 「마지막 야근」 — 누구든 범인이 될 수 있다" },
      { property: "og:description", content: "14층 임원실에서 강태석 상무가 숨진 채 발견되었다. 네 명의 용의자를 심문하라." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <RequireAuth>
      <Game />
    </RequireAuth>
  ),
});

const ROT: number[] = [-3, 2.5, -1.5, 3.5];
const rot = (i: number) => ROT[i % 4] ?? 0;
type Tab = "record" | "suspects" | "notes" | "board" | "settings";
type Report = { suspect: string; motive: string; weapon: string; method: string };

function Game() {
  const { caseId } = Route.useParams();
  const { profile } = useAuth();
  const [st, setSt] = useState<CaseState | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [remaining, setRemaining] = useState(1800);
  const [tab, setTab] = useState<Tab>("record");
  const [active, setActive] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [excluded, setExcluded] = useState<string[]>([]);
  const exclusionKey = `answer-exclusions:${profile?.name}:${profile?.tag}:${caseId}`;
  useEffect(() => {
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(exclusionKey) ?? "[]");
      setExcluded(Array.isArray(stored) ? stored.filter((id): id is string => typeof id === "string") : []);
    } catch { setExcluded([]); }
  }, [exclusionKey]);
  const changeExclusion = (id: string) => setExcluded((previous) => {
    const next = toggleExclusion(previous, id);
    try { localStorage.setItem(exclusionKey, JSON.stringify(next)); } catch { /* personal marks remain usable */ }
    return next;
  });
  const [saveStatus, setSaveStatus] = useState<"saved" | "saving" | "error">("saved");
  const [reportOpen, setReportOpen] = useState(false);
  const [timeUpOpen, setTimeUpOpen] = useState(false);
  const [report, setReport] = useState<Report>({ suspect: "", motive: "", weapon: "", method: "" });
  const [submitting, setSubmitting] = useState(false);
  const [diff, setDiff] = useState<"easy" | "normal" | "hard">("normal");
  const submittedRef = useRef(false);
  const remRef = useRef(remaining);
  remRef.current = remaining;
  const notesRef = useRef(notes);
  notesRef.current = notes;
  const reportRef = useRef(report);
  reportRef.current = report;


  useEffect(() => {
    api.state(caseId).then((s) => {
      setSt(s);
      if (s) {
        setRemaining(s.remaining);
        setNotes(s.notes);
        setDiff(s.difficulty);
        if (s.status === "in_progress" && s.remaining <= 0) {
          setReportOpen(true);
        }
      }
      setLoaded(true);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caseId]);

  const inProgress = st?.status === "in_progress";
  const grace = remaining <= 0;

  // ticking clock
  useEffect(() => {
    if (!inProgress) return;
    const t = setInterval(() => setRemaining((r) => r - 1), 1000);
    return () => clearInterval(t);
  }, [inProgress]);

  const save = useCallback(async () => {
    if (!st || st.status !== "in_progress" || submittedRef.current) return;
    setSaveStatus("saving");
    try {
      await api.save(caseId, notesRef.current, remRef.current);
      setSaveStatus("saved");
    } catch {
      setSaveStatus("error");
    }
  }, [caseId, st]);

  // periodic save (time) + debounced note save
  useEffect(() => {
    if (!inProgress) return;
    const t = setInterval(save, 15000);
    const onLeave = () => save();
    window.addEventListener("beforeunload", onLeave);
    document.addEventListener("visibilitychange", onLeave);
    return () => {
      clearInterval(t);
      window.removeEventListener("beforeunload", onLeave);
      document.removeEventListener("visibilitychange", onLeave);
    };
  }, [inProgress, save]);

  useEffect(() => {
    if (!inProgress || !loaded || notes === st?.notes) return undefined;
    setSaveStatus("saving");
    const t = setTimeout(save, 1200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notes]);

  const doSubmit = useCallback(
    async (auto = false) => {
      if (submittedRef.current) return;
      const r = reportRef.current;
      if (!r.suspect) {
        if (!auto) { toast.error("범인을 한 명 지목해야 합니다."); return; }
        r.suspect = CASE1.suspects[0]?.id ?? ""; // auto-submit fallback; the server still validates the culprit
      }
      submittedRef.current = true;
      setSubmitting(true);
      try {
        await api.save(caseId, notesRef.current, remRef.current).catch(() => {});
        const res = await api.submit(caseId, r.suspect, r.motive, r.weapon, r.method);
        setSt((s) => (s ? { ...s, status: res.success ? "completed" : "failed", result: res } : s));
        setReportOpen(false);
        setTimeUpOpen(false);
            window.scrollTo(0, 0);
      } catch (e) {
        submittedRef.current = false;
        toast.error(errMsg(e));
      } finally {
        setSubmitting(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [caseId],
  );

  // time-up & grace handling
  const timeUpShown = useRef(false);
  useEffect(() => {
    if (!inProgress) return;
    if (remaining <= 0 && !timeUpShown.current) {
      timeUpShown.current = true;
      setTimeUpOpen(true);
      setReportOpen(true);
      save();
    }
    if (remaining <= -180) doSubmit(true);
  }, [remaining, inProgress, save, doSubmit]);

  const retry = async () => {
    try {
      const s = await api.start(caseId, diff);
      submittedRef.current = false;
      timeUpShown.current = false;
      setSt(s);
      setRemaining(s.remaining);
      setNotes("");
      setExcluded([]);
      try { localStorage.removeItem(exclusionKey); } catch { /* optional local persistence */ }
      setReport({ suspect: "", motive: "", weapon: "", method: "" });
      setTab("record");
      setActive(null);
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  if (!loaded) return <DeskShell><div className="flex min-h-screen items-center justify-center font-type text-brass">사건 파일을 펼치는 중…</div></DeskShell>;

  if (!st) {
    return (
      <DeskShell>
        <div className="flex min-h-screen flex-col items-center justify-center gap-4">
          <p className="font-type">아직 시작한 수사가 없습니다.</p>
          <Button asChild className="font-type"><Link to="/">수사본부로</Link></Button>
        </div>
      </DeskShell>
    );
  }

  if (st.result && st.status !== "in_progress") {
    return (
      <DeskShell>
        <div className="mx-auto max-w-5xl px-4 pt-6">
          <div className="flex items-center gap-2 font-type text-sm">
            <span>재도전 난이도</span>
            {(["easy", "normal", "hard"] as const).map((d) => (
              <button key={d} onClick={() => setDiff(d)} className={cn("border px-2 py-0.5", diff === d ? "border-brass text-brass" : "border-sidebar-border text-muted")}>{DIFF_LABEL[d]}</button>
            ))}
          </div>
        </div>
        <ResultView result={st.result} onRetry={retry} />
      </DeskShell>
    );
  }

  const suspect = CASE1.suspects.find((s) => s.id === active) ?? null;
  const totalLeft = Object.values(st.questions_left).reduce((a, b) => a + b, 0);

  return (
    <DeskShell>
      {/* status bar */}
      <header className="sticky top-0 z-30 border-b border-sidebar-border bg-sidebar/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2 font-type text-sm">
          <Link to="/" className="hidden truncate text-brass sm:block">형사 {profile?.name} #{profile?.tag}</Link>
          <div className={cn("flex items-center gap-1 font-mono text-xl", grace ? "animate-pulse text-redpen" : remaining < 300 ? "text-redpen" : "text-foreground")}>
            <Clock className="h-4 w-4" />
            {grace ? `긴급 ${fmtTime(180 + remaining)}` : fmtTime(remaining)}
          </div>
          <div className="flex items-center gap-1">
            <Target className="h-4 w-4 text-brass" />
            <span className="font-mono text-lg">{Number(st.rate)}%</span>
          </div>
          <span className="hidden text-xs text-muted md:inline">질문 {totalLeft} · {DIFF_LABEL[st.difficulty]}</span>
          <span className={cn("text-xs", saveStatus === "error" ? "text-redpen" : "text-muted")}>
            {saveStatus === "saving" ? "저장 중…" : saveStatus === "saved" ? "저장됨" : (
              <button onClick={save} className="underline">저장 실패 · 재시도</button>
            )}
          </span>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-5 px-4 py-6 pb-36 md:grid-cols-[160px_minmax(0,1fr)_280px] md:pb-10 lg:grid-cols-[180px_minmax(0,1fr)_320px]">
        {/* desktop sidebar */}
        <nav className="hidden flex-col gap-2 md:flex">
          <SideBtn on={tab === "record"} onClick={() => setTab("record")}><FileText className="h-4 w-4" />사건 조서</SideBtn>
          <SideBtn on={tab === "board"} onClick={() => setTab("board")}><GitFork className="h-4 w-4" />증거 보드</SideBtn>
          {CASE1.suspects.map((s) => (
            <SideBtn key={s.id} on={tab === "suspects" && active === s.id} onClick={() => { setTab("suspects"); setActive(s.id); }}>
              <Users className="h-4 w-4" />{s.name}
              <span className="ml-auto text-xs opacity-70">{st.questions_left[s.id]}</span>
            </SideBtn>
          ))}
          <SideBtn on={tab === "settings"} onClick={() => setTab("settings")}><Settings className="h-4 w-4" />설정</SideBtn>
          <Button className="mt-4 font-type" onClick={() => setReportOpen(true)}><Send className="mr-1 h-4 w-4" />보고서 작성</Button>
        </nav>

        <main className="min-w-0">
          <div className={cn(tab !== "board" && "hidden")}>
            <EvidenceBoard key={`${caseId}:${st.difficulty}`} caseId={caseId} clues={st.clues} notes={notes} onNotes={setNotes} onPick={(id) => { setTab("suspects"); setActive(id); }} />
          </div>
          {tab === "record" && <RecordView clues={st.clues} onPick={(id) => { setTab("suspects"); setActive(id); }} />}
          {tab === "suspects" && !suspect && <SuspectGrid st={st} onPick={setActive} />}
          {tab === "suspects" && suspect && (
            <>
              <div className="mb-5 md:hidden"><SuspectStatement suspect={suspect} clues={st.clues} /></div>
              <Interrogation key={suspect.id} caseId={caseId} suspect={suspect} st={st} locked={grace} excluded={excluded} onExclude={changeExclusion} onState={setSt} onBack={() => setActive(null)} />
            </>
          )}
          {tab === "settings" && <SettingsView />}
          {tab === "notes" && <div className="md:hidden"><Notes value={notes} onChange={setNotes} /></div>}
        </main>

        <aside className="hidden min-w-0 md:block">
          <div className="sticky top-20 flex flex-col gap-5">
            {suspect ? <SuspectStatement suspect={suspect} clues={st.clues} /> : (
              <div className="paper p-4"><h2 className="font-type text-lg">용의자 조서</h2><p className="mt-2 text-sm text-muted-foreground">용의자 미선택</p></div>
            )}
            <Notes value={notes} onChange={setNotes} />
          </div>
        </aside>
      </div>

      {/* mobile tabs + floating report */}
      <div className="fixed inset-x-0 bottom-0 z-30 md:hidden">
        <div className="flex justify-center pb-2">
          <Button className="rounded-full px-6 font-type shadow-lg" onClick={() => setReportOpen(true)}><Send className="mr-1 h-4 w-4" />보고서 작성</Button>
        </div>
        <nav className="grid grid-cols-5 border-t border-sidebar-border bg-sidebar font-type text-xs">
          <MobTab on={tab === "record"} onClick={() => setTab("record")} icon={<FileText className="h-5 w-5" />} t="조서" />
          <MobTab on={tab === "suspects"} onClick={() => { setTab("suspects"); setActive(null); }} icon={<Users className="h-5 w-5" />} t="용의자" />
          <MobTab on={tab === "notes"} onClick={() => setTab("notes")} icon={<NotebookPen className="h-5 w-5" />} t="메모" />
          <MobTab on={tab === "board"} onClick={() => setTab("board")} icon={<GitFork className="h-5 w-5" />} t="증거 보드" />
          <MobTab on={tab === "settings"} onClick={() => setTab("settings")} icon={<Settings className="h-5 w-5" />} t="설정" />
        </nav>
      </div>

      <ReportDialog
        open={reportOpen}
        onOpenChange={(o) => { if (!grace) setReportOpen(o); }}
        report={report}
        setReport={setReport}
        clues={st.clues}
        notes={notes}
        grace={grace}
        remaining={remaining}
        submitting={submitting}
        onSubmit={() => doSubmit(false)}
      />

      <AlertDialog open={timeUpOpen}>
        <AlertDialogContent className="paper border-redpen">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-type text-redpen">수사 시간 종료!</AlertDialogTitle>
            <AlertDialogDescription className="font-type text-ink">
              3분 이내에 보고서를 작성해 긴급 제출하십시오. 유예 시간에는 시간 보너스가 0점으로 동결되며, 3분이 지나면 현재 내용 그대로 자동 제출됩니다.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction className="font-type" onClick={() => setTimeUpOpen(false)}>보고서 작성</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DeskShell>
  );
}

function SideBtn({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className={cn("flex items-center gap-2 border-l-4 px-3 py-2 text-left font-type text-sm transition", on ? "border-redpen bg-paper text-ink" : "border-transparent text-foreground hover:bg-sidebar-accent")}>
      {children}
    </button>
  );
}
function MobTab({ on, onClick, icon, t }: { on: boolean; onClick: () => void; icon: React.ReactNode; t: string }) {
  return (
    <button onClick={onClick} className={cn("flex flex-col items-center gap-0.5 py-2", on ? "text-brass" : "text-foreground")}>
      {icon}{t}
    </button>
  );
}

function RecordView({ clues, onPick }: { clues: Clue[]; onPick: (id: string) => void }) {
  return (
    <div className="space-y-6">
      <article className="paper clip -rotate-[0.6deg] p-6">
        <p className="font-type text-xs text-muted-foreground">{CASE1.subtitle} · 사건 조서</p>
        <h1 className="font-type text-2xl">「{CASE1.title}」</h1>
        <dl className="mt-4 grid gap-x-6 gap-y-2 font-type text-sm sm:grid-cols-2">
          <div><dt className="text-xs text-muted-foreground">피해자</dt><dd>{CASE1.victim.name} ({CASE1.victim.age}) · {CASE1.victim.title}</dd></div>
          <div><dt className="text-xs text-muted-foreground">발생 장소</dt><dd>{CASE1.place}</dd></div>
          <div><dt className="text-xs text-muted-foreground">사망 시각</dt><dd>{CASE1.time}</dd></div>
          <div><dt className="text-xs text-muted-foreground">감식</dt><dd>{CASE1.forensics}</dd></div>
        </dl>
        <p className="mt-4 text-sm leading-relaxed">{CASE1.summary}</p>
        <p className="mt-2 text-sm leading-relaxed"><b className="font-type">발견 당시</b> — {CASE1.found}</p>
        <div className="relative mt-5 border border-dashed border-border p-4">
          <span className="absolute -top-3 left-4 bg-postit px-2 font-type text-xs">검시 소견 (초기)</span>
          <ul className="list-disc pl-5 text-sm">{CASE1.autopsy.map((a) => <li key={a}>{a}</li>)}</ul>
        </div>
      </article>

      <div className="grid gap-5 sm:grid-cols-2">
        {CASE1.suspects.map((s, i) => {
          const mine = clues.filter((c) => c.suspect_id === s.id);
          const line = (field: Clue["field"], label: string, text: string) => {
            const c = mine.find((x) => x.field === field);
            return (
              <div className="py-1">
                <span className="font-type text-[11px] text-muted-foreground">{label}</span>
                <p className={cn("text-sm", c && "strike-red text-muted-foreground")}>{text}</p>
                {c && <p className="font-hand text-xl leading-6 text-redpen">→ {c.truth}</p>}
              </div>
            );
          };
          return (
            <div key={s.id} className="paper relative p-4" style={{ transform: `rotate(${rot(i) / 3}deg)` }}>
              <div className="flex gap-3">
                <button onClick={() => onPick(s.id)} className="w-24 shrink-0"><Polaroid src={s.img} name={s.name} rotate={rot(i)} className="!p-1.5 !pb-7" /></button>
                <div className="min-w-0">
                  <p className="font-type text-sm">{s.name} ({s.age}) · {s.job}</p>
                  <p className="text-xs text-muted-foreground">{s.relation}</p>
                  {mine.length > 0 && <span className="mt-1 inline-block bg-postit px-1.5 font-hand text-lg">단서 {mine.length}/3</span>}
                </div>
              </div>
              <div className="mt-2 divide-y divide-border">
                {line("alibi", "알리바이", s.record.alibi)}
                {line("motive", "피해자와의 관계", s.record.motive)}
                {line("evidence", "소지품·물증", s.record.evidence)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SuspectGrid({ st, onPick }: { st: CaseState; onPick: (id: string) => void }) {
  return (
    <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
      {CASE1.suspects.map((s, i) => (
        <button key={s.id} onClick={() => onPick(s.id)} className="text-left">
          <Polaroid src={s.img} name={s.name} rotate={rot(i)} />
          <p className="mt-3 text-center font-type text-xs">{s.job} · 질문 {st.questions_left[s.id]}회</p>
        </button>
      ))}
    </div>
  );
}

function Interrogation({ caseId, suspect, st, locked, excluded, onExclude, onState, onBack }: {
  caseId: string; suspect: Suspect; st: CaseState; locked: boolean; excluded: string[]; onExclude: (id: string) => void; onState: (s: CaseState) => void; onBack: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const level = 1 + st.clues.filter((c) => c.suspect_id === suspect.id).length;
  const left = st.questions_left[suspect.id] ?? 0;
  const asked = st.asked.map((id) => suspect.questions.find((q) => q.id === id)).filter((q): q is NonNullable<typeof q> => !!q);
  const avail = suspect.questions.filter((q) => !st.asked.includes(q.id));
  const logEnd = useRef<HTMLDivElement>(null);

  const [pending, setPending] = useState<string | null>(null);
  const ask = async (qid: string) => {
    setBusy(true);
    playClick();
    // Start voice generation immediately so it overlaps the server round-trip.
    const voice = isSoundOn() ? playVoice(qid).catch((e) => toast.error(errMsg(e))) : null;
    try {
      const next = await api.ask(caseId, qid);
      if (voice) {
        setPending(qid);
        onState(next);
        await voice;
        setPending(null);
      } else onState(next);
      setTimeout(() => logEnd.current?.scrollIntoView({ behavior: "smooth", block: "end" }), 50);
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const flag = async () => {
    if (!sel || !canFlagAnswer(sel, excluded, st.flagged, locked)) return;
    setBusy(true);
    try {
      const r = await api.flag(caseId, sel);
      onState(r.state);
      if (r.hit && r.clue) toast.success(`거짓말 적중! +${r.delta}%p · ${LEVEL_LABEL[r.clue.level]} 단서 확보`, { description: r.clue.truth });
      else toast.error(`헛짚었습니다. ${r.delta}%p`);
      setSel(null);
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-4">
        <div className="w-28 shrink-0 sm:w-36"><Polaroid src={suspect.img} name={suspect.name} showName={false} /></div>
        <div className="paper flex-1 p-4 font-type text-sm">
          <button onClick={onBack} className="mb-1 text-xs text-muted-foreground underline">← 용의자 목록</button>
          <p className="text-lg">{suspect.name} ({suspect.age})</p>
          <p>{suspect.job} · {suspect.relation}</p>
          <p className="text-xs text-muted-foreground">{suspect.look}</p>
          <p className="mt-2">남은 질문 <b className="font-mono">{left}</b> · 수사 단계 <b>Lv.{Math.min(level, 3)}</b> {LEVEL_LABEL[Math.min(level, 3)]}</p>
        </div>
      </div>

      <div className="lined min-h-40 p-5 shadow-xl">
        <p className="font-type text-xs text-muted-foreground">심문 기록 — 수상한 문장을 눌러 지목하세요</p>
        {asked.length === 0 && <p className="font-hand text-2xl text-muted-foreground">아직 아무것도 묻지 않았다…</p>}
        {asked.map((q) => (
          <div key={q.id} className="mt-2">
            <p className="font-type text-sm">Q. {q.q}</p>
            {pending === q.id ? <p className="pl-4 font-type text-sm text-muted-foreground animate-pulse">{suspect.name}이(가) 대답하는 중…</p> : (
            <div className="space-y-1 pl-4 animate-in fade-in">
              {q.a.map((sn) => {
                const f = st.flagged[sn.id];
                return (
                  <div key={sn.id} className="flex items-start gap-1">
                  <Button
                    variant="ghost"
                    key={sn.id}
                    disabled={busy || !canFlagAnswer(sn.id, excluded, st.flagged, locked)}
                    onClick={() => setSel(sel === sn.id ? null : sn.id)}
                    className={cn(
                      "mb-1 mr-1 inline-block h-auto max-w-full whitespace-normal rounded-sm border px-2 py-1 text-left text-[15px] font-normal leading-6 transition disabled:opacity-100",
                      !f && !locked ? "border-border hover:border-redpen hover:bg-postit/60 hover:text-ink" : "border-transparent",
                      sel === sn.id && "border-redpen bg-postit",
                      f && "text-muted-foreground",
                      excluded.includes(sn.id) && "border-dashed text-muted-foreground",
                    )}
                  >
                    <span className={cn(f === "hit" && "strike-red", f === "miss" && "line-through decoration-muted-foreground")}>{sn.text}</span>
                    {f === "hit" && <span className="ml-1 font-sans text-base text-redpen">거짓!</span>}
                    {f === "miss" && <span className="ml-1 font-hand text-lg text-muted-foreground">✗</span>}
                  </Button>
                  {!f && <Button variant="ghost" size="sm" className="h-auto shrink-0 whitespace-normal px-2 py-1 text-xs text-muted-foreground" aria-label={`${sn.id} ${excluded.includes(sn.id) ? "제외 해제" : "거짓 제외"}`} aria-pressed={excluded.includes(sn.id)} onClick={() => { onExclude(sn.id); if (sel === sn.id) setSel(null); }}>
                    {excluded.includes(sn.id) ? "제외 해제" : "거짓 제외"}
                  </Button>}
                  </div>
                );
              })}
            </div>
            )}
          </div>
        ))}
        <div ref={logEnd} />
        {sel && (
          <div className="sticky bottom-24 mt-3 flex justify-end md:bottom-2">
            <Button size="sm" variant="destructive" disabled={busy} onClick={flag} className="font-type shadow-lg">너 이거 거짓말이지?</Button>
          </div>
        )}
      </div>

      <div className="paper p-4">
        <p className="font-type text-sm">질문 목록</p>
        {locked && <p className="font-hand text-xl text-redpen">수사 시간이 끝나 심문이 잠겼습니다.</p>}
        <div className="mt-2 grid gap-2">
          {avail.map((q) => {
            const tierLocked = q.tier > level;
            return (
              <button
                key={q.id}
                disabled={busy || locked || tierLocked || left <= 0}
                onClick={() => ask(q.id)}
                className="flex items-center gap-2 border border-border px-3 py-2 text-left text-sm transition hover:border-redpen disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span className="w-12 shrink-0 font-sans text-xs text-redpen">{q.tier === 1 ? "알리바이" : q.tier === 2 ? "동기" : "물증"}</span>
                {tierLocked && <Lock className="h-4 w-4 shrink-0" />}
                {tierLocked ? `${LEVEL_LABEL[q.tier]} 단계에서 열림 — 거짓말을 먼저 밝혀내세요` : q.q}
              </button>
            );
          })}
          {left <= 0 && <p className="font-hand text-xl text-redpen">질문을 모두 소진했습니다.</p>}
        </div>
      </div>
    </div>
  );
}

function Notes({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="lined p-4 shadow-xl">
      <p className="font-type text-sm text-muted-foreground">수사수첩</p>
      <Textarea
        aria-label="수사수첩"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="밝혀낸 단서를 메모해두세요."
        className="mt-1 h-[60vh] min-h-40 w-full resize-none rounded-none border-0 bg-transparent p-0 font-sans text-sm leading-7 text-ink shadow-none placeholder:text-muted-foreground focus-visible:ring-0 md:h-[240px]"
      />
    </div>
  );
}

function ReportDialog({ open, onOpenChange, report, setReport, clues, notes, grace, remaining, submitting, onSubmit }: {
  open: boolean; onOpenChange: (o: boolean) => void; report: Report; setReport: (r: Report) => void;
  grace: boolean; remaining: number; submitting: boolean; onSubmit: () => void;
  clues: Clue[]; notes: string;
}) {
  const [reference, setReference] = useState("case");
  const set = (k: keyof Report) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setReport({ ...report, [k]: e.target.value });
  const fields = useMemo(() => [
    { k: "motive" as const, t: "범행 동기 (15점)", ph: "예: 무엇 때문에 상무를 해치려 했는가" },
    { k: "weapon" as const, t: "범행 도구 (15점)", ph: "예: 사용한 흉기와 숨긴 곳" },
    { k: "method" as const, t: "수법 및 알리바이 모순 (15점)", ph: "예: 거짓 알리바이와 실제 범행 경로" },
  ], []);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="paper bg-paper text-ink h-[100dvh] max-w-none overflow-y-auto border-0 sm:h-auto sm:max-h-[92vh] sm:max-w-6xl">
        <DialogHeader>
          <DialogTitle className="font-type text-2xl text-ink">최종 수사 보고서</DialogTitle>
          <DialogDescription className="font-type text-ink">
            {grace ? <span className="text-redpen">긴급 제출 — 남은 유예 {fmtTime(180 + remaining)} (시간 보너스 0점)</span> : `남은 수사 시간 ${fmtTime(remaining)}`}
          </DialogDescription>
        </DialogHeader>
        <div className="grid min-w-0 gap-6 md:grid-cols-2">
        <div className="min-w-0 space-y-5">
          <div>
            <p className="font-type text-sm">범인 지목 (25점) — 한 명을 선택하세요</p>
            <div className="mt-2 grid grid-cols-4 gap-2">
              {CASE1.suspects.map((s) => (
                <Button variant="ghost" key={s.id} aria-label={`${s.name} 범인 지목`} aria-pressed={report.suspect === s.id} onClick={() => setReport({ ...report, suspect: s.id })} className={cn("h-auto min-w-0 flex-col whitespace-normal p-1", report.suspect === s.id ? "outline outline-2 outline-redpen" : "opacity-60")}>
                  <img src={s.img} alt={s.name} className="aspect-square w-full object-cover" />
                  <span className="text-xs">{s.name}</span>
                </Button>
              ))}
            </div>
          </div>
          {fields.map((f) => (
            <div key={f.k}>
              <p className="font-type text-sm">{f.t}</p>
              {f.k === "weapon" ? (
                <Input value={report[f.k]} onChange={set(f.k)} placeholder={f.ph} className="mt-1 bg-paper font-hand text-xl" />
              ) : (
                <Textarea value={report[f.k]} onChange={set(f.k)} placeholder={f.ph} rows={3} className="mt-1 bg-paper font-hand text-xl leading-7" />
              )}
            </div>
          ))}
          <p className="font-type text-xs text-muted-foreground">체포 영장은 동기·도구·수법 중 2개 이상 입증(30점↑), 검거율 50%↑, 종합 50점↑을 모두 충족해야 발부됩니다.</p>
          <Button className="w-full font-type" disabled={submitting || !report.suspect} onClick={onSubmit}>
            {submitting ? "제출 중…" : "보고서 제출 · 영장 청구"}
          </Button>
        </div>
        <aside aria-label="보고서 참고 자료" className="min-w-0 space-y-4 border-t border-border pt-4 md:border-l md:border-t-0 md:pl-6 md:pt-0">
          <h2 className="font-type text-lg">조서 · 수사수첩</h2>
          <div className="flex flex-wrap gap-1" role="group" aria-label="참고 조서 선택">
            <Button size="sm" variant={reference === "case" ? "secondary" : "ghost"} onClick={() => setReference("case")}>사건 조서</Button>
            {CASE1.suspects.map((s) => <Button key={s.id} size="sm" variant={reference === s.id ? "secondary" : "ghost"} onClick={() => setReference(s.id)}>{s.name}</Button>)}
          </div>
          <div className="max-h-80 overflow-y-auto">
            {reference === "case" ? <article className="text-sm leading-6"><h3 className="font-type">{CASE1.title} · 사건 조서</h3><p>{CASE1.victim.name} · {CASE1.place}</p><p>{CASE1.time}</p><p className="mt-2">{CASE1.found}</p><h4 className="mt-3 font-type">검시 소견</h4><ul className="list-disc pl-5">{CASE1.autopsy.map((text) => <li key={text}>{text}</li>)}</ul><p className="mt-2">{CASE1.forensics}</p></article> : CASE1.suspects.filter((s) => s.id === reference).map((s) => <SuspectStatement key={s.id} suspect={s} clues={clues} />)}
          </div>
          <section className="border-t border-border pt-3"><h3 className="font-type text-sm">수사수첩</h3><p className="mt-2 max-h-60 overflow-y-auto whitespace-pre-wrap break-words text-sm leading-7">{notes || "(작성한 메모 없음)"}</p></section>
        </aside>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function SettingsView() {
  const [on, setOn] = useSound();
  return (
    <div className="paper p-5 font-type">
      <h2 className="text-lg">설정</h2>
      <label className="mt-4 flex items-center justify-between gap-4 border border-border p-3">
        <span className="flex items-center gap-2 text-sm">
          {on ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          소리 (질문 효과음 · 용의자 목소리)
        </span>
        <Switch checked={on} onCheckedChange={setOn} aria-label="소리 켜기/끄기" />
      </label>
    </div>
  );
}
