import {need} from './_g.js';
import {chain,IMAGE,CHAT} from './_p.js';
export const config={maxDuration:60};
export default async function handler(req,res){
 if(!await need(req,res))return;
 try{
  const p=String(req.body?.prompt||'').slice(0,1000),ref=req.body?.ref||null;
  const old=/قديم|أرشيف|تاريخي|سبعينات|ثمانينات|ستينات|vintage/.test(p);
  let pe=p;
  if(/[\u0600-\u06FF]/.test(p)){try{pe=(await chain(Object.entries(CHAT),{msgs:[{role:'user',content:'Rewrite as one detailed English image-generation prompt, faithful to every detail. Output only the prompt:\n'+p}],tier:'quick'})).out.trim()}catch(e){}}
  const pre=old?'':'Photorealistic, modern, contemporary: ';
  const r=await chain(Object.entries(IMAGE),{p:pre+p,pe:pre+pe,ref});
  return res.json({image:`data:${r.out.mime};base64,${r.out.b64}`});
 }catch(e){console.log('image failed',e.log||e.message);res.status(500).json({error:'image'})}}
