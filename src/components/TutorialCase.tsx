import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, FileText, Send, Volume2, VolumeX } from "lucide-react";
import { DeskShell, Polaroid } from "@/components/noir";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { TUTORIAL, TUTORIAL_GUIDES, type TutorialControl } from "@/data/tutorial";
import { useSound, playClick } from "@/lib/sound";
import { cn } from "@/lib/utils";

export function TutorialCase() {
  const [guide, setGuide] = useState<TutorialControl | null>("record");
  const [guidance, setGuidance] = useState(true);
  const [seen, setSeen] = useState<TutorialControl[]>([]);
  const [pending, setPending] = useState<(() => void) | null>(null);
  const [suspect, setSuspect] = useState(false);
  const [asked, setAsked] = useState(false);
  const [selected, setSelected] = useState(false);
  const [excluded, setExcluded] = useState(false);
  const [flagged, setFlagged] = useState(false);
  const [notes, setNotes] = useState("");
  const [report, setReport] = useState(false);
  const [done, setDone] = useState(false);
  const [named, setNamed] = useState(false);
  const [sound, setSound] = useSound();
  const act = (key: TutorialControl, action: () => void) => {
    if (guidance && !seen.includes(key)) { setGuide(key); setPending(() => action); }
    else action();
  };
  const continueAction = () => {
    if (guide) setSeen((previous) => [...previous, guide]);
    setGuide(null); pending?.(); setPending(null);
  };
  const skip = () => { setGuidance(false); setGuide(null); setPending(null); };
  return <DeskShell>
    <header className="sticky top-0 z-30 border-b border-sidebar-border bg-sidebar px-4 py-3">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3">
        <Button asChild variant="ghost" size="icon" className="text-foreground" aria-label="수사본부로"><Link to="/"><ArrowLeft /></Link></Button>
        <h1 className="flex-1 font-type text-lg">사건 #0 · {TUTORIAL.title}</h1>
        <span className="text-xs text-brass">연습 사건</span>
        <Button size="sm" variant="secondary" onClick={skip}>튜토리얼 스킵</Button>
        <Button variant="ghost" size="icon" className="text-foreground" aria-label={sound ? "음성 끄기" : "음성 켜기"} onClick={() => act("sound", () => setSound(!sound))}>{sound ? <Volume2 /> : <VolumeX />}</Button>
      </div>
    </header>
    <div className="mx-auto grid max-w-5xl gap-6 px-4 py-6 md:grid-cols-[minmax(0,1fr)_280px]">
      <main className="min-w-0 space-y-5">
        {done ? <section className="paper p-6"><p className="text-xs text-redpen">훈련 기록 · 제출 완료</p><h2 className="mt-2 font-type text-2xl">첫 수사를 마쳤습니다</h2><p className="mt-3 text-sm">연습 기록은 본 사건의 점수와 해금에 반영되지 않습니다.</p><div className="mt-5 flex flex-wrap gap-2"><Button asChild><Link to="/">본 사건 시작하기</Link></Button><Button variant="outline" className="bg-paper text-ink" onClick={() => { setDone(false); setAsked(false); setFlagged(false); setSuspect(false); setSelected(false); setExcluded(false); setNotes(""); setGuidance(true); setSeen([]); setGuide("record"); }}>다시 연습</Button></div></section> : <>
          <article className="paper p-5"><Button variant="ghost" className="px-0 font-type text-lg text-ink" onClick={() => act("record", () => setSuspect(false))}><FileText className="h-4 w-4" />사건 조서</Button><p className="mt-3 text-sm leading-7">{TUTORIAL.summary}</p><p className="mt-3 border-t border-border pt-3 text-sm text-redpen">{TUTORIAL.evidence}</p></article>
          <Button variant="ghost" aria-label="오성훈 심문" className="h-auto w-full justify-start gap-4 whitespace-normal p-0 text-left text-foreground hover:bg-sidebar-accent" onClick={() => act("suspect", () => setSuspect(true))}><div className="w-24 shrink-0"><Polaroid src={TUTORIAL.img} name={TUTORIAL.suspect} showName={false} /></div><span><strong className="block font-type text-lg">{TUTORIAL.suspect}</strong><span className="text-sm">저택 관리인</span></span></Button>
          {suspect && <>
            <section className="lined p-5"><h2 className="font-type text-sm">심문 기록</h2>{asked ? <><p className="mt-3 text-sm">Q. {TUTORIAL.question}</p><Button variant="ghost" disabled={flagged} aria-label="연습 답변 선택" aria-pressed={selected} onClick={() => act("answer", () => setSelected(!selected))} className={cn("mt-2 h-auto w-full whitespace-normal rounded-sm border border-border px-3 py-2 text-left font-normal leading-7 text-ink hover:bg-postit hover:text-ink disabled:opacity-100", selected && "border-redpen bg-postit", flagged && "strike-red")}>{TUTORIAL.answer}</Button>{flagged && <p className="mt-1 text-redpen">거짓! · 21:12에 서재로 돌아왔다.</p>}{!flagged && <div className="mt-3 flex flex-wrap gap-2"><Button variant="outline" className="bg-paper text-ink" size="sm" aria-pressed={excluded} onClick={() => act("exclude", () => { setExcluded(!excluded); setSelected(false); })}>{excluded ? "제외 해제" : "거짓 제외"}</Button><Button size="sm" disabled={!selected || excluded} onClick={() => act("flag", () => { setFlagged(true); setSelected(false); })}>너 이거 거짓말이지?</Button></div>}</> : <p className="mt-3 text-sm text-muted-foreground">아직 아무것도 묻지 않았다…</p>}</section>
            {!asked && <Button variant="secondary" className="h-auto w-full justify-start whitespace-normal py-3 text-left" onClick={() => act("question", () => { playClick(); setAsked(true); })}><span className="shrink-0 text-xs">알리바이</span>{TUTORIAL.question}</Button>}
          </>}
          <Button className="w-full" onClick={() => act("report", () => setReport(true))}><Send className="h-4 w-4" />보고서 작성</Button>
        </>}
      </main>
      <aside className="min-w-0 space-y-5"><section className="paper p-4"><h2 className="font-type text-lg">용의자 조서</h2><p className={cn("mt-3 text-sm", flagged && "strike-red")}>{TUTORIAL.record}</p>{flagged && <p className="mt-2 text-sm text-redpen">21:12 관리인 카드로 서재에 재출입했다.</p>}</section><section className="lined p-4"><h2 className="font-type text-sm">수사수첩</h2><Textarea aria-label="수사수첩" placeholder="밝혀낸 단서를 메모해두세요." value={notes} onFocus={() => act("notes", () => {})} onChange={(e) => setNotes(e.target.value)} className="mt-3 min-h-44 border-0 bg-transparent text-ink" /></section></aside>
    </div>
    <Dialog open={report} onOpenChange={setReport}><DialogContent className="bg-paper text-ink max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>연습 수사 보고서</DialogTitle><DialogDescription>사건 #0 · 점수 없는 연습 제출</DialogDescription></DialogHeader><Button variant={named ? "secondary" : "outline"} className="bg-paper text-ink" aria-pressed={named} onClick={() => setNamed(!named)}>오성훈 지목</Button><label className="text-sm">동기<Textarea className="mt-1" /></label><label className="text-sm">흉기<Input className="mt-1" /></label><label className="text-sm">수법·알리바이 모순<Textarea className="mt-1" /></label><section className="border-t border-border pt-3 text-sm"><h3>조서 · 수사수첩</h3><p className="mt-2">{flagged ? "21:12 서재 재출입 확인" : TUTORIAL.record}</p><p className="mt-2 whitespace-pre-wrap">{notes || "(작성한 메모 없음)"}</p></section><Button disabled={!named} onClick={() => act("submit", () => { setReport(false); setDone(true); })}>연습 보고서 제출</Button></DialogContent></Dialog>
    <Dialog open={guide !== null} onOpenChange={(open) => { if (!open) { setGuide(null); setPending(null); } }}><DialogContent className="w-[calc(100%-2rem)] bg-paper text-ink"><DialogHeader><p className="text-xs text-redpen">사건 #0 · 버튼 안내</p><DialogTitle className="font-type text-xl">{guide ? TUTORIAL_GUIDES[guide].title : ""}</DialogTitle><DialogDescription className="pt-2 text-sm leading-7 text-ink">{guide ? TUTORIAL_GUIDES[guide].description : ""}</DialogDescription></DialogHeader><div className="flex flex-wrap justify-end gap-2"><Button variant="outline" className="bg-paper text-ink" onClick={skip}>튜토리얼 스킵</Button><Button onClick={continueAction}>{pending ? "이해했어요 · 선택하기" : "연습 시작"}</Button></div></DialogContent></Dialog>
  </DeskShell>;
}