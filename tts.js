import {gem} from './_g.js';
const V={m:['Charon','Fenrir','Orus','Puck','Algieba','Alnilam','Rasalgethi','Enceladus','Iapetus'],f:['Kore','Aoede','Leda']};
const L={m:['مطرب','موال/شاعر','توثيقي','كلام للشهيد','حزين/رثاء','حماسي','خطابي','إعلاني تلفزيوني','عادي'],f:['مذيعة تلفزيونية رسمية','إعلاني','إلقاء واضح']};
function wav(pcm,r=24000){const h=Buffer.alloc(44);h.write('RIFF');h.writeUInt32LE(36+pcm.length,4);h.write('WAVEfmt ',8);h.writeUInt32LE(16,16);h.writeUInt16LE(1,20);h.writeUInt16LE(1,22);h.writeUInt32LE(r,24);h.writeUInt32LE(r*2,28);h.writeUInt16LE(2,32);h.writeUInt16LE(16,34);h.write('data',36);h.writeUInt32LE(pcm.length,40);return Buffer.concat([h,pcm])}
export default async function handler(req,res){
 try{const {text='',gender='m',voice=''}=req.body||{};const g=gender==='f'?'f':'m';
 const i=Math.max(0,L[g].indexOf(voice));
 const j=await gem(process.env.TTS_MODEL||'gemini-2.5-flash-preview-tts',{contents:[{parts:[{text:`اقرأ بنبرة (${L[g][i]}) وبنطق عربي فصيح واضح: ${String(text).slice(0,2000)}`}]}],generationConfig:{responseModalities:['AUDIO'],speechConfig:{voiceConfig:{prebuiltVoiceConfig:{voiceName:V[g][i]}}}}});
 const d=j.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;if(!d)throw new Error('no audio');
 res.setHeader('Content-Type','audio/wav');res.send(wav(Buffer.from(d,'base64')));
 }catch(e){res.status(500).json({error:String(e.message)})}}
