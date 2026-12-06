/* Used by both the admin preview and the newsletter function. */
(function () {
  const font = 'font-family:Arial,Helvetica,sans-serif;text-align:right;';
  const gold = '#F4D28A';
  const companionSite = 'https://www.marvillamarzan.com/';
  const eastern = { timeZone: 'America/New_York' };
  const dates = new Intl.DateTimeFormat('en-US', { ...eastern, weekday:'long', month:'long', day:'numeric' });
  const times = new Intl.DateTimeFormat('en-US', { ...eastern, hour:'numeric', minute:'2-digit' });
  function escape(value) {
    return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[c]);
  }
  function line(content, size, color, bold = false) {
    return '<p style="' + font + 'margin:0 0 5px;color:' + color + ';font-size:' + size +
      'px;line-height:1.4;font-weight:' + (bold ? '700' : '400') + ';">' + content + '</p>';
  }
  function link(href, label) {
    return '<a href="' + escape(href) + '" style="color:' + gold + ';text-decoration:underline;">' + label + '</a>';
  }
  function render(events, { photoUrl = '', week = "this", companions = true } = {}) {
    const rows = [], plain = [];
    for (const event of events) {
      const date = dates.format(new Date(event.start));
      const time = times.format(new Date(event.start)) + (event.end ? ' – ' + times.format(new Date(event.end)) : '');
      const venue = event.title || 'Live Music';
      const lines = [date, venue, time];
      let content = line(escape(date), 23, '#FFFFFF', true) + line(escape(venue), 20, gold, true) + line(escape(time), 17, '#FFFFFF');
      if (event.location) {
        const maps = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(event.location);
        content += line(escape(event.location), 15, '#E8E8E8') + line(link(maps, 'Get directions'), 15, gold);
        lines.push(event.location, 'Directions: ' + maps);
      }
      if (companions && event.companionNote) {
        content += line('With ' + link(companionSite, 'Marvilla Marzan'), 15, '#FFFFFF');
        lines.push('With Marvilla Marzan: ' + companionSite);
      }
      const border = rows.length ? 'border-top:1px solid #665E4C;' : '';
      rows.push('<tr><td align="right" style="' + font + border + 'padding:18px 0;">' + content + '</td></tr>');
      plain.push(lines.join('\n'));
    }
    if (!rows.length) {
      plain.push(week === 'next' ? 'No public performances scheduled for next week.' : 'No remaining public performances this week.');
      rows.push('<tr><td align="right">' + line(plain[0], 17, '#FFFFFF') + '</td></tr>');
    }
    // The URL names a pre-darkened image, keeping the effect in clients without CSS overlays.
    const url = /^https:\/\/[^\s"'()<>\\]+$/.test(photoUrl) ? escape(photoUrl) : '';
    const bg = url ? ' background="' + url + '"' : '';
    const style = url ? "background-image:url('" + url + "');background-position:center;background-size:cover;" : '';
    const table = '<table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0">';
    const html = table + '<tr><td bgcolor="#191919"' + bg + ' style="' + font + 'background-color:#191919;' +
      style + 'padding:10px 24px;color:#FFFFFF;">' + table + rows.join('') + '</table></td></tr></table>';
    return {html, plainText:plain.join('\n\n')};
  }
  if (typeof module === 'object' && module.exports) module.exports = {render};
  else window.Newsletter = {render};
})();
