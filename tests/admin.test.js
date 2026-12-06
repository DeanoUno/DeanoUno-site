const test=require('node:test');
const assert=require('node:assert/strict');
const {login,authenticated,logout}=require('../netlify/lib/admin');
const {weekEnding}=require('../netlify/lib/week');
test('Eastern Sundays, year and DST boundaries',()=>{
  for(const [time,ending] of [
    ['2026-03-09T03:59:59Z','2026-03-08'],['2026-03-09T04:00:00Z','2026-03-15'],
    ['2026-11-02T04:59:59Z','2026-11-01'],['2027-01-01T06:00:00Z','2027-01-03']
  ]) assert.equal(weekEnding(new Date(time)),ending);
});
test('persistent session, expiry, revocation, tampering and failed login limit',async()=>{
  const data=new Map();
  const store={get:k=>data.get(k), getWithMetadata:k=>data.has(k)?{data:data.get(k),etag:'1'}:null,
    setJSON:(k,v)=>{data.set(k,v);return {modified:true}},delete:k=>data.delete(k)};
  process.env.NEWSLETTER_ADMIN_PASSWORD=require('node:crypto').randomBytes(32).toString('hex');
  const event={headers:{}};
  const first=await login(store,event,process.env.NEWSLETTER_ADMIN_PASSWORD);
  const cookie=first.headers['Set-Cookie'];
  for(const flag of ['Secure','HttpOnly','SameSite=Strict','Max-Age=604800']) assert.ok(cookie.includes(flag));
  event.headers.cookie=cookie.split(';')[0];
  assert.equal(await authenticated(store,event),true);
  assert.equal(await authenticated(store,{headers:{cookie:event.headers.cookie+'a'}}),false);
  await logout(store,event);
  assert.equal(await authenticated(store,event),false);
  const next=await login(store,event,process.env.NEWSLETTER_ADMIN_PASSWORD);
  event.headers.cookie=next.headers['Set-Cookie'].split(';')[0];
  for(const k of data.keys()) if(k.includes('/session/'))data.set(k,Date.now()-1);
  assert.equal(await authenticated(store,event),false);
  for(let i=0;i<8;i++)assert.equal((await login(store,event,'wrong')).statusCode,401);
  assert.equal((await login(store,event,'wrong')).statusCode,429);
  delete process.env.NEWSLETTER_ADMIN_PASSWORD;
});
