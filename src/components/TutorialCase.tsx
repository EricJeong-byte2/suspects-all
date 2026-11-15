import { tr, useLang as useLocale, localize } from "@/lib/i18n";
import { createPortal } from "react-dom";
import { useLayoutEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, FileText, Send, Volume2, VolumeX } from "lucide-react";
import { DeskShell, Polaroid } from "@/components/noir";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { TUTORIAL as KOREAN_TUTORIAL, TUTORIAL_GUIDES as KOREAN_GUIDES, TUTORIAL_STEPS, type TutorialControl } from "@/data/tutorial";
import { useSound, playClick, playVoice } from "@/lib/sound";
import { LanguageToggle } from "./LanguageToggle";
import { cn } from "@/lib/utils";

export function TutorialCase() {
  const { lang: locale, tr } = useLocale();
  const TUTORIAL = localize(KOREAN_TUTORIAL, locale);
  const TUTORIAL_GUIDES = localize(KOREAN_GUIDES, locale);
  const [step, setStep] = useState(0);
  const [guidance, setGuidance] = useState(true);
  const [doneSteps, setDoneSteps] = useState<TutorialControl[]>([]);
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
  const refs = useRef<Partial<Record<TutorialControl, HTMLElement | null>>>({});
  const reg = (k: TutorialControl) => (el: HTMLElement | null) => { refs.current[k] = el; };
  const current = guidance ? TUTORIAL_STEPS[step] ?? null : null;
  const guide = current ? TUTORIAL_GUIDES[current] : null;
  const advanceFrom = (key: TutorialControl) => {
    setDoneSteps((previous) => (previous.includes(key) ? previous : [...previous, key]));
    setStep((index) => (TUTORIAL_STEPS[index] === key ? Math.min(index + 1, TUTORIAL_STEPS.length) : index));
  };
  const act = (key: TutorialControl, action: () => void) => { action(); advanceFrom(key); };
  const skip = () => { setGuidance(false); };
  const restart = () => {
    setDone(false); setAsked(false); setFlagged(false); setSuspect(false); setSelected(false);
    setExcluded(false); setNotes(""); setNamed(false); setReport(false);
    setGuidance(true); setDoneSteps([]); setStep(0);
  };
  return <DeskShell>
    <header className="sticky top-0 z-30 border-b border-sidebar-border bg-sidebar px-4 py-3">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3">
        <Button asChild variant="ghost" size="icon" className="text-foreground" aria-label={tr("수사본부로")}><Link to="/"><ArrowLeft /></Link></Button>
        <h1 className="flex-1 font-type text-lg">{tr("사건 #0 ·")} {TUTORIAL.title}</h1>
        <span className="text-xs text-brass">{tr("연습 사건")}</span>
        <Button size="sm" variant="secondary" onClick={skip}>{tr("튜토리얼 스킵")}</Button>
        <Button variant="ghost" size="icon" className="text-foreground" ref={reg("sound")} aria-label={sound ? tr("음성 끄기") : tr("음성 켜기")} onClick={() => act("sound", () => setSound(!sound))}>{sound ? <Volume2 /> : <VolumeX />}</Button>
        <LanguageToggle />
      </div>
    </header>
    <div className="mx-auto grid max-w-5xl gap-6 px-4 py-6 md:grid-cols-[minmax(0,1fr)_280px]">
      <main className="min-w-0 space-y-5">
        {done ? <section className="paper p-6"><p className="text-xs text-redpen">{tr("훈련 기록 · 제출 완료")}</p><h2 className="mt-2 font-type text-2xl">{tr("첫 수사를 마쳤습니다")}</h2><p className="mt-3 text-sm">{tr("연습 기록은 본 사건의 점수와 해금에 반영되지 않습니다.")}</p><div className="mt-5 flex flex-wrap gap-2"><Button asChild><Link to="/">{tr("본 사건 시작하기")}</Link></Button><Button variant="outline" className="bg-paper text-ink" onClick={restart}>{tr("다시 연습")}</Button></div></section> : <>
          {guide && current && <section className="paper border-l-4 border-l-redpen p-4" aria-live="polite">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs text-redpen">{tr("누르기 전에 보는 안내 ·")} {step + 1} / {TUTORIAL_STEPS.length}</p>
                <h2 className="mt-1 font-type text-lg">{guide.title}</h2>
                <p className="mt-1 text-sm leading-6">{guide.description}</p>
                <p className="mt-2 text-sm text-brass">→ {guide.cta}</p>
              </div>
              <Button size="sm" variant="outline" className="shrink-0 bg-paper text-ink" onClick={() => advanceFrom(current)}>{tr("다음 설명")}</Button>
            </div>
            <ol className="mt-3 flex flex-wrap gap-1.5 text-xs">
              {TUTORIAL_STEPS.map((key, index) => <li key={key} className={cn("rounded-sm border px-2 py-1", index === step ? "border-redpen text-redpen" : doneSteps.includes(key) ? "border-border text-muted-foreground line-through" : "border-border text-muted-foreground")}>{index + 1}. {TUTORIAL_GUIDES[key].label}</li>)}
            </ol>
          </section>}
          <article ref={reg("record")} className="paper p-5"><Button variant="ghost" className="px-0 font-type text-lg text-ink" onClick={() => setSuspect(false)}><FileText className="h-4 w-4" />{tr("사건 조서")}</Button><p className="mt-3 text-sm leading-7">{TUTORIAL.summary}</p><p className="mt-3 border-t border-border pt-3 text-sm text-redpen">{TUTORIAL.evidence}</p></article>
          <Button variant="ghost" ref={reg("suspect")} aria-label={tr("오성훈 심문")} className="h-auto w-full justify-start gap-4 whitespace-normal p-0 text-left text-foreground hover:bg-sidebar-accent" onClick={() => act("suspect", () => setSuspect(true))}><div className="w-24 shrink-0"><Polaroid src={TUTORIAL.img} name={TUTORIAL.suspect} showName={false} /></div><span><strong className="block font-type text-lg">{TUTORIAL.suspect}</strong><span className="text-sm">{tr("저택 관리인")}</span></span></Button>
          {suspect && <>
            <section className="lined p-5"><h2 className="font-type text-sm">{tr("심문 기록")}</h2>{asked ? <><p className="mt-3 text-sm">Q. {TUTORIAL.question}</p><Button variant="ghost" disabled={flagged} ref={reg("answer")} aria-label={tr("연습 답변 선택")} aria-pressed={selected} onClick={() => act("answer", () => setSelected(!selected))} className={cn("mt-2 h-auto w-full whitespace-normal rounded-sm border border-border px-3 py-2 text-left font-normal leading-7 text-ink hover:bg-postit hover:text-ink disabled:opacity-100", selected && "border-redpen bg-postit", flagged && "strike-red")}>{TUTORIAL.answer}</Button>{flagged && <p className="mt-1 text-redpen">{tr("거짓! · 21:12에 서재로 돌아왔다.")}</p>}{!flagged && <div className="mt-3 flex flex-wrap gap-2"><Button variant="outline" className="bg-paper text-ink" size="sm" ref={reg("exclude")} aria-pressed={excluded} onClick={() => act("exclude", () => { setExcluded(!excluded); setSelected(false); })}>{excluded ? tr("제외 해제") : tr("거짓 제외")}</Button><Button size="sm" ref={reg("flag")} disabled={!selected || excluded} onClick={() => act("flag", () => { setFlagged(true); setSelected(false); })}>{tr("너 이거 거짓말이지?")}</Button></div>}</> : <p className="mt-3 text-sm text-muted-foreground">{tr("아직 아무것도 묻지 않았다…")}</p>}</section>
            {!asked && <Button ref={reg("question")} variant="secondary" className="h-auto w-full justify-start whitespace-normal py-3 text-left" onClick={() => act("question", () => { playClick(); setAsked(true); void playVoice("tutorial1", "case0"); })}><span className="shrink-0 text-xs">{tr("알리바이")}</span>{TUTORIAL.question}</Button>}
          </>}
          <Button ref={reg("report")} className="w-full" onClick={() => act("report", () => setReport(true))}><Send className="h-4 w-4" />{tr("보고서 작성")}</Button>
        </>}
      </main>
      <aside className="min-w-0 space-y-5"><section className="paper p-4"><h2 className="font-type text-lg">{tr("용의자 조서")}</h2><p className={cn("mt-3 text-sm", flagged && "strike-red")}>{TUTORIAL.record}</p>{flagged && <p className="mt-2 text-sm text-redpen">{tr("21:12 관리인 카드로 서재에 재출입했다.")}</p>}</section><section className="lined p-4"><h2 className="font-type text-sm">{tr("수사수첩")}</h2><Textarea ref={reg("notes")} aria-label={tr("수사수첩")} placeholder={tr("밝혀낸 단서를 메모해두세요.")} value={notes} onFocus={() => act("notes", () => {})} onChange={(e) => setNotes(e.target.value)} className="mt-3 min-h-44 border-0 bg-transparent text-ink" /></section></aside>
    </div>
    <Dialog open={report} onOpenChange={setReport}><DialogContent className="bg-paper text-ink max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>{tr("연습 수사 보고서")}</DialogTitle><DialogDescription>{tr("사건 #0 · 점수 없는 연습 제출")}</DialogDescription></DialogHeader><Button variant={named ? "secondary" : "outline"} className="bg-paper text-ink" aria-pressed={named} onClick={() => setNamed(!named)}>{tr("오성훈 지목")}</Button><label className="text-sm">{tr("동기")}<Textarea className="mt-1" /></label><label className="text-sm">{tr("흉기")}<Input className="mt-1" /></label><label className="text-sm">{tr("수법·알리바이 모순")}<Textarea className="mt-1" /></label><section className="border-t border-border pt-3 text-sm"><h3>{tr("조서 · 수사수첩")}</h3><p className="mt-2">{flagged ? tr("21:12 서재 재출입 확인") : TUTORIAL.record}</p><p className="mt-2 whitespace-pre-wrap">{notes || tr("(작성한 메모 없음)")}</p></section><Button ref={reg("submit")} disabled={!named} onClick={() => act("submit", () => { setReport(false); setDone(true); })}>{tr("연습 보고서 제출")}</Button></DialogContent></Dialog>
    {guide && current && <Coachmark key={current} getTarget={() => refs.current[current] ?? null} title={guide.title} description={guide.description} cta={guide.cta} onNext={() => advanceFrom(current)} onSkip={skip} />}
  </DeskShell>;
}

// The explanation stays on screen before the button is pressed; the highlight never blocks the press.
function Coachmark({ getTarget, title, description, cta, onNext, onSkip }: { getTarget: () => HTMLElement | null; title: string; description: string; cta: string; onNext: () => void; onSkip: () => void }) {
  const { lang: locale, tr } = useLocale();
  const [rect, setRect] = useState<DOMRect | null>(null);
  useLayoutEffect(() => {
    let target: HTMLElement | null = null;
    let frame = 0;
    let tries = 0;
    const update = () => { if (target) setRect(target.getBoundingClientRect()); };
    const loop = () => {
      target = getTarget();
      if (target) {
        target.scrollIntoView({ block: "center", behavior: "instant" as ScrollBehavior });
        update();
        window.addEventListener("resize", update);
        window.addEventListener("scroll", update, true);
        return;
      }
      if (tries++ > 120) return;
      frame = requestAnimationFrame(loop);
    };
    loop();
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!rect) return null;
  const pad = 6;
  const below = rect.bottom + 210 < window.innerHeight;
  const width = Math.min(320, window.innerWidth - 24);
  const left = Math.max(12, Math.min(rect.left + rect.width / 2 - width / 2, window.innerWidth - width - 12));
  const arrowLeft = Math.max(16, Math.min(rect.left + rect.width / 2 - left - 8, width - 24));
  return createPortal(<div className="pointer-events-none fixed inset-0 z-[60]" role="dialog" aria-label={title}>
    <div className="absolute rounded-md animate-pulse" style={{ top: rect.top - pad, left: rect.left - pad, width: rect.width + pad * 2, height: rect.height + pad * 2, boxShadow: "0 0 0 2px var(--color-redpen), 0 0 0 9999px color-mix(in oklch, var(--background) 62%, transparent)" }} />
    <div className="absolute rounded-md bg-paper p-4 text-ink shadow-xl" style={{ width, left, ...(below ? { top: rect.bottom + pad + 14 } : { bottom: window.innerHeight - rect.top + pad + 14 }) }}>
      <span className={cn("absolute h-4 w-4 rotate-45 bg-paper", below ? "-top-2" : "-bottom-2")} style={{ left: arrowLeft }} />
      <p className="text-xs text-redpen">{tr("사건 #0 · 누르기 전에")}</p>
      <h2 className="mt-1 font-type text-lg">{title}</h2>
      <p className="mt-1 text-sm leading-6">{description}</p>
      <p className="mt-2 text-sm text-brass">→ {cta}</p>
      <div className="mt-3 flex flex-wrap justify-end gap-2"><Button size="sm" variant="outline" className="pointer-events-auto bg-paper text-ink" onClick={onSkip}>{tr("튜토리얼 스킵")}</Button><Button size="sm" variant="secondary" className="pointer-events-auto" onClick={onNext}>{tr("다음 설명")}</Button></div>
    </div>
  </div>, document.body);
}
