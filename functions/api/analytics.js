const n=v=>Number(v||0);
const today=()=>new Date().toISOString().slice(0,10);
const monthOf=v=>{const m=String(v||'').match(/^(\d{4})-(\d{2})/);return m?`${m[1]}-${m[2]}`:null};
function addMonths(period,count){let [y,m]=period.split('-').map(Number);m+=count;while(m>12){m-=12;y++}while(m<1){m+=12;y--}return `${y}-${String(m).padStart(2,'0')}`}
function monthDiff(a,b){if(!a||!b)return 0;const [ay,am]=a.split('-').map(Number),[by,bm]=b.split('-').map(Number);return (by-ay)*12+(bm-am)}
function periodBetween(p,start,end){return p&&start&&end&&p>=start&&p<=end}
function isCancelled(v){return /annull|cancel|perso/i.test(String(v||''))}
function activeService(s){return !/terminat|annull|sospes|inattiv/i.test(String(s.status||'Attivo'))}
function isRecurring(s){return String(s.billing_type||'').toLowerCase()==='ricorrente'}
function isProject(s){return /progetto|una tantum/i.test(String(s.billing_type||''))}
function amountOf(s){return Math.max(0,n(s.price))*Math.max(1,n(s.quantity)||1)}
function recurrenceStep(v){const x=String(v||'Mensile').toLowerCase();return x==='trimestrale'?3:x==='semestrale'?6:x==='annuale'?12:1}
function socialBundle(row){try{const x=JSON.parse(row?.notes||'{}');if(x.kind==='social_package')return {posts:n(x.posts),reels:n(x.reels),stories:n(x.stories)}}catch{}return null}
function serviceLabel(s){return s.custom_name||s.service_name||'Servizio'}
function oneTimeDate(s){return String(s.due_date||s.start_date||s.created_at||'').slice(0,10)}
function normalizeStatus(v){return String(v||'').trim()}

export async function onRequestGet({env}){
  const db=env.DB;
  if(!db)return Response.json({error:'Binding D1 DB mancante'},{status:500});

  const [cr,sr,ir,pr,tr,cor,lr,er,pjr,rr]=await db.batch([
    db.prepare(`SELECT * FROM clients ORDER BY name`),
    db.prepare(`SELECT cs.*,s.name service_name,s.category service_category FROM client_services cs LEFT JOIN services s ON s.id=cs.service_id ORDER BY cs.client_id,cs.id`),
    db.prepare(`SELECT * FROM invoices`),
    db.prepare(`SELECT * FROM payments`),
    db.prepare(`SELECT * FROM transactions`),
    db.prepare(`SELECT * FROM contracts`),
    db.prepare(`SELECT COUNT(*) v FROM leads`),
    db.prepare(`SELECT COALESCE(SUM(purchase_cost),0) v FROM equipment`),
    db.prepare(`SELECT * FROM projects`),
    db.prepare(`SELECT * FROM payment_receipts`)
  ]);

  const clients=cr.results||[],services=sr.results||[],invoices=ir.results||[],payments=pr.results||[],transactions=tr.results||[],contracts=cor.results||[],projects=pjr.results||[],receipts=rr.results||[];
  const hasPauses=Boolean(await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='client_billing_pauses'").first());
  const pauseRows=hasPauses?(await db.prepare("SELECT client_id,start_month,end_month FROM client_billing_pauses").all()).results||[]:[];
  const paused=(clientId,period)=>pauseRows.some(x=>String(x.client_id)===String(clientId)&&period>=x.start_month&&period<=x.end_month);

  const now=today(),currentPeriod=now.slice(0,7),year=now.slice(0,4),yearEnd=`${year}-12`,next12End=addMonths(currentPeriod,11);

  const receiptsByPayment=new Map();
  for(const r of receipts){const k=String(r.payment_id);receiptsByPayment.set(k,(receiptsByPayment.get(k)||0)+n(r.amount))}
  const txByPayment=new Map();
  for(const t of transactions){if(t.payment_id==null)continue;const k=String(t.payment_id);txByPayment.set(k,(txByPayment.get(k)||0)+n(t.amount))}
  const paymentProgress=p=>{
    const total=Math.max(0,n(p.amount));
    let paid=(receiptsByPayment.get(String(p.id))||0)+(txByPayment.get(String(p.id))||0);
    if(String(p.status||'')==='Pagato'&&paid<=0)paid=total;
    paid=Math.max(0,Math.min(total,paid));
    return {paid,residual:Math.max(0,total-paid)};
  };

  function recurringPeriods(service,client,rangeStart,rangeEnd){
    if(!isRecurring(service)||!activeService(service)||n(service.auto_billing??1)===0)return [];
    const start=monthOf(service.billing_restart_date)||monthOf(service.start_date)||monthOf(client.package_start_date)||monthOf(client.start_date)||rangeStart;
    const end=monthOf(service.end_date)||monthOf(client.package_end_date)||monthOf(client.end_date)||rangeEnd;
    if(!start||start>rangeEnd||end<rangeStart)return [];
    const step=recurrenceStep(service.recurrence),out=[];
    let p=start,guard=0;
    while(p<=rangeEnd&&guard++<300){
      if(p>=rangeStart&&p<=end&&!paused(client.id,p))out.push(p);
      p=addMonths(p,step);
    }
    return out;
  }

  function legacyPeriods(client,rangeStart,rangeEnd){
    if(n(client.monthly_value)<=0||n(client.auto_billing??1)===0)return [];
    const start=monthOf(client.package_start_date)||monthOf(client.start_date)||rangeStart;
    const end=monthOf(client.package_end_date)||monthOf(client.end_date)||rangeEnd;
    if(!start||start>rangeEnd||end<rangeStart)return [];
    const out=[];let p=start,guard=0;
    while(p<=rangeEnd&&guard++<300){if(p>=rangeStart&&p<=end&&!paused(client.id,p))out.push(p);p=addMonths(p,1)}
    return out;
  }

  const clientStats=clients.map(client=>{
    const cid=String(client.id),sv=services.filter(x=>String(x.client_id)===cid),configured=sv.filter(x=>x.billing_type),serviceAware=configured.length>0;
    const activeSv=configured.filter(activeService),recurring=activeSv.filter(isRecurring),projectsSv=activeSv.filter(isProject);
    const pp=payments.filter(x=>String(x.client_id)===cid),tx=transactions.filter(x=>String(x.client_id)===cid),inv=invoices.filter(x=>String(x.client_id)===cid),ct=contracts.filter(x=>String(x.client_id)===cid&&x.end_date).sort((a,b)=>String(a.end_date).localeCompare(String(b.end_date)))[0];

    const clientIsActive=normalizeStatus(client.status)==='Attivo';
    const currentMRR=clientIsActive&&!paused(client.id,currentPeriod)
      ?(serviceAware
        ?recurring.filter(s=>(!s.start_date||String(s.start_date)<=now)&&(!s.billing_restart_date||String(s.billing_restart_date)<=now)&&(!s.end_date||String(s.end_date)>=now)).reduce((sum,s)=>sum+amountOf(s)/recurrenceStep(s.recurrence),0)
        :n(client.monthly_value))
      :0;

    const scheduledForPeriod=period=>pp.filter(p=>String(p.period||monthOf(p.due_date)||'')===period&&String(p.status||'')!=='Annullato');
    const monthPayments=scheduledForPeriod(currentPeriod);
    const expectedCurrentMonth=monthPayments.reduce((s,p)=>s+n(p.amount),0);
    const paidCurrentMonth=monthPayments.reduce((s,p)=>s+paymentProgress(p).paid,0);
    const pendingCurrentMonth=monthPayments.reduce((s,p)=>s+paymentProgress(p).residual,0);

    const paymentsPaid=pp.filter(p=>!isCancelled(p.status)).reduce((s,p)=>s+paymentProgress(p).paid,0);
    const paymentsPending=pp.filter(p=>!/pagato|annull/i.test(String(p.status||''))).reduce((s,p)=>s+paymentProgress(p).residual,0);
    const overduePayments=pp.filter(p=>!/pagato|annull/i.test(String(p.status||''))&&p.due_date&&String(p.due_date)<now).reduce((s,p)=>s+paymentProgress(p).residual,0);
    const scheduledLifetime=pp.filter(p=>String(p.status||'')!=='Annullato').reduce((s,p)=>s+n(p.amount),0);

    const income=tx.filter(x=>x.direction==='Entrata').reduce((s,x)=>s+n(x.amount),0),expense=tx.filter(x=>x.direction==='Uscita').reduce((s,x)=>s+n(x.amount),0);
    const freelanceCost=tx.filter(x=>x.direction==='Uscita'&&String(x.category||'').toLowerCase()==='freelance').reduce((s,x)=>s+n(x.amount),0);
    const cashInCurrentMonth=tx.filter(x=>x.direction==='Entrata'&&String(x.date||'').slice(0,7)===currentPeriod).reduce((s,x)=>s+n(x.amount),0);
    const cashOutCurrentMonth=tx.filter(x=>x.direction==='Uscita'&&String(x.date||'').slice(0,7)===currentPeriod).reduce((s,x)=>s+n(x.amount),0);
    const freelanceCostCurrentMonth=tx.filter(x=>x.direction==='Uscita'&&String(x.category||'').toLowerCase()==='freelance'&&String(x.date||'').slice(0,7)===currentPeriod).reduce((s,x)=>s+n(x.amount),0);

    const projectionForRange=(startPeriod,endPeriod)=>{
      if(!clientIsActive)return {recurring:0,oneTime:0,total:0};
      let recurringValue=0,oneTimeValue=0;
      if(serviceAware){
        for(const s of recurring)recurringValue+=recurringPeriods(s,client,startPeriod,endPeriod).length*amountOf(s);
        for(const s of projectsSv){const d=oneTimeDate(s),p=monthOf(d);if(p&&periodBetween(p,startPeriod,endPeriod))oneTimeValue+=amountOf(s)}
      }else{
        recurringValue+=legacyPeriods(client,startPeriod,endPeriod).length*n(client.monthly_value);
        const legacyProjects=projects.filter(x=>String(x.client_id)===cid&&!isCancelled(x.status));
        for(const p of legacyProjects){const pd=monthOf(p.start_date||p.deadline||p.created_at);if(pd&&periodBetween(pd,startPeriod,endPeriod))oneTimeValue+=n(p.value)}
      }
      return {recurring:recurringValue,oneTime:oneTimeValue,total:recurringValue+oneTimeValue};
    };

    const next12=projectionForRange(currentPeriod,next12End),toYearEnd=projectionForRange(currentPeriod,yearEnd);

    const monthly=[];
    for(let i=11;i>=0;i--){
      const period=addMonths(currentPeriod,-i),mm=tx.filter(x=>String(x.date||'').slice(0,7)===period),mp=scheduledForPeriod(period);
      const revenue=mm.filter(x=>x.direction==='Entrata').reduce((s,x)=>s+n(x.amount),0),cost=mm.filter(x=>x.direction==='Uscita').reduce((s,x)=>s+n(x.amount),0);
      monthly.push({
        month:period,
        expected:mp.reduce((s,p)=>s+n(p.amount),0),
        collected:mp.reduce((s,p)=>s+paymentProgress(p).paid,0),
        pending:mp.reduce((s,p)=>s+paymentProgress(p).residual,0),
        revenue,expense:cost,net:revenue-cost
      });
    }

    const social=sv.map(socialBundle).find(Boolean)||{posts:0,reels:0,stories:0};
    const servicesDetailed=configured.map(s=>({
      id:s.id,name:serviceLabel(s),category:s.service_category||'',billingType:s.billing_type||'',recurrence:s.recurrence||'',status:s.status||'Attivo',
      amount:amountOf(s),monthlyEquivalent:isRecurring(s)&&activeService(s)?amountOf(s)/recurrenceStep(s.recurrence):0,startDate:s.start_date||'',endDate:s.end_date||'',dueDate:s.due_date||''
    }));

    const invoiceIssued=inv.filter(x=>!/annull/i.test(String(x.status||''))).reduce((s,x)=>s+n(x.total),0);
    const invoicePaid=inv.filter(x=>/pagata/i.test(String(x.status||''))).reduce((s,x)=>s+n(x.total),0);
    const invoiceOutstanding=Math.max(0,invoiceIssued-invoicePaid);
    const collectionRate=scheduledLifetime>0?Math.min(100,paymentsPaid/scheduledLifetime*100):0;
    const currentMonthCollectionRate=expectedCurrentMonth>0?Math.min(100,paidCurrentMonth/expectedCurrentMonth*100):0;

    const startDates=configured.map(x=>x.start_date).filter(Boolean).sort(),endDates=configured.map(x=>x.end_date).filter(Boolean).sort();
    const packageStart=serviceAware?(startDates[0]||''):(client.package_start_date||client.start_date||'');
    const packageEnd=serviceAware?(endDates.at(-1)||''):(client.package_end_date||client.end_date||'');

    return {
      id:client.id,name:client.name,status:client.status,relationship_type:client.relationship_type||'',pausedCurrentMonth:paused(client.id,currentPeriod),
      monthlyValue:currentMRR,currentMRR,
      expectedCurrentMonth,paidCurrentMonth,pendingCurrentMonth,currentMonthCollectionRate,
      paymentsPaid,paymentsPending,overduePayments,scheduledLifetime,collectionRate,
      actualIncome:income,actualExpense:expense,freelanceCost,netActual:income-expense,cashInCurrentMonth,cashOutCurrentMonth,freelanceCostCurrentMonth,cashNetCurrentMonth:cashInCurrentMonth-cashOutCurrentMonth,
      forecast12:next12.total,forecast12Recurring:next12.recurring,forecast12OneTime:next12.oneTime,
      forecastYearEnd:toYearEnd.total,forecastYearEndRecurring:toYearEnd.recurring,forecastYearEndOneTime:toYearEnd.oneTime,
      annualRecurring:next12.total,remainingYearValue:toYearEnd.total,fullYearValue:next12.recurring,oneTimeValue:next12.oneTime,
      invoiceIssued,invoicePaid,invoiceOutstanding,
      packageStart,packageEnd,contractEnd:ct?.end_date||'',
      activeServices:activeSv.length,recurringServices:recurring.length,projectServices:projectsSv.length,
      social:{...social,total:n(social.posts)+n(social.reels)+n(social.stories)},
      services:servicesDetailed.map(x=>x.name),servicesDetailed,monthly
    };
  });

  const activeStats=clientStats.filter(x=>x.status==='Attivo');
  const activeIds=new Set(activeStats.map(x=>String(x.id)));
  const activePayments=payments.filter(p=>activeIds.has(String(p.client_id))&&String(p.status||'')!=='Annullato');
  const currentMonthPayments=activePayments.filter(p=>String(p.period||monthOf(p.due_date)||'')===currentPeriod);
  const agencyExpectedMonth=currentMonthPayments.reduce((s,p)=>s+n(p.amount),0);
  const agencyPaidMonth=currentMonthPayments.reduce((s,p)=>s+paymentProgress(p).paid,0);
  const agencyPendingMonth=currentMonthPayments.reduce((s,p)=>s+paymentProgress(p).residual,0);
  const agencyOverdue=activePayments.filter(p=>!/pagato|annull/i.test(String(p.status||''))&&p.due_date&&String(p.due_date)<now).reduce((s,p)=>s+paymentProgress(p).residual,0);

  const actualIncome=transactions.filter(x=>x.direction==='Entrata').reduce((s,x)=>s+n(x.amount),0),actualExpense=transactions.filter(x=>x.direction==='Uscita').reduce((s,x)=>s+n(x.amount),0);
  const cashIncomeMonth=transactions.filter(x=>x.direction==='Entrata'&&String(x.date||'').slice(0,7)===currentPeriod).reduce((s,x)=>s+n(x.amount),0);
  const cashExpenseMonth=transactions.filter(x=>x.direction==='Uscita'&&String(x.date||'').slice(0,7)===currentPeriod).reduce((s,x)=>s+n(x.amount),0);
  const freelanceExpenseMonth=transactions.filter(x=>x.direction==='Uscita'&&String(x.category||'').toLowerCase()==='freelance'&&String(x.date||'').slice(0,7)===currentPeriod).reduce((s,x)=>s+n(x.amount),0);
  const freelanceExpenseTotal=transactions.filter(x=>x.direction==='Uscita'&&String(x.category||'').toLowerCase()==='freelance').reduce((s,x)=>s+n(x.amount),0);

  const activeClientIds=new Set(activeStats.map(x=>String(x.id)));
  const dataQuality={
    legacyActiveClients:clients.filter(c=>c.status==='Attivo'&&!services.some(s=>String(s.client_id)===String(c.id)&&s.billing_type)).length,
    recurringWithoutStart:services.filter(s=>activeClientIds.has(String(s.client_id))&&isRecurring(s)&&activeService(s)&&!s.start_date).length,
    servicesWithoutPrice:services.filter(s=>activeClientIds.has(String(s.client_id))&&s.billing_type&&amountOf(s)<=0&&!isCancelled(s.status)).length,
    orphanServicePayments:payments.filter(p=>p.client_service_id&&!services.some(s=>String(s.id)===String(p.client_service_id))).length
  };

  return Response.json({
    generatedAt:new Date().toISOString(),period:currentPeriod,
    activeClients:activeStats.length,totalClients:clients.length,
    mrr:activeStats.reduce((s,x)=>s+x.currentMRR,0),
    expectedMonth:agencyExpectedMonth,paidMonth:agencyPaidMonth,pendingMonth:agencyPendingMonth,overdueTotal:agencyOverdue,
    forecast12:activeStats.reduce((s,x)=>s+x.forecast12,0),
    forecastYearEnd:activeStats.reduce((s,x)=>s+x.forecastYearEnd,0),
    annualProjection:activeStats.reduce((s,x)=>s+x.forecast12,0),
    remainingYearProjection:activeStats.reduce((s,x)=>s+x.forecastYearEnd,0),
    oneTimeProjection:activeStats.reduce((s,x)=>s+x.forecast12OneTime,0),
    actualIncome,actualExpense,actualNet:actualIncome-actualExpense,
    cashIncomeMonth,cashExpenseMonth,freelanceExpenseMonth,freelanceExpenseTotal,cashNetMonth:cashIncomeMonth-cashExpenseMonth,
    leads:n(lr.results?.[0]?.v),equipmentValue:n(er.results?.[0]?.v),
    dataQuality,clientStats
  });
}
