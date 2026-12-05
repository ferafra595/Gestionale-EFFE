async function billingColumns(db,table){const r=await db.prepare(`PRAGMA table_info(${table})`).all();return new Set((r.results||[]).map(x=>String(x.name)))}
async function billingEnsureColumns(db,table,defs){const have=await billingColumns(db,table);for(const [name,type] of defs){if(have.has(name))continue;try{await db.prepare(`ALTER TABLE ${table} ADD COLUMN ${name} ${type}`).run()}catch(e){if(!/duplicate column/i.test(String(e?.message||e)))throw e}}}
async function ensureBillingSchema(db){
  await billingEnsureColumns(db,'clients',[
    ['auto_billing','INTEGER DEFAULT 1'],['billing_day','INTEGER DEFAULT 30'],['start_date','TEXT'],['end_date','TEXT'],
    ['package_start_date','TEXT'],['package_end_date','TEXT'],['created_at','TEXT'],['updated_at','TEXT']
  ]);
  await billingEnsureColumns(db,'client_services',[
    ['billing_type','TEXT'],['recurrence','TEXT'],['start_date','TEXT'],['end_date','TEXT'],['due_date','TEXT'],
    ['billing_day','INTEGER'],['auto_billing','INTEGER'],['status','TEXT'],['billing_restart_date','TEXT'],['created_at','TEXT'],['updated_at','TEXT']
  ]);
  await billingEnsureColumns(db,'payments',[
    ['period','TEXT'],['auto_generated','INTEGER DEFAULT 0'],['client_service_id','INTEGER'],['created_at','TEXT'],['updated_at','TEXT']
  ]);
}
function currentPeriod(){const d=new Date();return `${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,'0')}`}
function lastDay(y,m){return new Date(Date.UTC(y,m,0)).getUTCDate()}
function dueDateFor(period,day){const [y,m]=period.split('-').map(Number),d=Math.min(Math.max(Number(day||30),1),lastDay(y,m));return `${period}-${String(d).padStart(2,'0')}`}
function monthOf(v){if(!v)return null;const m=String(v).trim().match(/^(\d{4})-(\d{2})/);return m?`${m[1]}-${m[2]}`:null}
function addMonths(period,count){let [y,m]=period.split('-').map(Number);m+=count;while(m>12){m-=12;y++}while(m<1){m+=12;y--}return `${y}-${String(m).padStart(2,'0')}`}
function recurrenceStep(v){const x=String(v||'Mensile').toLowerCase();return x==='trimestrale'?3:x==='semestrale'?6:x==='annuale'?12:1}
function serviceAmount(s){return Math.max(0,Number(s.price||0))*Math.max(1,Number(s.quantity||1))}
function activeService(s){return !/terminat|annull|sospes|inattiv/i.test(String(s.status||'Attivo'))}
function isRecurring(s){return String(s.billing_type||'').toLowerCase()==='ricorrente'}
function isProject(s){return /progetto|una tantum/i.test(String(s.billing_type||''))}
function paymentStatus(due,today){return due<today?'Scaduto':'Da pagare'}

export async function onRequestPost({env}){
  const db=env.DB;
  if(!db)return Response.json({error:'Binding D1 DB mancante'},{status:500});
  try{
  await ensureBillingSchema(db);

  const nowPeriod=currentPeriod(),today=new Date().toISOString().slice(0,10);
  const clients=(await db.prepare(`
    SELECT id,name,monthly_value,package_start_date,package_end_date,start_date,end_date,auto_billing,billing_day
    FROM clients WHERE status='Attivo' ORDER BY id
  `).all()).results||[];

  const hasPauses=Boolean(await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='client_billing_pauses'").first());
  const pauseRows=hasPauses?(await db.prepare("SELECT client_id,start_month,end_month FROM client_billing_pauses WHERE start_month<=?").bind(nowPeriod).all()).results||[]:[];
  const paused=(clientId,period)=>pauseRows.some(x=>Number(x.client_id)===Number(clientId)&&period>=x.start_month&&period<=x.end_month);

  const services=(await db.prepare(`
    SELECT cs.*,COALESCE(cs.custom_name,s.name,'Servizio') AS service_name
    FROM client_services cs LEFT JOIN services s ON s.id=cs.service_id
    WHERE cs.billing_type IS NOT NULL
    ORDER BY cs.client_id,cs.id
  `).all()).results||[];

  const payments=(await db.prepare(`
    SELECT id,client_id,client_service_id,type,amount,due_date,paid_date,status,period,auto_generated,reference
    FROM payments WHERE auto_generated=1
  `).all()).results||[];

  const statements=[];let created=0,updated=0,removed=0;

  // Servizi sospesi/terminati o con addebito automatico disattivato non devono lasciare rate completamente aperte.
  const disabledServicePayments=await db.prepare(`
    DELETE FROM payments
    WHERE auto_generated=1 AND client_service_id IS NOT NULL
      AND status NOT IN ('Pagato','Annullato','Parzialmente pagato')
      AND client_service_id IN (
        SELECT id FROM client_services
        WHERE COALESCE(auto_billing,1)=0 OR COALESCE(status,'Attivo') NOT IN ('Attivo')
      )
  `).run();
  removed+=Number(disabledServicePayments.meta?.changes||0);
  const clientById=new Map(clients.map(c=>[Number(c.id),c]));
  const configuredByClient=new Map();
  for(const s of services){
    const id=Number(s.client_id);
    if(!configuredByClient.has(id))configuredByClient.set(id,[]);
    configuredByClient.get(id).push(s);
  }

  // Clienti non attivi: conserva pagati/parziali, elimina soltanto rate automatiche ancora completamente aperte.
  const removedInactive=await db.prepare(`
    DELETE FROM payments
    WHERE auto_generated=1
      AND status NOT IN ('Pagato','Annullato','Parzialmente pagato')
      AND client_id IN (SELECT id FROM clients WHERE status<>'Attivo')
  `).run();
  removed+=Number(removedInactive.meta?.changes||0);

  for(const client of clients){
    const clientId=Number(client.id);
    const allConfigured=configuredByClient.get(clientId)||[];
    const configured=allConfigured.filter(activeService);

    if(allConfigured.length){
      const currentMrr=configured.filter(s=>isRecurring(s)&&(!s.start_date||String(s.start_date)<=today)&&(!s.end_date||String(s.end_date)>=today)).reduce((sum,s)=>{
        const value=serviceAmount(s),r=String(s.recurrence||'Mensile').toLowerCase();
        return sum+(r==='trimestrale'?value/3:r==='semestrale'?value/6:r==='annuale'?value/12:value);
      },0);
      statements.push(db.prepare('UPDATE clients SET monthly_value=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').bind(Math.round(currentMrr*100)/100,clientId));
      // Quando il cliente passa al nuovo modello servizi, le rate legacy ancora aperte non devono duplicare gli importi.
      const legacyOpen=payments.filter(p=>Number(p.client_id)===clientId&&!p.client_service_id&&
        !['Pagato','Annullato','Parzialmente pagato'].includes(String(p.status||'')));
      for(const p of legacyOpen){statements.push(db.prepare('DELETE FROM payments WHERE id=?').bind(p.id));removed++}

      for(const service of configured){
        const sid=Number(service.id),amount=serviceAmount(service);
        if(amount<=0||Number(service.auto_billing??1)===0)continue;
        const servicePayments=payments.filter(p=>Number(p.client_service_id)===sid);
        const byPeriod=new Map(servicePayments.map(p=>[String(p.period||monthOf(p.due_date)||''),p]));

        if(isProject(service)){
          const projectType=`Progetto#${sid}`;
          // Se un servizio è stato trasformato da ricorrente a progetto, elimina le vecchie rate aperte.
          for(const old of servicePayments){
            if(!['Pagato','Annullato','Parzialmente pagato'].includes(String(old.status||''))&&!String(old.type||'').startsWith('Progetto')){
              statements.push(db.prepare('DELETE FROM payments WHERE id=?').bind(old.id));removed++;
            }
          }
          const due=String(service.due_date||service.start_date||today).slice(0,10);
          const period=monthOf(due)||nowPeriod;
          const existing=servicePayments.find(p=>String(p.type||'').startsWith('Progetto'));
          const targetStatus=paymentStatus(due,today);
          if(existing){
            if(!['Pagato','Annullato','Parzialmente pagato'].includes(String(existing.status||''))&&
              (Number(existing.amount||0)!==amount||String(existing.due_date||'')!==due||String(existing.period||'')!==period||String(existing.status||'')!==targetStatus)){
              statements.push(db.prepare(`UPDATE payments SET amount=?,due_date=?,period=?,status=?,type=?,reference=?,updated_at=CURRENT_TIMESTAMP WHERE id=?`)
                .bind(amount,due,period,targetStatus,projectType,`SVC-${sid}-PROJECT`,existing.id));updated++;
            }
          }else{
            statements.push(db.prepare(`INSERT INTO payments(client_id,client_service_id,type,amount,due_date,status,reference,period,auto_generated,notes)
              VALUES(?,?,?,?,?,?,?,?,1,?)`).bind(clientId,sid,projectType,amount,due,targetStatus,`SVC-${sid}-PROJECT`,period,`Servizio: ${service.service_name}`));
            created++;
          }
          continue;
        }

        if(!isRecurring(service))continue;
        const recurringType=`Canone#${sid}`;
        const start=monthOf(service.billing_restart_date)||monthOf(service.start_date)||monthOf(client.package_start_date)||monthOf(client.start_date);
        if(!start||start>nowPeriod)continue;
        const rawEnd=monthOf(service.end_date)||monthOf(client.package_end_date)||monthOf(client.end_date);
        const end=rawEnd&&rawEnd<nowPeriod?rawEnd:nowPeriod;
        const step=recurrenceStep(service.recurrence);
        const valid=new Set();
        let period=start,guard=0;
        while(period<=end&&guard++<240){
          if(!paused(clientId,period))valid.add(period);
          period=addMonths(period,step);
        }

        for(const p of servicePayments){
          const pp=String(p.period||monthOf(p.due_date)||'');
          if(pp&&!valid.has(pp)&&!['Pagato','Annullato','Parzialmente pagato'].includes(String(p.status||''))){
            statements.push(db.prepare('DELETE FROM payments WHERE id=?').bind(p.id));removed++;
          }
        }

        for(const pp of valid){
          const legacyProtected=payments.some(p=>Number(p.client_id)===clientId&&!p.client_service_id&&String(p.period||monthOf(p.due_date)||'')===pp&&['Pagato','Parzialmente pagato'].includes(String(p.status||'')));
          if(legacyProtected)continue;
          const due=dueDateFor(pp,service.billing_day||client.billing_day||30);
          const targetStatus=paymentStatus(due,today),existing=byPeriod.get(pp);
          if(existing){
            if(!['Pagato','Annullato','Parzialmente pagato'].includes(String(existing.status||''))&&
              (Number(existing.amount||0)!==amount||String(existing.due_date||'')!==due||String(existing.status||'')!==targetStatus)){
              statements.push(db.prepare(`UPDATE payments SET amount=?,due_date=?,status=?,type=?,reference=?,updated_at=CURRENT_TIMESTAMP WHERE id=?`)
                .bind(amount,due,targetStatus,recurringType,`SVC-${sid}-${pp}`,existing.id));updated++;
            }
          }else{
            statements.push(db.prepare(`INSERT INTO payments(client_id,client_service_id,type,amount,due_date,status,reference,period,auto_generated,notes)
              VALUES(?,?,?,?,?,?,?,?,1,?)`).bind(clientId,sid,recurringType,amount,due,targetStatus,`SVC-${sid}-${pp}`,pp,`Servizio ricorrente: ${service.service_name} · ${service.recurrence||'Mensile'}`));
            created++;
          }
        }
      }
      continue;
    }

    // Compatibilità clienti legacy: mantiene il vecchio canone aggregato finché non vengono configurati servizi v32.
    if(Number(client.monthly_value||0)<=0||Number(client.auto_billing??1)===0)continue;
    const start=monthOf(client.package_start_date)||monthOf(client.start_date),rawEnd=monthOf(client.package_end_date)||monthOf(client.end_date);
    if(!start||start>nowPeriod)continue;
    const end=rawEnd&&rawEnd<nowPeriod?rawEnd:nowPeriod;
    const legacy=payments.filter(p=>Number(p.client_id)===clientId&&!p.client_service_id);
    const byPeriod=new Map(legacy.map(p=>[String(p.period||monthOf(p.due_date)||''),p]));
    let period=start,guard=0;
    while(period<=end&&guard++<600){
      if(!paused(clientId,period)){
        const due=dueDateFor(period,client.billing_day||30),targetStatus=paymentStatus(due,today),existing=byPeriod.get(period),amount=Number(client.monthly_value||0);
        if(existing){
          if(!['Pagato','Annullato','Parzialmente pagato'].includes(String(existing.status||''))&&
            (Number(existing.amount||0)!==amount||String(existing.due_date||'')!==due||String(existing.status||'')!==targetStatus)){
            statements.push(db.prepare(`UPDATE payments SET amount=?,due_date=?,status=?,period=?,updated_at=CURRENT_TIMESTAMP WHERE id=?`).bind(amount,due,targetStatus,period,existing.id));updated++;
          }
        }else{
          statements.push(db.prepare(`INSERT INTO payments(client_id,type,amount,due_date,status,reference,period,auto_generated,notes)
            VALUES(?,?,?,?,?,?,?,?,?)`).bind(clientId,'Canone',amount,due,targetStatus,`AUTO-${clientId}-${period}`,period,1,'Canone legacy cliente'));
          created++;
        }
      }
      period=addMonths(period,1);
    }
  }

  if(statements.length){
    for(let i=0;i<statements.length;i+=75)await db.batch(statements.slice(i,i+75));
  }
  await db.prepare(`UPDATE payments SET status='Scaduto' WHERE status='Da pagare' AND due_date IS NOT NULL AND due_date<?`).bind(today).run();

  return Response.json({ok:true,current_period:nowPeriod,payments_created:created,payments_updated:updated,payments_removed:removed,mode:'service-aware'});
  }catch(e){
    console.error('payments sync failed',e);
    return Response.json({error:'Sync pagamenti fallito: '+String(e?.message||e)},{status:500});
  }
}
