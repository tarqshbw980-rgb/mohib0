import {gem} from './_g.js';
const T={quick:['gemini-3.5-flash-lite','gemini-3.8-flash'],default:['gemini-3.5-flash-lite','gemini-3.8-flash','gemini-3.5-flash'],complex:['gemini-3.8-flash','gemini-3.5-flash']};
export default async function handler(req,res){
 try{
  if(req.query&&req.query.list){
   const k=(process.env.GEMINI_KEYS||'').split(',')[0].trim();
   const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200',{headers:{'x-goog-api-key':k}});
   const j=await r.json();
   return res.json((j.models||[]).map(m=>m.name.replace('models/','')).filter(n=>/flash|pro|tts|image|imagen|veo/.test(n)));
  }
  const b=req.method==='GET'?{messages:[{role:'user',content:String(req.query.q||'hi')}]}:(req.body||{});
  const contents=(b.messages||[]).map(m=>({role:m.role==='user'?'user':'model',parts:[{text:String(m.content).slice(0,12000)}]}));
  const L=T[b.tier]||T.default;
  let err='';
  for(const m of L){
   try{
    let j;
    try{j=await gem(m,{contents,generationConfig:{thinkingConfig:{thinkingBudget:0}}})}
    catch(e){if(String(e.message).includes('gemini 400'))j=await gem(m,{contents});else throw e}
    return res.json({text:(j.candidates?.[0]?.content?.parts||[]).map(p=>p.text||'').join(''),model:m});
   }catch(e){err+=m+': '+String(e.message).slice(0,120)+' | '}
  }
  throw new Error(err);
 }catch(e){res.status(500).json({error:String(e.message)})}}
