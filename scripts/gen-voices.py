import json, os, re, subprocess, requests, time
from concurrent.futures import ThreadPoolExecutor
src = open("/dev-server/src/lib/ai/voice.server.ts").read()
V = {m[0]: (m[1], m[2]) for m in re.findall(r'(\w): \{ voice: "(\w+)", tone: "([^"]+)" \}', src)}
items = json.load(open("/tmp/voices.json"))
key = os.environ["LOVABLE_API_KEY"]
def run(it):
    out = f"/dev-server/public/voice/{it['c']}/{it['q']}.mp3"
    if os.path.exists(out): return "skip"
    os.makedirs(os.path.dirname(out), exist_ok=True)
    voice, tone = V.get(it["s"], ("Charon", "차분하게"))
    body = {"model": "google/gemini-3.1-flash-tts-preview",
      "contents": [{"role": "user", "parts": [{"text": f"{tone} 형사에게 말하듯 연기하세요: {it['t']}"}]}],
      "generationConfig": {"responseModalities": ["AUDIO"], "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": voice}}}},
      "stream_format": "audio"}
    for a in range(4):
        r = requests.post("https://ai.gateway.lovable.dev/v1/audio/speech", json=body, headers={"Authorization": f"Bearer {key}"}, timeout=120)
        if r.ok: break
        if r.status_code not in (429,500,502,503,504): return f"ERR {r.status_code} {r.text[:200]}"
        time.sleep(5*(a+1))
    else: return f"ERR {r.status_code}"
    tmp = f"/tmp/vgen/{it['c']}_{it['q']}.wav"; open(tmp,"wb").write(r.content)
    subprocess.run(["ffmpeg","-y","-loglevel","error","-i",tmp,"-ac","1","-b:a","48k",out], check=True)
    return "ok"
with ThreadPoolExecutor(6) as ex:
    res = list(ex.map(run, items))
from collections import Counter; print(Counter(r[:3] for r in res)); print([r for r in res if r.startswith("ERR")][:3])
