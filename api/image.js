import {gem,pick,need} from './_g.js';
export const config={maxDuration:60};
export default async function handler(req,res){
 if(!await need(req,res))return;
 try{
  let p=String(req.body?.prompt||'').slice(0,1000);
  if(!/قديم|أرشيف|تاريخي|سبعينات|ثمانينات|ستينات|vintage/.test(p))p='Photorealistic, modern, contemporary: '+p;
  const body={contents:[{parts:[{text:p}]}],generationConfig:{responseModalities:['TEXT','IMAGE']}};
  const ms=[process.env.IMAGE_MODEL,...await pick(/image/,/imagen|veo/,'IMG')].filter(Boolean).slice(0,2);
  let err='';
  for(const m of ms){
   try{
    const j=await gem(m,body,'IMG');
    const part=(j.candidates?.[0]?.content?.parts||[]).find(x=>x.inlineData);
    if(!part)throw new Error('no image');
    return res.json({image:`data:${part.inlineData.mimeType};base64,${part.inlineData.data}`});
   }catch(e){err+=m+': '+String(e.message).slice(0,100)+' | '}
  }
  try{
   const r=await fetch('https://image.pollinations.ai/prompt/'+encodeURIComponent(p)+'?width=1024&height=1024&nologo=true');
   const ct=r.headers.get('content-type')||'';
   if(r.ok&&/image/.test(ct))return res.json({image:`data:${ct};base64,${Buffer.from(await r.arrayBuffer()).toString('base64')}`});
   err+='fallback '+r.status;
  }catch(e){err+='fallback '+String(e.message).slice(0,60)}
  throw new Error(err||'no image model');
 }catch(e){res.status(500).json({error:String(e.message)})}}
