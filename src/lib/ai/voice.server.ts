import { createClient } from "@supabase/supabase-js";
import { CASE_FILES } from "@/data/cases";
import { localize } from "../i18n";
import { translationsForDiscovered } from "../localization.server";

const MODEL = "google/gemini-3.1-flash-tts-preview";
const VOICES: Record<string, { voice: string; tone: string }> = {
  p: { voice: "Charon", tone: "40대 남성 팀장이 침착하지만 긴장을 숨기며" },
  l: { voice: "Kore", tone: "30대 여성 비서가 조심스럽고 단정하게" },
  m: { voice: "Puck", tone: "젊은 남성 직원이 초조하고 빠르게" },
  j: { voice: "Fenrir", tone: "50대 남성이 퉁명스럽고 낮게" },
  b: { voice: "Charon", tone: "36세 남성 바텐더가 낮고 절제된 목소리로" },
  h: { voice: "Kore", tone: "32세 여성 재즈 보컬이 또렷하고 차분하게" },
  d: { voice: "Fenrir", tone: "44세 남성 유통업자가 거칠고 단호하게" },
  w: { voice: "Puck", tone: "27세 남성 납품 기사가 긴장한 빠른 말투로" },
  a: { voice: "Kore", tone: "34세 여성 큐레이터가 차갑고 또박또박하게" },
  o: { voice: "Fenrir", tone: "52세 남성 관리인이 투박하고 낮게" },
  c: { voice: "Charon", tone: "48세 남성 공동대표가 여유로운 척 침착하게" },
  n: { voice: "Leda", tone: "28세 여성이 감정이 북받친 떨리는 목소리로" },
  g: { voice: "Algenib", tone: "68세 노인이 쉰 목소리로 느릿하게" },
  z: { voice: "Charon", tone: "44세 남성 영사기사가 무뚝뚝하고 절제된 말투로" },
  y: { voice: "Kore", tone: "29세 여성 감독이 빠르고 날카롭게" },
  k: { voice: "Fenrir", tone: "51세 남성 현장소장이 거칠고 위압적으로" },
  s: { voice: "Puck", tone: "42세 남성이 신경질적이고 빠르게" },
  u: { voice: "Leda", tone: "39세 여성이 조용하고 차갑게" },
  t: { voice: "Algenib", tone: "55세 남성 비서실장이 정중하고 건조하게" },
  x: { voice: "Charon", tone: "52세 남성 의사가 부드럽고 온화하지만 서늘하게" },
};

export async function handleVoice(request: Request) {
  const fail = (message: string, status: number) => Response.json({ message }, { status });
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  const aiKey = process.env["LOVABLE_API_KEY"];
  if (!url || !key || !aiKey) return fail("음성 설정을 확인해야 합니다.", 503);
  const token = request.headers.get("Authorization")?.replace(/^Bearer /, "");
  if (!token) return fail("로그인 후 이용해 주세요.", 401);
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: user, error } = await client.auth.getUser(token);
  if (error || !user.user) return fail("로그인 상태를 확인해 주세요.", 401);
  let body: { questionId?: unknown; resultCase?: unknown; caseId?: unknown; lang?: unknown } = {};
  try { body = await request.json(); } catch { return fail("질문을 확인해 주세요.", 400); }
  const lang = body.lang === "en" ? "en" : "ko";
  let suspectId = "";
  let spoken = "";
  if (typeof body.resultCase === "string") {
    // Result line is read back as the caller (RLS/RPC), never from secret tables.
    const authed = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${token}` } } });
    const { data: st } = await authed.rpc("get_case_state" as never, { p_case: body.resultCase } as never);
    const result = (st as { result?: { line?: string; suspect_id?: string } } | null)?.result;
    if (!result?.line || !result.suspect_id) return fail("결과를 찾을 수 없습니다.", 400);
    suspectId = result.suspect_id;
    spoken = lang === "en" ? translationsForDiscovered({ result })[result.line] ?? result.line : result.line;
  } else {
    const qid = String(body.questionId ?? "");
    const suspect = CASE_FILES.filter((file) => !body.caseId || file.id === body.caseId).flatMap((file) => file.suspects).find((s) => s.questions.some((q) => q.id === qid));
    const question = suspect?.questions.find((q) => q.id === qid);
    if (!suspect || !question) return fail("질문을 찾을 수 없습니다.", 400);
    suspectId = suspect.id;
    spoken = localize(question.a, lang).map((s) => s.text).join(" ");
  }
  const v = VOICES[suspectId] ?? { voice: "Charon", tone: "차분하게" };
  const text = lang === "en" ? `Speak the following English dialogue naturally as this suspect answering a detective, with a restrained tense delivery. Say only the dialogue: ${spoken}` : `${v.tone} 형사에게 말하듯 연기하세요: ${spoken}`;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: blocked, error: blockError } = await supabaseAdmin.from("ai_investigation_access_blocks").select("status,message").eq("model_id", MODEL).maybeSingle();
  if (blockError) return fail(lang === "en" ? "Unable to check voice service access." : "음성 이용 상태를 확인하지 못했습니다.", 503);
  if (blocked) return fail(blocked.message, blocked.status);
  const upstream = await fetch("https://ai.gateway.lovable.dev/v1/audio/speech", {
    method: "POST",
    headers: { Authorization: `Bearer ${aiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      contents: [{ role: "user", parts: [{ text }] }],
      generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: v.voice } } } },
      stream_format: "audio",
    }),
  });
  if (!upstream.ok) {
    let message = "목소리를 불러오지 못했습니다.";
    try { const j = await upstream.json(); message = j?.message ?? j?.error?.message ?? message; } catch { /* ignore */ }
    if (upstream.status === 402 || upstream.status === 403) {
      await supabaseAdmin.from("ai_investigation_access_blocks").upsert({ model_id: MODEL, status: upstream.status, message });
    }
    return fail(message, upstream.status);
  }
  return new Response(upstream.body, { headers: { "Content-Type": upstream.headers.get("Content-Type") ?? "audio/wav", "Cache-Control": "private, max-age=3600" } });
}
