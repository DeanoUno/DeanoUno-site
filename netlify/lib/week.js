const zone='America/New_York';
function dayKey(date) {
  return new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
}
function weekEnding(now) {
  const day=new Date(dayKey(now)+'T12:00:00Z');
  day.setUTCDate(day.getUTCDate()+(7-day.getUTCDay())%7);
  return day.toISOString().slice(0,10);
}
module.exports={zone,dayKey,weekEnding};
