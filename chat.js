import {gem} from './_g.js';
const M={quick:'gemini-2.5-flash-lite',default:'gemini-2.5-flash',complex:'gemini-2.5-pro'};
export default async function handler(req,res){
 try{const {messages=[],tier='default'}=req.body||{};
 const j=await gem(process.env.CHAT_MODEL||M[tier]||M.default,{contents:messages.map(m=>({role:m.role==='user'?'user':'model',parts:[{text:String(m.content).slice(0,12000)}]}))});
 res.json({text:(j.candidates?.[0]?.content?.parts||[]).map(p=>p.text||'').join('')});
 }catch(e){res.status(500).json({error:String(e.message)})}}
