import {need} from './_g.js';
import {chain,CHAT} from './_p.js';
export const config={maxDuration:60};
export default async function handler(req,res){
 if(!await need(req,res))return;
 try{
  const b=req.body||{};
  const msgs=(b.messages||[]).map(m=>({role:m.role==='user'?'user':'assistant',content:String(m.content).slice(0,12000)}));
  const r=await chain(Object.entries(CHAT),{msgs,tier:b.tier});
  return res.json({text:r.out});
 }catch(e){console.log('chat failed',e.log||e.message);res.status(500).json({error:'chat'})}}
