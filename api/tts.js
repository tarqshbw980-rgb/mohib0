import {need} from './_g.js';
import {chain,TTS,LBL,wav} from './_p.js';
export const config={maxDuration:60};
function split(t,n=1800){const o=[];let c='';for(const s of t.split(/(?<=[.!؟?\n،])/)){if((c+s).length>n&&c){o.push(c);c=''}c+=s}if(c)o.push(c);return o.slice(0,4)}
export default async function handler(req,res){
 if(!await need(req,res))return;
 try{
  const {text='',gender='m',voice=''}=req.body||{};
  const g=LBL[gender]?gender:'m',i=Math.max(0,LBL[g].indexOf(voice)),lab=LBL[g][i];
  const parts=g==='d'?[String(text).slice(0,3000)]:split(String(text).slice(0,7000));
  const outs=[];
  for(const t of parts)outs.push((await chain(Object.entries(TTS),{text:t,g,i,lab})).out);
  let buf=outs[0].buf,type=outs[0].type;
  if(outs.length>1)buf=outs.every(o=>o.type==='audio/wav')?wav(Buffer.concat(outs.map(o=>o.buf.subarray(44)))):Buffer.concat(outs.map(o=>o.buf));
  res.setHeader('Content-Type',type);return res.send(buf);
 }catch(e){console.log('tts failed',e.log||e.message);res.status(500).json({error:'tts'})}}
