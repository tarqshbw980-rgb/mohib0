import {gem,pick} from './_g.js';
const V={m:['Charon','Fenrir','Orus','Puck','Algieba','Alnilam','Rasalgethi','Enceladus','Iapetus'],f:['Kore','Aoede','Leda']};
const L={m:['مطرب','موال/شاعر','توثيقي','كلام للشهيد','حزين/رثاء','حماسي','خطابي','إعلاني تلفزيوني','عادي'],f:['مذيعة تلفزيونية رسمية','إعلاني','إلقاء واضح']};
const D={'مطرب':'كمطرب عربي أصيل: صوت دافئ مع مدّات طويلة وتلوين لحني وعاطفة','موال/شاعر':'كشاعر ينشد موالاً شجياً ببطء مع مدّ وتأوّه وحنين','توثيقي':'كراوٍ لفيلم وثائقي: رصين هادئ متزن وواضح','كلام للشهيد':'بخشوع واحترام عميق، نبرة منخفضة مهيبة بطيئة مع غصّة خفيفة','حزين/رثاء':'بحزن عميق وبطء شديد وصوت متهدّج كمن يبكي ويرثي','حماسي':'بحماس مشتعل وصوت عالٍ قوي وإيقاع سريع كخطيب في ساحة','خطابي':'كخطيب مفوّه بنبرة قوية واثقة مع وقفات وتأكيدات','إعلاني تلفزيوني':'كمعلّق إعلانات تلفزيونية: نبرة حيوية جذابة وإيقاع تسويقي سريع','عادي':'بنبرة طبيعية واضحة','مذيعة تلفزيونية رسمية':'كمذيعة نشرة أخبار رسمية: واثقة واضحة ومحايدة','إعلاني':'كمذيعة إعلانات: نبرة مشرقة جذابة','إلقاء واضح':'بإلقاء واضح متأنٍّ وسليم المخارج'};
function wav(pcm,r=24000){const h=Buffer.alloc(44);h.write('RIFF');h.writeUInt32LE(36+pcm.length,4);h.write('WAVEfmt ',8);h.writeUInt32LE(16,16);h.writeUInt16LE(1,20);h.writeUInt16LE(1,22);h.writeUInt32LE(r,24);h.writeUInt32LE(r*2,28);h.writeUInt16LE(2,32);h.writeUInt16LE(16,34);h.write('data',36);h.writeUInt32LE(pcm.length,40);return Buffer.concat([h,pcm])}
export default async function handler(req,res){
 try{
  const {text='',gender='m',voice='',dialog=false}=req.body||{};
  const g=gender==='f'?'f':'m';const i=Math.max(0,L[g].indexOf(voice));const lab=L[g][i];
  const prompt=`${D[lab]}. انطق النص التالي بالعربية الفصحى بنطق سليم، دون أي زيادة أو تعليق:\n${String(text).slice(0,2500)}`;
  const body={contents:[{parts:[{text:prompt}]}],generationConfig:{responseModalities:['AUDIO'],speechConfig:{voiceConfig:{prebuiltVoiceConfig:{voiceName:V[g][i]}}}}};
  const ms=[process.env.TTS_MODEL,...await pick(/tts/)].filter(Boolean);
  let err='';
  for(const m of ms){
   try{
    const j=await gem(m,dialog?DB(text):body);
    const d=j.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;if(!d)throw new Error('no audio');
    res.setHeader('Content-Type','audio/wav');return res.send(wav(Buffer.from(d,'base64')));
   }catch(e){err+=m+': '+String(e.message).slice(0,100)+' | '}
  }
  throw new Error(err||'no tts model');
 }catch(e){res.status(500).json({error:String(e.message)})}}

function DB(t){return {contents:[{parts:[{text:'اقرأ هذا الحوار بالعربية الفصحى بأسلوب إعلاني حماسي، Host بصوت رجل كبير خشن وGuest بصوت شاب:\n'+String(t).slice(0,2000)}]}],generationConfig:{responseModalities:['AUDIO'],speechConfig:{multiSpeakerVoiceConfig:{speakerVoiceConfigs:[{speaker:'Host',voiceConfig:{prebuiltVoiceConfig:{voiceName:'Charon'}}},{speaker:'Guest',voiceConfig:{prebuiltVoiceConfig:{voiceName:'Puck'}}}]}}}}}
