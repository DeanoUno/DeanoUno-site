const {loadCalendar}=require('./calendar');
const {photoStore,readPhotos}=require('./photos');
const {json,authenticated}=require('./admin');
const {zone,dayKey,weekEnding}=require('./week');
const {render}=require('../../assets/newsletter/render');
exports.handler=async event=>{
  if(event.httpMethod!=='GET') return json(405,{message:'Use GET.'},{Allow:'GET'});
  if(!event.headers?.cookie) return json(401,{message:'Sign in to review the schedule.'});
  try {
    const store=photoStore(event.context);
    if(!await authenticated(store,event)) return json(401,{message:'Sign in to review the schedule.'});
    const now=new Date();
    const ending=weekEnding(now);
    const [calendar,photoState]=await Promise.all([loadCalendar({now}),readPhotos(store,ending)]);
    const events=calendar.filter(e=>dayKey(new Date(e.start))<=ending);
    const selected=events.filter(e=>e.included);
    const short=new Intl.DateTimeFormat('en-US',{timeZone:zone,month:'short',day:'numeric'});
    const subject='DeanoUno This Week – '+short.format(now)+' through '+short.format(new Date(ending+'T12:00:00Z'));
    return json(200,{success:true,subject,weekEnding:ending,events,photoState,eventCount:selected.length,...render(selected,{photoUrl:photoState.imageUrl})});
  } catch {
    return json(503,{message:'Unable to load the calendar or newsletter settings.'});
  }
};
