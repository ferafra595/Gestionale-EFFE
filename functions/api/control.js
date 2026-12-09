
function preset(row){const name=[row.custom_name,row.service_name,row.package_name,row.package,row.name].filter(Boolean).join(' ');const m=name.match(/\b(essential|growth|premium)\b/i);if(!m)return null;return {posts:m[1].toLowerCase()==='premium'?3:2,reels:({essential:2,growth:4,premium:5})[m[1].toLowerCase()],stories:0}}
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
const LOW_MAX=7,MEDIUM_MAX=12,WEIGHTS={post:2,reel:5,story:1,carousel:3};
const PROJECT_MARGIN_HIGH=35,PROJECT_MARGIN_MEDIUM=60;

function readOverrides(v){try{return JSON.parse(v||'{}')||{}}catch{return {}}}
export async function onRequestPut({env,request}){
 const d=await request.json();const id=String(d.id||'');
 if(!/^(?:legacy-|project-)?\d+$/.test(id))return Response.json({error:'Valutazione non valida'},{status:400});
 const key='control_override_'+id;
 if(d.reset===true){await env.DB.prepare('DELETE FROM settings WHERE key=?').bind(key).run();return Response.json({ok:true})}
 const out={};for(const k of ['posts','reels','stories','carousels','extraPoints','freelanceCost','otherCost']){if(d[k]==null||d[k]==='')continue;const v=Number(d[k]);if(!Number.isFinite(v)||v<0||(['posts','reels','stories','carousels'].includes(k)&&!Number.isInteger(v)))return Response.json({error:'Valore non valido: '+k},{status:400});out[k]=v}
 await env.DB.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(key,JSON.stringify(out)).run();return Response.json({ok:true});
}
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
  const settings=(await db.prepare("SELECT key,value FROM settings WHERE key LIKE 'control_override_%'").all()).results||[];
 const overrides=Object.fromEntries(settings.map(x=>[x.key.slice('control_override_'.length),readOverrides(x.value)]));
 const ov=id=>overrides[String(id)]||{};
 const actual=(id,monthly=true)=>freelance.filter(x=>String(x.client_service_id)===String(id)&&(!monthly||String(x.date||'').slice(0,7)===month)).reduce((a,x)=>a+Number(x.amount||0),0);
 const cost=(o,paid)=>Math.max(paid,o.freelanceCost??0);
 let social={posts:0,reels:0,stories:0,total:0};

  const recurringServices=services
    .filter(r=>clients.some(c=>String(c.id)===String(r.client_id))&&activeService(r,now)&&isRecurring(r))
    .map(r=>{
      const client=clients.find(c=>String(c.id)===String(r.client_id));
      const step=recurrenceStep(r.recurrence);
      const monthlyValue=amountOf(r)/step;
      const o=ov(r.id),stored=parseSocial(r),base=stored&&(stored.posts||stored.reels||stored.stories)?stored:(preset(r)||stored);const sb=base||['posts','reels','stories','carousels'].some(k=>k in o)?{posts:o.posts??base?.posts??0,reels:o.reels??base?.reels??0,stories:o.stories??base?.stories??0,carousels:o.carousels??0}:null;
      let posts=0,reels=0,stories=0,points=0,workSummary='';
      if(sb){
        posts=sb.posts+sb.carousels;reels=sb.reels;stories=sb.stories;
        points=sb.posts*WEIGHTS.post+sb.reels*WEIGHTS.reel+sb.stories*WEIGHTS.story+sb.carousels*WEIGHTS.carousel;
        const bits=[];if(posts)bits.push(`${Math.round(posts*10)/10} Post`);if(reels)bits.push(`${Math.round(reels*10)/10} Reel`);if(stories)bits.push(`${Math.round(stories*10)/10} Storie`);
        workSummary=bits.join(' · ')||'Pacchetto social';
      }else{
        const name=r.custom_name||r.service_name||'Servizio';
        points=weight(name,r.quantity)/step;
        workSummary=name;
      }
      points+=o.extraPoints??0;
      const pressure=monthlyValue>0?points/(monthlyValue/100):0;
      const risk=monthlyValue<=0?'Da valutare':pressure>MEDIUM_MAX?'Alto':pressure>LOW_MAX?'Medio':'Basso';
      const paid=actual(r.id),freelanceMonthCost=cost(o,paid),otherCost=o.otherCost??0;
      const marginMonth=monthlyValue-freelanceMonthCost-otherCost;
      const marginPct=monthlyValue>0?marginMonth/monthlyValue*100:0;
      social.posts+=posts;social.reels+=reels;social.stories+=stories;
      return {
        id:r.id,client_id:r.client_id,client_name:client?.name||'Cliente',
        name:r.custom_name||r.service_name||'Servizio',
        category:r.service_category||'',recurrence:r.recurrence||'Mensile',
        monthly_value:Number(monthlyValue.toFixed(2)),points:Number(points.toFixed(2)),pressure:Number(pressure.toFixed(2)),risk,
        workSummary,composition:sb,override:o,paid,otherCost,freelanceMonthCost:Number(freelanceMonthCost.toFixed(2)),marginMonth:Number(marginMonth.toFixed(2)),marginPct:Number(marginPct.toFixed(1)),
        start_date:r.start_date||'',end_date:r.end_date||''
      };
    });


  const clientsWithStructuredRecurring=new Set(recurringServices.map(x=>String(x.client_id)));
  const legacyRecurringServices=clients
    .filter(c=>!clientsWithStructuredRecurring.has(String(c.id))&&Number(c.monthly_value||0)>0&&(!c.package_start_date||String(c.package_start_date)<=now)&&(!c.package_end_date||String(c.package_end_date)>=now))
    .map(c=>{
      const o=ov(`legacy-${c.id}`),raw=legacySocial(c),base=raw.posts||raw.reels||raw.stories?raw:(preset(c)||raw),sb={posts:o.posts??base.posts,reels:o.reels??base.reels,stories:o.stories??base.stories,carousels:o.carousels??0};
      const hasWorkData=sb.posts>0||sb.reels>0||sb.stories>0||sb.carousels>0||o.extraPoints>0;
      const points=sb.posts*WEIGHTS.post+sb.reels*WEIGHTS.reel+sb.stories*WEIGHTS.story+sb.carousels*WEIGHTS.carousel+(o.extraPoints??0);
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
        composition:sb,override:o,paid:0,otherCost:o.otherCost??0,freelanceMonthCost:cost(o,0),marginMonth:monthlyValue-cost(o,0)-(o.otherCost??0),marginPct:monthlyValue>0?(monthlyValue-cost(o,0)-(o.otherCost??0))/monthlyValue*100:0,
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
    const risk=rows.some(x=>x.risk==='Da completare')?'Da completare':monthlyValue<=0?'Da valutare':pressure>MEDIUM_MAX?'Alto':pressure>LOW_MAX?'Medio':'Basso';
    const marginMonth=rows.reduce((s,x)=>s+x.marginMonth,0);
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
    const o=ov(`project-${s.id}`),directCost=cost(o,freelanceCost)+(o.otherCost??0);
    const margin=value-directCost;
    const marginPct=value>0?margin/value*100:0;
    const hasCostData=freelanceCost>0||'freelanceCost' in o||'otherCost' in o;
    const risk=!hasCostData?'Da valutare':marginPct<PROJECT_MARGIN_HIGH?'Alto':marginPct<PROJECT_MARGIN_MEDIUM?'Medio':'Basso';
    return {
      id:s.id,client_id:s.client_id,client_name:client?.name||'Cliente',name:s.custom_name||s.service_name||'Progetto',
      value,freelanceCost,directCost,override:o,paid:freelanceCost,margin,marginPct:Number(marginPct.toFixed(1)),risk,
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
