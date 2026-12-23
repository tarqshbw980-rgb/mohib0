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
const im = a => (a || []).slice(0, 3).map(i => ({ inlineData: { mimeType: i.
