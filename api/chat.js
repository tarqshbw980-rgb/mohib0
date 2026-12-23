import {gem,need} from './_g.js';
const T={quick:['gemini-3.5-flash-lite','gemini-3.8-flash'],default:['gemini-3.5-flash-lite','gemini-3.8-flash','gemini-3.5-flash'],complex:['gemini-3.8-flash','gemini-3.5-flash']};
export default async function handler(req,res){
 if(!await need(req,res))return;
 try{
  const b=req.body||{};
  const contents=(b.messages||[]).map(m=>({role:m.role==='user'?'user':'model',parts:[{text:String(m.content).slice(0,12000)}]}));
  let err='';
  for(const m of (T[b.tier]||T.default)){
   try{
    let j;
    try{j=await gem(m,{contents,generationConfig:{thinkingConfig:{thinkingBudget:0}}})}
    catch(e){if(String(e.message).includes('gemini 400'))j=await gem(m,{contents});else throw e}
    return res.json({text:(j.candidates?.[0]?.content?.parts||[]).map(p=>p.text||'').join(''),model:m});
   }catch(e){err+=m+': '+String(e.message).slice(0,100)+' | '}
  }
  throw new Error(err);
 }catch(e){res.status(500).json({error:String(e.message)})}}
