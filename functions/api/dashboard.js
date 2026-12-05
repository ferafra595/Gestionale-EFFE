export async function onRequestGet({env}){
  const db=env.DB;if(!db)return Response.json({error:'Binding D1 DB mancante'},{status:500});
  const nowDate=new Date(),month=nowDate.toISOString().slice(0,7),now=nowDate.toISOString().slice(0,10),tomorrow=new Date(Date.now()+864e5).toISOString().slice(0,10),in30=new Date(Date.now()+30*864e5).toISOString().slice(0,10);
  const activeTx=`(transactions.client_id IS NULL OR EXISTS(SELECT 1 FROM clients cta WHERE cta.id=transactions.client_id AND cta.status='Attivo'))`;
  const hasPauses=Boolean(await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='client_billing_pauses'").first());
  const mrrPauseFilter=hasPauses?" AND NOT EXISTS(SELECT 1 FROM client_billing_pauses bp WHERE bp.client_id=clients.id AND ? BETWEEN bp.start_month AND bp.end_month)":'';
  const qs=[
    db.prepare(`SELECT COALESCE(SUM(amount),0) v FROM transactions WHERE direction='Entrata' AND substr(date,1,7)=? AND ${activeTx}`).bind(month),
    db.prepare(`SELECT COALESCE(SUM(amount),0) v FROM transactions WHERE direction='Uscita' AND substr(date,1,7)=? AND ${activeTx}`).bind(month),
    db.prepare(`SELECT COALESCE(SUM(monthly_value),0) v FROM clients WHERE status='Attivo' AND COALESCE(package_start_date,start_date)<=? AND (COALESCE(package_end_date,end_date) IS NULL OR COALESCE(package_end_date,end_date)>=?)${mrrPauseFilter}`).bind(...(hasPauses?[now,now,month]:[now,now])),
    db.prepare(`SELECT COUNT(*) v FROM clients WHERE status='Attivo'`),
    db.prepare(`SELECT COALESCE(SUM(p.amount),0) v FROM payments p JOIN clients c ON c.id=p.client_id WHERE c.status='Attivo' AND COALESCE(p.period,substr(p.due_date,1,7))=? AND p.status<>'Annullato'`).bind(month),
    db.prepare(`SELECT COALESCE(SUM(CASE WHEN p.status='Pagato' AND COALESCE(r.received,0)+COALESCE(t.received,0)=0 THEN p.amount ELSE MIN(p.amount,COALESCE(r.received,0)+COALESCE(t.received,0)) END),0) v FROM payments p JOIN clients c ON c.id=p.client_id LEFT JOIN (SELECT payment_id,SUM(amount) received FROM payment_receipts GROUP BY payment_id) r ON r.payment_id=p.id LEFT JOIN (SELECT payment_id,SUM(amount) received FROM transactions WHERE payment_id IS NOT NULL GROUP BY payment_id) t ON t.payment_id=p.id WHERE c.status='Attivo' AND COALESCE(p.period,substr(p.due_date,1,7))=? AND p.status<>'Annullato'`).bind(month),
    db.prepare(`SELECT COALESCE(SUM(MAX(0,p.amount-(COALESCE(r.received,0)+COALESCE(t.received,0)))),0) v FROM payments p JOIN clients c ON c.id=p.client_id LEFT JOIN (SELECT payment_id,SUM(amount) received FROM payment_receipts GROUP BY payment_id) r ON r.payment_id=p.id LEFT JOIN (SELECT payment_id,SUM(amount) received FROM transactions WHERE payment_id IS NOT NULL GROUP BY payment_id) t ON t.payment_id=p.id WHERE c.status='Attivo' AND COALESCE(p.period,substr(p.due_date,1,7))=? AND p.status IN ('Da pagare','Scaduto','Parzialmente pagato')`).bind(month),
    db.prepare(`SELECT COUNT(*) v FROM payments p JOIN clients c ON c.id=p.client_id WHERE c.status='Attivo' AND p.status IN ('Da pagare','Scaduto','Parzialmente pagato') AND p.due_date<?`).bind(now),
    db.prepare(`SELECT COUNT(*) v FROM clients WHERE status='Attivo' AND package_end_date BETWEEN ? AND ?`).bind(now,in30),
    db.prepare(`SELECT COUNT(*) v FROM leads WHERE COALESCE(stage,'') NOT IN ('Cliente','Perso')`),
    db.prepare(`SELECT COUNT(*) v FROM leads WHERE COALESCE(stage,'') NOT IN ('Cliente','Perso') AND next_contact IS NOT NULL AND next_contact<=?`).bind(now),
    db.prepare(`SELECT COUNT(*) v FROM clients c WHERE c.status='Attivo' AND NOT EXISTS(SELECT 1 FROM reports r WHERE r.client_id=c.id AND r.period=?)`).bind(month)
  ];
  const [rev,cost,mrr,active,expectedMonth,paidMonth,pendingMonth,overdue,ending,openLeads,dueLeads,missingReports]=await db.batch(qs);
  const monthly=(await db.prepare(`SELECT substr(transactions.date,1,7) month,SUM(CASE WHEN direction='Entrata' THEN amount ELSE 0 END) revenue,SUM(CASE WHEN direction='Uscita' THEN amount ELSE 0 END) costs FROM transactions WHERE date>=date('now','-6 months') AND ${activeTx} GROUP BY substr(transactions.date,1,7) ORDER BY month`).all()).results||[];

  const appointmentsToday=(await db.prepare(`SELECT a.*,c.name client_name FROM appointments a LEFT JOIN clients c ON c.id=a.client_id WHERE a.appointment_date=? AND lower(COALESCE(a.status,'')) NOT LIKE '%annull%' ORDER BY COALESCE(a.start_time,'99:99'),a.id`).bind(now).all()).results||[];
  const appointmentsTomorrow=(await db.prepare(`SELECT a.*,c.name client_name FROM appointments a LEFT JOIN clients c ON c.id=a.client_id WHERE a.appointment_date=? AND lower(COALESCE(a.status,'')) NOT LIKE '%annull%' ORDER BY COALESCE(a.start_time,'99:99'),a.id`).bind(tomorrow).all()).results||[];

  const actions=[];
  const overdueRows=(await db.prepare(`SELECT p.id,MAX(0,p.amount-(COALESCE((SELECT SUM(amount) FROM payment_receipts r WHERE r.payment_id=p.id),0)+COALESCE((SELECT SUM(amount) FROM transactions t WHERE t.payment_id=p.id),0))) amount,p.due_date,c.name client_name,COALESCE(cs.custom_name,s.name) service_name FROM payments p JOIN clients c ON c.id=p.client_id LEFT JOIN client_services cs ON cs.id=p.client_service_id LEFT JOIN services s ON s.id=cs.service_id WHERE c.status='Attivo' AND p.status IN ('Da pagare','Scaduto','Parzialmente pagato') AND p.due_date<? ORDER BY p.due_date LIMIT 6`).bind(now).all()).results||[];
  overdueRows.forEach(x=>actions.push({type:'payment',level:'danger',title:`Incasso scaduto · ${x.client_name}`,text:`${Number(x.amount||0).toLocaleString('it-IT',{style:'currency',currency:'EUR'})}${x.service_name?` · ${x.service_name}`:''} · scadenza ${x.due_date}`,page:'payments',date:x.due_date}));
  const packageRows=(await db.prepare(`SELECT id,name,package_end_date FROM clients WHERE status='Attivo' AND package_end_date BETWEEN ? AND ? ORDER BY package_end_date LIMIT 6`).bind(now,in30).all()).results||[];
  packageRows.forEach(x=>actions.push({type:'package',level:'warn',title:`Pacchetto in scadenza · ${x.name}`,text:`Termina il ${x.package_end_date}`,page:'deadlines',date:x.package_end_date}));
  const leadRows=(await db.prepare(`SELECT id,name,next_contact,stage FROM leads WHERE COALESCE(stage,'') NOT IN ('Cliente','Perso') AND next_contact IS NOT NULL AND next_contact<=? ORDER BY next_contact LIMIT 6`).bind(now).all()).results||[];
  leadRows.forEach(x=>actions.push({type:'lead',level:'info',title:`Follow-up CRM · ${x.name}`,text:`${x.stage||'Lead'} · contatto previsto ${x.next_contact}`,page:'leads',date:x.next_contact}));
  // I report social non compilati non sono automaticamente attività urgenti: richiedono una fonte dati connessa.
  actions.sort((a,b)=>String(a.date||'').localeCompare(String(b.date||'')));

  const ov=Number(overdue.results?.[0]?.v||0),en=Number(ending.results?.[0]?.v||0),ld=Number(openLeads.results?.[0]?.v||0),dr=Number(dueLeads.results?.[0]?.v||0),mr=Number(missingReports.results?.[0]?.v||0);
  const health=Math.max(0,Math.min(100,100-ov*12-en*5-dr*3));
  return Response.json({
    revenueMonth:Number(rev.results?.[0]?.v||0),
    profitMonth:Number(rev.results?.[0]?.v||0)-Number(cost.results?.[0]?.v||0),
    mrr:Number(mrr.results?.[0]?.v||0),activeClients:Number(active.results?.[0]?.v||0),
    expectedMonth:Number(expectedMonth.results?.[0]?.v||0),paidMonth:Number(paidMonth.results?.[0]?.v||0),pendingMonth:Number(pendingMonth.results?.[0]?.v||0),
    overduePayments:ov,endingPackages:en,openLeads:ld,dueLeads:dr,missingReports:mr,healthScore:Math.round(health),monthly,actions,appointmentsToday,appointmentsTomorrow
  });
}
