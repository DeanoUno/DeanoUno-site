const zone='America/New_York';
function dayKey(date) {
  return new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
}
function weekEnding(now) {
  const day=new Date(dayKey(now)+'T12:00:00Z');
  day.setUTCDate(day.getUTCDate()+(7-day.getUTCDay())%7);
  return day.toISOString().slice(0,10);
}

function offsetDay(key, days) {
  const date=new Date(key+'T12:00:00Z');
  date.setUTCDate(date.getUTCDate()+days);
  return date.toISOString().slice(0,10);
}
function newsletterWeek(now, choice) {
  const today=dayKey(now);
  const sunday=weekEnding(now);
  const week=choice ?? (today===sunday ? 'next' : 'this');
  if(week!=='this' && week!=='next') return null;
  const end=week==='next' ? offsetDay(sunday,7) : sunday;
  return {week,start:week==='next' ? offsetDay(sunday,1) : today,end};
}
module.exports={zone,dayKey,weekEnding,newsletterWeek};
