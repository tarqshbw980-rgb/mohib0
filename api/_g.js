const keys=()=>(process.env.GEMINI_KEYS||process.env.GEMINI_API_KEY||'').split(',').map(s=>s.trim()).filter(Boolean);
let CACHE=null;
export async function models(){
 if(CACHE)return CACHE;
 const k=keys()[0];if(!k)return [];
 const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200',{headers:{'x-goog-api-key':k}});
 const j=await r.json();
 CACHE=(j.models||[]).map(m=>m.name.replace('models/',''));return CACHE;
}
export async function pick(re,avoid){
 const l=await models();
 return l.filter(n=>re.test(n)&&!(avoid&&avoid.test(n))).sort().reverse();
}
export async function gem(model,body){
 const ks=keys();if(!ks.length)throw new Error('no key');
 let last='';
 for(const k of ks){
  const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':k},body:JSON.stringify(body)});
  if(r.ok)return r.json();
  const t=await r.text();last='gemini '+r.status+' '+t.slice(0,200);
  if(![429,403,500,503].includes(r.status))break;
 }
 throw new Error(last);
}
import crypto from 'node:crypto';
const KU=process.env.KV_REST_API_URL||process.env.UPSTASH_REDIS_REST_URL,KT=process.env.KV_REST_API_TOKEN||process.env.UPSTASH_REDIS_REST_TOKEN;
export const ADMIN='tarqshbw980@gmail.com';
export async function kv(...c){if(!KU)throw new Error('db');const r=await fetch(KU,{method:'POST',headers:{Authorization:'Bearer '+KT},body:JSON.stringify(c)});const j=await r.json();if(j.error)throw new Error(j.error);return j.result}
const SEC=()=>process.env.JWT_SECRET||KT||'x';
export function sign(p){const b=Buffer.from(JSON.stringify({...p,exp:Date.now()+30*864e5})).toString('base64url');return b+'.'+crypto.createHmac('sha256',SEC()).update(b).digest('base64url')}
export function verify(t){try{const [b,s]=String(t).split('.');if(s!==crypto.createHmac('sha256',SEC()).update(b).digest('base64url'))return null;const p=JSON.parse(Buffer.from(b,'base64url'));return p.exp>Date.now()?p:null}catch{return null}}
export async function need(req,res){
 try{const p=verify((req.headers.authorization||'').replace('Bearer ',''));
 const raw=p&&await kv('HGET','users',p.e);
 if(!raw){res.status(401).json({error:'login'});return null}
 const u=JSON.parse(raw);if(u.banned){res.status(403).json({error:'تم حظر هذا الحساب'});return null}return u}
 catch(e){res.status(500).json({error:String(e.message)});return null}}
