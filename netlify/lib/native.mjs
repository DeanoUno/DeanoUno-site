// Adapt the two admin handlers to Netlify's native request and Blobs context.
export function endpoint(handler) {
  return async (request, context) => {
    const headers=Object.fromEntries(request.headers);
    headers['x-nf-client-connection-ip']=context.ip || 'local';
    if(request.method === 'POST' && headers.origin && headers.origin !== new URL(request.url).origin) {
      return new Response(null,{status:403});
    }
    if(Number(headers['content-length'])>1500000) return new Response(null,{status:413});
    const result=await handler({context,week:new URL(request.url).searchParams.get("week"),httpMethod:request.method,headers,body:request.method==='POST'?await request.text():null});
    return new Response(result.body,{status:result.statusCode,headers:result.headers});
  };
}
