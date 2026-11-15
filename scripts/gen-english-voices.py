"""Generate immutable English recordings from the public translation catalog.
Run with LOVABLE_API_KEY configured after editing English answer text.
Audio is staged under /tmp and externalized through lovable-assets.
"""
import hashlib, json, os, pathlib, random, re, subprocess, time
import requests

ROOT = pathlib.Path(__file__).resolve().parents[1]
MODEL = 'google/gemini-3.1-flash-tts-preview'
BASE = 'https://ai.gateway.lovable.dev/v1/audio/speech'
STAGING = pathlib.Path('/tmp/english-voices')
STAGING.mkdir(exist_ok=True)
BLOCK = ROOT / '.lovable/english-voice-block.json'
VOICES = dict(re.findall(r'(\w): \{ voice: "(\w+)"', (ROOT/'src/lib/ai/voice.server.ts').read_text()))
subprocess.run(['bun', 'scripts/voice-items.ts'], cwd=ROOT, check=True)
ITEMS = json.loads((ROOT/'src/data/voice-items.json').read_text())
ITEMS = ITEMS[int(os.environ.get('VOICE_START', '0')):int(os.environ.get('VOICE_END', str(len(ITEMS))))]
CATALOG = pathlib.Path(os.environ.get('VOICE_TRANSLATIONS', str(ROOT/'src/data/english.json')))
KEY = os.environ['LOVABLE_API_KEY']
DEST = ROOT/'src/assets/voices/en'
DEST.mkdir(parents=True, exist_ok=True)

for item in ITEMS:
    if BLOCK.exists(): raise SystemExit('English voice work paused: access must be restored before a fresh run.')
    while True:
        translations = json.loads(CATALOG.read_text()) if CATALOG.exists() else {}
        if all(t in translations for t in item['texts']): break
        if pathlib.Path('/tmp/localization/gateway-block.json').exists(): raise SystemExit('Translation generation paused.')
        time.sleep(5)
    spoken = ' '.join(translations[t] for t in item['texts'])
    digest = hashlib.sha256(spoken.encode()).hexdigest()[:12]
    name = f"{item['c']}-{item['q']}-{digest}.mp3"
    pointer = DEST/(name+'.asset.json')
    if pointer.exists(): continue
    body = {'model': MODEL, 'contents': [{'role': 'user', 'parts': [{'text': f'Speak only the following English dialogue, naturally as a suspect answering a detective. Keep a restrained, tense noir delivery; do not read these instructions: {spoken}'}]}], 'generationConfig': {'responseModalities': ['AUDIO'], 'speechConfig': {'voiceConfig': {'prebuiltVoiceConfig': {'voiceName': VOICES.get(item['s'],'Charon')}}}}, 'stream_format':'audio'}
    for attempt in range(4):
        response = requests.post(BASE, headers={'Authorization':f'Bearer {KEY}'}, json=body)
        if response.ok and response.headers.get('Content-Type','').startswith('audio/') and response.content: break
        try:
            payload=response.json(); message=payload.get('message') or payload.get('error',{}).get('message') or 'Audio unavailable'
        except Exception: message='Audio unavailable or refused'
        if (response.status_code==429 or response.status_code>=500) and attempt<3:
            retry=response.headers.get('Retry-After')
            time.sleep(float(retry) if retry and retry.isdigit() else 8*2**attempt+random.random()*3)
            continue
        if response.status_code in (402,403) or response.ok:
            BLOCK.write_text(json.dumps({'status':response.status_code,'message':message}))
        raise SystemExit(f'English voice generation stopped: {response.status_code}: {message}')
    wav=STAGING/(name+'.wav'); mp3=STAGING/name
    wav.write_bytes(response.content)
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',str(wav),'-ac','1','-b:a','48k',str(mp3)],check=True)
    with pointer.open('w') as output:
        subprocess.run(['lovable-assets','create','--file',str(mp3),'--filename',name],stdout=output,check=True)
    wav.unlink(); mp3.unlink()
    print(f"Recorded {item['c']}/{item['q']}",flush=True)
# A static map references only recorded answers, never secret endings.
entries = {}
for pointer in DEST.glob('*.asset.json'):
    match=re.match(r'(case\d+)-(.+)-[a-f0-9]{12}\.mp3',pointer.name)
    if match and pointer.stat().st_size: entries[f'{match[1]}/{match[2]}']=json.loads(pointer.read_text())['url']
(ROOT/'src/data/english-voice-urls.json').write_text(json.dumps(entries,indent=2))
print(f'English voice catalog: {len(entries)} recordings',flush=True)
