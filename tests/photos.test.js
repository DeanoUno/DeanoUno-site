const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const jpeg = require("jpeg-js");
const {readPhotos,changePhotos} = require("../netlify/lib/photos");

function memoryStore() {
  let record = null;
  let revision = 0;
  const images = new Map();
  return {
    images, getWithMetadata:async()=>structuredClone(record),
    setJSON:async(key,data,options)=>{
      if (record ? options.onlyIfMatch !== record.etag : !options.onlyIfNew) return {modified:false};
      record = {data:structuredClone(data),etag:String(++revision)};
      return {modified:true};
    },
    set:async(key,bytes)=>images.set(key,bytes)
  };
}

const sunday = "2026-12-06";
test("rotation remains stable through edits and across sessions, advances next week",async()=>{
  const store=memoryStore();
  const first=await readPhotos(store,sunday);
  assert.equal(first.photos.length,8);
  for(const photo of first.photos) {
    for(const level of [1,2,3]) assert.ok(fs.statSync("assets/newsletter/"+photo.id+"-"+level+".jpg").size < 200_000);
  }
  const other=first.photos.find(p=>p.id!==first.selectedId);
  const changed=await changePhotos(store,sunday,{action:"photoEnable",id:other.id,enabled:false});
  assert.equal(changed.selectedId,first.selectedId);
  assert.deepEqual(await readPhotos(store,sunday),changed);
  const next=await readPhotos(store,"2026-12-13");
  assert.notEqual(next.selectedId,first.selectedId);
  assert.notEqual(next.selectedId,other.id);
  assert.ok(next.imageUrl.startsWith("https://"));
});

test("manual override, no photo, and library removal survive a reload",async()=>{
  const store=memoryStore();
  const initial=await readPhotos(store,sunday);
  const id=initial.photos[0].id;
  let current=await changePhotos(store,sunday,{action:"photoSettings",selection:id,brightness:1});
  assert.equal(current.selectedId,id);
  assert.ok(current.imageUrl.endsWith(id+"-1.jpg"));
  current=await changePhotos(store,sunday,{action:"photoRemove",id});
  assert.equal(current.selection,"auto");
  assert.ok(!current.photos.some(photo=>photo.id===id));
  await changePhotos(store,sunday,{action:"photoSettings",selection:"none",brightness:3});
  assert.equal((await readPhotos(store,sunday)).imageUrl,null);
});

test("uploads decode and re-encode pixels, reject non-images, and retain sent image URLs",async()=>{
  const store=memoryStore();
  const bytes=jpeg.encode({width:16,height:16,data:Buffer.alloc(16*16*4,255)}).data;
  const data=Buffer.concat([bytes,Buffer.from("private metadata")]).toString("base64");
  const body={action:"photoUpload",name:"Stage",data};
  const result=await changePhotos(store,sunday,body);
  const added=result.photos.find(p=>p.name==="Stage");
  assert.ok(added.thumbnail.includes(added.id));
  const levels=[1,2,3].map(level=>{
    const img=store.images.get(added.id+"/"+level);
    assert.ok(!img.includes(Buffer.from("private metadata")));
    return jpeg.decode(img).data[0];
  });
  assert.ok(levels[0] < levels[1] && levels[1] < levels[2] && levels[2] < 120);
  await changePhotos(store,sunday,{action:"photoRemove",id:added.id});
  assert.equal(store.images.size,3);
  await assert.rejects(changePhotos(store,sunday,{...body,data:"invalid"}),{statusCode:400});
});

test("a concurrent update produces a conflict instead of overwriting settings",async()=>{
  const store=memoryStore();
  await readPhotos(store,sunday);
  store.setJSON=async()=>({modified:false});
  await assert.rejects(changePhotos(store,sunday,{action:"photoSettings",selection:"none",brightness:2}),{statusCode:409});
});

test("switching editions preserves each rotation, manual background and brightness",async()=>{
  const store=memoryStore();
  const first=await readPhotos(store,sunday);
  const nextWeek="2026-12-13";
  const next=await readPhotos(store,nextWeek);
  assert.notEqual(first.selectedId,next.selectedId);
  await changePhotos(store,nextWeek,{action:"photoSettings",selection:"none",brightness:1});
  assert.deepEqual(await readPhotos(store,sunday),first);
  const revisited=await readPhotos(store,nextWeek);
  assert.equal(revisited.imageUrl,null);
  assert.equal(revisited.brightness,1);
});
