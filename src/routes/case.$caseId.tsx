import { tr, useLang as useLocale, localize } from "@/lib/i18n";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { FileText, NotebookPen, Send, Users, Lock, Clock, Target } from "lucide-react";
import { isSoundOn, playClick, playVoice } from "@/lib/sound";
import { SoundToggle } from "@/components/SoundToggle";
import { LanguageToggle } from "@/components/LanguageToggle";
import { LEVEL_LABEL, type Suspect } from "@/data/case1";
import { api, errMsg, fmtTime, type CaseState, type Clue } from "@/lib/game";
import { useAuth } from "@/lib/auth";
import { DeskShell, Polaroid, RequireAuth } from "@/components/noir";
import { ResultView } from "@/components/ResultView";
import { SuspectStatement } from "@/components/SuspectStatement";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import { getCase, type CaseFile } from "@/data/cases";
import { AnswerBlock } from "@/components/AnswerBlock";
import { TutorialCase } from "@/components/TutorialCase";
import { TUTORIAL } from "@/data/tutorial";
import { canFlagAnswer, toggleExclusion } from "@/lib/answer-exclusions";
import { addDiscoveredTranslations } from "@/lib/i18n";
import { discoveredTranslations } from "@/lib/localization.functions";

export const Route = createFileRoute("/case/$caseId")({
  head: ({ params }) => {
    const file = params.caseId === "case0" ? TUTORIAL : getCase(params.caseId);
    const title = tr("사건 「{0}」 — 누구든 범인이 될 수 있다", file?.title ?? "미등록 사건");
    const description = file?.summary ?? "사건 파일을 확인하세요.";
    return ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }); },
  component: () => (
    <RequireAuth>
      <CaseScreen />
    </RequireAuth>
  ),
});

function CaseScreen() {
  const { lang: locale, tr } = useLocale();
  const { caseId } = Route.useParams();
  return caseId === "case0" ? <TutorialCase /> : <Game />;
}

const ROT: number[] = [-3, 2.5, -1.5, 3.5];
const rot = (i: number) => ROT[i % 4] ?? 0;
type Tab = "record" | "suspects" | "notes";
type Report = { suspect: string; motive: string; weapon: string; method: string };

function Game() {
  const { lang: locale, tr } = useLocale();
  const { caseId } = Route.useParams();
  const file = localize(getCase(caseId), locale);
  const { profile } = useAuth();
  const [st, setSt] = useState<CaseState | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [translated, setTranslated] = useState(false);
  useEffect(() => {
    setTranslated(false);
    discoveredTranslations({ data: { caseId } }).then((values) => {
      addDiscoveredTranslations(values);
      setTranslated(true);
    }).catch(() => setTranslated(true));
  }, [caseId, st?.clues.length, st?.status]);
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
  const submittedRef = useRef(false);
  const remRef = useRef(remaining);
  remRef.current = remaining;
  const notesRef = useRef(notes);
  notesRef.current = notes;
  const reportRef = useRef(report);
  reportRef.current = report;


  useEffect(() => {
    if (!file) { setLoaded(true); return; }
    setLoaded(false);
    api.state(caseId).then((s) => {
      setSt(s);
      if (s) {
        setRemaining(s.remaining);
        setNotes(s.notes);
        if (s.status === "in_progress" && s.remaining <= 0) {
          setReportOpen(true);
        }
      }
      setLoaded(true);
    }).catch((e) => { toast.error(errMsg(e)); setLoaded(true); });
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
        if (!auto) { toast.error(tr("범인을 한 명 지목해야 합니다.")); return; }
        r.suspect = file?.suspects[0]?.id ?? ""; // auto-submit fallback; the server still validates the culprit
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
      const s = await api.start(caseId);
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

  if (!loaded) return <DeskShell><div className="flex min-h-screen items-center justify-center font-type text-brass">{tr("사건 파일을 펼치는 중…")}</div></DeskShell>;

  if (!file || !st) {
    return (
      <DeskShell>
        <div className="flex min-h-screen flex-col items-center justify-center gap-4">
          <p className="font-type">{tr("아직 시작한 수사가 없습니다.")}</p>
          <Button asChild className="font-type"><Link to="/">{tr("수사본부로")}</Link></Button>
        </div>
      </DeskShell>
    );
  }

  if (st.result && st.status !== "in_progress") {
    return (
      <DeskShell>
        <div className="mx-auto max-w-5xl px-4 pt-6">
          <div className="flex items-center gap-2 font-type text-sm">
            <div className="ml-auto flex items-center gap-2"><SoundToggle /><LanguageToggle /></div>
          </div>
        </div>
        <ResultView file={file} result={translated ? localize(st.result, locale) : st.result} onRetry={retry} />
      </DeskShell>
    );
  }

  const suspect = file.suspects.find((s) => s.id === active) ?? null;
  const totalLeft = Object.values(st.questions_left).reduce((a, b) => a + b, 0);

  return (
    <DeskShell>
      {/* status bar */}
      <header className="sticky top-0 z-30 border-b border-sidebar-border bg-sidebar/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2 font-type text-sm">
          <Link to="/" className="hidden truncate text-brass sm:block">{tr("형사")} {profile?.name} #{profile?.tag}</Link>
          <div className={cn("flex items-center gap-1 font-mono text-xl", grace ? "animate-pulse text-redpen" : remaining < 300 ? "text-redpen" : "text-foreground")}>
            <Clock className="h-4 w-4" />
            {grace ? tr("긴급 {0}", fmtTime(180 + remaining)) : fmtTime(remaining)}
          </div>
          <div className="flex items-center gap-1">
            <Target className="h-4 w-4 text-brass" />
            <span className="font-mono text-lg">{Number(st.rate)}%</span>
          </div>
          <span className="hidden text-xs text-muted md:inline">{tr("남은 질문")} {totalLeft}</span>
          <span className={cn("text-xs", saveStatus === "error" ? "text-redpen" : "text-muted")}>
            {saveStatus === "saving" ? tr("저장 중…") : saveStatus === "saved" ? tr("저장됨") : (
              <button onClick={save} className="underline">{tr("저장 실패 · 재시도")}</button>
            )}
          </span>
          <SoundToggle /><LanguageToggle />
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-5 px-4 py-6 pb-36 md:grid-cols-[160px_minmax(0,1fr)_280px] md:pb-10 lg:grid-cols-[180px_minmax(0,1fr)_320px]">
        {/* desktop sidebar */}
        <nav className="hidden flex-col gap-2 md:flex">
          <SideBtn on={tab === "record"} onClick={() => setTab("record")}><FileText className="h-4 w-4" />{tr("사건 조서")}</SideBtn>
          {file.suspects.map((s) => (
            <SideBtn key={s.id} on={tab === "suspects" && active === s.id} onClick={() => { setTab("suspects"); setActive(s.id); }}>
              <Users className="h-4 w-4" />{s.name}
              <span className="ml-auto text-xs opacity-70">{st.questions_left[s.id]}</span>
            </SideBtn>
          ))}
          <Button className="mt-4 font-type" onClick={() => setReportOpen(true)}><Send className="mr-1 h-4 w-4" />{tr("보고서 작성")}</Button>
        </nav>

        <main className="min-w-0">
          {tab === "record" && <RecordView file={file} clues={localize(st.clues, locale)} onPick={(id) => { setTab("suspects"); setActive(id); }} />}
          {tab === "suspects" && !suspect && <SuspectGrid file={file} st={st} onPick={setActive} />}
          {tab === "suspects" && suspect && (
            <>
              <div className="mb-5 md:hidden"><SuspectStatement suspect={suspect} clues={st.clues} /></div>
              <Interrogation key={suspect.id} caseId={caseId} suspect={suspect} st={st} locked={grace} excluded={excluded} onExclude={changeExclusion} onState={setSt} onBack={() => setActive(null)} />
            </>
          )}
          {tab === "notes" && <div className="md:hidden"><Notes value={notes} onChange={setNotes} /></div>}
        </main>

        <aside className="hidden min-w-0 md:block">
          <div className="sticky top-20 flex flex-col gap-5">
            {suspect ? <SuspectStatement suspect={suspect} clues={st.clues} /> : (
              <div className="paper p-4"><h2 className="font-type text-lg">{tr("용의자 조서")}</h2><p className="mt-2 text-sm text-muted-foreground">{tr("용의자 미선택")}</p></div>
            )}
            <Notes value={notes} onChange={setNotes} />
          </div>
        </aside>
      </div>

      {/* mobile tabs + floating report */}
      <div className="fixed inset-x-0 bottom-0 z-30 md:hidden">
        <div className="flex justify-center pb-2">
          <Button className="rounded-full px-6 font-type shadow-lg" onClick={() => setReportOpen(true)}><Send className="mr-1 h-4 w-4" />{tr("보고서 작성")}</Button>
        </div>
        <nav className="grid grid-cols-3 border-t border-sidebar-border bg-sidebar font-type text-xs">
          <MobTab on={tab === "record"} onClick={() => setTab("record")} icon={<FileText className="h-5 w-5" />} t={tr("조서")} />
          <MobTab on={tab === "suspects"} onClick={() => { setTab("suspects"); setActive(null); }} icon={<Users className="h-5 w-5" />} t={tr("용의자")} />
          <MobTab on={tab === "notes"} onClick={() => setTab("notes")} icon={<NotebookPen className="h-5 w-5" />} t={tr("메모")} />
        </nav>
      </div>

      <ReportDialog
        file={file}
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
            <AlertDialogTitle className="font-type text-redpen">{tr("수사 시간 종료!")}</AlertDialogTitle>
            <AlertDialogDescription className="font-type text-ink">
              {tr("3분 이내에 보고서를 작성해 긴급 제출하십시오. 유예 시간에는 시간 보너스가 0점으로 동결되며, 3분이 지나면 현재 내용 그대로 자동 제출됩니다.")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction className="font-type" onClick={() => setTimeUpOpen(false)}>{tr("보고서 작성")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DeskShell>
  );
}

function SideBtn({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  const { lang: locale, tr } = useLocale();
  return (
    <button onClick={onClick} className={cn("flex items-center gap-2 border-l-4 px-3 py-2 text-left font-type text-sm transition", on ? "border-redpen bg-paper text-ink" : "border-transparent text-foreground hover:bg-sidebar-accent")}>
      {children}
    </button>
  );
}
function MobTab({ on, onClick, icon, t }: { on: boolean; onClick: () => void; icon: React.ReactNode; t: string }) {
  const { lang: locale, tr } = useLocale();
  return (
    <button onClick={onClick} className={cn("flex flex-col items-center gap-0.5 py-2", on ? "text-brass" : "text-foreground")}>
      {icon}{t}
    </button>
  );
}

function RecordView({ file, clues, onPick }: { file: CaseFile; clues: Clue[]; onPick: (id: string) => void }) {
  const { lang: locale, tr } = useLocale();
  return (
    <div className="space-y-6">
      <article className="paper clip -rotate-[0.6deg] p-6">
        <p className="font-type text-xs text-muted-foreground">{file.subtitle} {tr("· 사건 조서")}</p>
        <h1 className="font-type text-2xl">「{file.title}」</h1>
        <dl className="mt-4 grid gap-x-6 gap-y-2 font-type text-sm sm:grid-cols-2">
          <div><dt className="text-xs text-muted-foreground">{tr("피해자")}</dt><dd>{file.victim.name} ({file.victim.age}) · {file.victim.title}</dd></div>
          <div><dt className="text-xs text-muted-foreground">{tr("발생 장소")}</dt><dd>{file.place}</dd></div>
          <div><dt className="text-xs text-muted-foreground">{tr("사망 시각")}</dt><dd>{file.time}</dd></div>
          <div><dt className="text-xs text-muted-foreground">{tr("감식")}</dt><dd>{file.forensics}</dd></div>
        </dl>
        <p className="mt-4 text-sm leading-relaxed">{file.summary}</p>
        <p className="mt-2 text-sm leading-relaxed"><b className="font-type">{tr("발견 당시")}</b> — {file.found}</p>
        <div className="relative mt-5 border border-dashed border-border p-4">
          <span className="absolute -top-3 left-4 bg-postit px-2 font-type text-xs">{tr("검시 소견 (초기)")}</span>
          <ul className="list-disc pl-5 text-sm">{file.autopsy.map((a) => <li key={a}>{a}</li>)}</ul>
        </div>
      </article>

      <div className="grid gap-5 sm:grid-cols-2">
        {file.suspects.map((s, i) => {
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
                <button onClick={() => onPick(s.id)} className="w-24 shrink-0"><Polaroid src={s.img} name={s.name} showName={!(file.id === "case1" && s.id === "m")} rotate={rot(i)} /></button>
                <div className="min-w-0">
                  <p className="font-type text-sm">{s.name} ({s.age}) · {s.job}</p>
                  <p className="text-xs text-muted-foreground">{s.relation}</p>
                  {mine.length > 0 && <span className="mt-1 inline-block bg-postit px-1.5 font-hand text-lg">{tr("단서")} {mine.length}/3</span>}
                </div>
              </div>
              <div className="mt-2 divide-y divide-border">
                {line("alibi", tr("알리바이"), s.record.alibi)}
                {line("motive", tr("피해자와의 관계"), s.record.motive)}
                {line("evidence", tr("소지품·물증"), s.record.evidence)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SuspectGrid({ file, st, onPick }: { file: CaseFile; st: CaseState; onPick: (id: string) => void }) {
  const { lang: locale, tr } = useLocale();
  return (
    <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
      {file.suspects.map((s, i) => (
        <button key={s.id} onClick={() => onPick(s.id)} className="text-left">
          <Polaroid src={s.img} name={s.name} rotate={rot(i)} />
          <p className="mt-3 text-center font-type text-xs">{s.job} {tr("· 질문")} {st.questions_left[s.id]}{tr("회")}</p>
        </button>
      ))}
    </div>
  );
}

function Interrogation({ caseId, suspect, st, locked, excluded, onExclude, onState, onBack }: {
  caseId: string; suspect: Suspect; st: CaseState; locked: boolean; excluded: string[]; onExclude: (id: string) => void; onState: (s: CaseState) => void; onBack: () => void;
}) {
  const { lang: locale, tr } = useLocale();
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
    const voice = isSoundOn() ? playVoice(qid, caseId).catch((e) => toast.error(errMsg(e))) : null;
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
      if (r.hit && r.clue) {
        const values = await discoveredTranslations({ data: { caseId } });
        addDiscoveredTranslations(values);
        toast.success(tr("거짓말 적중! +{0}%p · {1} 단서 확보", r.delta, tr(LEVEL_LABEL[r.clue.level] ?? "")), { description: tr(r.clue.truth) });
      }
      else toast.error(tr("헛짚었습니다. {0}%p", r.delta));
      setSel(null);
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-4">
        <div className="w-28 shrink-0 sm:w-36"><Polaroid src={suspect.img} name={suspect.name} showName={false} /></div>
        <div className="paper flex-1 p-4 font-type text-sm">
          <button onClick={onBack} className="mb-1 text-xs text-muted-foreground underline">{tr("← 용의자 목록")}</button>
          <p className="text-lg">{suspect.name} ({suspect.age})</p>
          <p>{suspect.job} · {suspect.relation}</p>
          <p className="text-xs text-muted-foreground">{suspect.look}</p>
          <p className="mt-2">{tr("남은 질문")} <b className="font-mono">{left}</b> {tr("· 수사 단계")} <b>Lv.{Math.min(level, 3)}</b> {tr(LEVEL_LABEL[Math.min(level, 3)] ?? "")}</p>
        </div>
      </div>

      <div className="lined min-h-40 p-5 shadow-xl">
        <p className="font-type text-xs text-muted-foreground">{tr("심문 기록 — 수상한 문장을 눌러 지목하세요")}</p>
        {asked.length === 0 && <p className="font-hand text-2xl text-muted-foreground">{tr("아직 아무것도 묻지 않았다…")}</p>}
        {asked.map((q) => (
          <div key={q.id} className="mt-2">
            <p className="font-type text-sm">Q. {q.q}</p>
            {pending === q.id ? <p className="pl-4 font-type text-sm text-muted-foreground animate-pulse">{suspect.name}{tr("이(가) 대답하는 중…")}</p> : (
            <AnswerBlock question={q} flagged={st.flagged} excluded={excluded} locked={locked} busy={busy} selected={sel} onSelect={setSel} onExclude={onExclude} />
            )}
          </div>
        ))}
        <div ref={logEnd} />
        {sel && (
          <div className="sticky bottom-24 mt-3 flex justify-end md:bottom-2">
            <Button size="sm" variant="destructive" disabled={busy} onClick={flag} className="font-type shadow-lg">{tr("너 이거 거짓말이지?")}</Button>
          </div>
        )}
      </div>

      <div className="paper p-4">
        <p className="font-type text-sm">{tr("질문 목록")}</p>
        {locked && <p className="font-hand text-xl text-redpen">{tr("수사 시간이 끝나 심문이 잠겼습니다.")}</p>}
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
                <span className="w-16 shrink-0 font-sans text-xs text-redpen">{q.tier === 1 ? tr("알리바이") : q.tier === 2 ? tr("동기") : tr("물증")}</span>
                {tierLocked && <Lock className="h-4 w-4 shrink-0" />}
                {tierLocked ? tr("{0} 단계에서 열림 — 거짓말을 먼저 밝혀내세요", tr(LEVEL_LABEL[q.tier] ?? "")) : q.q}
              </button>
            );
          })}
          {left <= 0 && <p className="font-hand text-xl text-redpen">{tr("질문을 모두 소진했습니다.")}</p>}
        </div>
      </div>
    </div>
  );
}

function Notes({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { lang: locale, tr } = useLocale();
  return (
    <div className="lined p-4 shadow-xl">
      <p className="font-type text-sm text-muted-foreground">{tr("수사수첩")}</p>
      <Textarea
        aria-label={tr("수사수첩")}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={tr("밝혀낸 단서를 메모해두세요.")}
        className="mt-1 h-[60vh] min-h-40 w-full resize-none rounded-none border-0 bg-transparent p-0 font-sans text-sm leading-7 text-ink shadow-none placeholder:text-muted-foreground focus-visible:ring-0 md:h-[240px]"
      />
    </div>
  );
}

function ReportDialog({ file, open, onOpenChange, report, setReport, clues, notes, grace, remaining, submitting, onSubmit }: {
  file: CaseFile; open: boolean; onOpenChange: (o: boolean) => void; report: Report; setReport: (r: Report) => void;
  grace: boolean; remaining: number; submitting: boolean; onSubmit: () => void;
  clues: Clue[]; notes: string;
}) {
  const { lang: locale, tr } = useLocale();
  const [reference, setReference] = useState("case");
  const set = (k: keyof Report) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setReport({ ...report, [k]: e.target.value });
  const fields = useMemo(() => [
    { k: "motive" as const, t: tr("범행 동기 (15점)"), ph: tr("예: 무엇 때문에 피해자를 해치려 했는가") },
    { k: "weapon" as const, t: tr("범행 도구 (15점)"), ph: tr("예: 사용한 흉기와 숨긴 곳") },
    { k: "method" as const, t: tr("수법 및 알리바이 모순 (15점)"), ph: tr("예: 거짓 알리바이와 실제 범행 경로") },
  ], [locale]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="paper bg-paper text-ink h-[100dvh] max-w-none overflow-y-auto border-0 sm:h-auto sm:max-h-[92vh] sm:max-w-6xl">
        <DialogHeader>
          <DialogTitle className="font-type text-2xl text-ink">{tr("최종 수사 보고서")}</DialogTitle>
          <DialogDescription className="font-type text-ink">
            {grace ? <span className="text-redpen">{tr("긴급 제출 — 남은 유예")} {fmtTime(180 + remaining)} {tr("(시간 보너스 0점)")}</span> : tr("남은 수사 시간 {0}", fmtTime(remaining))}
          </DialogDescription>
        </DialogHeader>
        <div className="grid min-w-0 gap-6 md:grid-cols-2">
        <div className="min-w-0 space-y-5">
          <div>
            <p className="font-type text-sm">{tr("범인 지목 (25점) — 한 명을 선택하세요")}</p>
            <div className="mt-2 grid grid-cols-4 gap-2">
              {file.suspects.map((s) => (
                <Button variant="ghost" key={s.id} aria-label={tr("{0} 범인 지목", s.name)} aria-pressed={report.suspect === s.id} onClick={() => setReport({ ...report, suspect: s.id })} className={cn("h-auto min-w-0 flex-col whitespace-normal p-1", report.suspect === s.id ? "outline outline-2 outline-redpen" : "opacity-60")}>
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
          <p className="font-type text-xs text-muted-foreground">{tr("체포 영장은 동기·도구·수법 중 2개 이상 입증(30점↑), 검거율 50%↑, 종합 50점↑을 모두 충족해야 발부됩니다.")}</p>
          <Button className="w-full font-type" disabled={submitting || !report.suspect} onClick={onSubmit}>
            {submitting ? tr("제출 중…") : tr("보고서 제출 · 영장 청구")}
          </Button>
        </div>
        <aside aria-label={tr("보고서 참고 자료")} className="min-w-0 space-y-4 border-t border-border pt-4 md:border-l md:border-t-0 md:pl-6 md:pt-0">
          <h2 className="font-type text-lg">{tr("조서 · 수사수첩")}</h2>
          <div className="flex flex-wrap gap-1" role="group" aria-label={tr("참고 조서 선택")}>
            <Button size="sm" variant={reference === "case" ? "secondary" : "ghost"} onClick={() => setReference("case")}>{tr("사건 조서")}</Button>
            {file.suspects.map((s) => <Button key={s.id} size="sm" variant={reference === s.id ? "secondary" : "ghost"} onClick={() => setReference(s.id)}>{s.name}</Button>)}
          </div>
          <div className="max-h-80 overflow-y-auto">
            {reference === "case" ? <article className="text-sm leading-6"><h3 className="font-type">{file.title} {tr("· 사건 조서")}</h3><p>{file.victim.name} · {file.place}</p><p>{file.time}</p><p className="mt-2">{file.found}</p><h4 className="mt-3 font-type">{tr("검시 소견")}</h4><ul className="list-disc pl-5">{file.autopsy.map((text) => <li key={text}>{text}</li>)}</ul><p className="mt-2">{file.forensics}</p></article> : file.suspects.filter((s) => s.id === reference).map((s) => <SuspectStatement key={s.id} suspect={s} clues={clues} />)}
          </div>
          <section className="border-t border-border pt-3"><h3 className="font-type text-sm">{tr("수사수첩")}</h3><p className="mt-2 max-h-60 overflow-y-auto whitespace-pre-wrap break-words text-sm leading-7">{notes || tr("(작성한 메모 없음)")}</p></section>
        </aside>
        </div>
      </DialogContent>
    </Dialog>
  );
}

