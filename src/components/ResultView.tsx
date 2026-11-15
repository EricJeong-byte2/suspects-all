import { tr, useLang as useLocale, localize } from "@/lib/i18n";
import { useEffect, useRef, useState } from "react";
import { playVoice, stopVoice } from "@/lib/sound";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { Download } from "lucide-react";
import type { CaseFile } from "@/data/cases";
import { fmtTime, type GameResult } from "@/lib/game";
import { useAuth } from "@/lib/auth";
import { Polaroid, Stamp } from "@/components/noir";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import expr_p_a from "@/assets/expr-p-a.jpg";
import expr_p_b from "@/assets/expr-p-b.jpg";
import expr_p_c from "@/assets/expr-p-c.jpg";
import expr_l_a from "@/assets/expr-l-a.jpg";
import expr_l_b from "@/assets/expr-l-b.jpg";
import expr_l_c from "@/assets/expr-l-c.jpg";
import expr_m_a from "@/assets/expr-m-a.jpg";
import expr_m_b from "@/assets/expr-m-b.jpg";
import expr_m_c from "@/assets/expr-m-c.jpg";
import expr_j_a from "@/assets/expr-j-a.jpg";
import expr_j_b from "@/assets/expr-j-b.jpg";
import expr_j_c from "@/assets/expr-j-c.jpg";
const EXPR: Record<string, Record<"A"|"B"|"C", string>> = {
  p: { A: expr_p_a, B: expr_p_b, C: expr_p_c },
  l: { A: expr_l_a, B: expr_l_b, C: expr_l_c },
  m: { A: expr_m_a, B: expr_m_b, C: expr_m_c },
  j: { A: expr_j_a, B: expr_j_b, C: expr_j_c },
};

const STATE_FX = {
  A: { img: "", rot: -6, cap: "고개를 떨군다", stamp: "체포 완료 (ARRESTED)", tone: "red" as const },
  B: { img: "", rot: 3, cap: "비열하게 웃는다", stamp: "구속 수사 (DETAINED)", tone: "orange" as const },
  C: { img: "", rot: 5, cap: "형사를 비웃는다", stamp: "증거 불충분 방면 (RELEASED)", tone: "blue" as const },
};

export function ResultView({ file, result, onRetry }: { file: CaseFile; result: GameResult; onRetry: () => void }) {
  const { lang: locale, tr } = useLocale();
  const { profile } = useAuth();
  const cardRef = useRef<HTMLDivElement>(null);
  const [saving, setSaving] = useState(false);
  const [reveal, setReveal] = useState(false);
  const suspect = file.suspects.find((s) => s.id === result.suspect_id) ?? file.suspects[0];
  const fx = localize(STATE_FX[result.state], locale);
  if (locale === "en") fx.stamp = result.state === "A" ? "ARRESTED" : result.state === "B" ? "DETAINED" : "RELEASED";
  const sc = result.scores as Record<"culprit"|"motive"|"weapon"|"method"|"rate"|"time_bonus"|"question_bonus"|"bonus", number>;

  useEffect(() => {
    playVoice({ caseId: file.id }).catch(() => undefined);
    return () => stopVoice();
  }, [file.id, result.suspect_id, result.success, locale]);

  if (!suspect) return null;

  const savePng = async () => {
    if (!cardRef.current) return;
    setSaving(true);
    try {
      await document.fonts.ready;
      const { default: html2canvas } = await import("html2canvas-pro");
      const canvas = await html2canvas(cardRef.current, { scale: 2, useCORS: true, backgroundColor: null });
      const a = document.createElement("a");
      a.href = canvas.toDataURL("image/png");
      a.download = tr("누구든범인_{0}_{1}.png", suspect.name, result.grade);
      a.click();
    } catch {
      toast.error(tr("이미지 저장에 실패했습니다. 다시 시도해 주세요."));
    } finally {
      setSaving(false);
    }
  };

  const rows: [string, string][] = [
    [tr("범인 지목"), `${sc.culprit} / 25`],
    [tr("범행 동기"), `${sc.motive} / 15`],
    [tr("범행 도구"), `${sc.weapon} / 15`],
    [tr("수법 및 모순"), `${sc.method} / 15`],
    [tr("검거율 점수"), tr("{0} / 30 (검거율 {1}%)", sc.rate, Number(result.rate))],
    [tr("시간 보너스"), `${sc.time_bonus}${result.grace ? tr(" (유예 제출 · 0점 동결)") : ""}`],
    [tr("질문 보너스"), tr("{0} (잔여 {1}회)", sc.question_bonus, result.questions_left)],
    [tr("보너스 합계"), `${sc.bonus} / 10`],
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 pb-24">
      <div className="grid gap-8 md:grid-cols-[320px_1fr]">
        <div className="space-y-6">
          <div className="relative mx-auto w-64">
            <Polaroid src={EXPR[suspect.id]?.[result.state] ?? suspect.img} name={suspect.name} rotate={fx.rot} imgClassName={fx.img} />
            <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap">
              <Stamp tone={fx.tone} className="bg-paper/70">{fx.stamp}</Stamp>
            </div>
          </div>

          {/* shareable card */}
          <div ref={cardRef} className="paper mx-auto flex aspect-[9/16] w-64 flex-col justify-between p-5 font-type">
            <div>
              <p className="text-[10px] tracking-widest text-muted-foreground">{tr("누구든 범인이 될 수 있다")}</p>
              <p className="mt-1 text-sm">{tr("사건 「")}{file.title}」</p>
              <p className="text-xs text-muted-foreground">{tr("형사")} {profile?.name} #{profile?.tag} · {result.success ? tr("사건 해결") : tr("수사 미해결")}</p>
            </div>
            <div className="text-center">
              <p className={cn("text-redpen", result.grade === "F" && locale === "en" ? "text-3xl" : "text-6xl")}>{result.grade === "F" ? tr("기각") : result.grade}</p>
              <p className="mt-2 text-3xl">{result.final.toFixed(1)}{tr("점")}</p>
              <p className="mt-1 text-xs">{tr("소요")} {fmtTime(result.elapsed)} {tr("· 지목")} {suspect.name}</p>
            </div>
            <div className="text-center">
              <Stamp tone={fx.tone} className="text-sm">{fx.stamp}</Stamp>
            </div>
          </div>
          <Button onClick={savePng} disabled={saving} className="mx-auto flex font-type">
            <Download className="mr-1 h-4 w-4" /> {tr("결과 카드 PNG 저장")}
          </Button>
        </div>

        <div className="space-y-6">
          {!result.success && (
            <div className="paper border-2 border-redpen p-6 font-type">
              <p className="text-xs text-redpen">{tr("수사 종결 보류")}</p>
              <h2 className="mt-1 text-2xl">{tr("증거 불충분 — 미제 사건")}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{tr("진실은 아직 밝혀지지 않았습니다. 놓친 거짓말과 단서를 다시 파헤쳐 보세요.")}</p>
              <Button onClick={onRetry} size="lg" className="mt-4 w-full font-type">{tr("지금 재수사하기")}</Button>
            </div>
          )}

          <div className="paper clip p-6">
            <p className="font-type text-xs text-muted-foreground">{result.success ? tr("체포 영장 발부") : tr("체포 영장 기각")}</p>
            <h1 className="font-type text-3xl">
              {result.success ? tr("{0}등급 · {1}점", result.grade, result.final.toFixed(1)) : tr("영장 기각 · {0}점", result.final.toFixed(1))}
            </h1>
            <p className="mt-4 font-hand text-2xl leading-8 text-ink">{result.line}</p>
            {!result.success && <p className="mt-2 font-type text-xs text-muted-foreground">{tr("영장 기각 기록은 명예의 전당에 반영되지 않습니다.")}</p>}
          </div>

          <div className="paper p-6 font-type text-sm">
            <h2 className="text-lg">{tr("관문 판정")}</h2>
            <ul className="mt-2 space-y-1">
              <Gate ok={result.culprit_correct ?? sc.culprit === 25} t={tr("범인 지목 일치")} />
              <Gate ok={result.gates.g1} t={tr("1차 · 인과 입증 (동기/도구/수법 30점 이상)")} />
              <Gate ok={result.gates.g2} t={tr("2차 · 증거 충분 (검거율 50% 이상)")} />
              <Gate ok={result.gates.g3} t={tr("3차 · 최소 기준 (종합 50.0점 이상)")} />
            </ul>
            <h2 className="mt-5 text-lg">{tr("항목별 점수")}</h2>
            <table className="mt-2 w-full">
              <tbody>
                {rows.map(([k, v]) => (
                  <tr key={k} className="border-b border-border"><td className="py-1">{k}</td><td className="text-right">{v}</td></tr>
                ))}
                <tr><td className="py-2 font-bold">{tr("최종 점수")}</td><td className="text-right font-bold">{result.final.toFixed(1)} / 110</td></tr>
              </tbody>
            </table>
            <p className="mt-2 text-xs text-muted-foreground">{tr("남은 시간")} {fmtTime(result.remaining)} {tr("· 소요")} {fmtTime(result.elapsed)}</p>
          </div>

          <div className="paper p-6">
            {!reveal ? (
              <div className="text-center font-type">
                <h2 className="text-lg">{tr("사건의 진실")}</h2>
                <p className="mt-1 text-xs text-muted-foreground">{tr("정답은 원하는 경우에만 확인할 수 있습니다.")}{!result.success && tr(" 재도전 전에 보면 추리의 재미가 줄어들 수 있어요.")}</p>
                <Button variant="secondary" className="mt-3 font-type" onClick={() => setReveal(true)}>{tr("정답 보기")}</Button>
              </div>
            ) : (<>
            <h2 className="font-type text-lg">{tr("사건의 진실 · 보고서 대조")}</h2>
            <dl className="mt-3 space-y-3 text-sm">
              <Truth k={tr("동기")} v={result.truth.motive} mine={result.answers.motive} />
              <Truth k={tr("도구")} v={result.truth.weapon} mine={result.answers.weapon} />
              <Truth k={tr("수법")} v={result.truth.method} mine={result.answers.method} />
            </dl>
            <h3 className="mt-4 font-type text-sm">{tr("획득 단서")} {result.clues.length}{tr("개")}</h3>
            <ul className="mt-1 list-disc pl-5 text-xs">
              {result.clues.map((c) => <li key={c.statement_id}>{file.suspects.find((s) => s.id === c.suspect_id)?.name}: {c.truth}</li>)}
            </ul>
                      </>)}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button onClick={onRetry} className="font-type">{result.success ? tr("다시 수사하기") : tr("재도전")}</Button>
            <Button asChild variant="secondary" className="font-type"><Link to="/leaderboard">{tr("명예의 전당")}</Link></Button>
            <Button asChild variant="outline" className="font-type"><Link to="/">{tr("수사본부")}</Link></Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Gate({ ok, t }: { ok: boolean; t: string }) {
  const { lang: locale, tr } = useLocale();
  return <li className={cn(ok ? "text-ink" : "text-redpen")}>{ok ? tr("■ 통과") : tr("□ 탈락")} — {t}</li>;
}

function Truth({ k, v, mine }: { k: string; v: string; mine: string }) {
  const { lang: locale, tr } = useLocale();
  return (
    <div>
      <dt className="font-type text-xs text-muted-foreground">{k}</dt>
      <dd>{v}</dd>
      <dd className="font-hand text-xl text-redpen">{tr("내 보고서:")} {mine || tr("(미기재)")}</dd>
    </div>
  );
}
