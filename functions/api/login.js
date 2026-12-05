export async function onRequestPost({request,env}){
  const adminPassword=String(env.ADMIN_PASSWORD||''),sessionSecret=String(env.SESSION_SECRET||'');
  if(!adminPassword) return Response.json({error:'Imposta ADMIN_PASSWORD nelle variabili Cloudflare.'},{status:503});
  if(sessionSecret.length<32) return Response.json({error:'SESSION_SECRET deve essere configurato con almeno 32 caratteri.'},{status:503});

  const {password=''}=await request.json().catch(()=>({}));
  if(!(await secureEquals(String(password),adminPassword))) return Response.json({error:'Password non corretta'},{status:401});

  const exp=String(Date.now()+1000*60*60*24*7);
  const sig=await sign(exp,sessionSecret);
  return new Response(JSON.stringify({ok:true}),{headers:{
    'content-type':'application/json',
    'cache-control':'no-store',
    'Set-Cookie':`effe_session=${exp}.${sig}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=604800`
  }});
}

async function secureEquals(actual,expected){
  const enc=new TextEncoder();
  const [a,b]=await Promise.all([
    crypto.subtle.digest('SHA-256',enc.encode(actual)),
    crypto.subtle.digest('SHA-256',enc.encode(expected))
  ]);
  const aa=new Uint8Array(a),bb=new Uint8Array(b);let mismatch=0;
  for(let i=0;i<aa.length;i++)mismatch|=aa[i]^bb[i];
  return mismatch===0;
}

async function sign(data,secret){
  const enc=new TextEncoder();
  const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const buf=await crypto.subtle.sign('HMAC',key,enc.encode(data));
  return btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/=+$/,'').replace(/\+/g,'-').replace(/\//g,'_');
}
