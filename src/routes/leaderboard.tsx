import { tr, useLang as useLocale, localize } from "@/lib/i18n";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { api, fmtTime } from "@/lib/game";
import { CASE_FILES, getCase } from "@/data/cases";
import { SoundToggle } from "@/components/SoundToggle";
import { LanguageToggle } from "@/components/LanguageToggle";
import { DeskShell, RequireAuth } from "@/components/noir";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/leaderboard")({
  head: () => ({
    meta: [
      { title: "명예의 전당 — 누구든 범인이 될 수 있다" },
      { name: "description", content: "사건별 최고 점수 TOP 10 형사 기록판." },
      { property: "og:title", content: "명예의 전당 — 누구든 범인이 될 수 있다" },
      { property: "og:description", content: "사건별 최고 점수 TOP 10 형사 기록판." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <RequireAuth>
      <Board />
    </RequireAuth>
  ),
});

function Board() {
  const { lang: locale, tr } = useLocale();
  const [caseId, setCaseId] = useState("case1");
  const file = localize(getCase(caseId), locale);
  const [rows, setRows] = useState<Awaited<ReturnType<typeof api.leaderboard>> | null>(null);
  useEffect(() => {
    setRows(null);
    api.leaderboard(caseId).then(setRows).catch(() => setRows([]));
  }, [caseId]);
  return (
    <DeskShell>
      <div className="mx-auto max-w-3xl px-4 py-8">
        <div className="flex justify-between"><Button asChild variant="secondary" size="sm" className="font-type"><Link to="/">{tr("← 수사본부")}</Link></Button><div className="flex items-center gap-2"><SoundToggle /><LanguageToggle /></div></div>
        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label={tr("기록 사건 선택")}>{localize(CASE_FILES, locale).map((item) => <Button className="h-auto whitespace-normal text-left" key={item.id} variant={caseId === item.id ? "secondary" : "outline"} onClick={() => setCaseId(item.id)}>{item.title}</Button>)}</div>
        <div className="paper clip mt-6 -rotate-[0.5deg] p-6">
          <p className="font-type text-xs tracking-widest text-muted-foreground">HALL OF FAME</p>
          <h1 className="font-type text-2xl">{tr("명예의 전당 · 「")}{file?.title}」</h1>
          <p className="font-hand text-xl text-redpen">{tr("점수 높은 순 → 빠른 순 → 먼저 해결한 순")}</p>
          <table className="mt-4 w-full font-type text-sm">
            <thead>
              <tr className="border-b-2 border-ink text-left">
                <th className="py-2">{tr("순위")}</th><th>{tr("형사")}</th><th>{tr("등급")}</th><th className="text-right">{tr("점수")}</th><th className="text-right">{tr("소요")}</th>
              </tr>
            </thead>
            <tbody>
              {rows === null && <tr><td colSpan={5} className="py-6 text-center">{tr("불러오는 중…")}</td></tr>}
              {rows?.length === 0 && <tr><td colSpan={5} className="py-6 text-center">{tr("아직 검거 기록이 없습니다.")}</td></tr>}
              {rows?.map((r) => (
                <tr key={r.rank} className={cn("border-b border-border", r.is_me && "bg-postit")}>
                  <td className="py-2">{r.rank}</td>
                  <td>{r.name} #{r.tag}{r.is_me && tr(" (나)")}</td>
                  <td>{r.grade}</td>
                  <td className="text-right">{Number(r.score).toFixed(1)}</td>
                  <td className="text-right">{fmtTime(r.elapsed_seconds)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </DeskShell>
  );
}
