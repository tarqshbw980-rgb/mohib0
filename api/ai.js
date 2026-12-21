const ks = () => (process.env.GEMINI_KEYS || process.env.GEMINI_API_KEY || '').split(',').map(s => s.trim()).filter(Boolean);
const B = 'https://generativelanguage.googleapis.com/v1beta/';
let C = null;

async function models() {
  if (C) return C;
  const k = ks()[0];
  if (!k) throw new Error('مفتاح GEMINI_KEYS غير مضبوط في Vercel');
  const r = await fetch(B + 'models?pageSize=200', { headers: { 'x-goog-api-key': k } });
  const j = await r.json();
  if (!r.ok) throw new Error('models ' + r.status + ' ' + JSON.stringify(j).slice(0, 150));
  C = (j.models || []).map(m => m.name.replace('models/', ''));
  return C;
}

async function pick(re, bad) {
  const all = await models();
  return all.filter(n => re.test(n) && !(bad && bad.test(n))).sort().reverse();
}

async function gem(m, body) {
  let last = '';
  for (const k of ks()) {
    const r = await fetch(B + 'models/' + m + ':generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': k },
      body: JSON.stringify(body)
    });
    if (r.ok) return r.json();
    last = r.status + ' ' + (await r.text()).slice(0, 150);
    if (![429, 403, 500, 503].includes(r.status)) break;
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

const txt = j => ((j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || []).map(p => p.text || '').join('').trim();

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

async function chat(b, res) {
  const q = b.tier !== 'complex';
  const first = q ? await pick(/flash-lite/, bad) : await pick(/pro/, bad);
  const ms = [process.env.CHAT_MODEL, ...first, ...(await pick(/flash/, bad))].filter(Boolean);
  const contents = (b.messages || []).map(m => ({
    role: m.role === 'user' ? 'user' : 'model',
    parts: [{ text: String(m.content) }]
  }));
  if (contents.length) contents[contents.length - 1].parts.push(...im(b.imgs));
  const gc = { maxOutputTokens: 2048 };
  if (q) gc.thinkingConfig = { thinkingBudget: 0 };
  const text = await run(ms, { contents, generationConfig: gc }, j => {
    const t = txt(j);
    if (!t) throw new Error('empty');
    return t;
  });
  return res.json({ text });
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
    p = txt(await gem(tm, { contents: [{ parts: [{ text: ask }] }] })) || raw;
  } catch (e) {
    p = raw;
  }
  const ms = [process.env.IMAGE_MODEL, ...(await pick(/image/, /imagen|veo/))].filter(Boolean);
  const img = await run(ms, {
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
    body = {
      contents: [{ parts: [{ text: 'Say ' + ST[L[g][i]] + ':\n' + t }] }],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: V[g][i] } } }
      }
    };
  }
  const ms = [process.env.TTS_MODEL, ...(await pick(/tts/))].filter(Boolean);
  const buf = await run(ms, body, j => {
    const d = j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts && j.candidates[0].content.parts[0] && j.candidates[0].content.parts[0].inlineData && j.candidates[0].content.parts[0].inlineData.data;
    if (!d) throw new Error('no audio');
    return wav(Buffer.from(d, 'base64'));
  });
  res.setHeader('Content-Type', 'audio/wav');
  return res.send(buf);
}

export default async function handler(req, res) {
  try {
    const k = req.query && req.query.k;
    const b = req.body || {};
    if (k === 'chat') return await chat(b, res);
    if (k === 'image') return await image(b, res);
    if (k === 'tts') return await tts(b, res);
    return res.status(400).json({ error: 'bad request' });
  } catch (e) {
    return res.status(500).json({ error: String(e.message) });
  }
}
