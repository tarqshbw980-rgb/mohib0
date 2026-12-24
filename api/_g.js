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
const FK='AIzaSyABeZ3QCIfrGY0BSMzwE1k9DSQDhYIGuAU',DB='https://tatrk-f9b33-default-rtdb.asia-southeast1.firebasedatabase.app';
export async function need(req,res){
 try{
  const t=(req.headers.authorization||'').replace('Bearer ','');
  if(!t){res.status(401).json({error:'login'});return null}
  const r=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+FK,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:t})});
  const j=await r.json(),u=j.users&&j.users[0];
  if(!u||u.disabled){res.status(401).json({error:'login'});return null}
  const em=(u.email||'').toLowerCase();
  const b=await (await fetch(DB+'/banned/'+em.replace(/\./g,',')+'.json?auth='+t)).json();
  if(b===true){res.status(403).json({error:'banned'});return null}
  return {email:em,uid:u.localId};
 }catch(e){res.status(500).json({error:String(e.message)});return null}}
