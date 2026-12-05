export async function onRequest({request,env}){
  const secret=String(env.SESSION_SECRET||'');
  if(secret.length<32)return Response.json({authenticated:false,configured:false},{headers:{'cache-control':'no-store'}});

  const cookie=request.headers.get('Cookie')||'';
  const token=cookie.match(/effe_session=([^;]+)/)?.[1];
  const authenticated=token ? await verifyToken(token,secret) : false;
  return Response.json({authenticated,configured:true},{headers:{'cache-control':'no-store'}});
}

async function verifyToken(token,secret){
  try{
    const [exp,sig]=String(token||'').split('.');
    if(!exp||!sig||Number(exp)<Date.now())return false;
    const enc=new TextEncoder();
    const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
    const buf=await crypto.subtle.sign('HMAC',key,enc.encode(exp));
    const expected=btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/=+$/,'').replace(/\+/g,'-').replace(/\//g,'_');
    return timingSafeEqual(expected,sig);
  }catch{return false}
}

async function timingSafeEqual(a,b){
  const enc=new TextEncoder();
  const [aa,bb]=await Promise.all([
    crypto.subtle.digest('SHA-256',enc.encode(String(a||''))),
    crypto.subtle.digest('SHA-256',enc.encode(String(b||'')))
  ]);
  const x=new Uint8Array(aa),y=new Uint8Array(bb);let diff=0;
  for(let i=0;i<x.length;i++)diff|=x[i]^y[i];
  return diff===0;
}
