import crypto from 'node:crypto';
import {kv,sign,need,ADMIN} from './_g.js';
const H=(pw,s)=>crypto.scryptSync(pw,s,32).toString('hex');
const pub=u=>({email:u.email,name:u.name,admin:u.email===ADMIN});
export default async function handler(req,res){
 try{
  const b=req.body||{},a=b.a;
  if(a==='register'){
   const e=String(b.email||'').trim().toLowerCase(),pw=String(b.password||'');
   if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)||pw.length<8)return res.status(400).json({error:'اكتب بريداً صحيحاً وكلمة مرور من 8 أحرف على الأقل'});
   const s=crypto.randomBytes(16).toString('hex');
   const u={email:e,name:String(b.name||'').trim().slice(0,40)||e.split('@')[0],salt:s,hash:H(pw,s),ts:Date.now()};
   if(!await kv('HSETNX','users',e,JSON.stringify(u)))return res.status(409).json({error:'هذا البريد مسجل مسبقاً'});
   return res.json({token:sign({e}),user:pub(u)});
  }
  if(a==='login'){
   const e=String(b.email||'').trim().toLowerCase(),raw=await kv('HGET','users',e),u=raw&&JSON.parse(raw);
   if(!u||!crypto.timingSafeEqual(Buffer.from(H(String(b.password||''),u.salt)),Buffer.from(u.hash)))return res.status(401).json({error:'البريد أو كلمة المرور غير صحيحة'});
   if(u.banned)return res.status(403).json({error:'تم حظر هذا الحساب'});
   return res.json({token:sign({e}),user:pub(u)});
  }
  const u=await need(req,res);if(!u)return;
  if(a==='me')return res.json({user:pub(u)});
  if(a==='pull')return res.json({data:await kv('GET','chats:'+u.email)});
  if(a==='push'){const d=String(b.data||'');if(d.length>900000)return res.status(413).json({error:'كبير'});await kv('SET','chats:'+u.email,d);return res.json({ok:1})}
  if(u.email!==ADMIN)return res.status(403).json({error:'غير مسموح'});
  if(a==='stats')return res.json({users:await kv('HLEN','users')});
  if(a==='list'){const f=await kv('HGETALL','users'),o=[];for(let i=1;i<f.length;i+=2){const x=JSON.parse(f[i]);o.push({email:x.email,name:x.name,banned:!!x.banned,ts:x.ts})}return res.json({users:o})}
  if(a==='ban'){const e=String(b.email||''),r=await kv('HGET','users',e);if(!r||e===ADMIN)return res.status(400).json({error:'x'});const x=JSON.parse(r);x.banned=!!b.ban;await kv('HSET','users',e,JSON.stringify(x));return res.json({ok:1})}
  res.status(404).json({error:'x'});
 }catch(e){res.status(500).json({error:String(e.message)==='db'?'قاعدة البيانات غير متصلة بعد':String(e.message)})}}
