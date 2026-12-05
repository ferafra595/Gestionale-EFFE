const json=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store'}});

function paidProgress(p,receipts,transactions){
  const r=receipts.filter(x=>String(x.payment_id)===String(p.id)).reduce((s,x)=>s+Number(x.amount||0),0);
  const t=transactions.filter(x=>String(x.payment_id)===String(p.id)).reduce((s,x)=>s+Number(x.amount||0),0);
  const total=Math.max(0,Number(p.amount||0));
  let paid=r+t;
  if(String(p.status||'')==='Pagato'&&paid<=0)paid=total;
  paid=Math.max(0,Math.min(total,paid));
  return {...p,paid_amount:paid,residual_amount:Math.max(0,total-paid)};
}

export async function onRequestGet({env,params}){
  if(!env.DB)return json({error:'Binding D1 DB mancante'},503);
  const raw=Array.isArray(params.id)?params.id[0]:params.id,id=Number(raw);
  if(!id)return json({error:'Cliente non valido'},400);
  const db=env.DB;
  try{
    const client=await db.prepare('SELECT * FROM clients WHERE id=?').bind(id).first();
    if(!client)return json({error:'Cliente non trovato'},404);

    const [services,payments,receipts,transactions,quotes,contracts,invoices,appointments,reports,documents]=await db.batch([
      db.prepare(`SELECT cs.*,s.name service_name,s.category service_category,s.unit service_unit
        FROM client_services cs LEFT JOIN services s ON s.id=cs.service_id WHERE cs.client_id=? ORDER BY cs.id DESC`).bind(id),
      db.prepare(`SELECT p.*,COALESCE(cs.custom_name,s.name) service_name
        FROM payments p LEFT JOIN client_services cs ON cs.id=p.client_service_id LEFT JOIN services s ON s.id=cs.service_id
        WHERE p.client_id=? ORDER BY p.due_date DESC,p.id DESC`).bind(id),
      db.prepare(`SELECT r.* FROM payment_receipts r JOIN payments p ON p.id=r.payment_id WHERE p.client_id=? ORDER BY r.receipt_date DESC,r.id DESC`).bind(id),
      db.prepare(`SELECT * FROM transactions WHERE client_id=? ORDER BY date DESC,id DESC`).bind(id),
      db.prepare(`SELECT * FROM quotes WHERE client_id=? ORDER BY issue_date DESC,id DESC`).bind(id),
      db.prepare(`SELECT * FROM contracts WHERE client_id=? ORDER BY COALESCE(end_date,start_date) DESC,id DESC`).bind(id),
      db.prepare(`SELECT * FROM invoices WHERE client_id=? ORDER BY issue_date DESC,id DESC`).bind(id),
      db.prepare(`SELECT * FROM appointments WHERE client_id=? ORDER BY appointment_date DESC,start_time DESC,id DESC`).bind(id),
      db.prepare(`SELECT * FROM reports WHERE client_id=? ORDER BY period DESC,id DESC`).bind(id),
      db.prepare(`SELECT * FROM documents WHERE client_id=? ORDER BY created_date DESC,id DESC`).bind(id)
    ]);

    const tx=transactions.results||[],rr=receipts.results||[];
    const enriched=(payments.results||[]).map(p=>paidProgress(p,rr,tx));
    const income=tx.filter(x=>x.direction==='Entrata').reduce((s,x)=>s+Number(x.amount||0),0);
    const expense=tx.filter(x=>x.direction==='Uscita').reduce((s,x)=>s+Number(x.amount||0),0);
    const open=enriched.filter(x=>['Da pagare','Scaduto','Parzialmente pagato'].includes(String(x.status||''))).reduce((s,x)=>s+Number(x.residual_amount||0),0);
    const overdue=enriched.filter(x=>['Da pagare','Scaduto','Parzialmente pagato'].includes(String(x.status||''))&&x.due_date&&x.due_date<new Date().toISOString().slice(0,10)).reduce((s,x)=>s+Number(x.residual_amount||0),0);
    const recurring=(services.results||[]).filter(s=>String(s.billing_type||'').toLowerCase()==='ricorrente'&&!/terminat|annull|sospes/i.test(String(s.status||'')));

    return json({
      client,
      services:services.results||[],
      payments:enriched,
      receipts:rr,
      transactions:tx,
      quotes:quotes.results||[],
      contracts:contracts.results||[],
      invoices:invoices.results||[],
      appointments:appointments.results||[],
      reports:reports.results||[],
      documents:documents.results||[],
      summary:{
        income,expense,net:income-expense,open,overdue,
        active_services:(services.results||[]).filter(s=>!/terminat|annull|sospes/i.test(String(s.status||''))).length,
        recurring_services:recurring.length,
        quotes:(quotes.results||[]).length,
        appointments:(appointments.results||[]).length
      }
    });
  }catch(e){return json({error:'Impossibile caricare la scheda cliente'},500)}
}
