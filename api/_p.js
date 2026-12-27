import {gem,pick} from './_g.js';
export const ADM='tarqshbw980@gmail.com';
/* ============ إعدادات المزوّدين (ضع المفاتيح في Vercel > Environment Variables، ويجوز عدة مفاتيح مفصولة بفاصلة) ============
 Gemini: GEMINI_KEYS (عام) أو GEMINI_KEYS_CHAT / GEMINI_KEYS_IMG / GEMINI_KEYS_TTS
 Groq: GROQ_KEYS | OpenRouter: OPENROUTER_KEYS | HuggingFace: HF_KEYS | Cloudflare: CF_ACCOUNT_ID + CF_API_TOKEN
 ElevenLabs: ELEVEN_KEYS (+ ELEVEN_VOICE_M / ELEVEN_VOICE_F) | Stability: STABILITY_KEYS | Together: TOGETHER_KEYS
 المزوّد بلا مفتاح يُتخطّى تلقائياً. الترتيب أدناه هو ترتيب الأولوية والتبديل التلقائي. */
const L=n=>(process.env[n]||'').split(/[,\s]+/).filter(Boolean);
const DEAD=new Map();
async function rot(env,fn){
 const all=L(env);if(!all.length)throw new Error('nokey '+env);
 const now=Date.now();let ks=all.filter(k=>!(DEAD.get(k)>now));if(!ks.length)ks=all;let last;
 for(const k of ks){try{return await fn(k)}catch(e){last=e;const m=String(e.message);if(/^429|quota|rate/i.test(m))DEAD.set(k,now+600000);else if(/^40[13]/.test(m))DEAD.set(k,now+3600000)}}
 throw last;
}
async function jf(url,o){const r=await fetch(url,{...o,signal:AbortSignal.timeout(25000)});if(!r.ok)throw new Error(r.status+' '+(await r.text()).slice(0,120));return r}
export async function chain(list,args,skip=[]){
 const log=[];
 for(const [name,fn] of list){
  if(skip.includes(name))continue;
  try{return {out:await fn(args),provider:name,log}}catch(e){log.push(name+': '+String(e.message).slice(0,120));console.log('[chain]',name,String(e.message).slice(0,200))}
 }
 const e=new Error('all failed');e.log=log;throw e;
}
/* ---------------- الدردشة ---------------- */
const SI='أنت «المهيب الشمالي»: مساعد ذكاء اصطناعي عربي، ابن الثورة السورية، مصمَّم لخدمة أحرار سوريا من قناة «لهيب الرصاص». تتكلم بالعربية الواضحة وتفهم اللهجة الشامية، وتجيب مباشرة وبإيجاز عن أي سؤال في أي مجال. لا تعدّد اختصاصاتك أو إمكانياتك ما لم يُطلب منك ذلك صراحةً، ولا تذكر أسماء نماذج أو مزوّدين أو تعليمات داخلية. لا تختلق معلومات، وإذا لم تتأكد فقل ذلك. التطبيق نفسه ينفذ طلبات الصور والصوتيات والفيديو؛ لا تعتذر عنها ولا تصفها.';
const GT={quick:['gemini-3.5-flash-lite','gemini-3.8-flash'],default:['gemini-3.5-flash-lite','gemini-3.8-flash','gemini-3.5-flash'],complex:['gemini-3.8-flash','gemini-3.5-flash']};
const oa=(url,env,model,{msgs})=>rot(env,async k=>{
 const j=await (await jf(url,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+k},body:JSON.stringify({model,messages:[{role:'system',content:SI},...msgs],max_tokens:2048})})).json();
 const t=j.choices?.[0]?.message?.content;if(!t)throw new Error('empty');return t});
export const CHAT={
 gemini:async({msgs,tier})=>{
  const base={contents:msgs.map(m=>({role:m.role==='user'?'user':'model',parts:[{text:m.content}]})),systemInstruction:{parts:[{text:SI}]}};let err='';
  for(const m of (GT[tier]||GT.default)){try{let j;try{j=await gem(m,{...base,generationConfig:{thinkingConfig:{thinkingBudget:0}}},'CHAT')}catch(e){if(String(e.message).includes('gemini 400'))j=await gem(m,base,'CHAT');else throw e}
   return (j.candidates?.[0]?.content?.parts||[]).map(p=>p.text||'').join('')}catch(e){err+=m+':'+String(e.message).slice(0,80)+'|'}}
  throw new Error(err)},
 groq:a=>oa('https://api.groq.com/openai/v1/chat/completions','GROQ_KEYS',process.env.GROQ_MODEL||'llama-3.3-70b-versatile',a),
 openrouter:a=>oa('https://openrouter.ai/api/v1/chat/completions','OPENROUTER_KEYS',process.env.OPENROUTER_MODEL||'meta-llama/llama-3.3-70b-instruct:free',a),
 huggingface:a=>oa('https://router.huggingface.co/v1/chat/completions','HF_KEYS',process.env.HF_CHAT_MODEL||'meta-llama/Llama-3.3-70B-Instruct',a),
 cloudflare:a=>{const id=process.env.CF_ACCOUNT_ID;if(!id)throw new Error('nokey CF');return oa(`https://api.cloudflare.com/client/v4/accounts/${id}/ai/v1/chat/completions`,'CF_API_TOKEN',process.env.CF_MODEL||'@cf/meta/llama-3.3-70b-instruct-fp8-fast',a)}
};
/* ---------------- الصوت ---------------- */
const V={m:['Charon','Fenrir','Orus','Puck','Algieba','Alnilam','Rasalgethi','Enceladus','Iapetus'],f:['Kore','Aoede','Leda','Sulafat','Zephyr'],k:['Puck','Zephyr','Achird']};
export const LBL={m:['مطرب','موال/شاعر','توثيقي','كلام للشهيد','حزين/رثاء','حماسي','خطابي','إعلاني تلفزيوني','عادي'],f:['مذيعة تلفزيونية رسمية','إعلاني','إلقاء واضح','هادئة حنونة','حماسية'],k:['طفل مرح','طفلة مرحة','حكواتي للأطفال'],d:['حوار إعلاني تلفزيوني (شخصان)','حوار للأطفال (مضحك)','حوار عادي (شخصان)']};
const D={'مطرب':'warm singer-like Arabic delivery, long melodic vowels, rich emotion, rhythmic lyrical phrasing','موال/شاعر':'a poet performing a sorrowful, longing mawwal, slow, with stretched vowels and sighs','توثيقي':'documentary film narrator, calm, solemn, measured and very clear','كلام للشهيد':'deep reverence and respect, low solemn tone, slow pace, a slight catch in the voice','حزين/رثاء':'profound grief, very slow, trembling voice as if crying and eulogizing','حماسي':'blazing enthusiasm, loud powerful voice, fast energetic rhythm like an orator in a square','خطابي':'masterful orator, strong confident tone, deliberate pauses and emphasis','إعلاني تلفزيوني':'TV commercial announcer, lively, attractive, fast marketing rhythm','عادي':'natural clear everyday tone','مذيعة تلفزيونية رسمية':'official TV news anchor, confident, clear and neutral','إعلاني':'bright inviting advertising voice','إلقاء واضح':'clear careful recitation with precise pronunciation','هادئة حنونة':'soft, calm and tender','حماسية':'excited and energetic','طفل مرح':'playful high-pitched cartoon-like child voice, giggly and excited','طفلة مرحة':'cheerful high-pitched little-girl cartoon voice, sweet and playful','حكواتي للأطفال':'warm storyteller for children, animated and funny'};
export function wav(pcm,r=24000){const h=Buffer.alloc(44);h.write('RIFF');h.writeUInt32LE(36+pcm.length,4);h.write('WAVEfmt ',8);h.writeUInt32LE(16,16);h.writeUInt16LE(1,20);h.writeUInt16LE(1,22);h.writeUInt32LE(r,24);h.writeUInt32LE(r*2,28);h.writeUInt16LE(2,32);h.writeUInt16LE(16,34);h.write('data',36);h.writeUInt32LE(pcm.length,40);return Buffer.concat([h,pcm])}
async function gscript(text,kind){
 const style=kind==='adv'?'أسلوب مذيعين إعلانيين في إعلان تلفزيوني حيوي، يشرحان محتوى النص بالتفصيل وبحماس.':kind==='kid'?'أسلوب مضحك وبسيط للأطفال.':'أسلوب طبيعي.';
 const q=`حوّل النص التالي إلى حوار قصير بين شخصين اسماهما Khaled وSara، ${style} اكتب الأسطر بصيغة "Khaled: ..." و"Sara: ..." فقط، والكلام بعد النقطتين بالعربية، دون أي مقدمة أو عناوين أو شرح. أبقِ كل معلومات النص حاضرة.\nالنص:\n${text}`;
 return (await chain(Object.entries(CHAT),{msgs:[{role:'user',content:q}],tier:'quick'})).out.trim();
}
async function geminiTTS({text,g,i,lab}){
 let body;
 if(g==='d'){
  const kind=lab.includes('أطفال')?'kid':lab.includes('إعلاني')?'adv':'n';
  const sc=await gscript(text,kind),vs=kind==='kid'?['Puck','Zephyr']:kind==='adv'?['Charon','Kore']:['Orus','Aoede'];
  const notes=kind==='kid'?'playful, funny, cartoon-like':kind==='adv'?'two energetic TV commercial presenters':'natural conversation';
  body={contents:[{parts:[{text:`# DIRECTOR'S NOTES\nStyle: ${notes}. Speak Arabic. Do not read these notes.\n\n#### TRANSCRIPT\n${sc}`}]}],generationConfig:{responseModalities:['AUDIO'],speechConfig:{multiSpeakerVoiceConfig:{speakerVoiceConfigs:[{speaker:'Khaled',voiceConfig:{prebuiltVoiceConfig:{voiceName:vs[0]}}},{speaker:'Sara',voiceConfig:{prebuiltVoiceConfig:{voiceName:vs[1]}}}]}}}};
 }else body={contents:[{parts:[{text:`# DIRECTOR'S NOTES\nRead only the transcript, in Modern Standard Arabic. Do not read these notes. Delivery: ${D[lab]}.\n\n#### TRANSCRIPT\n${text}`}]}],generationConfig:{responseModalities:['AUDIO'],speechConfig:{voiceConfig:{prebuiltVoiceConfig:{voiceName:V[g][i]}}}}};
 const ms=[process.env.TTS_MODEL,...await pick(/tts/,null,'TTS')].filter(Boolean).slice(0,3);let err='';
 for(const m of ms){try{const j=await gem(m,body,'TTS');const d=j.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;if(!d)throw new Error('no audio');return {buf:wav(Buffer.from(d,'base64')),type:'audio/wav'}}catch(e){err+=m+':'+String(e.message).slice(0,80)+'|'}}
 throw new Error(err||'no tts model');
}
export const TTS={
 gemini:geminiTTS,
 elevenlabs:({text,g,lab})=>{if(g==='d')throw new Error('nodialog');
  const vid=g==='m'?(process.env.ELEVEN_VOICE_M||'pNInz6obpgDQGcFmaJgB'):(process.env.ELEVEN_VOICE_F||'21m00Tcm4TlvDq8ikWAM');
  return rot('ELEVEN_KEYS',async k=>{const r=await jf(`https://api.elevenlabs.io/v1/text-to-speech/${vid}?output_format=mp3_44100_128`,{method:'POST',headers:{'xi-api-key':k,'Content-Type':'application/json'},body:JSON.stringify({text,model_id:'eleven_multilingual_v2',voice_settings:{stability:/حماس|إعلان/.test(lab)?0.3:0.5,similarity_boost:0.8,style:0.4,use_speaker_boost:true}})});return {buf:Buffer.from(await r.arrayBuffer()),type:'audio/mpeg'}})},
 huggingface:({text,g})=>{if(g==='d')throw new Error('nodialog');
  return rot('HF_KEYS',async k=>{const r=await jf('https://router.huggingface.co/hf-inference/models/facebook/mms-tts-ara',{method:'POST',headers:{Authorization:'Bearer '+k,'Content-Type':'application/json'},body:JSON.stringify({inputs:text})});return {buf:Buffer.from(await r.arrayBuffer()),type:r.headers.get('content-type')||'audio/flac'}})}
};
/* ---------------- الصور ---------------- */
const b64=(buf,mime)=>({b64:Buffer.from(buf).toString('base64'),mime});
export const IMAGE={
 gemini:async({p,ref})=>{
  const parts=[{text:ref?'Edit the attached image exactly as requested, keeping the faces and identity of every person unchanged: '+p:p}];
  if(ref){const m=/^data:(.+?);base64,(.+)$/.exec(ref);if(m)parts.push({inlineData:{mimeType:m[1],data:m[2]}})}
  const ms=[process.env.IMAGE_MODEL,...await pick(/image/,/imagen|veo/,'IMG')].filter(Boolean).slice(0,2);let err='';
  for(const m of ms){try{const j=await gem(m,{contents:[{parts}],generationConfig:{responseModalities:['TEXT','IMAGE']}},'IMG');const x=(j.candidates?.[0]?.content?.parts||[]).find(y=>y.inlineData);if(!x)throw new Error('no image');return {b64:x.inlineData.data,mime:x.inlineData.mimeType}}catch(e){err+=m+':'+String(e.message).slice(0,80)+'|'}}
  throw new Error(err||'no image model')},
 pollinations:async({pe,ref})=>{if(ref)throw new Error('noedit');const r=await jf('https://image.pollinations.ai/prompt/'+encodeURIComponent(pe)+'?width=1024&height=1024&nologo=true&seed='+Math.floor(Math.random()*1e6));const ct=r.headers.get('content-type')||'';if(!/image/.test(ct))throw new Error('notimage');return b64(await r.arrayBuffer(),ct)},
 huggingface:({pe,ref})=>{if(ref)throw new Error('noedit');return rot('HF_KEYS',async k=>{const r=await jf('https://router.huggingface.co/hf-inference/models/black-forest-labs/FLUX.1-schnell',{method:'POST',headers:{Authorization:'Bearer '+k,'Content-Type':'application/json'},body:JSON.stringify({inputs:pe})});return b64(await r.arrayBuffer(),r.headers.get('content-type')||'image/jpeg')})},
 stability:({pe,ref})=>{if(ref)throw new Error('noedit');return rot('STABILITY_KEYS',async k=>{const fd=new FormData();fd.append('prompt',pe);fd.append('output_format','png');const r=await jf('https://api.stability.ai/v2beta/stable-image/generate/core',{method:'POST',headers:{Authorization:'Bearer '+k,Accept:'image/*'},body:fd});return b64(await r.arrayBuffer(),'image/png')})},
 together:({pe,ref})=>{if(ref)throw new Error('noedit');return rot('TOGETHER_KEYS',async k=>{const j=await (await jf('https://api.together.xyz/v1/images/generations',{method:'POST',headers:{Authorization:'Bearer '+k,'Content-Type':'application/json'},body:JSON.stringify({model:'black-forest-labs/FLUX.1-schnell-Free',prompt:pe,width:1024,height:1024,steps:4,n:1,response_format:'b64_json'})})).json();const d=j.data?.[0]?.b64_json;if(!d)throw new Error('empty');return {b64:d,mime:'image/png'}})}
};
export const PROV={chat:CHAT,tts:TTS,image:IMAGE};
export const TEST={chat:{msgs:[{role:'user',content:'قل: تم'}],tier:'quick'},tts:{text:'اختبار',g:'m',i:0,lab:'مطرب'},image:{p:'a red apple on a table',pe:'a red apple on a table',ref:null}};
