function parseSocial(row){try{const n=JSON.parse(row?.notes||'{}');if(n.kind==='social_package')return {posts:Number(n.posts||0),reels:Number(n.reels||0),stories:Number(n.stories||0)}}catch{}return null}
function weight(name,qty){const n=String(name||'').toLowerCase(),q=Math.max(1,Number(qty||1));if(n.includes('shoot'))return 4*q;if(n.includes('branding'))return 5*q;if(n.includes('newsletter'))return 2*q;if(n.includes('automaz'))return 4*q;if(n.includes('sito')||n.includes('web'))return 8*q;if(n.includes('ads'))return 3*q;return q}
function recurrenceStep(v){const x=String(v||'Mensile').toLowerCase();return x==='trimestrale'?3:x==='semestrale'?6:x==='annuale'?12:1}
function amountOf(s){return Math.max(0,Number(s.price||0))*Math.max(1,Number(s.quantity||1))}
function activeService(s){return !/terminat|annull|sospes|inattiv/i.test(String(s.status||'Attivo'))}
function isRecurring(s){return String(s.billing_type||'').toLowerCase()==='ricorrente'}
function isProject(s){return /progetto|una tantum/i.test(String(s.billing_type||''))}
const LOW_MAX=3.5,MEDIUM_MAX=6,WEIGHTS={post:1,reel:2,story:.25};
const PROJECT_MARGIN_HIGH=35,PROJECT_MARGIN_MEDIUM=60;

export async function onRequestGet({env}){
  const db=env.DB,now=new Date().toISOString().slice(0,10),month=now.slice(0,7),in30=new Date(Date.now()+30*864e5).toISOString().slice(0,10);
  const [cr,sr,fr,tr,or_,pr,lr]=await db.batch([
    db.prepare(`SELECT id,name,status FROM clients WHERE status='Attivo' ORDER BY name`),
    db.prepare(`SELECT cs.*,s.name service_name,s.category service_category,s.internal_cost FROM client_services cs LEFT JOIN services s ON s.id=cs.service_id ORDER BY cs.client_id,cs.id`),
    db.prepare(`SELECT * FROM freelance_payments ORDER BY date DESC,id DESC`),
    db.prepare(`SELECT * FROM transactions WHERE direction='Uscita' ORDER BY date DESC,id DESC`),
    db.prepare(`SELECT COUNT(*) v FROM payments p LEFT JOIN clients c ON c.id=p.client_id WHERE c.status='Attivo' AND (p.status='Scaduto' OR (p.status='Da pagare' AND p.due_date<?))`).bind(now),
    db.prepare(`SELECT COUNT(*) v FROM clients WHERE status='Attivo' AND package_end_date BETWEEN ? AND ?`).bind(now,in30),
    db.prepare(`SELECT COUNT(*) v FROM leads WHERE COALESCE(stage,'') NOT IN ('Cliente','Perso')`)
  ]);

  const clients=cr.results||[],services=sr.results||[],freelance=fr.results||[],expenses=tr.results||[];
  let social={posts:0,reels:0,stories:0,total:0};

  const recurringClients=clients.map(c=>{
    const rows=services.filter(r=>String(r.client_id)===String(c.id)&&activeService(r)&&isRecurring(r));
    let posts=0,reels=0,stories=0,points=0,monthlyValue=0,extras=[];
    for(const r of rows){
      const step=recurrenceStep(r.recurrence),monthlyAmount=amountOf(r)/step;
      monthlyValue+=monthlyAmount;
      const sb=parseSocial(r);
      if(sb){
        posts+=sb.posts/step;reels+=sb.reels/step;stories+=sb.stories/step;
        points+=(sb.posts*WEIGHTS.post+sb.reels*WEIGHTS.reel+sb.stories*WEIGHTS.story)/step;
      }else{
        const name=r.custom_name||r.service_name||'Servizio';
        extras.push(name);
        points+=weight(name,r.quantity)/step;
      }
    }
    social.posts+=posts;social.reels+=reels;social.stories+=stories;
    const pressure=rows.length&&monthlyValue>0?points/(monthlyValue/100):0;
    const risk=!rows.length?'Nessun ricorrente':monthlyValue<=0?'Da valutare':pressure>MEDIUM_MAX?'Alto':pressure>LOW_MAX?'Medio':'Basso';
    const score=!rows.length?0:Math.max(8,Math.min(100,pressure*12));
    const bits=[];if(posts)bits.push(`${Math.round(posts*10)/10} Post`);if(reels)bits.push(`${Math.round(reels*10)/10} Reel`);if(stories)bits.push(`${Math.round(stories*10)/10} Storie`);if(extras.length)bits.push(extras.slice(0,3).join(' + '));
    return {id:c.id,name:c.name,monthly_value:monthlyValue,score,risk,pressure:Number(pressure.toFixed(2)),points:Number(points.toFixed(2)),summary:bits.join(' · ')||'Nessun servizio ricorrente',services_count:rows.length};
  }).filter(c=>c.services_count>0);

  const projectRows=services.filter(s=>activeService(s)&&isProject(s)&&clients.some(c=>String(c.id)===String(s.client_id)));
  const projects=projectRows.map(s=>{
    const client=clients.find(c=>String(c.id)===String(s.client_id));
    const value=amountOf(s);
    const freelanceCost=freelance.filter(x=>String(x.client_service_id)===String(s.id)).reduce((sum,x)=>sum+Number(x.amount||0),0);
    const internalEstimated=Math.max(0,Number(s.internal_cost||0))*Math.max(1,Number(s.quantity||1));
    const directCost=freelanceCost+internalEstimated;
    const margin=value-directCost;
    const marginPct=value>0?margin/value*100:0;
    const hasCostData=freelanceCost>0||internalEstimated>0;
    const risk=!hasCostData?'Da valutare':marginPct<PROJECT_MARGIN_HIGH?'Alto':marginPct<PROJECT_MARGIN_MEDIUM?'Medio':'Basso';
    return {
      id:s.id,client_id:s.client_id,client_name:client?.name||'Cliente',name:s.custom_name||s.service_name||'Progetto',
      value,freelanceCost,internalEstimated,directCost,margin,marginPct:Number(marginPct.toFixed(1)),risk,
      start_date:s.start_date||'',due_date:s.due_date||'',status:s.status||'Attivo'
    };
  });

  social.total=social.posts+social.reels+social.stories;
  social.posts=Math.round(social.posts*10)/10;social.reels=Math.round(social.reels*10)/10;social.stories=Math.round(social.stories*10)/10;social.total=Math.round(social.total*10)/10;

  const projectValue=projects.reduce((s,x)=>s+x.value,0),projectFreelance=projects.reduce((s,x)=>s+x.freelanceCost,0),projectInternal=projects.reduce((s,x)=>s+x.internalEstimated,0),projectMargin=projects.reduce((s,x)=>s+x.margin,0);
  const freelanceMonth=freelance.filter(x=>String(x.date||'').slice(0,7)===month).reduce((s,x)=>s+Number(x.amount||0),0);
  const freelanceTotal=freelance.reduce((s,x)=>s+Number(x.amount||0),0);
  const agencyExpensesMonth=expenses.filter(x=>String(x.date||'').slice(0,7)===month).reduce((s,x)=>s+Number(x.amount||0),0);

  return Response.json({
    recurringClients,clients:recurringClients,projects,
    overdue:Number(or_.results?.[0]?.v||0),packages30:Number(pr.results?.[0]?.v||0),openLeads:Number(lr.results?.[0]?.v||0),
    social,
    projectSummary:{count:projects.length,value:projectValue,freelanceCost:projectFreelance,internalEstimated:projectInternal,margin:projectMargin,marginPct:projectValue>0?projectMargin/projectValue*100:0},
    freelance:{month:freelanceMonth,total:freelanceTotal,count:freelance.length},
    agencyExpensesMonth,
    guide:{lowMax:LOW_MAX,mediumMax:MEDIUM_MAX,weights:WEIGHTS,projectMarginHigh:PROJECT_MARGIN_HIGH,projectMarginMedium:PROJECT_MARGIN_MEDIUM}
  });
}
