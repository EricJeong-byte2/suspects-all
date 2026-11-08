import { createClient } from "@supabase/supabase-js";
import { CASE1 } from "@/data/case1";

const MODEL = "google/gemini-3.1-flash-tts-preview";
const VOICES: Record<string, { voice: string; tone: string }> = {
  p: { voice: "Charon", tone: "40대 남성 팀장이 침착하지만 긴장을 숨기며" },
  l: { voice: "Kore", tone: "30대 여성 비서가 조심스럽고 단정하게" },
  m: { voice: "Puck", tone: "젊은 남성 직원이 초조하고 빠르게" },
  j: { voice: "Fenrir", tone: "50대 남성이 퉁명스럽고 낮게" },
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
  let qid = "";
  try { qid = String((await request.json()).questionId ?? ""); } catch { return fail("질문을 확인해 주세요.", 400); }
  const suspect = CASE1.suspects.find((s) => s.questions.some((q) => q.id === qid));
  const question = suspect?.questions.find((q) => q.id === qid);
  if (!suspect || !question) return fail("질문을 찾을 수 없습니다.", 400);
  const v = VOICES[suspect.id] ?? { voice: "Charon", tone: "차분하게" };
  const text = `${v.tone} 형사의 심문에 대답하듯 말하세요: ${question.a.map((s) => s.text).join(" ")}`;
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
    return fail(message, upstream.status);
  }
  return new Response(upstream.body, { headers: { "Content-Type": upstream.headers.get("Content-Type") ?? "audio/wav", "Cache-Control": "private, max-age=3600" } });
}
