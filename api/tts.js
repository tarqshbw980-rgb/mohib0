import {gem,pick,need} from './_g.js';
export const config={maxDuration:60};
const V={m:['Charon','Fenrir','Orus','Puck','Algieba','Alnilam','Rasalgethi','Enceladus','Iapetus'],f:['Kore','Aoede','Leda','Sulafat','Zephyr'],k:['Puck','Zephyr','Achird']};
const L={m:['مطرب','موال/شاعر','توثيقي','كلام للشهيد','حزين/رثاء','حماسي','خطابي','إعلاني تلفزيوني','عادي'],f:['مذيعة تلفزيونية رسمية','إعلاني','إلقاء واضح','هادئة حنونة','حماسية'],k:['طفل مرح','طفلة مرحة','حكواتي للأطفال'],d:['حوار إعلاني تلفزيوني (شخصان)','حوار للأطفال (مضحك)','حوار عادي (شخصان)']};
const D={'مطرب':'warm singer-like Arabic delivery, long melodic vowels, rich emotion, rhythmic lyrical phrasing','موال/شاعر':'a poet performing a sorrowful, longing mawwal, slow, with stretched vowels and sighs','توثيقي':'documentary film narrator, calm, solemn, measured and very clear','كلام للشهيد':'deep reverence and respect, low solemn tone, slow pace, a slight catch in the voice','حزين/رثاء':'profound grief, very slow, trembling voice as if crying and eulogizing','حماسي':'blazing enthusiasm, loud powerful voice, fast energetic rhythm like an orator in a square','خطابي':'masterful orator, strong confident tone, deliberate pauses and emphasis','إعلاني تلفزيوني':'TV commercial announcer, lively, attractive, fast marketing rhythm','عادي':'natural clear everyday tone','مذيعة تلفزيونية رسمية':'official TV news anchor, confident, clear and neutral','إعلاني':'bright inviting advertising voice','إلقاء واضح':'clear careful recitation with precise pronunciation','هادئة حنونة':'soft, calm and tender','حماسية':'excited and energetic','طفل مرح':'playful high-pitched cartoon-like child voice, giggly and excited','طفلة مرحة':'cheerful high-pitched little-girl cartoon voice, sweet and playful','حكواتي للأطفال':'warm storyteller for children, animated and funny'};
function wav(pcm,r=24000){const h=Buffer.alloc(44);h.write('RIFF');h.writeUInt32LE(36+pcm.length,4);h.write('WAVEfmt ',8);h.writeUInt32LE(16,16);h.writeUInt16LE(1,20);h.writeUInt16LE(1,22);h.writeUInt32LE(r,24);h.writeUInt32LE(r*2,28);h.writeUInt16LE(2,32);h.writeUInt16LE(16,34);h.write('data',36);h.writeUInt32LE(pcm.length,40);return Buffer.concat([h,pcm])}
const CM=['gemini-3.5-flash-lite','gemini-3.8-flash','gemini-3.5-flash'];
async function script(text,kind){
 const style=kind==='adv'?'أسلوب مذيعين إعلانيين في إعلان تلفزيوني حيوي، يشرحان محتوى النص بالتفصيل وبحماس.':kind==='kid'?'أسلوب مضحك وبسيط للأطفال.':'أسلوب طبيعي.';
 const q=`حوّل النص التالي إلى حوار قصير بين شخصين اسماهما Khaled وSara، ${style} اكتب الأسطر بصيغة "Khaled: ..." و"Sara: ..." فقط، والكلام بعد النقطتين بالعربية، دون أي مقدمة أو عناوين أو شرح. أبقِ كل معلومات النص حاضرة.\nالنص:\n${text}`;
 for(const m of CM){try{const j=await gem(m,{contents:[{parts:[{text:q}]}]},'CHAT');const t=(j.candidates?.[0]?.content?.parts||[]).map(p=>p.text||'').join('').trim();if(t)return t}catch(e){}}
 throw new Error('script');
}
export default async function handler(req,res){
 if(!await need(req,res))return;
 try{
  const {text='',gender='m',voice=''}=req.body||{};
  const g=L[gender]?gender:'m',i=Math.max(0,L[g].indexOf(voice)),lab=L[g][i];
  let body;
  if(g==='d'){
   const kind=lab.includes('أطفال')?'kid':lab.includes('إعلاني')?'adv':'n';
   const sc=await script(String(text).slice(0,3000),kind);
   const vs=kind==='kid'?['Puck','Zephyr']:kind==='adv'?['Charon','Kore']:['Orus','Aoede'];
   const notes=kind==='kid'?'playful, funny, cartoon-like':kind==='adv'?'two energetic TV commercial presenters':'natural conversation';
   body={contents:[{parts:[{text:`# DIRECTOR'S NOTES\nStyle: ${notes}. Speak Arabic. Do not read these notes.\n\n#### TRANSCRIPT\n${sc}`}]}],generationConfig:{responseModalities:['AUDIO'],speechConfig:{multiSpeakerVoiceConfig:{speakerVoiceConfigs:[{speaker:'Khaled',voiceConfig:{prebuiltVoiceConfig:{voiceName:vs[0]}}},{speaker:'Sara',voiceConfig:{prebuiltVoiceConfig:{voiceName:vs[1]}}}]}}}};
  }else{
   body={contents:[{parts:[{text:`# DIRECTOR'S NOTES\nRead only the transcript, in Modern Standard Arabic. Do not read these notes. Delivery: ${D[lab]}.\n\n#### TRANSCRIPT\n${String(text).slice(0,2500)}`}]}],generationConfig:{responseModalities:['AUDIO'],speechConfig:{voiceConfig:{prebuiltVoiceConfig:{voiceName:V[g][i]}}}}};
  }
  const ms=[process.env.TTS_MODEL,...await pick(/tts/,null,'TTS')].filter(Boolean).slice(0,3);
  let err='';
  for(const m of ms){
   try{
    const j=await gem(m,body,'TTS');
    const d=j.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;if(!d)throw new Error('no audio');
    res.setHeader('Content-Type','audio/wav');return res.send(wav(Buffer.from(d,'base64')));
   }catch(e){err+=m+': '+String(e.message).slice(0,100)+' | '}
  }
  throw new Error(err||'no tts model');
 }catch(e){res.status(500).json({error:String(e.message)})}}
