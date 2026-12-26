const keys=p=>(process.env['GEMINI_KEYS_'+p]||process.env.GEMINI_KEYS||process.env.GEMINI_API_KEY||'').split(/[,\s]+/).filter(Boolean);
const DEAD=new Map();let CACHE=null;
export async function models(pool='CHAT'){
 if(CACHE)return CACHE;
 const k=keys(pool)[0];if(!k)return [];
 const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200',{headers:{'x-goog-api-key':k}});
 const j=await r.json();CACHE=(j.models||[]).map(m=>m.name.replace('models/',''));return CACHE;
}
export async function pick(re,avoid,pool){
 const l=await models(pool);
 return l.filter(n=>re.test(n)&&!(avoid&&avoid.test(n))).sort().reverse();
}
export async function gem(model,body,pool='CHAT'){
 const all=keys(pool);if(!all.length)throw new Error('no key');
 const now=Date.now();let ks=all.filter(k=>!(DEAD.get(k)>now));if(!ks.length)ks=all;
 let last='';
 for(const k of ks){
  const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':k},body:JSON.stringify(body)});
  if(r.ok)return r.json();
  const t=await r.text();last='gemini '+r.status+' '+t.slice(0,200);
  const bad=r.status===400&&/API[_ ]key/i.test(t);
  if(r.status===429)DEAD.set(k,now+600000);else if(r.status===403||bad)DEAD.set(k,now+3600000);
  if(![429,403,500,503].includes(r.status)&&!bad)break;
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
