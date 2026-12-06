const {randomBytes,createHash,createHmac,timingSafeEqual} = require('node:crypto');
const duration = 7 * 86400;
const cookie = '__Host-newsletter';
const hash = text => createHash('sha256').update(text).digest();
function json(statusCode, data, headers={}) {
  return {statusCode,headers:{'Content-Type':'application/json','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',...headers},body:JSON.stringify(data)};
}
function configured() {
  return (process.env.NEWSLETTER_ADMIN_PASSWORD || '').length >= 20;
}
function tokenOf(event) {
  return (event.headers?.cookie || '').match(/(?:^|;\s*)__Host-newsletter=([a-f0-9]{64})(?:;|$)/)?.[1];
}
function sessionKey(token) {
  return 'login/session/' + createHmac('sha256',process.env.NEWSLETTER_ADMIN_PASSWORD).update(token).digest('hex');
}
function sessionCookie(token,age) {
  return cookie+'='+token+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+age;
}
async function authenticated(store,event) {
  const token = tokenOf(event);
  if (!configured() || !token) return false;
  const expires = await store.get(sessionKey(token),{type:'json'});
  return typeof expires === 'number' && expires > Date.now();
}
// Reserve an attempt atomically, including concurrent attempts from the same address.
async function reserveAttempt(store,address) {
  const key='login/attempt/'+hash(address).toString('hex');
  for (let i=0;i<4;i++) {
    const old=await store.getWithMetadata(key,{type:'json'});
    const current=old?.data;
    const window=current?.until>Date.now()?current:{count:0,until:Date.now()+900000};
    if(window.count>=10) return false;
    const result=await store.setJSON(key,{...window,count:window.count+1},old?{onlyIfMatch:old.etag}:{onlyIfNew:true});
    if(result.modified) return true;
  }
  return false;
}
async function login(store,event,password) {
  if(!configured()) return json(503,{message:'Configure the newsletter admin password in Netlify.'});
  if(!await reserveAttempt(store,event.headers['x-nf-client-connection-ip'] || 'local')) return json(429,{message:'Too many attempts. Try again in 15 minutes.'});
  if(typeof password!=='string' || !timingSafeEqual(hash(password),hash(process.env.NEWSLETTER_ADMIN_PASSWORD))) return json(401,{message:'Incorrect password.'});
  const token=randomBytes(32).toString('hex');
  await store.setJSON(sessionKey(token),Date.now()+duration*1000);
  return json(200,{success:true},{'Set-Cookie':sessionCookie(token,duration)});
}
async function logout(store,event) {
  const token=tokenOf(event);
  if(token && configured()) await store.delete(sessionKey(token));
  return json(200,{success:true},{'Set-Cookie':sessionCookie('',0)});
}
module.exports={json,authenticated,login,logout};
