const TABLES={
  client_services:['client_id','service_id','custom_name','quantity','period','price','billing_type','recurrence','start_date','end_date','due_date','billing_day','auto_billing','status','billing_restart_date','notes'],
  clients:['name','contact_name','phone','email','address','vat','status','relationship_type','monthly_value','source','auto_billing','billing_day','package_start_date','package_end_date','notes'],
  leads:['name','contact_name','phone','email','address','vat','source','service_interest','stage','expected_value','probability','next_contact','notes','converted_client_id'],
  services:['name','category','indicative_price','internal_cost','unit','description'],
  quotes:['client_id','lead_id','issue_date','title','status','valid_until','introduction','objectives','strategy','items_json','total','duration','payment_terms','conditions','quote_number','template','client_snapshot_json','totals_json','notes','sent_at','accepted_at','rejected_at','acceptance_notes'],
  contracts:['client_id','title','type','status','value','start_date','end_date','payment_terms','body'],
  invoices:['client_id','number','issue_date','due_date','subtotal','vat_rate','total','status','payment_date','payment_method','notes'],
  payments:['client_id','client_service_id','type','amount','due_date','paid_date','status','method','reference','period','auto_generated','notes'],
  transactions:['client_id','payment_id','payment_receipt_id','subscription_id','subscription_period','freelancer_payment_id','direction','date','category','amount','description','notes','auto_generated'],
  subscriptions:['name','category','amount','frequency','start_date','renewal_date','status','closed_date','auto_expense','notes'],
  equipment:['name','category','purchase_cost','purchase_date','warranty_end','serial','status','notes'],
  reports:['client_id','title','period','followers','reach','views','interactions','contents','ad_spend','leads','cpl','worked','wins','improve','next_strategy','social_results_json'],
  documents:['client_id','name','category','storage_key','created_date'],
  appointments:['client_id','lead_id','title','appointment_date','start_time','end_time','type','status','location','phone','notes'],
  freelance_payments:['freelancer_name','client_id','client_service_id','date','amount','method','description','notes']
};

async function schemaColumns(db,table){
  const r=await db.prepare(`PRAGMA table_info(${table})`).all();
  return new Set((r.results||[]).map(x=>String(x.name)));
}
async function ensureColumns(db,table,defs){
  const have=await schemaColumns(db,table);
  for(const [name,type] of defs){
    if(have.has(name))continue;
    try{await db.prepare(`ALTER TABLE ${table} ADD COLUMN ${name} ${type}`).run()}
    catch(e){if(!/duplicate column/i.test(String(e?.message||e)))throw e}
  }
}
async function ensureBillingSchema(db){
  await ensureColumns(db,'clients',[
    ['auto_billing','INTEGER DEFAULT 1'],['billing_day','INTEGER DEFAULT 30'],
    ['start_date','TEXT'],['end_date','TEXT'],['package_start_date','TEXT'],['package_end_date','TEXT'],
    ['created_at','TEXT'],['updated_at','TEXT']
  ]);
  await ensureColumns(db,'client_services',[
    ['billing_type','TEXT'],['recurrence','TEXT'],['start_date','TEXT'],['end_date','TEXT'],['due_date','TEXT'],
    ['billing_day','INTEGER'],['auto_billing','INTEGER'],['status','TEXT'],['billing_restart_date','TEXT'],
    ['created_at','TEXT'],['updated_at','TEXT']
  ]);
  await ensureColumns(db,'payments',[
    ['period','TEXT'],['auto_generated','INTEGER DEFAULT 0'],['client_service_id','INTEGER'],
    ['created_at','TEXT'],['updated_at','TEXT']
  ]);
}

export async function onRequest({request,env,params}){
  if(!env.DB)return Response.json({error:'Binding D1 DB mancante'},{status:500});
  const parts=(params.path||[]),table=parts[0],id=parts[1];
  if(!TABLES[table])return Response.json({error:'Risorsa non valida'},{status:404});
  if(request.method==='GET')return list(env.DB,table);
  if(request.method==='POST'&&!id)return create(request,env.DB,table);
  if(request.method==='PUT'&&id)return update(request,env.DB,table,id);
  if(request.method==='DELETE'&&id)return remove(env.DB,table,id);
  return Response.json({error:'Metodo non supportato'},{status:405});
}

async function list(db,t){
  let sql=`SELECT ${t}.*`;
  if(TABLES[t].includes('client_id'))sql+=`, clients.name AS client_name, clients.status AS client_status`;
  if(TABLES[t].includes('lead_id'))sql+=`, leads.name AS lead_name, leads.stage AS lead_stage`;
  if(t==='client_services')sql+=`, services.name AS service_name, services.category AS service_category, services.unit AS service_unit`;
  if(t==='payments')sql+=`, client_services.custom_name AS service_custom_name, services.name AS service_name`;
  if(t==='freelance_payments')sql+=`, COALESCE(client_services.custom_name,services.name) AS service_name`;
  sql+=` FROM ${t}`;
  if(TABLES[t].includes('client_id'))sql+=` LEFT JOIN clients ON clients.id=${t}.client_id`;
  if(TABLES[t].includes('lead_id'))sql+=` LEFT JOIN leads ON leads.id=${t}.lead_id`;
  if(t==='client_services')sql+=` LEFT JOIN services ON services.id=client_services.service_id`;
  if(t==='payments')sql+=` LEFT JOIN client_services ON client_services.id=payments.client_service_id LEFT JOIN services ON services.id=client_services.service_id`;
  if(t==='freelance_payments')sql+=` LEFT JOIN client_services ON client_services.id=freelance_payments.client_service_id LEFT JOIN services ON services.id=client_services.service_id`;
  sql+=` ORDER BY ${orderField(t)} DESC`;
  const {results}=await db.prepare(sql).all();
  const items=results||[];
  if(t==='payments'&&items.length){
    const [rr,tr]=await db.batch([
      db.prepare(`SELECT payment_id,COALESCE(SUM(amount),0) amount FROM payment_receipts GROUP BY payment_id`),
      db.prepare(`SELECT payment_id,COALESCE(SUM(amount),0) amount FROM transactions WHERE payment_id IS NOT NULL GROUP BY payment_id`)
    ]);
    const receiptMap=new Map((rr.results||[]).map(x=>[String(x.payment_id),Number(x.amount||0)]));
    const legacyMap=new Map((tr.results||[]).map(x=>[String(x.payment_id),Number(x.amount||0)]));
    for(const x of items){
      const total=Math.max(0,Number(x.amount||0));
      let paid=Number(receiptMap.get(String(x.id))||0)+Number(legacyMap.get(String(x.id))||0);
      if(String(x.status||'')==='Pagato'&&paid<=0)paid=total;
      paid=Math.max(0,Math.min(total,paid));
      x.paid_amount=paid;
      x.residual_amount=Math.max(0,total-paid);
      x.service_label=x.service_custom_name||x.service_name||null;
    }
  }
  return Response.json({items});
}

function orderField(t){return ({payments:'due_date',invoices:'issue_date',transactions:'date',quotes:'issue_date',reports:'period',appointments:'appointment_date',freelance_payments:'date'}[t]||'id')}

async function create(req,db,t){
  const data=await req.json();
  if(t==='client_services')await ensureBillingSchema(db);
  if(t==='client_services'){
    if(data.status===undefined)data.status='Attivo';
    if(data.auto_billing===undefined)data.auto_billing=1;
    if(data.billing_day===undefined)data.billing_day=30;
    if(data.recurrence===undefined&&data.billing_type==='Ricorrente')data.recurrence='Mensile';
  }
  if(t==='subscriptions'){
    if(!data.start_date)data.start_date=new Date().toISOString().slice(0,10);
    if(data.auto_expense===undefined)data.auto_expense=1;
    if(/chius|disdett|annull/i.test(String(data.status||''))&&!data.closed_date)data.closed_date=new Date().toISOString().slice(0,10);
  }
  const cols=TABLES[t].filter(k=>data[k]!==undefined),vals=cols.map(k=>normalize(data[k]));
  if(!cols.length)return Response.json({error:'Nessun dato'},{status:400});
  const q=`INSERT INTO ${t} (${cols.join(',')}) VALUES (${cols.map(()=>'?').join(',')})`;
  const r=await db.prepare(q).bind(...vals).run();
  const id=r.meta.last_row_id;
  let billing=null,billing_error=null;
  if(t==='client_services'){
    await recalcClientBilling(db,Number(data.client_id));
    try{billing=await ensureServicePayment(db,id)}catch(e){billing_error=String(e?.message||e)}
  }
  let converted_client_id=null;
  if(t==='leads')converted_client_id=await convertLeadIfNeeded(db,id);
  if(t==='freelance_payments')await syncFreelanceTransaction(db,id);
  return Response.json({ok:true,id,converted_client_id,billing,billing_error});
}

async function update(req,db,t,id){
  const data=await req.json();
  if(t==='client_services')await ensureBillingSchema(db);
  let serviceClientId=null,oldClientStatus=null;
  if(t==='clients'){
    const oldClient=await db.prepare('SELECT status FROM clients WHERE id=?').bind(id).first();
    oldClientStatus=oldClient?.status||null;
  }
  if(t==='client_services'){
    const old=await db.prepare('SELECT client_id FROM client_services WHERE id=?').bind(id).first();
    serviceClientId=Number(data.client_id||old?.client_id||0);
  }
  if(t==='subscriptions'){
    if(/chius|disdett|annull/i.test(String(data.status||''))&&!data.closed_date)data.closed_date=new Date().toISOString().slice(0,10);
    if(String(data.status||'').toLowerCase()==='attivo')data.closed_date=null;
  }
  const cols=TABLES[t].filter(k=>data[k]!==undefined);
  if(!cols.length)return Response.json({error:'Nessun dato'},{status:400});
  const q=`UPDATE ${t} SET ${cols.map(k=>`${k}=?`).join(',')}, updated_at=CURRENT_TIMESTAMP WHERE id=?`;
  await db.prepare(q).bind(...cols.map(k=>normalize(data[k])),id).run();
  if(t==='clients'&&data.status==='Attivo'&&oldClientStatus&&oldClientStatus!=='Attivo'){
    const restart=new Date().toISOString().slice(0,10);
    try{await db.prepare("UPDATE client_services SET billing_restart_date=?,updated_at=CURRENT_TIMESTAMP WHERE client_id=? AND billing_type='Ricorrente' AND COALESCE(status,'Attivo')='Attivo'").bind(restart,id).run()}catch{}
  }
  let billing=null,billing_error=null;
  if(t==='client_services'&&serviceClientId){
    await recalcClientBilling(db,serviceClientId);
    try{billing=await ensureServicePayment(db,Number(id))}catch(e){billing_error=String(e?.message||e)}
  }
  let converted_client_id=null;
  if(t==='leads')converted_client_id=await convertLeadIfNeeded(db,id);
  if(t==='freelance_payments')await syncFreelanceTransaction(db,Number(id));
  return Response.json({ok:true,converted_client_id,billing,billing_error});
}

async function convertLeadIfNeeded(db,id){
  const lead=await db.prepare(`SELECT * FROM leads WHERE id=?`).bind(id).first();
  if(!lead || String(lead.stage||'').toLowerCase()!=='cliente')return lead?.converted_client_id||null;
  if(lead.converted_client_id)return lead.converted_client_id;

  let existing=null;
  if(lead.email)existing=await db.prepare(`SELECT id FROM clients WHERE lower(email)=lower(?) LIMIT 1`).bind(lead.email).first();
  if(!existing && lead.phone)existing=await db.prepare(`SELECT id FROM clients WHERE phone=? LIMIT 1`).bind(lead.phone).first();
  if(!existing && lead.name)existing=await db.prepare(`SELECT id FROM clients WHERE lower(name)=lower(?) LIMIT 1`).bind(lead.name).first();

  let clientId=existing?.id||null;
  if(!clientId){
    const r=await db.prepare(`
      INSERT INTO clients(name,contact_name,phone,email,address,vat,status,relationship_type,monthly_value,source,auto_billing,billing_day,notes)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)
    `).bind(
      lead.name,lead.contact_name||null,lead.phone||null,lead.email||null,lead.address||null,lead.vat||null,
      'Attivo','Da definire',0,lead.source||null,1,30,
      lead.notes?`Creato automaticamente da Lead #${lead.id}. ${lead.notes}`:`Creato automaticamente da Lead #${lead.id}`
    ).run();
    clientId=r.meta.last_row_id;
  }
  await db.prepare(`UPDATE leads SET converted_client_id=?,updated_at=CURRENT_TIMESTAMP WHERE id=?`).bind(clientId,id).run();
  try{await db.prepare(`UPDATE quotes SET client_id=COALESCE(client_id,?),updated_at=CURRENT_TIMESTAMP WHERE lead_id=?`).bind(clientId,id).run()}catch{}
  try{await db.prepare(`UPDATE appointments SET client_id=COALESCE(client_id,?),updated_at=CURRENT_TIMESTAMP WHERE lead_id=?`).bind(clientId,id).run()}catch{}
  return clientId;
}

async function remove(db,t,id){
  let serviceClientId=null;
  if(t==='client_services'){
    const row=await db.prepare('SELECT client_id FROM client_services WHERE id=?').bind(id).first();
    serviceClientId=Number(row?.client_id||0);
    // Elimina solo rate automatiche completamente aperte. Incassi e storico restano conservati.
    await db.prepare("DELETE FROM payments WHERE client_service_id=? AND auto_generated=1 AND status NOT IN ('Pagato','Parzialmente pagato','Annullato')").bind(id).run();
    await db.prepare('UPDATE payments SET client_service_id=NULL WHERE client_service_id=?').bind(id).run();
  }
  if(t==='payments'){
    try{await db.prepare('DELETE FROM transactions WHERE payment_id=? OR payment_receipt_id IN (SELECT id FROM payment_receipts WHERE payment_id=?)').bind(id,id).run()}catch{}
    try{await db.prepare('DELETE FROM payment_receipts WHERE payment_id=?').bind(id).run()}catch{}
  }
  if(t==='freelance_payments'){
    try{await db.prepare('DELETE FROM transactions WHERE freelancer_payment_id=?').bind(id).run()}catch{}
  }
  await db.prepare(`DELETE FROM ${t} WHERE id=?`).bind(id).run();
  if(t==='client_services'&&serviceClientId)await recalcClientBilling(db,serviceClientId);
  return Response.json({ok:true});
}

function recurringMonthlyEquivalent(row){
  if(String(row.billing_type||'').toLowerCase()!=='ricorrente')return 0;
  if(/terminat|annull|sospes/i.test(String(row.status||'')))return 0;
  const now=new Date().toISOString().slice(0,10);
  if(row.start_date&&String(row.start_date)>now)return 0;
  if(row.end_date&&String(row.end_date)<now)return 0;
  const amount=Math.max(0,Number(row.price||0))*Math.max(1,Number(row.quantity||1));
  const recurrence=String(row.recurrence||'Mensile').toLowerCase();
  if(recurrence==='trimestrale')return amount/3;
  if(recurrence==='semestrale')return amount/6;
  if(recurrence==='annuale')return amount/12;
  return amount;
}

async function recalcClientBilling(db,clientId){
  if(!clientId)return;
  const rows=(await db.prepare('SELECT billing_type,recurrence,status,price,quantity,start_date,end_date FROM client_services WHERE client_id=? AND billing_type IS NOT NULL').bind(clientId).all()).results||[];
  if(!rows.length)return; // client legacy: mantiene il canone storico finché non viene migrato ai servizi.
  const monthly=rows.reduce((sum,row)=>sum+recurringMonthlyEquivalent(row),0);
  await db.prepare('UPDATE clients SET monthly_value=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').bind(Math.round(monthly*100)/100,clientId).run();
}


function ym(v){if(!v)return null;const m=String(v).match(/^(\d{4})-(\d{2})/);return m?`${m[1]}-${m[2]}`:null}
function lastDayOfMonth(y,m){return new Date(Date.UTC(y,m,0)).getUTCDate()}
function dueFor(period,day){const [y,m]=period.split('-').map(Number),d=Math.min(Math.max(Number(day||30),1),lastDayOfMonth(y,m));return `${period}-${String(d).padStart(2,'0')}`}
function payStatus(due,today){return due<today?'Scaduto':'Da pagare'}
async function ensureServicePayment(db,serviceId){
  await ensureBillingSchema(db);
  const s=await db.prepare(`
    SELECT cs.*,c.status client_status,c.package_start_date,c.package_end_date,c.billing_day client_billing_day,
      COALESCE(cs.custom_name,svc.name,'Servizio') service_name
    FROM client_services cs
    JOIN clients c ON c.id=cs.client_id
    LEFT JOIN services svc ON svc.id=cs.service_id
    WHERE cs.id=?
  `).bind(serviceId).first();
  if(!s)return {created:0,updated:0,removed:0,reason:'service-not-found'};

  const activeClient=String(s.client_status||'')==='Attivo';
  const activeService=!/terminat|annull|sospes|inattiv/i.test(String(s.status||'Attivo'));
  const automatic=Number(s.auto_billing??1)===1;
  const amount=Math.max(0,Number(s.price||0))*Math.max(1,Number(s.quantity||1));
  if(!activeClient||!activeService||!automatic||amount<=0){
    const r=await db.prepare("DELETE FROM payments WHERE client_service_id=? AND auto_generated=1 AND status NOT IN ('Pagato','Parzialmente pagato','Annullato')").bind(serviceId).run();
    return {created:0,updated:0,removed:Number(r.meta?.changes||0),reason:'inactive-or-manual'};
  }

  const today=new Date().toISOString().slice(0,10),period=today.slice(0,7);
  const isProject=/progetto|una tantum/i.test(String(s.billing_type||''));
  const isRecurring=String(s.billing_type||'').toLowerCase()==='ricorrente';

  if(isProject){
    const paymentType=`Progetto#${serviceId}`;
    const due=String(s.due_date||s.start_date||today).slice(0,10),p=ym(due)||period,reference=`SVC-${serviceId}-PROJECT`;
    const existing=await db.prepare("SELECT * FROM payments WHERE client_service_id=? AND auto_generated=1 AND type LIKE 'Progetto%' ORDER BY id LIMIT 1").bind(serviceId).first();
    if(existing){
      if(!['Pagato','Parzialmente pagato','Annullato'].includes(String(existing.status||''))){
        await db.prepare("UPDATE payments SET amount=?,due_date=?,status=?,type=?,reference=?,period=?,updated_at=CURRENT_TIMESTAMP WHERE id=?")
          .bind(amount,due,payStatus(due,today),paymentType,reference,p,existing.id).run();
        return {created:0,updated:1,removed:0,payment_id:existing.id};
      }
      return {created:0,updated:0,removed:0,payment_id:existing.id,reason:'historical'};
    }
    const r=await db.prepare(`INSERT INTO payments(client_id,client_service_id,type,amount,due_date,status,reference,period,auto_generated,notes)
      VALUES(?,?,?,?,?,?,?,?,1,?)`).bind(s.client_id,serviceId,paymentType,amount,due,payStatus(due,today),reference,p,`Servizio: ${s.service_name}`).run();
    return {created:1,updated:0,removed:0,payment_id:r.meta.last_row_id};
  }

  if(isRecurring){
    const paymentType=`Canone#${serviceId}`;
    const start=ym(s.billing_restart_date)||ym(s.start_date)||ym(s.package_start_date)||period;
    const end=ym(s.end_date)||ym(s.package_end_date);
    if(start>period||end&&end<period)return {created:0,updated:0,removed:0,reason:'outside-period'};
    const due=dueFor(period,s.billing_day||s.client_billing_day||30),reference=`SVC-${serviceId}-${period}`;
    const existing=await db.prepare("SELECT * FROM payments WHERE client_service_id=? AND period=? AND auto_generated=1 ORDER BY id LIMIT 1").bind(serviceId,period).first();
    if(existing){
      if(!['Pagato','Parzialmente pagato','Annullato'].includes(String(existing.status||''))){
        await db.prepare("UPDATE payments SET amount=?,due_date=?,status=?,type=?,reference=?,updated_at=CURRENT_TIMESTAMP WHERE id=?")
          .bind(amount,due,payStatus(due,today),paymentType,reference,existing.id).run();
        return {created:0,updated:1,removed:0,payment_id:existing.id};
      }
      return {created:0,updated:0,removed:0,payment_id:existing.id,reason:'historical'};
    }
    const r=await db.prepare(`INSERT INTO payments(client_id,client_service_id,type,amount,due_date,status,reference,period,auto_generated,notes)
      VALUES(?,?,?,?,?,?,?,?,1,?)`).bind(s.client_id,serviceId,paymentType,amount,due,payStatus(due,today),reference,period,`Servizio ricorrente: ${s.service_name} · ${s.recurrence||'Mensile'}`).run();
    return {created:1,updated:0,removed:0,payment_id:r.meta.last_row_id};
  }
  return {created:0,updated:0,removed:0,reason:'billing-type-missing'};
}


async function syncFreelanceTransaction(db,freelancePaymentId){
  const fp=await db.prepare(`SELECT fp.*,c.name client_name,COALESCE(cs.custom_name,s.name) service_name
    FROM freelance_payments fp
    LEFT JOIN clients c ON c.id=fp.client_id
    LEFT JOIN client_services cs ON cs.id=fp.client_service_id
    LEFT JOIN services s ON s.id=cs.service_id
    WHERE fp.id=?`).bind(freelancePaymentId).first();
  if(!fp)return;
  const description=String(fp.description||'').trim()||`Pagamento freelance · ${fp.freelancer_name}${fp.service_name?` · ${fp.service_name}`:''}`;
  const existing=await db.prepare('SELECT id FROM transactions WHERE freelancer_payment_id=? LIMIT 1').bind(freelancePaymentId).first();
  if(existing){
    await db.prepare(`UPDATE transactions SET client_id=?,direction='Uscita',date=?,category='Freelance',amount=?,description=?,notes=?,updated_at=CURRENT_TIMESTAMP WHERE id=?`)
      .bind(fp.client_id||null,fp.date,Number(fp.amount||0),description,fp.notes||null,existing.id).run();
  }else{
    await db.prepare(`INSERT INTO transactions(client_id,freelancer_payment_id,direction,date,category,amount,description,notes,auto_generated)
      VALUES(?,?,?,?,?,?,?,?,1)`).bind(fp.client_id||null,freelancePaymentId,'Uscita',fp.date,'Freelance',Number(fp.amount||0),description,fp.notes||null).run();
  }
}

function normalize(v){return v===''?null:v}
