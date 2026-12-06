const {loadCalendar}=require('./calendar');
const {photoStore,readPhotos}=require('./photos');
const {json,authenticated}=require('./admin');
const {zone,dayKey,newsletterWeek}=require('./week');
const {render}=require('../../assets/newsletter/render');
exports.handler=async event=>{
  if(event.httpMethod!=='GET') return json(405,{message:'Use GET.'},{Allow:'GET'});
  if(!event.headers?.cookie) return json(401,{message:'Sign in to review the schedule.'});
  try {
    const store=photoStore(event.context);
    if(!await authenticated(store,event)) return json(401,{message:'Sign in to review the schedule.'});
    const now=new Date();
    const period=newsletterWeek(now,event.week);
    if(!period) return json(400,{message:'Choose This Week or Next Week.'});
    const ending=period.end;
    const [calendar,photoState]=await Promise.all([loadCalendar({now}),readPhotos(store,ending)]);
    const events=calendar.filter(e=>{
      const date=dayKey(new Date(e.start));
      return date<=ending && (period.week==='this' || date>=period.start);
    });
    const selected=events.filter(e=>e.included);
    const short=new Intl.DateTimeFormat('en-US',{timeZone:zone,month:'short',day:'numeric'});
    const subject='DeanoUno '+(period.week==='next'?'Next Week':'This Week')+' – '+short.format(new Date(period.start+'T12:00:00Z'))+' through '+short.format(new Date(ending+'T12:00:00Z'));
    return json(200,{success:true,subject,week:period.week,weekEnding:ending,events,photoState,eventCount:selected.length,...render(selected,{week:period.week,photoUrl:photoState.imageUrl})});
  } catch {
    return json(503,{message:'Unable to load the calendar or newsletter settings.'});
  }
};
