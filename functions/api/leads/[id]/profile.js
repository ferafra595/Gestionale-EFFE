const json=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store'}});

export async function onRequestGet({env,params}){
  if(!env.DB)return json({error:'Binding D1 DB mancante'},503);
  const raw=Array.isArray(params.id)?params.id[0]:params.id,id=Number(raw);
  if(!id)return json({error:'Lead non valido'},400);
  try{
    const db=env.DB;
    const lead=await db.prepare('SELECT * FROM leads WHERE id=?').bind(id).first();
    if(!lead)return json({error:'Lead non trovato'},404);
    const [quotes,appointments]=await db.batch([
      db.prepare('SELECT * FROM quotes WHERE lead_id=? ORDER BY issue_date DESC,id DESC').bind(id),
      db.prepare('SELECT * FROM appointments WHERE lead_id=? ORDER BY appointment_date DESC,start_time DESC,id DESC').bind(id)
    ]);
    const client=lead.converted_client_id?await db.prepare('SELECT * FROM clients WHERE id=?').bind(lead.converted_client_id).first():null;
    return json({lead,quotes:quotes.results||[],appointments:appointments.results||[],client});
  }catch(e){return json({error:'Impossibile caricare la scheda lead'},500)}
}
