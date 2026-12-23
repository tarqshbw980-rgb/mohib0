const ks = () => (process.env.GEMINI_KEYS || process.env.GEMINI_API_KEY || '').split(',').map(s => s.trim()).filter(Boolean);
const B = 'https://generativelanguage.googleapis.com/v1beta/';
let C = null;
let CT = 0;
let KI = 0;

function keyOrder() {
  const a = ks();
  if (!a.length) return a;
  const s = KI % a.length;
  return a.slice(s).concat(a.slice(0, s));
}

async function models(force) {
  if (C && !force && Date.now() - CT < 6 * 3600 * 1000) return C;
  const k = ks()[0];
  if (!k) throw new Error('مفتاح GEMINI_KEYS غير مضبوط في Vercel');
  const r = await fetch(B + 'models?pageSize=200', { headers: { 'x-goog-api-key': k }, signal: AbortSignal.timeout(15000) });
  const j = await r.json();
  if (!r.ok) throw new Error('models ' + r.status + ' ' + JSON.stringify(j).slice(0, 150));
  C = (j.models || []).map(m => m.name.replace('models/', ''));
  CT = Date.now();
  return C;
}

async function pick(re, bad, force) {
  const all = await models(force);
  return all.filter(n => re.test(n) && !(bad && bad.test(n))).sort().reverse();
}

async function gem(m, body, ms) {
  let last = '';
  for (const k of keyOrder()) {
    let r;
    try {
      r = await fetch(B + 'models/' + m + ':generateContent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': k },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(ms || 40000)
      });
    } catch (e) {
      last = 'net ' + String(e.message).slice(0, 80);
      continue;
    }
    if (r.ok) return r.json();
    last = r.status + ' ' + (await r.text()).slice(0, 150);
    if ([429, 403, 500, 503].includes(r.status)) {
      KI++;
      continue;
    }
    break;
  }
  throw new Error(last || 'no key');
}

async function run(ms, body, get) {
  let err = '';
  for (const m of ms) {
    try {
      return get(await gem(m, body));
    } catch (e) {
      err += m + ': ' + String(e.message).slice(0, 90) + ' | ';
    }
  }
  throw new Error(err || 'no model');
}

// علاج تلقائي: إذا فشلت كل النماذج لأن الأسماء تغيّرت، نحدّث القائمة ونعيد المحاولة مرة
async function runAuto(getMs, body, get) {
  try {
    return await run(await getMs(false), body, get);
  } catch (e) {
    if (/404|not found|no model/i.test(String(e.message))) {
      C = null;
      return await run(await getMs(true), body, get);
    }
    throw e;
  }
}

const rawText = j => ((j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || []).map(p => p.text || '').join('');
const txt = j => rawText(j).trim();

const V = {
  m: ['Charon', 'Fenrir', 'Orus', 'Puck', 'Algieba', 'Alnilam', 'Rasalgethi', 'Enceladus', 'Iapetus'],
  f: ['Kore', 'Aoede', 'Leda']
};
const L = {
  m: ['مطرب', 'موال/شاعر', 'توثيقي', 'كلام للشهيد', 'حزين/رثاء', 'حماسي', 'خطابي', 'إعلاني تلفزيوني', 'عادي'],
  f: ['مذيعة تلفزيونية رسمية', 'إعلاني', 'إلقاء واضح']
};
const ST = {
  'مطرب': 'in the voice of an authentic Arab singer: warm, melodic, long drawn-out vowels, full of emotion',
  'موال/شاعر': 'as a poet reciting a sorrowful mawwal slowly, with longing and sighs',
  'توثيقي': 'as a calm, steady, clear documentary narrator',
  'كلام للشهيد': 'with deep reverence, a low solemn slow tone and a slight catch in the voice',
  'حزين/رثاء': 'with deep sorrow, very slowly, the voice trembling as if mourning',
  'حماسي': 'with blazing enthusiasm, loud, strong and fast like an orator in a square',
  'خطابي': 'as a powerful, confident orator with pauses and emphasis',
  'إعلاني تلفزيوني': 'as a TV commercial announcer: lively, attractive, fast marketing rhythm',
  'عادي': 'in a natural, clear voice',
  'مذيعة تلفزيونية رسمية': 'as a formal TV news anchor: confident, clear and neutral',
  'إعلاني': 'as an advertising announcer: bright and attractive',
  'إلقاء واضح': 'with clear, measured, well-articulated delivery'
};
const ALLV = V.m.concat(V.f);

function wav(pcm, r = 24000) {
  const h = Buffer.alloc(44);
  h.write('RIFF');
  h.writeUInt32LE(36 + pcm.length, 4);
  h.write('WAVEfmt ', 8);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22);
  h.writeUInt32LE(r, 24);
  h.writeUInt32LE(r * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write('data', 36);
  h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

const bad = /tts|image|live|audio|embed|vision|learnlm|gemma|robotics|computer|exp/;
const im = a => (a || []).slice(0, 3).map(i => ({ inlineData: { mimeType: i.m, data: i.d } }));

// حماية بسيطة: حد للطلبات من كل جهاز
const RL = new Map();
function limited(req) {
  const h = (req.headers && req.headers['x-forwarded-for']) || '';
  const ip = String(h).split(',')[0].trim() || 'x';
  const now = Date.now();
  const e = RL.get(ip);
  if (!e || now > e.t) {
    if (RL.size > 2000) RL.clear();
    RL.set(ip, { t: now + 60000, n: 1 });
    return false;
  }
  e.n++;
  return e.n > 90;
}

async function chatModels(b, force) {
  const q = b.tier !== 'complex';
  const first = q ? await pick(/flash-lite/, bad, force) : await pick(/pro/, bad, force);
  return [process.env.CHAT_MODEL, ...first, ...(await pick(/flash/, bad, force))].filter(Boolean);
}

function chatBody(b) {
  const q = b.tier !== 'complex';
  const contents = (b.messages || []).slice(-30).map(m => ({
    role: m.role === 'user' ? 'user' : 'model',
    parts: [{ text: String(m.content).slice(0, 20000) }]
  }));
  if (contents.length) contents[contents.length - 1].parts.push(...im(b.imgs));
  const gc = { maxOutputTokens: 2048 };
  if (q) gc.thinkingConfig = { thinkingBudget: 0 };
  return { contents, generationConfig: gc };
}

async function chat(b, res) {
  const text = await runAuto(f => chatModels(b, f), chatBody(b), j => {
    const t = txt(j);
    if (!t) throw new Error('empty');
    return t;
  });
  return res.json({ text });
}

// بث فوري: يرسل الكلمات أولاً بأول فيظهر الرد بسرعة
async function openStream(ms, body) {
  let err = '';
  outer: for (const m of ms) {
    for (const k of keyOrder()) {
      try {
        const x = await fetch(B + 'models/' + m + ':streamGenerateContent?alt=sse', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': k },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(45000)
        });
        if (x.ok) return x;
        err += m + ': ' + x.status + ' | ';
        if ([429, 403, 500, 503].includes(x.status)) {
          KI++;
          continue;
        }
        continue outer;
      } catch (e) {
        err += m + ': ' + String(e.message).slice(0, 60) + ' | ';
      }
    }
  }
  throw new Error(err || 'no model');
}

async function chatStream(b, res) {
  const body = chatBody(b);
  let r;
  try {
    r = await openStream(await chatModels(b, false), body);
  } catch (e) {
    if (!/404|not found|no model/i.test(String(e.message))) throw e;
    C = null;
    r = await openStream(await chatModels(b, true), body);
  }
  const reader = r.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  let started = false;
  const feed = line => {
    line = line.trim();
    if (!line.startsWith('data:')) return;
    const p = line.slice(5).trim();
    if (!p || p === '[DONE]') return;
    let j;
    try {
      j = JSON.parse(p);
    } catch (e) {
      return;
    }
    const t = rawText(j);
    if (!t) return;
    if (!started) {
      started = true;
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('X-Accel-Buffering', 'no');
    }
    res.write(t);
  };
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      feed(buf.slice(0, i));
      buf = buf.slice(i + 1);
    }
  }
  feed(buf);
  if (!started) throw new Error('empty');
  return res.end();
}

const ROUTER = `You are the hidden command router of an Arabic AI app. Read the user's message and reply with ONE JSON object only (no markdown).
Fields:
- "action": "audio" if the user asks to create / produce / record / narrate / read aloud / sing / recite something as sound (Arabic cues: صوت، صوتية، صوتي، مقطع صوتي، سجل، اقرأ، انطق، غني، موال، رثاء، قصيدة بصوت، تعليق صوتي، إعلان صوتي، حوار صوتي). "image" if the user asks to design / draw / generate / edit an image, logo, poster, banner, cover or card (صمم، ارسم، صورة، لوغو، شعار، بوستر، غلاف، بطاقة). Otherwise "chat". A normal question or conversation is always "chat".
- For "audio":
  "spoken": ONLY the words that must be voiced. Copy the user's own text verbatim when they provided it. Remove every command, instruction, style note, duration note and any mention of who should speak. Never add greetings, introductions, titles or "I am ...". If the user gave only a topic and no text, write a fitting Arabic text yourself that matches the requested length (about 130 spoken Arabic words per minute) and the requested tone, and set "written": true.
  "style": a short English delivery direction inferred from the request and context (for example: "slowly, with deep sorrow, the voice trembling, as in a eulogy for a martyr", "like a warm Arab singer performing a mawwal", "like an excited young man", "like an old wise man", "like a gentle girl").
  "gender": "m" or "f".
  "voice": pick one name. Male: Charon (deep, solemn), Fenrir (excitable), Orus (firm), Puck (upbeat, young), Algieba (smooth), Alnilam (firm), Rasalgethi (informative), Enceladus (breathy, soft), Iapetus (clear). Female: Kore (firm), Aoede (breezy), Leda (youthful).
  "dialog": true only if the user asked for a conversation between two people; then "spoken" must be a script where every line starts with "Host:" or "Guest:" and contains nothing else.
- For "image": "image_prompt": the image request with the command words removed, in the user's language, keeping every detail.
Output JSON only.`;

async function route(b, res) {
  const text = String(b.text || '').slice(0, 4000);
  const getMs = async f => [process.env.ROUTE_MODEL, ...(await pick(/flash-lite/, bad, f)), ...(await pick(/flash/, bad, f))].filter(Boolean);
  const out = await runAuto(getMs, {
    contents: [{ parts: [{ text: ROUTER + '\n\nUSER MESSAGE:\n' + text }] }],
    generationConfig: { responseMimeType: 'application/json', maxOutputTokens: 4000, thinkingConfig: { thinkingBudget: 0 } }
  }, j => JSON.parse(txt(j).replace(/```json|```/g, '').trim()));
  const act = ['audio', 'image', 'chat'].includes(out.action) ? out.action : 'chat';
  return res.json({
    action: act,
    spoken: String(out.spoken || '').slice(0, 8000),
    style: String(out.style || '').slice(0, 300),
    gender: out.gender === 'f' ? 'f' : 'm',
    voice: ALLV.includes(out.voice) ? out.voice : '',
    dialog: out.dialog === true,
    written: out.written === true,
    image_prompt: String(out.image_prompt || text).slice(0, 1500)
  });
}

async function image(b, res) {
  const raw = String(b.prompt || '').slice(0, 1500);
  const n = (b.imgs || []).length;
  let p = raw;
  try {
    const tm = (await pick(/flash-lite|flash/, bad))[0];
    const ask = 'Rewrite this Arabic image request as ONE detailed professional image-generation prompt in English. Keep every detail. Unless the user asks for old, vintage or historical style, make it modern, contemporary, year 2027, ultra realistic, sharp, professional quality. '
      + (n ? "A reference photo is attached: keep the person's face and identity exactly, change only what is asked. " : '')
      + 'Output the prompt only.\n\nRequest: ' + raw;
    p = txt(await gem(tm, { contents: [{ parts: [{ text: ask }] }] }, 20000)) || raw;
  } catch (e) {
    p = raw;
  }
  const getMs = async f => [process.env.IMAGE_MODEL, ...(await pick(/image/, /imagen|veo/, f))].filter(Boolean);
  const img = await runAuto(getMs, {
    contents: [{ parts: [{ text: p }, ...im(b.imgs)] }],
    generationConfig: { responseModalities: ['TEXT', 'IMAGE'] }
  }, j => {
    const parts = (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
    const x = parts.find(y => y.inlineData);
    if (!x) throw new Error('no image');
    return 'data:' + x.inlineData.mimeType + ';base64,' + x.inlineData.data;
  });
  return res.json({ image: img });
}

async function tts(b, res) {
  const g = b.gender === 'f' ? 'f' : 'm';
  const t = String(b.text || '').slice(0, 2500);
  let body;
  if (b.dialog) {
    body = {
      contents: [{ parts: [{ text: 'Read this Arabic conversation as an exciting advertisement. Host has a deep, rough, older male voice. Guest has a young, energetic voice.\n' + t }] }],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          multiSpeakerVoiceConfig: {
            speakerVoiceConfigs: [
              { speaker: 'Host', voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Charon' } } },
              { speaker: 'Guest', voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Puck' } } }
            ]
          }
        }
      }
    };
  } else {
    const i = Math.max(0, L[g].indexOf(b.voice));
    const name = ALLV.includes(b.voiceName) ? b.voiceName : V[g][i];
    const style = b.style ? String(b.style).slice(0, 300) : ST[L[g][i]];
    body = {
      contents: [{ parts: [{ text: 'Say ' + style + ':\n' + t }] }],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: name } } }
      }
    };
  }
  const getMs = async f => [process.env.TTS_MODEL, ...(await pick(/tts/, null, f))].filter(Boolean);
  const buf = await runAuto(getMs, body, j => {
    const d = j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts && j.candidates[0].content.parts[0] && j.candidates[0].content.parts[0].inlineData && j.candidates[0].content.parts[0].inlineData.data;
    if (!d) throw new Error('no audio');
    return wav(Buffer.from(d, 'base64'));
  });
  res.setHeader('Content-Type', 'audio/wav');
  return res.send(buf);
}

async function health(res) {
  const all = await models(true);
  return res.json({ ok: true, keys: ks().length, models: all.length });
}

export default async function handler(req, res) {
  try {
    const k = req.query && req.query.k;
    const b = req.body || {};
    if (limited(req)) return res.status(429).json({ error: 'طلبات كثيرة، حاول بعد قليل' });
    if (k === 'chat') return await chat(b, res);
    if (k === 'chatstream') return await chatStream(b, res);
    if (k === 'route') return await route(b, res);
    if (k === 'image') return await image(b, res);
    if (k === 'tts') return await tts(b, res);
    if (k === 'health') return await health(res);
    return res.status(400).json({ error: 'bad request' });
  } catch (e) {
    if (res.headersSent) {
      try { res.end(); } catch (x) { /* ignore */ }
      return;
    }
    return res.status(500).json({ error: String(e.message).slice(0, 300) });
  }
}