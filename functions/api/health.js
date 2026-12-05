const json=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store'}});

export async function onRequestGet({env}){
  if(!env.DB)return json({ok:false,error:'Binding D1 DB mancante'},503);
  try{
    const db=env.DB;
    const receiptsTable=Boolean(await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='payment_receipts'").first());
    if(!receiptsTable)return json({ok:false,setup_required:true,error:'Bootstrap database non completato'},409);

    const [overpaid,paidResidual,partialClosed,duplicateAuto,orphanReceipts]=await db.batch([
      db.prepare(`SELECT COUNT(*) AS count FROM (
        SELECT p.id,p.amount,
          COALESCE((SELECT SUM(amount) FROM payment_receipts r WHERE r.payment_id=p.id),0)+
          COALESCE((SELECT SUM(amount) FROM transactions t WHERE t.payment_id=p.id),0) AS received
        FROM payments p
      ) x WHERE received>amount+0.009`),
      db.prepare(`SELECT COUNT(*) AS count FROM (
        SELECT p.id,p.status,p.amount,
          COALESCE((SELECT SUM(amount) FROM payment_receipts r WHERE r.payment_id=p.id),0)+
          COALESCE((SELECT SUM(amount) FROM transactions t WHERE t.payment_id=p.id),0) AS received
        FROM payments p WHERE p.status='Pagato'
      ) x WHERE received>0 AND received<amount-0.009`),
      db.prepare(`SELECT COUNT(*) AS count FROM (
        SELECT p.id,p.amount,
          COALESCE((SELECT SUM(amount) FROM payment_receipts r WHERE r.payment_id=p.id),0)+
          COALESCE((SELECT SUM(amount) FROM transactions t WHERE t.payment_id=p.id),0) AS received
        FROM payments p WHERE p.status='Parzialmente pagato'
      ) x WHERE received<=0 OR received>=amount-0.009`),
      db.prepare(`SELECT COUNT(*) AS count FROM (
        SELECT client_id,COALESCE(client_service_id,0) service_key,period,COUNT(*) n FROM payments
        WHERE auto_generated=1 AND period IS NOT NULL
        GROUP BY client_id,COALESCE(client_service_id,0),period HAVING COUNT(*)>1
      ) x`),
      db.prepare(`SELECT COUNT(*) AS count FROM payment_receipts r
        LEFT JOIN payments p ON p.id=r.payment_id WHERE p.id IS NULL`)
    ]);

    const checks={
      overpaid:Number(overpaid.results?.[0]?.count||0),
      paid_with_residual:Number(paidResidual.results?.[0]?.count||0),
      invalid_partial_status:Number(partialClosed.results?.[0]?.count||0),
      duplicate_auto_periods:Number(duplicateAuto.results?.[0]?.count||0),
      orphan_receipts:Number(orphanReceipts.results?.[0]?.count||0)
    };
    const issues=Object.values(checks).reduce((s,n)=>s+n,0);
    return json({ok:issues===0,issues,checks,checked_at:new Date().toISOString()});
  }catch(e){
    return json({ok:false,error:'Controllo integrità non riuscito'},500);
  }
}

export async function onRequest(){return json({error:'Metodo non consentito'},405)}
