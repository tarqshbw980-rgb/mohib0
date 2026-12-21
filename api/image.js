import {gem,pick} from './_g.js';
export default async function handler(req,res){
 try{
  const raw=String(req.body?.prompt||'').slice(0,1500),imgs=(req.body?.imgs||[]).slice(0,3);
  let p=raw;
  try{
   const tm=(await pick(/flash-lite|flash/,/tts|image|live|audio|exp/))[0];
   const j=await gem(tm,{contents:[{parts:[{text:'Rewrite this Arabic image request as ONE detailed professional image-generation prompt in English. Keep every detail the user gave. Unless the user asks for old, vintage or historical style, make it modern, contemporary, current year 2027, ultra realistic, sharp, professional quality. '+(imgs.length?'A reference photo is attached: keep the person\'s face, identity and body exactly as in the photo and change only what the user asks. ':'')+'Output the prompt only, no commentary.\n\nRequest: '+raw}]}]});
   p=(j.candidates?.[0]?.content?.parts||[]).map(x=>x.text||'').join('').trim()||raw;
  }catch(e){p=raw}
  const parts=[{text:p},...imgs.map(i=>({inlineData:{mimeType:i.m,data:i.d}}))];
  const body={contents:[{parts}],generationConfig:{responseModalities:['TEXT','IMAGE']}};
  const ms=[process.env.IMAGE_MODEL,...await pick(/image/,/imagen|veo/)].filter(Boolean);
  let err='';
  for(const m of ms){
   try{
    const j=await gem(m,body);
    const part=(j.candidates?.[0]?.content?.parts||[]).find(x=>x.inlineData);
    if(!part)throw new Error('no image');
    return res.json({image:`data:${part.inlineData.mimeType};base64,${part.inlineData.data}`});
   }catch(e){err+=m+': '+String(e.message).slice(0,100)+' | '}
  }
  throw new Error(err||'no image model');
 }catch(e){res.status(500).json({error:String(e.message)})}}
