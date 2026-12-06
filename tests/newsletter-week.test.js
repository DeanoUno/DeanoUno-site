const test = require('node:test');
const assert = require('node:assert/strict');
const {newsletterWeek} = require('../netlify/lib/week');

test('default follows Eastern Sunday across midnight, DST and the year boundary', () => {
  for (const [instant, week, start, end] of [
    ['2026-03-08T04:59:59Z','this','2026-03-07','2026-03-08'],
    ['2026-03-08T05:00:00Z','next','2026-03-09','2026-03-15'],
    ['2026-03-09T03:59:59Z','next','2026-03-09','2026-03-15'],
    ['2026-03-09T04:00:00Z','this','2026-03-09','2026-03-15'],
    ['2026-12-28T04:59:59Z','next','2026-12-28','2027-01-03']
  ]) assert.deepEqual(newsletterWeek(new Date(instant)),{week,start,end});
});

test('generator scopes subject, candidates, rotation and exports to the chosen week', async t => {
  t.mock.timers.enable({apis:['Date'],now:new Date('2026-12-06T13:00Z')});
  t.mock.method(require('../netlify/lib/admin'),'authenticated',async()=>true);
  const photos=require('../netlify/lib/photos');
  t.mock.method(photos,'photoStore',()=>({}));
  t.mock.method(photos,'readPhotos',async (_,end)=>({imageUrl:'https://example.org/'+end+'.jpg'}));
  const events=['2026-12-07T04:59Z','2026-12-07T05:00Z','2026-12-14T04:59Z','2026-12-14T05:00Z']
    .map((start,i)=>({start,title:'Venue '+i,included:i!==2}));
  t.mock.method(require('../netlify/lib/calendar'),'loadCalendar',async()=>events);
  const {handler}=require('../netlify/lib/generate-weekly-email');
  async function load(week) {
    return JSON.parse((await handler({httpMethod:'GET',headers:{cookie:'fixture'},week})).body);
  }
  const next=await load();
  assert.deepEqual(next.events,events.slice(1,3));
  assert.equal(next.subject,'DeanoUno Next Week – Dec 7 through Dec 13');
  assert.match(next.html,/2026-12-13\.jpg/);
  assert.match(next.html,/Venue 1/); assert.match(next.plainText,/Venue 1/);
  assert.doesNotMatch(next.html+next.plainText,/Venue [023]/);
  const current=await load('this');
  assert.deepEqual(current.events,[events[0]]);
  assert.match(current.subject,/This Week – Dec 6 through Dec 6/);
  assert.match(current.plainText,/Venue 0/);
});
