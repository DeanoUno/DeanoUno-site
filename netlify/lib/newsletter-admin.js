const {photoStore,changePhotos}=require('./photos');
const {newsletterWeek}=require('./week');
const {json,authenticated,login,logout}=require('./admin');
exports.handler=async event=>{
  if(event.httpMethod!=='POST') return json(405,{message:'Use POST.'},{Allow:'POST'});
  const headers=event.headers || {};
  if(headers['x-newsletter-admin']!=='1' || !/^application\/json\b/i.test(headers['content-type']||'')) return json(403,{message:'Use the newsletter admin page.'});
  if(!event.body || event.body.length>1500000) return json(413,{message:'Request is empty or too large.'});
  let data;
  try { data=JSON.parse(event.body); } catch {return json(400,{message:'Invalid JSON.'});}
  if(!data || typeof data.action!=='string') return json(400,{message:'Missing action.'});
  try {
    const store=photoStore(event.context);
    if(data.action==='login') return await login(store,event,data.password);
    if(data.action==='logout') return await logout(store,event);
    if(!await authenticated(store,event)) return json(401,{message:'Sign in to manage photos.'});
    const period=newsletterWeek(new Date(),data.week);
    if(!period || (data.weekEnding && data.weekEnding!==period.end)) return json(409,{message:'Refresh the schedule before editing this week.'});
    return json(200,await changePhotos(store,period.end,data));
  } catch(error) {
    if([400,404,409,413,415].includes(error.statusCode)) return json(error.statusCode,{message:error.message});
    return json(503,{message:'Newsletter storage is unavailable.'});
  }
};
