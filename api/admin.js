const crypto = require('crypto');
const store = require('../lib/review-store');
const b64 = value => Buffer.from(value).toString('base64url');
// Domain separation ensures the session signing key is never the OAuth secret itself.
const sign = value => {
  const sessionKey = crypto.createHmac('sha256', process.env.GITHUB_OAUTH_CLIENT_SECRET).update('vitrin-admin-session-v1').digest();
  return crypto.createHmac('sha256', sessionKey).update(value).digest('base64url');
};
const cookie = (name,value,age) => `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;
function cookies(req) { return Object.fromEntries((req.headers.cookie||'').split(';').map(s=>s.trim().split('=')).filter(a=>a.length===2)); }
function valid(req) { try { const [data,sig]=cookies(req).review_admin.split('.'); if(!data||!sig) return false; const expected=sign(data); if(sig.length!==expected.length||!crypto.timingSafeEqual(Buffer.from(sig),Buffer.from(expected)))return false; const payload=JSON.parse(Buffer.from(data,'base64url')); return payload.exp>Date.now() && payload.login===process.env.ADMIN_GITHUB_LOGIN; } catch{return false} }
function requestOrigin(req) {
  const production = new URL(process.env.SITE_ORIGIN);
  const host = String(req.headers.host || '').toLowerCase();
  if (host === production.host.toLowerCase()) return production.origin;
  // A staged deployment may use only its own Vercel-assigned hostname.
  if (process.env.VERCEL_URL && host === process.env.VERCEL_URL.toLowerCase()) return `https://${host}`;
  throw new Error('untrusted host');
}
function sameOrigin(req) { try { return new URL(req.headers.origin).origin===requestOrigin(req); } catch {return false} }
module.exports=async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  const { GITHUB_OAUTH_CLIENT_ID:client,GITHUB_OAUTH_CLIENT_SECRET:clientSecret,ADMIN_GITHUB_LOGIN:login,SITE_ORIGIN:origin }=process.env;
  if(!client||!clientSecret||clientSecret.length<32||!login||!origin) return res.status(503).json({error:'unavailable'});
  const action=req.query.action;
  try {
    if(action==='login' && req.method==='GET') { const state=crypto.randomBytes(32).toString('hex');res.setHeader('Set-Cookie',cookie('review_oauth_state',state,600));const url=new URL('https://github.com/login/oauth/authorize');url.searchParams.set('client_id',client);url.searchParams.set('redirect_uri',new URL('/api/admin?action=callback',requestOrigin(req)).href);url.searchParams.set('state',state);url.searchParams.set('scope','read:user');return res.redirect(302,url.href); }
    if(action==='callback' && req.method==='GET') { const state=cookies(req).review_oauth_state; if(!state||typeof req.query.state!=='string'||state.length!==req.query.state.length||!crypto.timingSafeEqual(Buffer.from(state),Buffer.from(req.query.state))||typeof req.query.code!=='string') return res.status(403).send('Giriş doğrulanamadı.'); const tokenRes=await fetch('https://github.com/login/oauth/access_token',{method:'POST',headers:{Accept:'application/json','Content-Type':'application/json'},body:JSON.stringify({client_id:client,client_secret:clientSecret,code:req.query.code,redirect_uri:new URL('/api/admin?action=callback',requestOrigin(req)).href})});const token=await tokenRes.json();if(!tokenRes.ok||!token.access_token)return res.status(403).send('Giriş doğrulanamadı.');const userRes=await fetch('https://api.github.com/user',{headers:{Authorization:`Bearer ${token.access_token}`,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'}});const user=await userRes.json();if(!userRes.ok||typeof user.login!=='string'||user.login.toLowerCase()!==login.toLowerCase()) return res.status(403).send('Bu hesap yetkili değil.');const data=b64(JSON.stringify({login,exp:Date.now()+3600000}));res.setHeader('Set-Cookie',[cookie('review_oauth_state','',0),cookie('review_admin',data+'.'+sign(data),3600)]);return res.redirect(302,'/yonetim.html'); }
    if(!valid(req)) return res.status(401).json({error:'unauthorized'});
    if(req.method==='GET' && action==='list') return res.status(200).json({reviews:await store.list()});
    if(req.method==='POST' && action==='logout' && sameOrigin(req)){res.setHeader('Set-Cookie',cookie('review_admin','',0));return res.status(200).json({ok:true});}
    if(req.method==='POST' && action==='moderate' && sameOrigin(req)) { const {id,decision}=req.body||{};if(!Number.isSafeInteger(id)||id<1||!['approve','reject'].includes(decision))return res.status(400).json({error:'invalid'});await store.ensurePrivate(); const issue=await store.github(`/issues/${id}`);if(!store.decode(issue)) return res.status(404).json({error:'notfound'});const labels=issue.labels.map(l=>l.name).filter(l=>l!=='approved');if(decision==='approve') labels.push('approved');await store.github(`/issues/${id}`,{method:'PATCH',body:JSON.stringify({labels,state:decision==='approve'?'open':'closed'})});return res.status(200).json({ok:true}); }
    return res.status(405).json({error:'method'});
  } catch {return res.status(503).json({error:'unavailable'});}
};
