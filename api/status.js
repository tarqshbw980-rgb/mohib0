import {need} from './_g.js';
import {PROV,TEST,chain,ADM} from './_p.js';
export const config={maxDuration:60};
export default async function handler(req,res){
 const u=await need(req,res);if(!u)return;
 if(u.email!==ADM)return res.status(403).json({error:'x'});
 try{
  const s=(req.body||{}).section;
  if(s==='switch'){const r=await chain(Object.entries(PROV.chat),TEST.chat,['gemini']);return res.json({provider:r.provider,skipped:'gemini'})}
  if(!PROV[s])return res.status(400).json({error:'x'});
  const results=[];
  for(const [name,f] of Object.entries(PROV[s])){let st='OK';try{await f(TEST[s])}catch(e){const m=String(e.message);st=/no ?key/i.test(m)?'بدون مفتاح':/429|quota|rate/i.test(m)?'Quota':'Error'}results.push({name,status:st})}
  res.json({results});
 }catch(e){res.status(500).json({error:'x'})}}
