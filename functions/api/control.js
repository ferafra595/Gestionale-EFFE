
function parseSocial(row){try{const n=JSON.parse(row?.notes||'{}');if(n.kind==='social_package')return {posts:Number(n.posts||0),reels:Number(n.reels||0),stories:Number(n.stories||0)}}catch{}return null}
function legacyNumber(row,kind){
  const keys=Object.keys(row||{});
  const aliases={
    posts:['posts','post','social_posts','package_posts','posts_count','post_count','content_posts'],
    reels:['reels','reel','social_reels','package_reels','reels_count','reel_count','content_reels'],
    stories:['stories','story','social_stories','package_stories','stories_count','story_count','content_stories']
  }[kind]||[];
  for(const key of aliases){if(row?.[key]!=null&&row[key]!=='')return Number(row[key]||0)}
  const rx=kind==='posts'?/post/i:kind==='reels'?/reel/i:/stor/i;
  for(const key of keys){
    if(!rx.test(key))continue;
    const v=Number(row[key]);
    if(Number.isFinite(v)&&v>=0)return v;
  }
  try{
    const n=JSON.parse(row?.notes||'{}');
    for(const key of aliases){if(n?.[key]!=null)return Number(n[key]||0)}
  }catch{}
  return 0;
}
function legacySocial(row){
  return {posts:legacyNumber(row,'posts'),reels:legacyNumber(row,'reels'),stories:legacyNumber(row,'stories')}
}

function weight(name,qty){const n=String(name||'').toLowerCase(),q=Math.max(1,Number(qty||1));if(n.includes('shoot'))return 4*q;if(n.includes('branding'))return 5*q;if(n.includes('newsletter'))return 2*q;if(n.includes('automaz'))return 4*q;if(n.includes('sito')||n.includes('web'))return 8*q;if(n.includes('ads'))return 3*q;return q}
function recurrenceStep(v){const x=String(v||'Mensile').toLowerCase();return x==='trimestrale'?3:x==='semestrale'?6:x==='annuale'?12:1}
function amountOf(s){return Math.max(0,Number(s.price||0))*Math.max(1,Number(s.quantity||1))}
function activeService(s,now='9999-12-31'){if(/terminat|annull|sospes|inattiv/i.test(String(s.status||'Attivo')))return false;if(s.start_date&&String(s.start_date)>now)return false;if(s.billing_restart_date&&String(s.billing_restart_date)>now)return false;if(s.end_date&&String(s.end_date)<now)return false;return true}
function isRecurring(s){return String(s.billing_type||'').toLowerCase()==='ricorrente'}
function isProject(s){return /progetto|una tantum/i.test(String(s.billing_type||''))}
const LOW_MAX=3.5,MEDIUM_MAX=6,WEIGHTS={post:1,reel:2,story:.25};
const PROJECT_MARGIN_HIGH=35,PROJECT_MARGIN_MEDIUM=60;

export async function onRequestGet({env}){
  const db=env.DB,now=new Date().toISOString().slice(0,10),month=now.slice(0,7),in30=new Date(Date.now()+30*864e5).toISOString().slice(0,10);
  const [cr,sr,fr,tr,or_,pr,lr]=await db.batch([
    db.prepare(`SELECT * FROM clients WHERE status='Attivo' ORDER BY name`),
    db.prepare(`SELECT cs.*,s.name service_name,s.category service_category,s.internal_cost FROM client_services cs LEFT JOIN services s ON s.id=cs.service_id ORDER BY cs.client_id,cs.id`),
    db.prepare(`SELECT * FROM freelance_payments ORDER BY date DESC,id DESC`),
    db.prepare(`SELECT * FROM transactions WHERE direction='Uscita' ORDER BY date DESC,id DESC`),
    db.prepare(`SELECT COUNT(*) v FROM payments p LEFT JOIN clients c ON c.id=p.client_id WHERE c.status='Attivo' AND (p.status='Scaduto' OR (p.status='Da pagare' AND p.due_date<?))`).bind(now),
    db.prepare(`SELECT COUNT(*) v FROM clients WHERE status='Attivo' AND package_end_date BETWEEN ? AND ?`).bind(now,in30),
    db.prepare(`SELECT COUNT(*) v FROM leads WHERE COALESCE(stage,'') NOT IN ('Cliente','Perso')`)
  ]);

  const clients=cr.results||[],services=sr.results||[],freelance=fr.results||[],expenses=tr.results||[];
  let social={posts:0,reels:0,stories:0,total:0};

  const recurringServices=services
    .filter(r=>clients.some(c=>String(c.id)===String(r.client_id))&&activeService(r,now)&&isRecurring(r))
    .map(r=>{
      const client=clients.find(c=>String(c.id)===String(r.client_id));
      const step=recurrenceStep(r.recurrence);
      const monthlyValue=amountOf(r)/step;
      const sb=parseSocial(r);
      let posts=0,reels=0,stories=0,points=0,workSummary='';
      if(sb){
        posts=sb.posts/step;reels=sb.reels/step;stories=sb.stories/step;
        points=(sb.posts*WEIGHTS.post+sb.reels*WEIGHTS.reel+sb.stories*WEIGHTS.story)/step;
        const bits=[];if(posts)bits.push(`${Math.round(posts*10)/10} Post`);if(reels)bits.push(`${Math.round(reels*10)/10} Reel`);if(stories)bits.push(`${Math.round(stories*10)/10} Storie`);
        workSummary=bits.join(' · ')||'Pacchetto social';
      }else{
        const name=r.custom_name||r.service_name||'Servizio';
        points=weight(name,r.quantity)/step;
        workSummary=name;
      }
      const pressure=monthlyValue>0?points/(monthlyValue/100):0;
      const risk=monthlyValue<=0?'Da valutare':pressure>MEDIUM_MAX?'Alto':pressure>LOW_MAX?'Medio':'Basso';
      const freelanceMonthCost=freelance.filter(x=>String(x.client_service_id)===String(r.id)&&String(x.date||'').slice(0,7)===month).reduce((sum,x)=>sum+Number(x.amount||0),0);
      const marginMonth=monthlyValue-freelanceMonthCost;
      const marginPct=monthlyValue>0?marginMonth/monthlyValue*100:0;
      social.posts+=posts;social.reels+=reels;social.stories+=stories;
      return {
        id:r.id,client_id:r.client_id,client_name:client?.name||'Cliente',
        name:r.custom_name||r.service_name||'Servizio',
        category:r.service_category||'',recurrence:r.recurrence||'Mensile',
        monthly_value:Number(monthlyValue.toFixed(2)),points:Number(points.toFixed(2)),pressure:Number(pressure.toFixed(2)),risk,
        workSummary,freelanceMonthCost:Number(freelanceMonthCost.toFixed(2)),marginMonth:Number(marginMonth.toFixed(2)),marginPct:Number(marginPct.toFixed(1)),
        start_date:r.start_date||'',end_date:r.end_date||''
      };
    });


  const clientsWithStructuredRecurring=new Set(recurringServices.map(x=>String(x.client_id)));
  const legacyRecurringServices=clients
    .filter(c=>!clientsWithStructuredRecurring.has(String(c.id))&&Number(c.monthly_value||0)>0&&(!c.package_start_date||String(c.package_start_date)<=now)&&(!c.package_end_date||String(c.package_end_date)>=now))
    .map(c=>{
      const sb=legacySocial(c);
      const hasWorkData=sb.posts>0||sb.reels>0||sb.stories>0;
      const points=sb.posts*WEIGHTS.post+sb.reels*WEIGHTS.reel+sb.stories*WEIGHTS.story;
      const monthlyValue=Number(c.monthly_value||0);
      const pressure=monthlyValue>0&&hasWorkData?points/(monthlyValue/100):0;
      const risk=!hasWorkData?'Da completare':pressure>MEDIUM_MAX?'Alto':pressure>LOW_MAX?'Medio':'Basso';
      const bits=[];if(sb.posts)bits.push(`${sb.posts} Post`);if(sb.reels)bits.push(`${sb.reels} Reel`);if(sb.stories)bits.push(`${sb.stories} Storie`);
      social.posts+=sb.posts;social.reels+=sb.reels;social.stories+=sb.stories;
      return {
        id:`legacy-${c.id}`,client_id:c.id,client_name:c.name,name:'Pacchetto ricorrente legacy',
        category:'Legacy',recurrence:'Mensile',monthly_value:Number(monthlyValue.toFixed(2)),
        points:Number(points.toFixed(2)),pressure:Number(pressure.toFixed(2)),risk,
        workSummary:bits.join(' · ')||'Dettaglio contenuti non disponibile nel modello legacy',
        freelanceMonthCost:0,marginMonth:Number(monthlyValue.toFixed(2)),marginPct:100,
        start_date:c.package_start_date||c.start_date||'',end_date:c.package_end_date||c.end_date||'',legacy:true
      };
    });

  recurringServices.push(...legacyRecurringServices);

  const recurringClients=clients.map(c=>{
    const rows=recurringServices.filter(r=>String(r.client_id)===String(c.id));
    if(!rows.length)return null;
    const monthlyValue=rows.reduce((s,x)=>s+x.monthly_value,0);
    const points=rows.reduce((s,x)=>s+x.points,0);
    const freelanceMonthCost=rows.reduce((s,x)=>s+x.freelanceMonthCost,0);
    const pressure=monthlyValue>0?points/(monthlyValue/100):0;
    const risk=monthlyValue<=0?'Da valutare':pressure>MEDIUM_MAX?'Alto':pressure>LOW_MAX?'Medio':'Basso';
    const marginMonth=monthlyValue-freelanceMonthCost;
    return {
      id:c.id,name:c.name,monthly_value:Number(monthlyValue.toFixed(2)),points:Number(points.toFixed(2)),
      pressure:Number(pressure.toFixed(2)),risk,services_count:rows.length,
      freelanceMonthCost:Number(freelanceMonthCost.toFixed(2)),marginMonth:Number(marginMonth.toFixed(2)),
      summary:rows.map(x=>x.name).slice(0,4).join(' · ')
    };
  }).filter(Boolean);

  const projectRows=services.filter(s=>activeService(s,now)&&isProject(s)&&clients.some(c=>String(c.id)===String(s.client_id)));
  const projects=projectRows.map(s=>{
    const client=clients.find(c=>String(c.id)===String(s.client_id));
    const value=amountOf(s);
    const freelanceCost=freelance.filter(x=>String(x.client_service_id)===String(s.id)).reduce((sum,x)=>sum+Number(x.amount||0),0);
    const directCost=freelanceCost;
    const margin=value-directCost;
    const marginPct=value>0?margin/value*100:0;
    const hasCostData=freelanceCost>0;
    const risk=!hasCostData?'Da valutare':marginPct<PROJECT_MARGIN_HIGH?'Alto':marginPct<PROJECT_MARGIN_MEDIUM?'Medio':'Basso';
    return {
      id:s.id,client_id:s.client_id,client_name:client?.name||'Cliente',name:s.custom_name||s.service_name||'Progetto',
      value,freelanceCost,directCost,margin,marginPct:Number(marginPct.toFixed(1)),risk,
      start_date:s.start_date||'',due_date:s.due_date||'',status:s.status||'Attivo'
    };
  });

  social.total=social.posts+social.reels+social.stories;
  social.posts=Math.round(social.posts*10)/10;social.reels=Math.round(social.reels*10)/10;social.stories=Math.round(social.stories*10)/10;social.total=Math.round(social.total*10)/10;

  const projectValue=projects.reduce((s,x)=>s+x.value,0),projectFreelance=projects.reduce((s,x)=>s+x.freelanceCost,0),evaluableProjects=projects.filter(x=>x.risk!=='Da valutare'),projectEvaluableValue=evaluableProjects.reduce((s,x)=>s+x.value,0),projectMargin=evaluableProjects.reduce((s,x)=>s+x.margin,0);
  const freelanceMonth=freelance.filter(x=>String(x.date||'').slice(0,7)===month).reduce((s,x)=>s+Number(x.amount||0),0);
  const freelanceTotal=freelance.reduce((s,x)=>s+Number(x.amount||0),0);
  const agencyExpensesMonth=expenses.filter(x=>String(x.date||'').slice(0,7)===month).reduce((s,x)=>s+Number(x.amount||0),0);

  return Response.json({
    recurringServices,recurringClients,clients:recurringClients,projects,
    overdue:Number(or_.results?.[0]?.v||0),packages30:Number(pr.results?.[0]?.v||0),openLeads:Number(lr.results?.[0]?.v||0),
    social,
    projectSummary:{count:projects.length,value:projectValue,evaluableCount:evaluableProjects.length,evaluableValue:projectEvaluableValue,freelanceCost:projectFreelance,margin:projectMargin,marginPct:projectEvaluableValue>0?projectMargin/projectEvaluableValue*100:0},
    freelance:{month:freelanceMonth,total:freelanceTotal,count:freelance.length},
    agencyExpensesMonth,
    guide:{lowMax:LOW_MAX,mediumMax:MEDIUM_MAX,weights:WEIGHTS,projectMarginHigh:PROJECT_MARGIN_HIGH,projectMarginMedium:PROJECT_MARGIN_MEDIUM}
  });
}
