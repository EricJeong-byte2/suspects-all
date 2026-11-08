import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, GitFork, Link2, Loader2, Plus, Square } from "lucide-react";
import { getCase } from "@/data/cases";
import type { Clue } from "@/lib/game";
import type { EvidenceReview } from "@/lib/evidence";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

const labels = { alibi: "알리바이 모순", motive: "동기", evidence: "물증" };
type Connection = { from: string; to: string; reason: string };
export function EvidenceBoard({ caseId, clues, notes, onNotes, onPick }: {
  caseId: string; clues: Clue[]; notes: string; onNotes: (value: string) => void; onPick: (id: string) => void;
}) {
  const { session } = useAuth();
  const [selected, setSelected] = useState<string[]>(clues.map((c) => c.statement_id));
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [reason, setReason] = useState("");
  const [connections, setConnections] = useState<Connection[]>([]);
  const [review, setReview] = useState<EvidenceReview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [stopped, setStopped] = useState(false);
  const [received, setReceived] = useState(false);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);
  const known = useRef(new Set(clues.map((c) => c.statement_id)));
  useEffect(() => {
    const ids = clues.map((c) => c.statement_id);
    const fresh = ids.filter((id) => !known.current.has(id));
    setSelected((old) => [...old.filter((id) => ids.includes(id)), ...fresh]);
    known.current = new Set(ids);
  }, [clues]);
  const file = getCase(caseId);
  const nodes = [
    ...(file?.suspects ?? []).map((s) => ({ id: `suspect:${s.id}`, label: s.name })),
    ...clues.map((c) => ({ id: c.statement_id, label: `${c.statement_id} · ${labels[c.field]}` })),
    ...(notes.trim() ? [{ id: "메모", label: "수사수첩 메모" }] : []),
  ];
  const labelFor = (id: string) => nodes.find((n) => n.id === id)?.label ?? id;
  const addConnection = () => {
    if (!from || !to || from === to || !reason.trim()) return;
    const text = `${labelFor(from)} ↔ ${labelFor(to)}: ${reason.trim()}`;
    setConnections((all) => [...all, { from, to, reason: reason.trim() }]);
    onNotes(`${notes}${notes ? "\n" : ""}[연결 가설] ${text}`);
    setReason("");
  };
  const run = async () => {
    if (!session || busy) return;
    const controller = new AbortController(); abort.current = controller;
    setBusy(true); setError(""); setStopped(false); setReceived(false); setReview(null);
    try {
      const response = await fetch("/api/evidence-review", { method: "POST", signal: controller.signal,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ caseId, notes, selected }),
      });
      if (!response.ok) { const payload = await response.json(); throw new Error(payload.message ?? "AI 연결을 확인해 주세요."); }
      if (!response.body) throw new Error("AI 응답이 비어 있습니다.");
      const reader = response.body.getReader(); const decoder = new TextDecoder(); let buffer = ""; let completed = false;
      const event = (line: string) => {
        if (!line.trim()) return;
        const data = JSON.parse(line);
        if (data.type === "error") throw new Error(data.message);
        if (data.type === "progress") setReceived(true);
        if (data.type === "result") { setReview(data.review); completed = true; }
      };
      while (true) {
        const chunk = await reader.read(); if (chunk.done) break;
        buffer += decoder.decode(chunk.value, { stream: true });
        const lines = buffer.split("\n"); buffer = lines.pop() ?? ""; lines.forEach(event);
      }
      event(buffer);
      if (!completed) throw new Error("AI 근거 정리가 끝나기 전에 연결이 종료되었습니다.");
    } catch (e) {
      if (controller.signal.aborted) setStopped(true);
      else setError(e instanceof Error ? e.message : "AI 근거 정리를 완료하지 못했습니다.");
    } finally { setBusy(false); abort.current = null; }
  };
  return <section className="min-w-0 space-y-7" aria-label="증거 보드">
    <header className="flex flex-wrap items-end justify-between gap-2 border-b border-brass/40 pb-3">
      <div><p className="font-type text-xs text-brass">{file?.subtitle}</p><h1 className="mt-1 font-type text-2xl">증거 보드</h1></div>
      <span className="font-mono text-xs text-brass">발견 {clues.length} · 연결 {connections.length}</span>
    </header>
    <div className="space-y-5">
      {(file?.suspects ?? []).map((s) => {
        const mine = clues.filter((c) => c.suspect_id === s.id);
        return <div key={s.id} className="border-b border-sidebar-border pb-5">
          <Button variant="ghost" onClick={() => onPick(s.id)} className="mb-3 h-auto justify-start px-0 hover:bg-transparent hover:text-brass">
            <img src={s.img} alt={s.name} className="h-16 w-14 object-cover" /><span className="text-left"><span className="block font-type text-base">{s.name}</span><span className="text-xs text-brass">단서 {mine.length}/3</span></span><ArrowRight />
          </Button>
          <div className="ml-6 space-y-3 border-l-2 border-redpen/70 pl-5">
            {!mine.length && <p className="py-2 text-sm text-brass">발견한 단서 없음</p>}
            {mine.map((c) => <article key={c.statement_id} className="relative rounded-sm border border-border bg-paper p-3 text-ink before:absolute before:-left-5 before:top-6 before:w-5 before:border-t-2 before:border-redpen">
              <div className="mb-2 flex items-center justify-between gap-2"><span className="font-type text-xs text-redpen">{labels[c.field]} · {c.statement_id}</span><Checkbox aria-label={`${c.statement_id} AI 정리에 포함`} checked={selected.includes(c.statement_id)} onCheckedChange={(checked) => setSelected((ids) => checked ? [...ids, c.statement_id] : ids.filter((id) => id !== c.statement_id))} /></div>
              <p className="text-sm text-muted-foreground line-through">{c.struck}</p>
              <p className="mt-2 flex items-start gap-1 text-sm leading-6"><Check className="mt-1 h-4 w-4 shrink-0 text-redpen" />{c.truth}</p>
            </article>)}
          </div>
        </div>;
      })}
    </div>
    <section className="space-y-3" aria-label="연결 가설">
      <h2 className="flex items-center gap-2 font-type text-lg"><Link2 className="h-5 w-5 text-brass" />연결 가설</h2>
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
        <select aria-label="연결 시작" value={from} onChange={(e) => setFrom(e.target.value)} className="min-w-0 rounded-sm border border-input bg-paper p-2 text-sm text-ink"><option value="">자료 선택</option>{nodes.map((n) => <option key={n.id} value={n.id}>{n.label}</option>)}</select>
        <Link2 className="h-4 w-4 text-redpen" />
        <select aria-label="연결 대상" value={to} onChange={(e) => setTo(e.target.value)} className="min-w-0 rounded-sm border border-input bg-paper p-2 text-sm text-ink"><option value="">자료 선택</option>{nodes.map((n) => <option key={n.id} value={n.id}>{n.label}</option>)}</select>
      </div>
      <div className="flex gap-2"><Input aria-label="연결 근거" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="연결 근거" className="min-w-0 bg-paper text-ink" /><Button onClick={addConnection} disabled={!from || !to || from === to || !reason.trim()} size="icon" title="연결 추가" aria-label="연결 추가"><Plus /></Button></div>
      {connections.map((c, i) => <div key={i} className="border-l-2 border-redpen bg-sidebar/70 p-3 text-sm"><p className="text-brass">{labelFor(c.from)} ↔ {labelFor(c.to)}</p><p className="mt-1 break-words">{c.reason}</p></div>)}
    </section>
    <section className="space-y-3 border-t border-brass/40 pt-5" aria-label="AI 근거 정리">
      <h2 className="flex items-center gap-2 font-type text-lg"><GitFork className="h-5 w-5 text-brass" />AI 근거 정리</h2>
      <label htmlFor="board-notes" className="block text-xs text-brass">수사수첩 · 미검증 메모</label>
      <Textarea id="board-notes" value={notes} onChange={(e) => onNotes(e.target.value)} placeholder="밝혀낸 단서를 메모해두세요." className="min-h-28 bg-paper text-ink" />
      <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs text-brass">선택한 발견 단서 {selected.length}개</span>{busy ? <Button variant="secondary" onClick={() => abort.current?.abort()}><Square />중지</Button> : <Button onClick={run} disabled={!session || (!notes.trim() && !selected.length)}><GitFork />근거 정리</Button>}</div>
      {busy && <p role="status" className="flex items-center gap-2 text-sm text-brass"><Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />{received ? "근거의 연결을 검토 중…" : "수사 기록 확인 중…"}</p>}
      {error && <p role="alert" className="break-words border-l-2 border-redpen pl-3 text-sm">{error}</p>}
      {stopped && <p role="status" className="text-sm text-brass">근거 정리를 중지했습니다.</p>}
      {review && <div className="space-y-4 rounded-sm border border-border bg-paper p-4 text-ink" aria-label="AI 정리 결과">
        <ReviewGroup title="근거의 연결" entries={review.connections.map((c) => ({ refs: c.refs, text: c.explanation }))} />
        <ReviewGroup title="빠진 논점" entries={review.gaps.map((g) => ({ refs: g.refs, text: g.question }))} />
        <ReviewGroup title="검토 주의점" entries={review.cautions.map((text) => ({ refs: [], text }))} />
      </div>}
    </section>
  </section>;
}
function ReviewGroup({ title, entries }: { title: string; entries: { refs: string[]; text: string }[] }) {
  return <div><h3 className="font-type text-sm text-redpen">{title}</h3>{entries.length ? <ul className="mt-2 space-y-3">{entries.map((entry, i) => <li key={i} className="break-words text-sm leading-6">{entry.refs.length > 0 && <p className="font-mono text-xs text-muted-foreground">{entry.refs.join(" ↔ ")}</p>}{entry.text}</li>)}</ul> : <p className="mt-1 text-sm text-muted-foreground">정리할 항목 없음</p>}</div>;
}