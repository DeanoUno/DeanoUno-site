const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {execFileSync}=require('node:child_process');
const subscribe=require('../netlify/functions/subscribe');
test('public build contains site assets and omits source, raw data and repo metadata',()=>{
  execFileSync(process.execPath,['scripts/build.cjs']);
  for(const file of ['index.html','email-admin.html','assets/newsletter/admin.js','assets/images/gallery/live-performance-2.jpg'])
    assert.ok(fs.existsSync('dist/'+file),file);
  for(const file of ['feed.ics','netlify','netlify.toml','.git','.netlify','.env','scripts','package.json','tests','index-before overlay.html'])
    assert.ok(!fs.existsSync('dist/'+file),file);
});
test('signup success and upstream failure use mocked Kit responses only',async t=>{
  process.env.KIT_API_KEY='fixture';
  process.env.KIT_FORM_ID='fixture';
  const event={httpMethod:'POST',body:JSON.stringify({email:'tester@example.invalid'})};
  let requests=0;
  const stub=t.mock.method(globalThis,'fetch',async()=>{
    requests++;
    return Response.json({subscriber:{id:42}});
  });
  assert.equal((await subscribe.handler(event)).statusCode,200);
  assert.equal(requests,2);
  stub.mock.mockImplementation(async()=>Response.json({detail:'sensitive test detail'},{status:500}));
  const failure=await subscribe.handler(event);
  assert.equal(failure.statusCode,502);
  assert.ok(!failure.body.includes('sensitive test detail'));
});
