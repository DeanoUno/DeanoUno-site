import photos from "../lib/photos.js";

export default async function serveImage(request,context) {
  if (request.method !== "GET" && request.method !== "HEAD") return new Response(null,{status:405});
  const {searchParams} = new URL(request.url);
  const id = searchParams.get("id");
  const level = searchParams.get("level");
  if (!photos.UPLOAD.test(id) || !["1","2","3"].includes(level)) return new Response(null,{status:404});
  const image = await photos.photoStore(context).get(id+"/"+level,{type:"arrayBuffer"});
  if (!image) return new Response(null,{status:404});
  return new Response(request.method === "HEAD" ? null : image,{headers:{
    "Content-Type":"image/jpeg","X-Content-Type-Options":"nosniff",
    "Cache-Control":"public, max-age=31536000, immutable",
    "Netlify-CDN-Cache-Control":"public, durable, max-age=31536000"
  }});
}
