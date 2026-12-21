import {gem} from './_g.js';
const L=['gemini-2.5-flash','gemini-2.5-flash-lite','gemini-2.0-flash'];
export default async function handler(req,res){
 try{
  const b=req.method==='GET'?{messages:[{role:'user',content:String(req.query.q||'hi')}]}:(req.body||{});
  const list=b.tier==='complex'?['gemini-2.5-pro',...L]:L;
  const contents=(b.messages||[]).map(m=>({role:m.role==='user'?'user':'model',parts:[{text:String(m.content).slice(0,12000)}]}));
  let err='';
  for(const m of list){
   try{
    const j=await gem(m,{contents});
    return res.json({text:(j.candidates?.[0]?.content?.parts||[]).map(p=>p.text||'').join(''),model:m});
   }catch(e){err+=m+': '+e.message+' | '}
  }
  throw new Error(err);
 }catch(e){res.status(500).json({error:String(e.message)})}}
