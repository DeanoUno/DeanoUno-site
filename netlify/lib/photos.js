const {createHash} = require("node:crypto");
const {getStore} = require("@netlify/blobs");
const {variants} = require("./photo-images");

const builtinNames = {
  "deanouno-hero":"Hero portrait", "deanouno-about2":"About DeanoUno",
  "deano-1":"DeanoUno 1", "deano-2":"DeanoUno 2",
  "live-performance-1":"Live performance 1", "live-performance-2":"Live performance 2",
  "dance-floor2":"Dance floor", "crowd-energy":"Crowd energy"
};
const UPLOAD = /^upload-[a-f0-9]{64}$/;
const key = "photos-v1";

const storeOrigins = new WeakMap();

function photoStore(context) {
  const deploy = context?.deploy;
  const production = deploy?.context === "production";
  const name = production ? "newsletter" : "newsletter-preview-" +
    createHash("sha256").update(deploy?.id || "local").digest("hex").slice(0,16);
  const store = getStore({name, consistency:"strong"});
  const origin = !production && /^[a-f0-9]{24}$/.test(deploy?.id) && context.site?.name
    ? "https://" + deploy.id + "--" + context.site.name + ".netlify.app"
    : context?.site?.url || process.env.URL || "https://deano.uno";
  storeOrigins.set(store, origin);
  return store;
}

function initialState() {
  const photos = Object.entries(builtinNames).map(([id,name]) => ({id,name,enabled:true}));
  return {photos, selection:"auto", brightness:2, rotation:null};
}

function fail(statusCode,message) {
  throw Object.assign(Error(message),{statusCode});
}

function imagePath(id,level) {
  if (Object.hasOwn(builtinNames,id)) return '/assets/newsletter/'+id+'-'+level+'.jpg';
  if (UPLOAD.test(id)) return '/.netlify/functions/newsletter-image?id='+id+'&level='+level;
  throw Error("Invalid image ID");
}

function selectWeek(state, weekEnding) {
  const enabled = state.photos.filter(photo => photo.enabled);
  const issue = state.weeks[weekEnding];
  if (enabled.some(photo => photo.id === issue.id)) return;
  const weekNumber = Math.floor(Date.parse(weekEnding)/604800000);
  const index = weekNumber % Math.max(1,enabled.length);
  const ordered = enabled.slice(index).concat(enabled.slice(0,index));
  const adjacent = Object.entries(state.weeks)
    .filter(([end]) => Math.abs(Date.parse(end)-Date.parse(weekEnding)) === 604800000)
    .map(([,other]) => other.id);
  issue.id = (ordered.find(photo => !adjacent.includes(photo.id)) || ordered[0])?.id || null;
}

function present(state,store,issue) {
  const origin = new URL(storeOrigins.get(store) || 'https://deano.uno');
  if (origin.protocol !== "https:") origin.href = "https://deano.uno";
  const selectedId = issue.selection === "none" ? null :
    issue.selection === "auto" ? issue.id : issue.selection;
  const path = selectedId && imagePath(selectedId,issue.brightness);
  return {photos:state.photos.map(photo=>({...photo,thumbnail:imagePath(photo.id,3)})),
    selection:issue.selection,brightness:issue.brightness,selectedId,
    imageUrl:path && new URL(path,origin).href,previewPath:path};
}

async function upload(store,body) {
  if (typeof body.data !== "string" || body.data.length > 1400000) fail(413,"Choose a smaller JPEG.");
  const bytes = Buffer.from(body.data,"base64");
  let images;
  try {
    if (bytes.length > 1048576) throw Error();
    images = variants(bytes);
  } catch {
    fail(400,"Choose a valid JPEG of at most 1200 pixels and 1 MiB.");
  }
  const id = "upload-"+createHash("sha256").update(images[2]).digest("hex");
  for (const [index,image] of images.entries()) {
    await store.set(id+"/"+(index+1),image,{onlyIfNew:true});
  }
  return id;
}

async function manage(store,weekEnding,body) {
  const record = await store.getWithMetadata(key,{type:"json"});
  const state = record?.data || initialState();
  const before = JSON.stringify(state);
  if (!state.weeks) {
    state.weeks = {};
    if (state.rotation) state.weeks[state.rotation.weekEnding] = {
      id:state.rotation.id, selection:state.selection, brightness:state.brightness
    };
    delete state.rotation;
  }
  const issue = state.weeks[weekEnding] ||= {selection:state.selection,brightness:state.brightness};
  for (const end of Object.keys(state.weeks)) {
    if (Date.parse(end) < Date.parse(weekEnding)-2*604800000) delete state.weeks[end];
  }
  if (body) {
    const item = state.photos.find(photo=>photo.id===body.id);
    switch (body.action) {
      case "photoUpload": {
        if (state.photos.length >= 50) fail(400,"Remove a photo before adding another.");
        if (typeof body.name !== "string" || !body.name.trim()) fail(400,"Give the photo a name.");
        const id = await upload(store,body);
        if (!state.photos.some(photo=>photo.id===id)) {
          state.photos.push({id,name:body.name.trim().slice(0,80),enabled:true});
        }
        break;
      }
      case "photoRemove":
        if (!item) fail(404,"Photo unavailable.");
        state.photos = state.photos.filter(photo=>photo!==item);
        for (const other of Object.values(state.weeks)) {
          if (other.selection === item.id) other.selection = "auto";
        }
        if (state.selection === item.id) state.selection = "auto";
        break;
      case "photoEnable":
        if (!item || typeof body.enabled !== "boolean") fail(400,"Invalid photo selection.");
        item.enabled = body.enabled;
        break;
      case "photoSettings":
        if (!["auto","none",...state.photos.map(photo=>photo.id)].includes(body.selection) ||
            ![1,2,3].includes(body.brightness)) fail(400,"Invalid photo settings.");
        issue.selection = body.selection;
        issue.brightness = body.brightness;
        break;
      default: fail(400,"Unknown photo action.");
    }
  }
  selectWeek(state,weekEnding);
  if (JSON.stringify(state) !== before) {
    const condition = record ? {onlyIfMatch:record.etag} : {onlyIfNew:true};
    const result = await store.setJSON(key,state,condition);
    if (!result.modified) fail(409,"Photos changed in another session. Refresh and try again.");
  }
  return present(state,store,issue);
}

module.exports = {photoStore, readPhotos:(store,week)=>manage(store,week), changePhotos:manage, UPLOAD};
