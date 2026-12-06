'use strict';
const byId = id => document.getElementById(id);
let schedule, output, overrides = {}, busy = false;
const endpoint = '/.netlify/functions/';
function message(text) { byId('status').textContent = text; }
function locked() {
  schedule = output = null;
  overrides = {};
  byId('workspace').hidden = byId('logout').hidden = true;
  byId('login').hidden = false;
  for (const id of ['events','photos','preview','subject','count','selected','selection','copyStatus']) byId(id).replaceChildren();
}
async function api(name, body) {
  const options = {cache:'no-store', credentials:'same-origin'};
  if (body) Object.assign(options, {method:'POST', headers:{'Content-Type':'application/json','X-Newsletter-Admin':'1'},body:JSON.stringify(body)});
  const response = await fetch(endpoint + name, options);
  if (response.status === 401) locked();
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || data.error || 'Request failed. Please try again.');
  return data;
}
function storageKey() { return 'deanouno-newsletter:' + schedule.weekEnding; }
function saveOverrides() {
  try { localStorage.setItem(storageKey(), JSON.stringify({events:overrides,companions:byId('companions').checked})); }
  catch { message('This browser could not save your performance choices.'); }
}
function updatePreview() {
  const events = schedule.events.filter(event => overrides[event.id] ?? event.included);
  output = window.Newsletter.render(events, {week:schedule.week,photoUrl:schedule.photoState.imageUrl,companions:byId('companions').checked});
  byId('preview').innerHTML = output.html;
  byId('count').textContent = events.length + ' of ' + schedule.events.length + ' performances included through Sunday.';
  byId('copyStatus').textContent = '';
}
function element(tag, text) {
  const el = document.createElement(tag);
  if (text != null) el.textContent = text;
  return el;
}
function drawEvents() {
  const list = byId('events');
  list.replaceChildren();
  for (const event of schedule.events) {
    const label = element('label'), toggle = element('input'), detail = element('span');
    label.className = 'event';
    toggle.type = 'checkbox';
    toggle.checked = overrides[event.id] ?? event.included;
    const date = new Date(event.start).toLocaleString('en-US',{timeZone:'America/New_York',weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
    detail.append(element('strong',event.title), element('small',date + ' · ' + (event.reason || 'Public performance')));
    toggle.onchange = () => {
      overrides[event.id] = toggle.checked;
      saveOverrides();
      updatePreview();
    };
    label.append(toggle,detail);
    list.append(label);
  }
  if (!schedule.events.length) list.append(element('p','No upcoming performances through Sunday.'));
}
function drawPhotos() {
  const {photos, selection, brightness, selectedId} = schedule.photoState;
  byId('selection').replaceChildren(new Option('Weekly rotation','auto'),new Option('No photograph','none'),
    ...photos.map(photo => new Option(photo.name,photo.id)));
  byId('selection').value = selection;
  byId('brightness').value = String(brightness);
  const selected = photos.find(p => p.id === selectedId);
  byId('selected').textContent = selected ? 'Selected photo: ' + selected.name : 'Charcoal background';
  byId('photos').replaceChildren();
  for (const photo of photos) {
    const card = element('div'), image = element('img'), label = element('label'), toggle = element('input'), remove = element('button','Remove');
    card.className = 'photo';
    image.src = photo.thumbnail;
    image.alt = photo.name;
    image.loading = 'lazy';
    toggle.type = 'checkbox';
    toggle.checked = photo.enabled;
    toggle.onchange = () => mutate({action:'photoEnable',id:photo.id,enabled:toggle.checked});
    label.append(toggle,' In rotation');
    remove.onclick = () => {
      if (confirm('Remove ' + photo.name + ' from the newsletter library?')) mutate({action:'photoRemove',id:photo.id});
    };
    card.append(image,element('strong',photo.name),label,remove);
    byId('photos').append(card);
  }
}
async function load(week = schedule?.week) {
  const data = await api('generate-weekly-email' + (week ? '?week=' + week : ''));
  byId('week').value = data.week;
  schedule = data;
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(storageKey())) || {}; } catch {}
  overrides = saved.events || {};
  byId('companions').checked = saved.companions !== false;
  byId('subject').textContent = data.subject;
  drawEvents();
  drawPhotos();
  updatePreview();
  byId('workspace').hidden = byId('logout').hidden = false;
  byId('login').hidden = true;
  message('Ready to review.');
}
async function work(fn) {
  if (busy) return;
  busy = true;
  for (const id of ['workspace','login','logout']) byId(id).inert = true;
  try { await fn(); } catch (e) {
    message(e.message);
    if (!schedule) byId('login').hidden = false;
  } finally {
    for (const id of ['workspace','login','logout']) byId(id).inert = false;
    busy = false;
  }
}
async function savePhoto(payload) {
  try { schedule.photoState = await api('newsletter-admin',{...payload,week:schedule.week,weekEnding:schedule.weekEnding}); }
  finally { if (schedule) { drawPhotos(); updatePreview(); } }
  message('Photo library saved.');
}
function mutate(payload) { return work(() => savePhoto(payload)); }
byId('selection').onchange = byId('brightness').onchange = () => mutate({action:'photoSettings',selection:byId('selection').value,brightness:Number(byId('brightness').value)});
byId('companions').onchange = () => { saveOverrides(); updatePreview(); };
byId('week').onchange = () => work(async () => {
  try { await load(byId('week').value); }
  finally { if (schedule) byId('week').value = schedule.week; }
});
byId('refresh').onclick = () => work(load);
byId('login').onsubmit = event => {
  event.preventDefault();
  work(async () => {
    const password = byId('password').value;
    byId('password').value = '';
    await api('newsletter-admin',{action:'login',password});
    await load();
  });
};
byId('logout').onclick = () => work(async () => { await api('newsletter-admin',{action:'logout'}); locked(); message('Logged out.'); });
byId('upload').onchange = () => work(async () => {
  const file = byId('upload').files[0];
  byId('upload').value = '';
  if (!file) return;
  if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 24*1024*1024) throw new Error('Choose a JPEG, PNG or WebP photograph under 24 MB.');
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = element('canvas'), scale = Math.min(1,1200/Math.max(bitmap.width,bitmap.height));
    canvas.width = Math.max(1,Math.round(bitmap.width*scale));
    canvas.height = Math.max(1,Math.round(bitmap.height*scale));
    const context = canvas.getContext('2d');
    context.fillStyle = '#191919';
    context.fillRect(0,0,canvas.width,canvas.height);
    context.drawImage(bitmap,0,0,canvas.width,canvas.height);
    const data = canvas.toDataURL('image/jpeg',0.8).split(',')[1];
    if (data.length > 1333332) throw new Error('Choose a smaller photograph.');
    await savePhoto({action:'photoUpload',name:file.name.replace(/\.[^.]+$/,''),data});
  } finally { bitmap.close(); }
});
async function copy(type) {
  try {
    if (type === 'formatted') {
      await navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([output.html],{type:'text/html'}),'text/plain':new Blob([output.plainText],{type:'text/plain'})})]);
    } else await navigator.clipboard.writeText(type === 'html' ? output.html : type === 'subject' ? schedule.subject : output.plainText);
    byId('copyStatus').textContent = type === 'html' ? 'HTML code copied. Paste it into the Kit HTML block.' : 'Copied.';
  } catch { byId('copyStatus').textContent = 'Copy failed. Check your browser clipboard permissions.'; }
}
for (const [id,type] of Object.entries({copyHtml:'html',copySubject:'subject',copyText:'text',copyEmail:'formatted'})) byId(id).onclick = () => copy(type);
work(load);
