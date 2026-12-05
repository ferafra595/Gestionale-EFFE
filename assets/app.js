const $=(s,r=document)=>r.querySelector(s); const $$=(s,r=document)=>[...r.querySelectorAll(s)];
const fmtEUR=v=>new Intl.NumberFormat('it-IT',{style:'currency',currency:'EUR'}).format(Number(v||0));
const fmtDate=v=>v?new Intl.DateTimeFormat('it-IT',{dateStyle:'medium'}).format(new Date(v+'T00:00:00')):'—';
const today=()=>new Date().toISOString().slice(0,10);
const monthKey=()=>new Date().toISOString().slice(0,7);
const esc=s=>String(s??'').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
const icons={dashboard:'⌂',appointments:'◷',leads:'◎',clients:'◈',services:'◫',quotes:'▤',contracts:'▣',invoices:'€',payments:'⇄',expenses:'−',subscriptions:'⟳',equipment:'◆',documents:'▧',reports:'◩',analytics:'∿',control:'✦',deadlines:'◷',settings:'⚙'};
const nav=[['','dashboard','Dashboard'],['CRM','appointments','Appuntamenti'],['','leads','Lead'],['','clients','Clienti'],['COMMERCIALE','services','Servizi'],['','quotes','Preventivi'],['','contracts','Contratti'],['AMMINISTRAZIONE','invoices','Fatture'],['','payments','Pagamenti'],['','expenses','Entrate / Uscite'],['','subscriptions','Abbonamenti'],['','deadlines','Scadenze'],['AGENZIA','equipment','Attrezzatura'],['','documents','Documenti'],['','reports','Report'],['','analytics','Statistiche'],['','control','Controllo Agenzia'],['','settings','Impostazioni']];
const meta={
 clients:{title:'Clienti',desc:'Anagrafica e stato dei rapporti. Canone e durata si gestiscono dal Pacchetto.',entity:'clients',cols:[['name','Cliente'],['status','Stato'],['relationship_type','Rapporto'],['monthly_value','Canone'],['package_start_date','Inizio pacchetto'],['package_end_date','Fine pacchetto']],fields:[['name','Nome cliente','text',1],['contact_name','Referente','text'],['phone','Telefono','text'],['email','Email','email'],['address','Indirizzo','text',1],['vat','P.IVA / CF','text'],['status','Stato','select:Lead|Attivo|Pausa|Disattivato|Terminato|Perso'],['relationship_type','Rapporto','select:Mensile|Una tantum|A progetto|Annuale|A consumo|Personalizzato|Da definire'],['source','Canale acquisizione','text'],['notes','Note','textarea',1]]},
 leads:{title:'CRM Lead',desc:'Dal primo contatto al cliente. Impostando lo stato “Cliente” viene creato automaticamente in Clienti.',entity:'leads',cols:[['name','Lead'],['stage','Fase'],['service_interest','Interesse'],['expected_value','Valore'],['next_contact','Prossimo contatto']],fields:[['name','Nome / attività','text',1],['contact_name','Referente','text'],['phone','Telefono','text'],['email','Email','email'],['source','Origine lead','text'],['service_interest','Servizio interessato','text'],['stage','Fase','select:Nuovo lead|Da contattare|Contattato|Appuntamento|Preventivo|Negoziazione|Cliente|Perso'],['expected_value','Valore previsto','number'],['probability','Probabilità %','number'],['next_contact','Prossimo contatto','date'],['notes','Note','textarea',1]]},
 services:{title:'Servizi EFFE',desc:'Catalogo flessibile dei servizi. I prezzi restano sempre modificabili nei preventivi.',entity:'services',cols:[['name','Servizio'],['category','Categoria'],['indicative_price','Prezzo indicativo'],['unit','Unità']],fields:[['name','Nome servizio','text',1],['category','Categoria','text'],['indicative_price','Prezzo indicativo','number'],['internal_cost','Costo interno indicativo','number'],['unit','Unità','select:mese|una tantum|contenuto|giornata|ora|progetto|personalizzato'],['description','Descrizione','textarea',1]]},
 contracts:{title:'Contratti',desc:'Archivio dei contratti con durata, valore e scadenze.',entity:'contracts',cols:[['title','Contratto'],['client_name','Cliente'],['status','Stato'],['value','Valore'],['end_date','Scadenza']],fields:[['client_id','Cliente','client'],['title','Titolo contratto','text',1],['type','Tipo','select:Social Media|ADS|Sito Web|Foto / Video|Marketing completo|Personalizzato'],['status','Stato','select:Bozza|Inviato|Firmato|Scaduto|Annullato'],['value','Valore','number'],['start_date','Decorrenza','date'],['end_date','Scadenza','date'],['payment_terms','Modalità pagamento','text',1],['body','Condizioni / testo','textarea',1]]},
 invoices:{title:'Fatture',desc:'Registro interno delle fatture emesse e relativo stato pagamento.',entity:'invoices',cols:[['number','Numero'],['client_name','Cliente'],['issue_date','Data'],['total','Totale'],['status','Stato']],fields:[['client_id','Cliente','client'],['number','Numero fattura','text'],['issue_date','Data emissione','date'],['due_date','Scadenza','date'],['subtotal','Imponibile','number'],['vat_rate','IVA %','number'],['total','Totale','number'],['status','Stato','select:Pagata|In attesa|Scaduta|Annullata'],['payment_date','Data pagamento','date'],['payment_method','Metodo pagamento','text'],['notes','Note','textarea',1]]},
 payments:{title:'Pagamenti',desc:'Canoni automatici mensili, incassi, acconti, saldi e rimborsi.',entity:'payments',cols:[['client_name','Cliente'],['type','Tipo'],['amount','Importo'],['due_date','Scadenza'],['status','Stato']],fields:[['client_id','Cliente','client'],['type','Tipo','select:Canone|Acconto|Saldo|Rata|Rimborso|Altro'],['amount','Importo','number'],['due_date','Scadenza','date'],['paid_date','Data pagamento','date'],['status','Stato','select:Pagato|Parzialmente pagato|Da pagare|Scaduto|Annullato'],['method','Metodo','text'],['reference','Riferimento','text'],['notes','Note','textarea',1]]},
 subscriptions:{title:'Abbonamenti',desc:'Costi ricorrenti e una tantum sincronizzati automaticamente con le spese.',entity:'subscriptions',cols:[['name','Abbonamento'],['category','Categoria'],['amount','Costo'],['frequency','Frequenza'],['renewal_date','Prossimo addebito']],fields:[['name','Nome','text',1],['category','Categoria','select:Software|Hosting|Dominio|Telefonia|Formazione|Cloud|Altro'],['amount','Costo per addebito','number'],['frequency','Frequenza','select:Mensile|Trimestrale|Semestrale|Annuale|Una tantum'],['start_date','Data inizio','date'],['status','Stato','select:Attivo|In prova|Chiuso'],['notes','Note','textarea',1]]},
 equipment:{title:'Attrezzatura',desc:'Inventario EFFE: valore, garanzia, stato e seriali.',entity:'equipment',cols:[['name','Attrezzatura'],['category','Categoria'],['purchase_cost','Costo'],['status','Stato'],['warranty_end','Garanzia']],fields:[['name','Nome','text',1],['category','Categoria','select:Fotocamera|Smartphone|Computer|Drone|Microfono|Luci|Treppiede|Gimbal|Storage|Accessori|Altro'],['purchase_cost','Costo acquisto','number'],['purchase_date','Data acquisto','date'],['warranty_end','Fine garanzia','date'],['serial','Numero seriale','text'],['status','Stato','select:Operativo|Manutenzione|Dismesso'],['notes','Note','textarea',1]]},
 reports:{title:'Report',desc:'Report mensili cliente con KPI, attività e prossime azioni.',entity:'reports',cols:[['title','Report'],['client_name','Cliente'],['period','Periodo'],['reach','Reach'],['leads','Lead']],fields:[['client_id','Cliente','client'],['title','Titolo','text',1],['period','Periodo','month'],['followers','Follower','number'],['reach','Reach','number'],['views','Visualizzazioni','number'],['interactions','Interazioni','number'],['contents','Contenuti pubblicati','number'],['ad_spend','Spesa ADS','number'],['leads','Lead','number'],['cpl','CPL','number'],['worked','Attività effettuate','textarea',1],['wins','Cosa ha funzionato','textarea',1],['improve','Cosa migliorare','textarea',1],['next_strategy','Strategia prossimo mese','textarea',1]]}
};
const state={page:'dashboard',clients:[],cache:{},session:null,apiCache:new Map(),lastPaymentSync:0,lastSubscriptionSync:0};
function clearApiCache(){state.apiCache.clear()}
async function api(url,opt={}){const method=String(opt.method||'GET').toUpperCase(),controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);try{const r=await fetch(url,{headers:{'Content-Type':'application/json',...(opt.headers||{})},...opt,signal:opt.signal||controller.signal});if(r.status===401){renderLogin();throw new Error('Sessione scaduta')}const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'Errore');if(method!=='GET')clearApiCache();return d}catch(e){if(e?.name==='AbortError')throw new Error('Richiesta troppo lenta. Riprova.');throw e}finally{clearTimeout(timer)}}
async function apiCached(url,ttl=20000){const now=Date.now(),hit=state.apiCache.get(url);if(hit&&now-hit.time<ttl)return hit.data;const data=await api(url);state.apiCache.set(url,{time:now,data});return data}
async function syncPayments(force=false){const now=Date.now();if(!force&&now-state.lastPaymentSync<60000)return null;const d=await api('/api/payments/sync',{method:'POST'});state.lastPaymentSync=now;return d}
async function syncSubscriptions(force=false){const now=Date.now();if(!force&&now-state.lastSubscriptionSync<300000)return null;const d=await api('/api/subscriptions/sync',{method:'POST'});state.lastSubscriptionSync=now;return d}
async function init(){try{state.session=await api('/api/session');if(!state.session.authenticated)return renderLogin();if(sessionStorage.getItem('effe_bootstrap_v28')!=='1'){await api('/api/bootstrap',{method:'POST'});sessionStorage.setItem('effe_bootstrap_v28','1')}await loadClients();renderShell();navigate(location.hash.slice(1)||'dashboard');if(Date.now()-Number(sessionStorage.getItem('effe_last_sync')||0)>300000)setTimeout(async()=>{try{await Promise.all([syncPayments(true),syncSubscriptions(true)]);sessionStorage.setItem('effe_last_sync',String(Date.now()))}catch{}},350)}catch(e){console.error(e);renderLogin()}}
function renderLogin(){$('#app').innerHTML=`<div class="login-shell"><form class="login-card" id="loginForm"><img class="login-logo" src="/assets/logo-white.png"><h1>EFFE OS</h1><p class="sub">Digital Strategy Management System</p><div class="field"><label>Password amministratore</label><input class="input" id="password" type="password" autocomplete="current-password" required></div><button class="btn btn-primary btn-block">Accedi al gestionale</button><p class="small muted" style="margin-top:16px">Accesso interno EFFE Digital Strategy</p></form></div>`;$('#loginForm').onsubmit=async e=>{e.preventDefault();try{await api('/api/login',{method:'POST',body:JSON.stringify({password:$('#password').value})});location.reload()}catch(err){toast(err.message)}}}
function renderShell(){let sections='';for(const [section,id,label] of nav){if(section)sections+=`<div class="nav-section">${section}</div>`;sections+=`<button class="nav-item" data-page="${id}"><span class="nav-icon">${icons[id]}</span>${label}</button>`}$('#app').innerHTML=`<div class="shell"><aside class="sidebar" id="sidebar"><div class="brand"><img src="/assets/logo-white.png"><div><strong>EFFE OS</strong><small>Digital Strategy</small></div></div>${sections}</aside><main class="main"><header class="topbar"><button class="btn btn-ghost mobile-toggle" id="menuBtn">☰</button><div class="search"><span>⌕</span><input class="input" id="globalSearch" placeholder="Cerca clienti, lead, preventivi..."></div><div class="top-actions"><button class="btn btn-ghost hide-mobile" id="quickAdd">＋ Nuovo</button><button class="btn btn-ghost" id="logout">Esci</button></div></header><div class="content" id="content"></div></main></div>`;$$('.nav-item').forEach(b=>b.onclick=()=>navigate(b.dataset.page));$('#menuBtn').onclick=()=>$('#sidebar').classList.toggle('open');$('#logout').onclick=async()=>{await api('/api/logout',{method:'POST'});location.reload()};$('#quickAdd').onclick=()=>quickAdd();$('#globalSearch').addEventListener('input',debounce(globalSearch,250))}
async function loadClients(){const d=await api('/api/data/clients');state.clients=d.items||[]}
function navigate(page){if(!page)page='dashboard';if(location.hash.slice(1)!==page){location.hash=page;return}state.page=page;$$('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.page===page));$('#sidebar')?.classList.remove('open');if(page==='dashboard')return dashboard();if(page==='appointments')return appointmentsPage();if(page==='leads')return crmPage();if(page==='clients')return clientsPage();if(page==='deadlines')return deadlinesPage();if(page==='payments')return paymentsPage();if(page==='expenses')return financePage();if(page==='subscriptions')return subscriptionsPage();if(page==='quotes')return quotesPage();if(page==='documents')return documentsPage();if(page==='reports')return reportsPage();if(page==='analytics')return analyticsPage();if(page==='control')return controlPage();if(page==='settings')return settingsPage();if(meta[page])return genericPage(page);$('#content').innerHTML='<div class="empty">Sezione in preparazione.</div>'}
async function copyKiraBriefing(){
  const button=$('#copyKiraBriefing');
  if(button){button.disabled=true;button.textContent='Preparazione briefing…'}
  try{
    const [dashboardData,deadlinesData,workItems]=await Promise.all([
      api('/api/dashboard'),api('/api/deadlines'),api('/api/kira/work-items')
    ]);
    const isOpen=x=>!['completato','completata','annullato','annullata','archiviato','pubblicato'].includes(String(x||'').trim().toLowerCase());
    const safe=x=>String(x??'').replace(/[\r\n\t]+/g,' ').slice(0,180);
    const tasks=(workItems.tasks||[]).filter(x=>isOpen(x.status)).slice(0,50).map(x=>
      '- '+safe(x.client_name||'Agenzia')+' | '+safe(x.title)+' | '+safe(x.priority||'')+' | '+safe(x.due_date||'senza data')+' | '+safe(x.status||'')
    );
    const content=(workItems.content||[]).filter(x=>isOpen(x.status)).slice(0,50).map(x=>
      '- '+safe(x.client_name||'Agenzia')+' | '+safe(x.title||x.type||'Contenuto')+' | '+safe(x.type||'')+' | '+safe(x.date||'senza data')+' | '+safe(x.status||'')
    );
    const deadlines=(deadlinesData.items||[]).slice(0,35).map(x=>
      '- '+safe(x.kind||'Scadenza')+' | '+safe(x.client_name||'Agenzia')+' | '+safe(x.date||'')+' | '+safe(x.urgency||'')
    );
    const report=[
      'K.I.R.A. — EFFE OS: briefing operativo esportato manualmente',
      'Generato: '+new Date().toLocaleString('it-IT'),
      'Clienti attivi: '+Number(dashboardData.activeClients||0),
      'MRR: '+fmtEUR(dashboardData.mrr),
      'Da incassare nel mese: '+fmtEUR(dashboardData.pendingMonth),
      'Incassi scaduti (conteggio): '+Number(dashboardData.overduePayments||0),
      'Lead da ricontattare: '+Number(dashboardData.dueLeads||0),
      'Pacchetti in scadenza: '+Number(dashboardData.endingPackages||0),
      'Report mancanti: '+Number(dashboardData.missingReports||0),
      '',
      'ATTIVITÀ APERTE (fino a 50):',...(tasks.length?tasks:['- Nessuna']),
      '',
      'CONTENUTI IN LAVORAZIONE (fino a 50):',...(content.length?content:['- Nessuno']),
      '',
      'SCADENZE (fino a 35):',...(deadlines.length?deadlines:['- Nessuna']),
      '',
      'Nota: riepilogo limitato, destinato esclusivamente alla chat privata K.I.R.A. Esclusi password, recapiti, indirizzi, documenti e note interne.'
    ].join('\n');
    try{
      if(!navigator.clipboard?.writeText)throw new Error('Clipboard non disponibile');
      await navigator.clipboard.writeText(report);
      toast('Briefing copiato. Incollalo nella chat con K.I.R.A.');
    }catch(clipboardError){
      const blob=new Blob([report],{type:'text/plain;charset=utf-8'});
      const link=document.createElement('a');const url=URL.createObjectURL(blob);
      link.href=url;link.download='effe-briefing-kira.txt';document.body.append(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),3000);
      toast('Briefing scaricato. Puoi allegarlo alla chat con K.I.R.A.');
    }
  }catch(error){
    toast('Impossibile preparare il briefing: '+String(error.message||error));
  }finally{
    if(button){button.disabled=false;button.textContent='Copia briefing per K.I.R.A.'}
  }
}
async function dashboard(){
  try{
    try{await syncSubscriptions(false)}catch(e){console.warn('Sync abbonamenti dashboard:',e)}
    const d=await apiCached('/api/dashboard',12000);
    const actionHtml=(d.actions||[]).slice(0,10).map(a=>`<button class="decision-row" data-page="${esc(a.page||'dashboard')}"><span class="decision-dot ${esc(a.level||'info')}"></span><div class="grow"><div class="strong">${esc(a.title)}</div><div class="small muted">${esc(a.text||'')}</div></div><span class="badge ${esc(a.level||'info')}">${a.level==='danger'?'Urgente':a.level==='warn'?'Da vedere':'Azione'}</span></button>`).join('');
    $('#content').innerHTML=`${dashboardAppointmentsBlock(d.appointmentsToday||[],d.appointmentsTomorrow||[])}
    <div class="hero dashboard-hero" style="margin-top:16px"><div><div class="eyebrow">EFFE DIGITAL STRATEGY</div><h1>Cabina di controllo</h1><p>Incassi, clienti, CRM e scadenze. Qui vedi solo ciò che richiede attenzione.</p><button class="btn btn-ghost" id="copyKiraBriefing" type="button" style="margin-top:12px">Copia briefing per K.I.R.A.</button></div><img class="hero-logo" src="/assets/logo-white.png"></div>
    <div class="grid grid-kpi dashboard-kpis">${kpi('Previsto questo mese',fmtEUR(d.expectedMonth),'Rate del mese')}${kpi('Incassato del mese',fmtEUR(d.paidMonth),'Pagamenti confermati')}${kpi('Da incassare nel mese',fmtEUR(d.pendingMonth),'Ancora aperto')}${kpi('MRR attivo',fmtEUR(d.mrr),'Canoni ricorrenti')}${kpi('Clienti attivi',d.activeClients,'Portafoglio corrente')}${kpi('Follow-up CRM',d.dueLeads||0,'Scaduti o da fare oggi')}</div>
    <div class="grid two-col dashboard-main" style="margin-top:16px"><div class="card"><div class="section-title"><div><h2>Piano operativo automatico</h2><span>Incassi, follow-up e scadenze rilevati dal gestionale, senza inserire attività a mano</span></div><button class="btn btn-ghost" id="openDeadlines">Tutte le scadenze</button></div><div class="decision-list">${actionHtml||'<div class="empty">Nessuna azione urgente. Tutto sotto controllo.</div>'}</div></div><div class="card"><div class="section-title"><div><h2>Stato agenzia</h2><span>Controllo sintetico</span></div></div><div class="score"><div class="score-ring" style="--score:${d.healthScore||0}"><div class="score-inner">${d.healthScore||0}</div></div><div><div class="strong">${d.healthScore>=80?'Ottimo andamento':d.healthScore>=60?'Situazione buona':'Richiede attenzione'}</div><p class="small muted">Incassi, scadenze, follow-up e report mensili.</p></div></div><div class="metric-row" style="margin-top:18px"><div class="metric"><b>${d.overduePayments||0}</b><span>incassi scaduti</span></div><div class="metric"><b>${d.endingPackages||0}</b><span>pacchetti entro 30 gg</span></div><div class="metric"><b>${d.openLeads||0}</b><span>lead aperti</span></div></div></div></div>
    <div class="card" style="margin-top:16px"><div class="section-title"><div><h2>Andamento incassi</h2><span>Ultimi 6 mesi</span></div><div class="small muted">Utile mese: <b style="color:var(--text)">${fmtEUR(d.profitMonth)}</b></div></div>${lineChart(d.monthly||[])}</div>`;
    $$('.decision-row').forEach(b=>b.onclick=()=>navigate(b.dataset.page));$('#copyKiraBriefing')?.addEventListener('click',copyKiraBriefing);$('#openDeadlines')?.addEventListener('click',()=>navigate('deadlines'));$('#openAppointments')?.addEventListener('click',()=>navigate('appointments'));$('#sendAppointmentsWhatsapp')?.addEventListener('click',()=>sendAppointmentWhatsapp());
  }catch(e){pageLoadError('Dashboard',e)}
}

function appointmentTimeLabel(a){const start=a.start_time?String(a.start_time).slice(0,5):'—';const end=a.end_time?`–${String(a.end_time).slice(0,5)}`:'';return `${start}${end}`}
function dashboardDateLabel(dateKey){const d=new Date(`${dateKey}T12:00:00`);return new Intl.DateTimeFormat('it-IT',{weekday:'long',day:'numeric',month:'long'}).format(d)}
function dashboardTomorrowKey(){const d=new Date(`${today()}T12:00:00`);d.setDate(d.getDate()+1);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
function appointmentReminderRows(rows,emptyText='Nessun appuntamento previsto.'){if(!rows?.length)return `<div class="appointment-empty-state"><div class="appointment-empty-icon">✓</div><div><div class="strong">Agenda libera</div><div class="small muted">${esc(emptyText)}</div></div></div>`;return rows.map((a,i)=>`<div class="appointment-mini ${i===0?'is-first':''}"><div class="appointment-timebox"><span class="appointment-time-main">${esc(String(a.start_time||'').slice(0,5)||'—')}</span>${a.end_time?`<span class="appointment-time-end">${esc(String(a.end_time).slice(0,5))}</span>`:''}</div><div class="grow appointment-mini-copy"><div class="strong appointment-mini-title">${esc(a.title||a.client_name||'Appuntamento')}</div><div class="appointment-mini-meta">${a.client_name?`<span>Cliente: ${esc(a.client_name)}</span>`:''}${a.type?`<span>${esc(a.type)}</span>`:''}${a.location?`<span>${esc(a.location)}</span>`:''}</div></div><div class="appointment-mini-status">${statusBadge(a.status||'Confermato')}</div></div>`).join('')}
function dashboardAppointmentsBlock(todayRows,tomorrowRows){const todayKey=today(),tomorrowKey=dashboardTomorrowKey(),total=todayRows.length+tomorrowRows.length;const next=todayRows[0]||tomorrowRows[0]||null;return `<div class="card appointment-reminder-card"><div class="appointment-dashboard-head"><div><div class="eyebrow">AGENDA</div><h2>Appuntamenti</h2><p>Quello che hai in programma oggi e domani, subito visibile.</p></div><div class="appointment-actions"><button class="btn btn-ghost" id="openAppointments">Apri calendario</button><button class="btn btn-primary" id="sendAppointmentsWhatsapp">WhatsApp</button></div></div><div class="appointment-summary-strip"><div><span>Oggi</span><b>${todayRows.length}</b></div><div><span>Domani</span><b>${tomorrowRows.length}</b></div><div class="appointment-summary-next"><span>Prossimo</span><b>${next?`${esc(appointmentTimeLabel(next))} · ${esc(next.title||next.client_name||'Appuntamento')}`:'Nessun appuntamento'}</b></div></div><div class="appointment-reminder-grid"><section class="appointment-day-card today-card"><div class="appointment-day-heading"><div class="appointment-day-icon">O</div><div><div class="appointment-day-kicker">OGGI</div><h3>${esc(dashboardDateLabel(todayKey))}</h3></div><span class="appointment-count">${todayRows.length}</span></div><div class="appointment-mini-list">${appointmentReminderRows(todayRows,'Niente altro da fare oggi.')}</div></section><section class="appointment-day-card tomorrow-card"><div class="appointment-day-heading"><div class="appointment-day-icon">D</div><div><div class="appointment-day-kicker">DOMANI</div><h3>${esc(dashboardDateLabel(tomorrowKey))}</h3></div><span class="appointment-count">${tomorrowRows.length}</span></div><div class="appointment-mini-list">${appointmentReminderRows(tomorrowRows,'Nessun impegno previsto domani.')}</div></section></div></div>`}
function monthStartKey(date=new Date()){return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}`}
function monthLabel(key){const [y,m]=key.split('-').map(Number);return new Intl.DateTimeFormat('it-IT',{month:'long',year:'numeric'}).format(new Date(y,m-1,1))}
function shiftMonth(key,delta){const [y,m]=key.split('-').map(Number),d=new Date(y,m-1+delta,1);return monthStartKey(d)}
function appointmentCalendar(items,key){const [y,m]=key.split('-').map(Number),first=new Date(y,m-1,1),days=new Date(y,m,0).getDate(),start=(first.getDay()+6)%7;const byDate=new Map();items.forEach(a=>{if(!byDate.has(a.appointment_date))byDate.set(a.appointment_date,[]);byDate.get(a.appointment_date).push(a)});let cells='';for(let i=0;i<start;i++)cells+='<div class="calendar-cell outside"></div>';for(let day=1;day<=days;day++){const date=`${y}-${String(m).padStart(2,'0')}-${String(day).padStart(2,'0')}`,rows=(byDate.get(date)||[]).sort((a,b)=>String(a.start_time||'').localeCompare(String(b.start_time||''))),isToday=date===today();cells+=`<div class="calendar-cell ${isToday?'today':''}" data-date="${date}"><div class="calendar-day-number">${day}</div><div class="calendar-items">${rows.slice(0,3).map(a=>`<button class="calendar-event editAppointment" data-id="${a.id}" type="button"><span>${esc(String(a.start_time||'').slice(0,5))}</span>${esc(a.title||a.client_name||'Appuntamento')}</button>`).join('')}${rows.length>3?`<div class="small muted">+${rows.length-3} altri</div>`:''}</div></div>`}const total=start+days;for(let i=total;i%7;i++)cells+='<div class="calendar-cell outside"></div>';return `<div class="calendar-weekdays">${['Lun','Mar','Mer','Gio','Ven','Sab','Dom'].map(x=>`<div>${x}</div>`).join('')}</div><div class="calendar-grid">${cells}</div>`}
function isoDateLocal(d){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
function dateFromISO(v){const [y,m,d]=String(v||today()).split('-').map(Number);return new Date(y,m-1,d||1)}
function addDaysISO(v,n){const d=dateFromISO(v);d.setDate(d.getDate()+n);return isoDateLocal(d)}
function weekStartISO(v){const d=dateFromISO(v),day=(d.getDay()+6)%7;d.setDate(d.getDate()-day);return isoDateLocal(d)}
function appointmentWeek(items,anchor){const start=weekStartISO(anchor),dates=Array.from({length:7},(_,i)=>addDaysISO(start,i)),byDate=new Map();items.forEach(a=>{if(!byDate.has(a.appointment_date))byDate.set(a.appointment_date,[]);byDate.get(a.appointment_date).push(a)});return `<div class="week-view">${dates.map(date=>{const d=dateFromISO(date),rows=(byDate.get(date)||[]).sort((a,b)=>String(a.start_time||'').localeCompare(String(b.start_time||'')));return `<div class="week-day ${date===today()?'today':''}" data-date="${date}"><div class="week-day-head"><span>${new Intl.DateTimeFormat('it-IT',{weekday:'short'}).format(d)}</span><b>${d.getDate()}</b></div><div class="week-day-events">${rows.map(a=>`<button class="week-event editAppointment" data-id="${a.id}" type="button"><span>${esc(String(a.start_time||'').slice(0,5))}</span><strong>${esc(a.title||a.client_name||'Appuntamento')}</strong>${a.client_name?`<small>${esc(a.client_name)}</small>`:''}</button>`).join('')||'<div class="week-empty">—</div>'}</div></div>`}).join('')}</div>`}
function appointmentDay(items,anchor){const rows=items.filter(a=>a.appointment_date===anchor).sort((a,b)=>String(a.start_time||'').localeCompare(String(b.start_time||''))),d=dateFromISO(anchor);return `<div class="day-view"><div class="day-view-head"><div><span>${new Intl.DateTimeFormat('it-IT',{weekday:'long'}).format(d)}</span><b>${d.getDate()}</b><small>${new Intl.DateTimeFormat('it-IT',{month:'long',year:'numeric'}).format(d)}</small></div></div><div class="day-agenda">${rows.map(a=>`<button class="day-event editAppointment" data-id="${a.id}" type="button"><div class="day-event-time">${esc(appointmentTimeLabel(a))}</div><div class="grow"><strong>${esc(a.title||'Appuntamento')}</strong><small>${esc(a.client_name||a.type||'')}${a.location?` · ${esc(a.location)}`:''}</small></div>${statusBadge(a.status||'Confermato')}</button>`).join('')||'<div class="empty">Nessun appuntamento in questa giornata.</div>'}</div></div>`}
function appointmentViewLabel(view,anchor){const d=dateFromISO(anchor);if(view==='day')return new Intl.DateTimeFormat('it-IT',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(d);if(view==='week'){const s=dateFromISO(weekStartISO(anchor)),e=dateFromISO(addDaysISO(weekStartISO(anchor),6));return `${new Intl.DateTimeFormat('it-IT',{day:'numeric',month:'short'}).format(s)} – ${new Intl.DateTimeFormat('it-IT',{day:'numeric',month:'short',year:'numeric'}).format(e)}`}return new Intl.DateTimeFormat('it-IT',{month:'long',year:'numeric'}).format(d)}
function shiftAppointmentAnchor(view,anchor,dir){const d=dateFromISO(anchor);if(view==='month')d.setMonth(d.getMonth()+dir);else d.setDate(d.getDate()+dir*(view==='week'?7:1));return isoDateLocal(d)}
async function appointmentsPage(anchor=state.appointmentAnchor||today()){
  try{
    if(/^\d{4}-\d{2}$/.test(anchor))anchor+='-01';
    state.appointmentAnchor=anchor;
    const view=state.appointmentView||'month';
    const d=await api('/api/data/appointments'),items=(d.items||[]);
    const month=anchor.slice(0,7),monthItems=items.filter(x=>String(x.appointment_date||'').startsWith(month));
    const upcoming=items.filter(x=>x.appointment_date>=today()&&!/annull/i.test(String(x.status||''))).sort((a,b)=>`${a.appointment_date} ${a.start_time||''}`.localeCompare(`${b.appointment_date} ${b.start_time||''}`)).slice(0,12);
    const calendarHtml=view==='week'?appointmentWeek(items,anchor):view==='day'?appointmentDay(items,anchor):appointmentCalendar(monthItems,month);
    const countLabel=view==='month'?`${monthItems.length} appuntamenti nel mese`:view==='week'?`${items.filter(x=>x.appointment_date>=weekStartISO(anchor)&&x.appointment_date<=addDaysISO(weekStartISO(anchor),6)).length} appuntamenti nella settimana`:`${items.filter(x=>x.appointment_date===anchor).length} appuntamenti nella giornata`;
    $('#content').innerHTML=`<div class="page-head"><div><h1>Appuntamenti</h1><p>Calendario EFFE con promemoria automatici in Dashboard per oggi e domani.</p></div><div class="page-head-actions"><button class="btn btn-ghost" id="appointmentWhatsapp">WhatsApp riepilogo</button><button class="btn btn-primary" id="newAppointment">＋ Nuovo appuntamento</button></div></div><div class="appointment-viewbar"><div class="appointment-view-switch" role="group" aria-label="Visualizzazione calendario"><button class="appointment-view-btn ${view==='month'?'active':''}" data-view="month" type="button">Mensile</button><button class="appointment-view-btn ${view==='week'?'active':''}" data-view="week" type="button">Settimanale</button><button class="appointment-view-btn ${view==='day'?'active':''}" data-view="day" type="button">Giornaliero</button></div><button class="btn btn-ghost" id="appointmentToday" type="button">Oggi</button></div><div class="grid two-col appointments-layout"><div class="card calendar-card"><div class="calendar-toolbar"><button class="btn btn-ghost" id="prevAppointment">‹</button><div><h2>${esc(appointmentViewLabel(view,anchor))}</h2><span class="small muted">${countLabel}</span></div><button class="btn btn-ghost" id="nextAppointment">›</button></div>${calendarHtml}</div><div class="card"><div class="section-title"><div><h2>Prossimi appuntamenti</h2><span>Ordinati per data e ora</span></div></div><div class="appointment-list">${upcoming.map(a=>`<div class="appointment-row"><div class="appointment-datebox"><b>${new Date(a.appointment_date+'T00:00:00').getDate()}</b><span>${new Intl.DateTimeFormat('it-IT',{month:'short'}).format(new Date(a.appointment_date+'T00:00:00'))}</span></div><div class="grow"><div class="strong">${esc(a.title||'Appuntamento')}</div><div class="small muted">${esc(appointmentTimeLabel(a))}${a.client_name?` · ${esc(a.client_name)}`:''}${a.location?` · ${esc(a.location)}`:''}</div></div>${statusBadge(a.status||'Confermato')}<button class="btn btn-ghost editAppointment" data-id="${a.id}">Modifica</button></div>`).join('')||'<div class="empty">Nessun appuntamento futuro.</div>'}</div></div></div>`;
    $('#prevAppointment').onclick=()=>appointmentsPage(shiftAppointmentAnchor(view,anchor,-1));$('#nextAppointment').onclick=()=>appointmentsPage(shiftAppointmentAnchor(view,anchor,1));$('#appointmentToday').onclick=()=>appointmentsPage(today());$$('.appointment-view-btn').forEach(b=>b.onclick=()=>{state.appointmentView=b.dataset.view;appointmentsPage(anchor)});$('#newAppointment').onclick=()=>appointmentForm({appointment_date:anchor});$('#appointmentWhatsapp').onclick=()=>sendAppointmentWhatsapp();$$('.editAppointment').forEach(b=>b.onclick=()=>appointmentForm(items.find(x=>String(x.id)===String(b.dataset.id))));$$('.calendar-cell:not(.outside),.week-day').forEach(c=>c.addEventListener('dblclick',()=>appointmentForm({appointment_date:c.dataset.date})));
  }catch(e){pageLoadError('Appuntamenti',e)}
}
function appointmentForm(item={}){const clients=state.clients.filter(c=>c.status==='Attivo');const body=`<div class="form-grid"><div class="field span-2"><label>Titolo appuntamento</label><input class="input" id="apptTitle" value="${esc(item.title||'')}"></div><div class="field"><label>Cliente</label><select class="select" id="apptClient"><option value="">— Nessun cliente —</option>${clients.map(c=>`<option value="${c.id}" ${String(c.id)===String(item.client_id||'')?'selected':''}>${esc(c.name)}</option>`).join('')}</select></div><div class="field"><label>Tipo</label><select class="select" id="apptType">${['Call','Riunione','Shooting','Consulenza','Consegna','Commerciale','Altro'].map(x=>`<option ${x===item.type?'selected':''}>${x}</option>`).join('')}</select></div><div class="field"><label>Data</label><input class="input" type="date" id="apptDate" value="${esc(item.appointment_date||today())}"></div><div class="field"><label>Ora inizio</label><input class="input" type="time" id="apptStart" value="${esc(String(item.start_time||'').slice(0,5))}"></div><div class="field"><label>Ora fine</label><input class="input" type="time" id="apptEnd" value="${esc(String(item.end_time||'').slice(0,5))}"></div><div class="field"><label>Stato</label><select class="select" id="apptStatus">${['Confermato','Da confermare','Completato','Annullato'].map(x=>`<option ${x===(item.status||'Confermato')?'selected':''}>${x}</option>`).join('')}</select></div><div class="field"><label>Luogo / link</label><input class="input" id="apptLocation" value="${esc(item.location||'')}"></div><div class="field"><label>Telefono</label><input class="input" id="apptPhone" value="${esc(item.phone||'')}"></div><div class="field span-2"><label>Note</label><textarea class="textarea" id="apptNotes">${esc(item.notes||'')}</textarea></div></div>`;const extra=item.id?`<button class="btn btn-danger" id="deleteAppointment">Elimina</button>`:'';modal(item.id?'Modifica appuntamento':'Nuovo appuntamento',body,async()=>{const payload={client_id:$('#apptClient').value||null,title:$('#apptTitle').value.trim(),appointment_date:$('#apptDate').value,start_time:$('#apptStart').value||null,end_time:$('#apptEnd').value||null,type:$('#apptType').value,status:$('#apptStatus').value,location:$('#apptLocation').value.trim(),phone:$('#apptPhone').value.trim(),notes:$('#apptNotes').value.trim()};if(!payload.title||!payload.appointment_date)return toast('Titolo e data sono obbligatori.');await api('/api/data/appointments'+(item.id?'/'+item.id:''),{method:item.id?'PUT':'POST',body:JSON.stringify(payload)});closeModal();clearApiCache();appointmentsPage(payload.appointment_date.slice(0,7));toast('Appuntamento salvato')},extra);if(item.id)$('#deleteAppointment').onclick=async()=>{if(!confirm('Eliminare questo appuntamento?'))return;await api('/api/data/appointments/'+item.id,{method:'DELETE'});closeModal();clearApiCache();appointmentsPage();toast('Appuntamento eliminato')}}
async function sendAppointmentWhatsapp(){try{const d=await api('/api/appointments/whatsapp',{method:'POST'});if(d.sent){toast('Riepilogo WhatsApp inviato');return}if(d.link){window.open(d.link,'_blank','noopener');toast(d.configured===false?'WhatsApp Cloud API non configurata: apro il messaggio pronto.':'Apro WhatsApp.');return}toast(d.error||'Impossibile preparare WhatsApp')}catch(e){toast(e.message)}}

function kpi(l,v,h){return `<div class="card kpi"><div class="label">${l}</div><div class="value">${v}</div><div class="hint">${h}</div></div>`}
function alertRow(a){return `<div class="list-row"><div class="grow"><div class="strong">${esc(a.title)}</div><div class="small muted">${esc(a.text)}</div></div><span class="badge ${a.level||'info'}">${esc(a.label||'Info')}</span></div>`}
function lineChart(rows){if(!rows.length)return '<div class="empty">Inserisci entrate e uscite per vedere il grafico.</div>';const vals=rows.map(x=>Number(x.revenue||0)),max=Math.max(...vals,1);let pts=vals.map((v,i)=>`${(i/(Math.max(vals.length-1,1)))*100},${92-(v/max)*74}`).join(' ');return `<div class="chart"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1769ff" stop-opacity=".4"/><stop offset="100%" stop-color="#1769ff" stop-opacity="0"/></linearGradient></defs><polygon points="0,100 ${pts} 100,100" fill="url(#g)"/><polyline points="${pts}" fill="none" stroke="#31a2ff" stroke-width="2" vector-effect="non-scaling-stroke"/></svg></div><div style="display:flex;justify-content:space-between" class="small muted">${rows.map(x=>`<span>${esc(x.month.slice(5))}</span>`).join('')}</div>`}

async function crmPage(){
  try{
    const d=await api('/api/data/leads'),items=d.items||[],open=items.filter(x=>!['Cliente','Perso'].includes(x.stage)),todayStr=today();
    const pipeline=open.reduce((a,x)=>a+Number(x.expected_value||0),0),weighted=open.reduce((a,x)=>a+Number(x.expected_value||0)*(Number(x.probability||0)/100),0),due=open.filter(x=>x.next_contact&&x.next_contact<=todayStr),converted=items.filter(x=>x.stage==='Cliente').length;
    const stages=['Nuovo lead','Da contattare','Contattato','Appuntamento','Preventivo','Negoziazione'];
    const stageCards=stages.map(st=>{const arr=open.filter(x=>x.stage===st);return `<div class="crm-stage"><span>${st}</span><b>${arr.length}</b><small>${fmtEUR(arr.reduce((a,x)=>a+Number(x.expected_value||0),0))}</small></div>`}).join('');
    const rows=items.map(x=>`<tr><td><div class="strong">${esc(x.name)}</div><div class="small muted">${esc(x.contact_name||x.email||x.phone||'')}</div></td><td>${statusBadge(x.stage)}</td><td>${esc(x.service_interest||'—')}</td><td>${fmtEUR(x.expected_value)}</td><td>${Number(x.probability||0)}%</td><td>${x.next_contact?`<span class="${x.next_contact<=todayStr&&!['Cliente','Perso'].includes(x.stage)?'text-danger':''}">${fmtDate(x.next_contact)}</span>`:'—'}</td><td>${!['Cliente','Perso'].includes(x.stage)?`<button class="btn btn-primary convertLead" data-id="${x.id}">Diventa cliente</button> `:''}<button class="btn btn-ghost editLead" data-id="${x.id}">Modifica</button> <button class="btn btn-danger delLead" data-id="${x.id}">Elimina</button></td></tr>`).join('');
    $('#content').innerHTML=`<div class="page-head"><div><h1>CRM</h1><p>Pipeline commerciale semplice: segui i lead e trasformali in clienti senza reinserire i dati.</p></div><button class="btn btn-primary" id="newLead">＋ Nuovo lead</button></div><div class="grid grid-kpi crm-kpis">${kpi('Lead aperti',open.length,'Opportunità attive')}${kpi('Pipeline',fmtEUR(pipeline),'Valore potenziale')}${kpi('Pipeline ponderata',fmtEUR(weighted),'Valore × probabilità')}${kpi('Follow-up da fare',due.length,'Oggi o arretrati')}${kpi('Convertiti',converted,'Storico clienti')}${kpi('Conversione',items.length?Math.round(converted/items.length*100)+'%':'0%','Lead → cliente')}</div><div class="crm-pipeline">${stageCards}</div><div class="card"><div class="section-title"><div><h2>Lead</h2><span>I follow-up scaduti sono evidenziati</span></div></div><div class="table-wrap"><table class="table"><thead><tr><th>Lead</th><th>Fase</th><th>Interesse</th><th>Valore</th><th>Prob.</th><th>Prossimo contatto</th><th>Azioni</th></tr></thead><tbody>${rows||'<tr><td colspan="7" class="empty">Nessun lead.</td></tr>'}</tbody></table></div></div>`;
    $('#newLead').onclick=()=>openForm(meta.leads);$$('.editLead').forEach(b=>b.onclick=()=>openForm(meta.leads,items.find(x=>x.id==b.dataset.id)));$$('.convertLead').forEach(b=>b.onclick=async()=>{if(!confirm('Convertire questo lead in cliente attivo?'))return;await api('/api/data/leads/'+b.dataset.id,{method:'PUT',body:JSON.stringify({stage:'Cliente'})});await loadClients();try{await syncPayments(true)}catch{}toast('Lead convertito in cliente');navigate('clients')});$$('.delLead').forEach(b=>b.onclick=async()=>{if(!confirm('Eliminare questo lead?'))return;await api('/api/data/leads/'+b.dataset.id,{method:'DELETE'});toast('Lead eliminato');crmPage()});
  }catch(e){pageLoadError('CRM',e)}
}

async function clientsPage(){
  try{
    const [d,a]=await Promise.all([api('/api/data/clients'),apiCached('/api/analytics',12000)]),items=d.items||[],stats=new Map((a.clientStats||[]).map(x=>[String(x.id),x]));
    const rows=items.map(x=>{const v=stats.get(String(x.id))||{};return `<tr><td><div class="strong">${esc(x.name)}</div><div class="small muted">${esc(x.relationship_type||'—')}</div></td><td>${statusBadge(x.status)}</td><td>${fmtEUR(x.monthly_value)}</td><td>${fmtDate(x.package_start_date)}</td><td>${fmtDate(x.package_end_date)}</td><td>${fmtEUR(v.actualIncome||0)}</td><td>${fmtEUR(v.packageTotalValue||v.annualRecurring||0)}</td><td><button class="btn btn-ghost pack" data-id="${x.id}">Pacchetto</button> <button class="btn btn-ghost valueClient" data-id="${x.id}">Valore cliente</button> <button class="btn btn-ghost editClient" data-id="${x.id}">Modifica</button> <button class="btn btn-danger delClient" data-id="${x.id}">Elimina</button></td></tr>`}).join('');
    $('#content').innerHTML=`<div class="page-head"><div><h1>Clienti</h1><p>Anagrafica, stato del rapporto e valore economico reale del singolo cliente.</p></div><button class="btn btn-primary" id="newClient">＋ Nuovo cliente</button></div><div class="card"><div class="table-wrap"><table class="table client-value-table"><thead><tr><th>Cliente</th><th>Stato</th><th>Canone</th><th>Inizio</th><th>Fine</th><th>Incassato</th><th>Valore rapporto</th><th>Azioni</th></tr></thead><tbody>${rows||'<tr><td colspan="8" class="empty">Nessun cliente.</td></tr>'}</tbody></table></div></div>`;
    $('#newClient').onclick=()=>openForm(meta.clients);$$('.pack').forEach(b=>b.onclick=()=>clientPackage(items.find(x=>x.id==b.dataset.id)));$$('.editClient').forEach(b=>b.onclick=()=>openForm(meta.clients,items.find(x=>x.id==b.dataset.id)));$$('.valueClient').forEach(b=>b.onclick=()=>clientValueModal(stats.get(String(b.dataset.id)),items.find(x=>x.id==b.dataset.id)));$$('.delClient').forEach(b=>b.onclick=async()=>{if(!confirm('Eliminare questo cliente?'))return;await api('/api/data/clients/'+b.dataset.id,{method:'DELETE'});await loadClients();toast('Cliente eliminato');clientsPage()});
  }catch(e){pageLoadError('Clienti',e)}
}
function clientValueModal(v={},client={}){
  const pct=v.packageTotalValue?Math.min(100,(Number(v.actualIncome||0)/Number(v.packageTotalValue||1))*100):0;
  modal(`Valore cliente — ${esc(client.name||v.name||'Cliente')}`,`<div class="client-value-hero"><div><div class="eyebrow">VALORE REALE</div><h2>${fmtEUR(v.packageTotalValue||0)}</h2><p>Valore totale del rapporto configurato</p></div><span class="badge ${client.status==='Attivo'?'ok':'warn'}">${esc(client.status||'—')}</span></div><div class="grid client-value-kpis">${kpi('Incassato totale',fmtEUR(v.actualIncome||0),'Movimenti effettivi')}${kpi('Da incassare',fmtEUR(v.paymentsPending||0),'Rate già generate e aperte')}${kpi('Netto registrato',fmtEUR(v.netActual||0),'Entrate meno uscite attribuite')}${kpi('Valore 12 mesi',fmtEUR(v.annualRecurring||0),'Canone × 12 + una tantum')}${kpi('Lavori extra',fmtEUR(v.oneTimeValue||0),'Una tantum / progetti')}${kpi('Media incasso/mese',fmtEUR(v.avgActualMonthly||0),`${v.monthsActive||0} mesi attivi`)}</div><div class="card value-progress-card"><div class="section-title"><div><h2>Rapporto economico</h2><span>${v.packageMonths||0} mesi previsti</span></div><b>${Math.round(pct)}% incassato</b></div><div class="progress big-progress"><i style="width:${pct}%"></i></div><div class="finance-detail-grid" style="margin-top:16px"><div><span>Periodo</span><b>${v.packageStart?fmtDate(v.packageStart):'—'} → ${v.packageEnd?fmtDate(v.packageEnd):'Aperto'}</b></div><div><span>Canone mensile</span><b>${fmtEUR(v.monthlyValue||0)}</b></div><div><span>Fatture emesse</span><b>${fmtEUR(v.invoiceIssued||0)}</b></div><div><span>Fatture da incassare</span><b>${fmtEUR(v.invoiceOutstanding||0)}</b></div></div></div>`,null);
}

async function deadlinesPage(){
  try{
    try{await syncSubscriptions(false)}catch{}
    const d=await apiCached('/api/deadlines',12000),items=d.items||[];
    const render=filter=>{const rows=items.filter(x=>filter==='all'||x.urgency===filter||x.group===filter||x.kind===filter).map(x=>`<tr><td>${fmtDate(x.date)}</td><td><span class="badge ${x.urgency==='Scaduta'?'danger':x.urgency==='Urgente'?'danger':x.urgency==='Prossima'?'warn':'info'}">${esc(x.urgency)}</span></td><td>${esc(x.kind)}</td><td>${esc(x.client_name||'—')}</td><td>${x.amount!=null?fmtEUR(x.amount):'—'}</td><td>${x.days<0?`${Math.abs(x.days)} gg fa`:x.days===0?'Oggi':`tra ${x.days} gg`}</td></tr>`).join('');$('#deadlineBody').innerHTML=rows||'<tr><td colspan="6" class="empty">Nessuna scadenza per questo filtro.</td></tr>'};
    $('#content').innerHTML=`<div class="page-head"><div><h1>Scadenze</h1><p>Un’unica agenda per incassi, fine pacchetti, contratti, fatture, abbonamenti e garanzie.</p></div></div><div class="grid grid-kpi deadlines-kpis">${kpi('Totali',d.counts?.all||0,'Scadenze registrate')}${kpi('Scadute',d.counts?.overdue||0,'Richiedono intervento')}${kpi('Entro 7 giorni',d.counts?.urgent||0,'Priorità alta')}${kpi('Entro 30 giorni',d.counts?.next30||0,'Da pianificare')}</div><div class="card" style="margin-top:16px"><div class="deadline-filters"><button class="btn btn-primary deadlineFilter" data-f="all">Tutte</button><button class="btn btn-ghost deadlineFilter" data-f="Scaduta">Scadute</button><button class="btn btn-ghost deadlineFilter" data-f="Urgente">Entro 7 gg</button><button class="btn btn-ghost deadlineFilter" data-f="Clienti">Clienti</button><button class="btn btn-ghost deadlineFilter" data-f="Agenzia">Agenzia</button></div><div class="table-wrap" style="margin-top:14px"><table class="table"><thead><tr><th>Data</th><th>Urgenza</th><th>Tipo</th><th>Cliente / Voce</th><th>Importo</th><th>Quando</th></tr></thead><tbody id="deadlineBody"></tbody></table></div></div>`;
    render('all');$$('.deadlineFilter').forEach(b=>b.onclick=()=>{$$('.deadlineFilter').forEach(x=>{x.classList.remove('btn-primary');x.classList.add('btn-ghost')});b.classList.remove('btn-ghost');b.classList.add('btn-primary');render(b.dataset.f)});
  }catch(e){pageLoadError('Scadenze',e)}
}

async function genericPage(page){const m=meta[page],d=await api('/api/data/'+m.entity);state.cache[m.entity]=d.items||[];let rows=(d.items||[]).map(it=>`<tr>${m.cols.map(([k])=>`<td>${cell(k,it[k])}</td>`).join('')}<td>${page==='clients'?`<button class="btn btn-ghost pack" data-id="${it.id}">Pacchetto</button> `:''}<button class="btn btn-ghost edit" data-id="${it.id}">Modifica</button> ${page==='contracts'?`<button class="btn btn-ghost contractPdf" data-id="${it.id}">PDF</button> `:''}<button class="btn btn-danger del" data-id="${it.id}">Elimina</button></td></tr>`).join('');$('#content').innerHTML=`<div class="page-head"><div><h1>${m.title}</h1><p>${m.desc}</p></div><div class="actions"><button class="btn btn-primary" id="addEntity">＋ Nuovo</button></div></div><div class="card"><div class="table-wrap"><table class="table"><thead><tr>${m.cols.map(c=>`<th>${c[1]}</th>`).join('')}<th>Azioni</th></tr></thead><tbody>${rows||`<tr><td colspan="${m.cols.length+1}" class="empty">Nessun elemento presente.</td></tr>`}</tbody></table></div></div>`;$('#addEntity').onclick=()=>openForm(m);$$('.edit').forEach(b=>b.onclick=()=>openForm(m,(d.items||[]).find(x=>x.id==b.dataset.id)));$$('.pack').forEach(b=>b.onclick=()=>clientPackage((d.items||[]).find(x=>x.id==b.dataset.id)));$$('.contractPdf').forEach(b=>b.onclick=()=>previewContract((d.items||[]).find(x=>x.id==b.dataset.id)));$$('.del').forEach(b=>b.onclick=()=>delEntity(m,b.dataset.id))}


// Pagamenti: vedi /assets/pages/payments.js

function cell(k,v){if(k.includes('date')||k==='deadline'||k==='next_contact')return fmtDate(v);if(['monthly_value','project_value','expected_value','value','cost','indicative_price','spend','budget','revenue','total','subtotal','amount','purchase_cost'].includes(k))return fmtEUR(v);if(k==='status'||k==='stage')return statusBadge(v);return esc(v||'—')}
function statusBadge(v){let s=String(v||'—'),cl=/Pagata|Attivo|Firmato|Completato|Consegnato|Online|Pubblicato|Vinto|Cliente|Operativo/i.test(s)?'ok':/Scad|Perso|Urgente|Offline|Annull/i.test(s)?'danger':/attesa|corso|Revisione|Da |Negoziazione|Pausa|Parzialmente/i.test(s)?'warn':'info';return `<span class="badge ${cl}">${esc(s)}</span>`}
function openForm(m,item={}){const fields=m.fields.map(([name,label,type,wide])=>fieldHtml(name,label,type,item[name],wide)).join('');modal(`${item.id?'Modifica':'Nuovo'} — ${m.title}`,`<form id="entityForm"><div class="form-grid">${fields}</div></form>`,async()=>{const f=new FormData($('#entityForm')),data=Object.fromEntries(f.entries());Object.keys(data).forEach(k=>data[k]===''&&(data[k]=null));try{const res=item.id?await api(`/api/data/${m.entity}/${item.id}`,{method:'PUT',body:JSON.stringify(data)}):await api(`/api/data/${m.entity}`,{method:'POST',body:JSON.stringify(data)});closeModal();if(m.entity==='clients'){await loadClients();try{await syncPayments(true)}catch(e){console.warn('Sync dopo cambio stato:',e)}}if(m.entity==='leads'&&String(data.stage)==='Cliente'){await loadClients();try{await syncPayments(true)}catch{}navigate('clients');toast('Lead convertito automaticamente in cliente');return}await (state.page==='clients'?clientsPage():state.page==='leads'?crmPage():genericPage(state.page));toast('Salvato correttamente')}catch(e){toast(e.message)}})}
function fieldHtml(name,label,type,val='',wide){let input='';if(type==='textarea')input=`<textarea class="textarea" name="${name}">${esc(val||'')}</textarea>`;else if(type==='client')input=`<select class="select" name="${name}"><option value="">— Nessuno —</option>${state.clients.map(c=>`<option value="${c.id}" ${String(val)==String(c.id)?'selected':''}>${esc(c.name)}</option>`).join('')}</select>`;else if(type.startsWith('select:'))input=`<select class="select" name="${name}">${type.slice(7).split('|').map(o=>`<option ${o===val?'selected':''}>${esc(o)}</option>`).join('')}</select>`;else input=`<input class="input" name="${name}" type="${type}" value="${esc(val||'')}">`;return `<div class="field ${wide?'span-2':''}"><label>${label}</label>${input}</div>`}
async function delEntity(m,id){if(!confirm('Eliminare questo elemento?'))return;await api(`/api/data/${m.entity}/${id}`,{method:'DELETE'});if(m.entity==='clients')await loadClients();if(state.page==='clients')clientsPage();else if(state.page==='leads')crmPage();else genericPage(state.page);toast('Elemento eliminato')}
async function clientPackage(client){
  const [all,sv]=await Promise.all([api('/api/data/client_services'),api('/api/data/services')]);
  const fresh=state.clients.find(x=>String(x.id)===String(client.id))||client;
  const rows=(all.items||[]).filter(x=>String(x.client_id)===String(client.id));
  const socialService=(sv.items||[]).find(x=>/social media management/i.test(x.name||''));
  const socialRow=rows.find(r=>String(r.service_id)===String(socialService?.id)&&isSocialBundle(r));
  const otherRows=rows.filter(r=>r!==socialRow),social=parseSocialBundle(socialRow);
  const periodHtml=`<div class="social-pack-card"><div class="social-pack-head"><div><div class="eyebrow">PERIODO & PAGAMENTI</div><h3>Durata del pacchetto</h3><p class="small muted">Queste date sono la fonte principale dei pagamenti automatici. Fuori da questo periodo EFFE OS non genera canoni.</p></div><span class="badge info">Automatico</span></div><div class="form-grid"><div class="field"><label>Data inizio pacchetto</label><input class="input" id="packageStart" type="date" value="${esc(fresh.package_start_date||'')}"></div><div class="field"><label>Data fine pacchetto</label><input class="input" id="packageEnd" type="date" value="${esc(fresh.package_end_date||'')}"></div><div class="field"><label>Canone mensile</label><input class="input" id="packageMonthly" type="number" step="0.01" min="0" value="${Number(fresh.monthly_value||0)}"></div><div class="field"><label>Giorno scadenza</label><input class="input" id="packageBillingDay" type="number" min="1" max="31" value="${Number(fresh.billing_day||30)}"></div><div class="field"><label>Pagamenti automatici</label><select class="select" id="packageAutoBilling"><option value="1" ${Number(fresh.auto_billing??1)===1?'selected':''}>Attivi</option><option value="0" ${Number(fresh.auto_billing??1)===0?'selected':''}>Disattivi</option></select></div></div><div class="social-pack-foot"><span class="small muted">Dopo il salvataggio i pagamenti vengono riallineati automaticamente.</span><button class="btn btn-primary" id="savePackagePeriod">Salva pacchetto completo</button></div></div>`;
  const socialHtml=`<div class="social-pack-card" style="margin-top:16px"><div class="social-pack-head"><div><div class="eyebrow">GESTIONE SOCIAL</div><h3>Pacchetto contenuti mensile</h3><p class="small muted">Definisci una volta Post, Reel e Storie inclusi.</p></div><span class="badge info">${social.total} contenuti/mese</span></div><div class="social-pack-grid"><label><span>Post / Caroselli</span><input class="input" id="socialPosts" type="number" min="0" value="${social.posts}"></label><label><span>Reel</span><input class="input" id="socialReels" type="number" min="0" value="${social.reels}"></label><label><span>Storie</span><input class="input" id="socialStories" type="number" min="0" value="${social.stories}"></label></div><div class="social-pack-foot"><div class="field" style="margin:0;max-width:240px"><label>Valore interno Gestione Social</label><input class="input" id="socialPrice" type="number" step="0.01" min="0" value="${social.price}"></div><button class="btn btn-primary" id="saveSocialPack">Salva Gestione Social</button></div></div>`;
  modal(`Pacchetto — ${esc(client.name)}`,`${periodHtml}${socialHtml}<div class="section-title" style="margin-top:22px"><div><h2>Altri servizi attivi</h2><span class="small muted">Servizi personalizzati inclusi nel rapporto</span></div><button class="btn btn-primary" id="addPackageRow">＋ Aggiungi servizio</button></div><div class="list" id="packageList">${otherRows.map(r=>packageRow(r,sv.items||[])).join('')||'<div class="empty">Nessun altro servizio configurato.</div>'}</div>`,null);
  await renderClientPausePanel(fresh);
  $('#savePackagePeriod').onclick=()=>savePackagePeriod(fresh);
  $('#saveSocialPack').onclick=()=>saveSocialPackage(client,socialService,socialRow);
  $('#addPackageRow').onclick=()=>packageItemForm(client,(sv.items||[]).filter(x=>!/social media management|produzione reel|post \/ caroselli|stories/i.test(x.name||'')));
  $$('.editPack').forEach(b=>b.onclick=()=>packageItemForm(client,sv.items||[],otherRows.find(x=>x.id==b.dataset.id)));
  $$('.delPack').forEach(b=>b.onclick=async()=>{if(confirm('Eliminare questo servizio dal pacchetto?')){await api('/api/data/client_services/'+b.dataset.id,{method:'DELETE'});closeModal();clientPackage(client)}});
}

async function renderClientPausePanel(client){
  const original=$('#savePackagePeriod')?.closest('.social-pack-card');
  if(!original)return;
  let panel=$('#clientPausePanel');
  if(!panel){panel=document.createElement('div');panel.className='social-pack-card';panel.id='clientPausePanel';panel.style.marginTop='16px';original.after(panel)}
  panel.textContent='Caricamento sospensioni…';
  try{
    const data=await api('/api/clients/'+client.id+'/pauses');
    if(!$('#clientPausePanel'))return;
    const current=data.current_month||monthKey();
    const title='<div class="social-pack-head"><div><div class="eyebrow">SOSPENSIONI CANONE</div><h3>Metti in pausa per uno o più mesi</h3><p class="small muted">Le rate automatiche aperte dei mesi sospesi non saranno più richieste. Incassi e fatture già emesse restano intatti.</p></div></div>';
    if(!data.initialized){
      panel.innerHTML=title+'<button type="button" class="btn btn-primary" id="initializePauses">Attiva gestione sospensioni</button>';
      $('#initializePauses').onclick=async()=>{
        const b=$('#initializePauses');b.disabled=true;
        try{await api('/api/clients/'+client.id+'/pauses',{method:'POST',body:JSON.stringify({action:'setup'})});await renderClientPausePanel(client);toast('Gestione sospensioni attivata')}
        catch(e){b.disabled=false;toast(e.message)}
      };
      return;
    }
    const old=(data.pauses||[]).map(p=>'<div class="metric-row" style="padding:10px 0;justify-content:space-between;align-items:center"><div><strong>'+esc(p.start_month)+' → '+esc(p.end_month)+'</strong><div class="small muted">'+esc(p.reason||'Canone sospeso')+(p.end_month<current?' · Conclusa':'')+'</div></div>'+(p.end_month>=current?'<button type="button" class="btn btn-ghost removePause" data-id="'+Number(p.id)+'">Riattiva</button>':'')+'</div>').join('');
    panel.innerHTML=title+'<div class="form-grid"><div class="field"><label>Da mese</label><input class="input" type="month" id="pauseFrom" min="'+esc(current)+'" value="'+esc(current)+'"></div><div class="field"><label>A mese (incluso)</label><input class="input" type="month" id="pauseTo" min="'+esc(current)+'" value="'+esc(current)+'"></div><div class="field span-2"><label>Motivo (facoltativo)</label><input id="pauseReason" class="input" maxlength="200" placeholder="Es. attività sospesa per lavori"></div></div><div class="social-pack-foot"><span class="small muted">Le fatture emesse e le rate incassate impediscono la sospensione automatica del relativo mese.</span><button type="button" id="createPause" class="btn btn-primary">Sospendi canone</button></div><div style="margin-top:12px">'+(old||'<p class="small muted">Nessuna sospensione registrata.</p>')+'</div>';
    $('#createPause').onclick=async()=>{
      const from=$('#pauseFrom').value,to=$('#pauseTo').value;
      if(!from||!to||to<from)return toast('Seleziona un intervallo valido');
      if(!confirm('Sospendere il canone da '+from+' a '+to+'? Le rate automatiche ancora aperte saranno escluse dagli importi da riscuotere.'))return;
      const b=$('#createPause');b.disabled=true;b.textContent='Salvataggio…';
      try{
        const result=await api('/api/clients/'+client.id+'/pauses',{method:'POST',body:JSON.stringify({action:'pause',start_month:from,end_month:to,reason:$('#pauseReason').value})});
        await syncPayments(true);clearApiCache();await renderClientPausePanel(client);
        toast('Canone sospeso per '+result.excluded_months+' mesi. Rate automatiche aperte escluse: '+result.removed_open_installments)
      }catch(e){b.disabled=false;b.textContent='Sospendi canone';toast(e.message)}
    };
    $$('.removePause').forEach(b=>b.onclick=async()=>{
      if(!confirm('Riattivare il canone? I pagamenti automatici potranno tornare dovuti.'))return;
      b.disabled=true;
      try{await api('/api/clients/'+client.id+'/pauses',{method:'POST',body:JSON.stringify({action:'resume',pause_id:Number(b.dataset.id)})});await syncPayments(true);clearApiCache();await renderClientPausePanel(client);toast('Canone riattivato')}
      catch(e){b.disabled=false;toast(e.message)}
    });
  }catch(e){panel.textContent='Errore lettura sospensioni: '+String(e.message||e)}
}
function isSocialBundle(r){try{const n=JSON.parse(r?.notes||'{}');return n.kind==='social_package'}catch{return false}}
function parseSocialBundle(r){let n={};try{n=JSON.parse(r?.notes||'{}')}catch{};const posts=Number(n.posts||0),reels=Number(n.reels||0),stories=Number(n.stories||0);return {posts,reels,stories,total:posts+reels+stories,price:Number(r?.price||0)}}
async function savePackagePeriod(client){
  const btn=$('#savePackagePeriod');
  const data={package_start_date:$('#packageStart').value||null,package_end_date:$('#packageEnd').value||null,monthly_value:Number($('#packageMonthly').value||0),billing_day:Number($('#packageBillingDay').value||30),auto_billing:Number($('#packageAutoBilling').value||1),social:{posts:Math.max(0,Number($('#socialPosts')?.value||0)),reels:Math.max(0,Number($('#socialReels')?.value||0)),stories:Math.max(0,Number($('#socialStories')?.value||0)),price:Math.max(0,Number($('#socialPrice')?.value||0))}};
  if(!data.package_start_date)return toast('Inserisci la data di inizio pacchetto.');
  if(data.package_end_date&&data.package_end_date<data.package_start_date)return toast('La data fine non può essere precedente alla data inizio.');
  try{
    if(btn){btn.disabled=true;btn.textContent='Salvataggio…'}
    await api('/api/package/'+client.id,{method:'PUT',body:JSON.stringify(data)});
    await loadClients();
    let sync={payments_created:0,payments_updated:0,payments_removed:0};
    try{sync=await syncPayments(true)||sync}catch(e){console.warn('Sync pagamenti:',e)}
    const fresh=state.clients.find(x=>String(x.id)===String(client.id))||client;
    closeModal();clientPackage(fresh);
    toast(`Pacchetto completo salvato · ${sync.payments_created||0} rate create · ${sync.payments_updated||0} aggiornate`);
  }catch(e){toast(e.message||'Errore salvataggio pacchetto');if(btn){btn.disabled=false;btn.textContent='Salva periodo e canone'}}
}
async function saveSocialPackage(client,socialService,item){
  const btn=$('#saveSocialPack');
  const posts=Math.max(0,Number($('#socialPosts').value||0)),reels=Math.max(0,Number($('#socialReels').value||0)),stories=Math.max(0,Number($('#socialStories').value||0));
  const payload={social:{posts,reels,stories,price:Number($('#socialPrice').value||0)}};
  try{
    if(btn){btn.disabled=true;btn.textContent='Salvataggio…'}
    await api('/api/package/'+client.id,{method:'PUT',body:JSON.stringify(payload)});
    const [all,sv]=await Promise.all([api('/api/data/client_services'),api('/api/data/services')]);
    const serviceNames=new Map((sv.items||[]).map(x=>[String(x.id),x.name||'']));
    const current=(all.items||[]).find(r=>String(r.client_id)===String(client.id)&&isSocialBundle(r));
    const legacy=(all.items||[]).filter(r=>String(r.client_id)===String(client.id)&&r.id!==current?.id&&!isSocialBundle(r)&&/produzione reel|post \/ caroselli|stories/i.test(serviceNames.get(String(r.service_id))||''));
    for(const r of legacy)await api('/api/data/client_services/'+r.id,{method:'DELETE'});
    closeModal();clientPackage(client);toast('Gestione Social salvata correttamente');
  }catch(e){toast(e.message||'Errore salvataggio Gestione Social');if(btn){btn.disabled=false;btn.textContent='Salva Gestione Social'}}
}
function packageRow(r,services){const service=services.find(s=>String(s.id)===String(r.service_id));return `<div class="list-row"><div class="grow"><div class="strong">${esc(r.custom_name||service?.name||'Servizio')}</div><div class="small muted">${r.quantity||1} / ${esc(r.period||'month')} · ${fmtEUR(r.price||0)}</div></div><button class="btn btn-ghost editPack" data-id="${r.id}">Modifica</button><button class="btn btn-danger delPack" data-id="${r.id}">Elimina</button></div>`}
function packageItemForm(client,services,item={}){
  const opts=services.map(s=>`<option value="${s.id}" ${String(item.service_id)===String(s.id)?'selected':''}>${esc(s.name)}</option>`).join('');
  modal(`${item.id?'Modifica':'Aggiungi'} servizio`, `<form id="packForm"><div class="form-grid"><div class="field"><label>Servizio base</label><select class="select" name="service_id"><option value="">Personalizzato</option>${opts}</select></div>${fieldHtml('custom_name','Nome personalizzato','text',item.custom_name||'')}${fieldHtml('quantity','Quantità','number',item.quantity||1)}${fieldHtml('period','Periodicità','select:month|week|year|once|custom',item.period||'month')}${fieldHtml('price','Valore attribuito','number',item.price||0)}${fieldHtml('notes','Note','textarea',isSocialBundle(item)?'':item.notes||'',1)}</div></form>`, async()=>{const data=Object.fromEntries(new FormData($('#packForm')).entries());data.client_id=client.id;if(item.id)await api('/api/data/client_services/'+item.id,{method:'PUT',body:JSON.stringify(data)});else await api('/api/data/client_services',{method:'POST',body:JSON.stringify(data)});closeModal();clientPackage(client);toast('Pacchetto aggiornato')});
}
function previewContract(item){const client=state.clients.find(c=>String(c.id)===String(item.client_id));const html=`<div class="doc-template"><div class="doc-brand"><div><img src="/assets/logo-blue.png"><h3>EFFE Digital Strategy</h3></div><div><b>CONTRATTO</b><br><span style="color:#61718a">${esc(item.type||'Servizi digitali')}</span></div></div><h1>${esc(item.title||'Contratto di collaborazione')}</h1><p><b>Cliente:</b> ${esc(client?.name||'Cliente')}</p><div class="doc-section"><h3>Oggetto e condizioni</h3><p style="white-space:pre-wrap">${esc(item.body||'')}</p></div><div class="doc-section"><h3>Durata</h3><p>Decorrenza: ${fmtDate(item.start_date)}<br>Scadenza: ${fmtDate(item.end_date)}</p></div><div class="doc-section"><h3>Corrispettivo</h3><p class="doc-total">${fmtEUR(item.value)}</p><p>${esc(item.payment_terms||'')}</p></div><div class="doc-section"><p style="color:#61718a">Documento generato da EFFE OS. Eventuali dati fiscali non compilati non vengono riportati.</p></div></div>`;modal('Anteprima contratto',html,null,'<button class="btn btn-primary" id="printContract">Stampa / Salva PDF</button>',true);$('#printContract').onclick=()=>window.print()}

function subscriptionAnnualCost(item){const a=Number(item?.amount||0),f=String(item?.frequency||'').toLowerCase();if(f==='mensile')return a*12;if(f==='trimestrale')return a*4;if(f==='semestrale')return a*2;if(f==='annuale'||f==='una tantum')return a;return 0}
function subscriptionMonthlyEquivalent(item){return String(item?.frequency||'').toLowerCase()==='una tantum'?0:subscriptionAnnualCost(item)/12}
function subscriptionIsClosed(item){return /chius|disdett|annull|inattiv/i.test(String(item?.status||''))}
function subscriptionForm(item={}){
  const start=item.start_date||today();
  const body=`<form id="subscriptionForm"><div class="form-grid">${fieldHtml('name','Nome abbonamento','text',item.name||'',1)}${fieldHtml('category','Categoria','select:Software|Hosting|Dominio|Telefonia|Formazione|Cloud|Altro',item.category||'Software')}${fieldHtml('amount','Costo per addebito','number',item.amount||0)}${fieldHtml('frequency','Frequenza','select:Mensile|Trimestrale|Semestrale|Annuale|Una tantum',item.frequency||'Mensile')}${fieldHtml('start_date','Data inizio','date',start)}${fieldHtml('status','Stato','select:Attivo|In prova|Chiuso',item.status||'Attivo')}${fieldHtml('notes','Note','textarea',item.notes||'',1)}<div class="span-2 card" style="padding:16px"><div class="small muted">Costo teorico su 12 mesi</div><div class="value" id="subscriptionAnnualPreview" style="font-size:28px;margin-top:4px">${fmtEUR(subscriptionAnnualCost({...item,start_date:start,frequency:item.frequency||'Mensile'}))}</div><div class="small muted" style="margin-top:4px">Mensile × 12 · Trimestrale × 4 · Semestrale × 2 · Annuale × 1 · Una tantum × 1</div></div></div></form>`;
  modal(item.id?'Modifica abbonamento':'Nuovo abbonamento',body,async()=>{const data=Object.fromEntries(new FormData($('#subscriptionForm')).entries());data.auto_expense=1;try{if(item.id)await api('/api/data/subscriptions/'+item.id,{method:'PUT',body:JSON.stringify(data)});else await api('/api/data/subscriptions',{method:'POST',body:JSON.stringify(data)});await syncSubscriptions(true);closeModal();subscriptionsPage();toast('Abbonamento salvato e spese riallineate')}catch(e){toast(e.message)}});
  const form=$('#subscriptionForm');const refresh=()=>{const amount=Number($('[name=amount]',form)?.value||0),frequency=$('[name=frequency]',form)?.value||'Mensile';$('#subscriptionAnnualPreview').textContent=fmtEUR(subscriptionAnnualCost({amount,frequency}))};
  $('[name=amount]',form)?.addEventListener('input',refresh);$('[name=frequency]',form)?.addEventListener('change',refresh);
}
async function subscriptionsPage(){
  try{
    const sync=await syncSubscriptions(true).catch(()=>null);
    const d=await api('/api/data/subscriptions'),items=d.items||[],active=items.filter(x=>!subscriptionIsClosed(x));
    const annual=active.reduce((s,x)=>s+subscriptionAnnualCost(x),0),monthlyEq=active.reduce((s,x)=>s+subscriptionMonthlyEquivalent(x),0),monthExpense=Number(sync?.monthExpense||0);
    const rows=items.map(x=>`<tr><td><strong>${esc(x.name)}</strong><div class="small muted">${esc(x.category||'—')}</div></td><td>${fmtEUR(x.amount)}</td><td>${esc(x.frequency||'—')}</td><td><strong>${fmtEUR(subscriptionAnnualCost(x))}</strong><div class="small muted">12 mesi teorici</div></td><td>${fmtDate(x.start_date)}</td><td>${x.renewal_date?fmtDate(x.renewal_date):(String(x.frequency||'').toLowerCase()==='una tantum'?'<span class="badge info">Una tantum</span>':'—')}</td><td>${statusBadge(x.status||'Attivo')}</td><td><button class="btn btn-ghost editSubscription" data-id="${x.id}">Modifica</button> ${!subscriptionIsClosed(x)?`<button class="btn btn-danger closeSubscription" data-id="${x.id}">Chiudi</button>`:`<button class="btn btn-ghost reopenSubscription" data-id="${x.id}">Riattiva</button>`} <button class="btn btn-danger delSubscription" data-id="${x.id}">Elimina</button></td></tr>`).join('');
    $('#content').innerHTML=`<div class="page-head"><div><h1>Abbonamenti</h1><p>Ogni costo viene trasformato automaticamente in una spesa reale secondo la frequenza impostata, finché non chiudi l’abbonamento.</p></div><button class="btn btn-primary" id="addSubscription">＋ Nuovo</button></div><div class="grid grid-kpi">${kpi('Costo medio mensile',fmtEUR(monthlyEq),'Media dei costi ricorrenti')}${kpi('Costo teorico 12 mesi',fmtEUR(annual),'Tutti gli abbonamenti attivi')}${kpi('Spese abbonamenti questo mese',fmtEUR(monthExpense),'Movimenti automatici registrati')}${kpi('Abbonamenti attivi',active.length,'Compresi quelli in prova')}</div><div class="card" style="margin-top:16px"><div class="section-title"><div><h2>Automazione costi</h2><span>Mensile, trimestrale, semestrale, annuale e una tantum vengono gestiti automaticamente.</span></div></div><div class="table-wrap"><table class="table"><thead><tr><th>Abbonamento</th><th>Costo</th><th>Frequenza</th><th>Valore 12 mesi</th><th>Inizio</th><th>Prossimo addebito</th><th>Stato</th><th>Azioni</th></tr></thead><tbody>${rows||'<tr><td colspan="8" class="empty">Nessun abbonamento registrato.</td></tr>'}</tbody></table></div></div>`;
    $('#addSubscription').onclick=()=>subscriptionForm();
    $$('.editSubscription').forEach(b=>b.onclick=()=>subscriptionForm(items.find(x=>String(x.id)===String(b.dataset.id))));
    $$('.closeSubscription').forEach(b=>b.onclick=async()=>{if(!confirm('Chiudere questo abbonamento? Da oggi non verranno generate nuove spese.'))return;await api('/api/data/subscriptions/'+b.dataset.id,{method:'PUT',body:JSON.stringify({status:'Chiuso',closed_date:today()})});await syncSubscriptions(true);subscriptionsPage();toast('Abbonamento chiuso')});
    $$('.reopenSubscription').forEach(b=>b.onclick=async()=>{await api('/api/data/subscriptions/'+b.dataset.id,{method:'PUT',body:JSON.stringify({status:'Attivo',closed_date:null})});await syncSubscriptions(true);subscriptionsPage();toast('Abbonamento riattivato')});
    $$('.delSubscription').forEach(b=>b.onclick=async()=>{if(!confirm('Eliminare definitivamente questo abbonamento? Le spese automatiche già registrate verranno conservate.'))return;await api('/api/data/subscriptions/'+b.dataset.id,{method:'DELETE'});subscriptionsPage();toast('Abbonamento eliminato')});
  }catch(e){pageLoadError('Abbonamenti',e)}
}
async function financePage(){
  try{await syncSubscriptions(false)}catch(e){console.warn('Sync abbonamenti finanze:',e)}
  const d=await api('/api/data/transactions');
  const rows=d.items||[],nowMonth=today().slice(0,7);
  const inc=rows.filter(x=>x.direction==='Entrata').reduce((s,x)=>s+Number(x.amount||0),0),out=rows.filter(x=>x.direction==='Uscita').reduce((s,x)=>s+Number(x.amount||0),0),incMonth=rows.filter(x=>x.direction==='Entrata'&&String(x.date||'').slice(0,7)===nowMonth).reduce((s,x)=>s+Number(x.amount||0),0),outMonth=rows.filter(x=>x.direction==='Uscita'&&String(x.date||'').slice(0,7)===nowMonth).reduce((s,x)=>s+Number(x.amount||0),0),forecast=state.clients.filter(x=>x.status==='Attivo').reduce((s,x)=>s+Number(x.monthly_value||0),0);
  const tableRows=rows.map(x=>{const fromPayment=Number(x.payment_id||0)>0,fromSubscription=Number(x.subscription_id||0)>0,linked=fromPayment||fromSubscription,label=fromSubscription?'Da abbonamento':'Da pagamento';return `<tr><td>${fmtDate(x.date)}</td><td>${esc(x.client_name||'Generale EFFE')}</td><td>${statusBadge(x.direction)}</td><td>${esc(x.category||'—')}</td><td>${esc(x.description||'—')}</td><td>${fmtEUR(x.amount)}</td><td>${linked?`<span class="badge info">${label}</span>`:`<button class="btn btn-ghost editTx" data-id="${x.id}">Modifica</button> <button class="btn btn-danger delTx" data-id="${x.id}">Elimina</button>`}</td></tr>`}).join('');
  $('#content').innerHTML=`<div class="page-head"><div><h1>Entrate / Uscite</h1><p>Movimenti effettivi sincronizzati con i pagamenti confermati. Le entrate da canone vengono aggiornate automaticamente.</p></div><button class="btn btn-primary" id="addTx">＋ Movimento manuale</button></div><div class="grid grid-kpi">${kpi('Ricavi mensili previsti',fmtEUR(forecast),'Solo clienti attivi')}${kpi('Entrate mese corrente',fmtEUR(incMonth),'Movimenti effettivi del mese')}${kpi('Uscite mese corrente',fmtEUR(outMonth),'Costi effettivi del mese')}${kpi('Risultato mese corrente',fmtEUR(incMonth-outMonth),'Entrate meno uscite del mese')}${kpi('Entrate totali registrate',fmtEUR(inc),'Storico effettivo')}${kpi('Uscite totali registrate',fmtEUR(out),'Storico effettivo')}</div><div class="card" style="margin-top:16px"><div class="section-title"><div><h2>Movimenti effettivi</h2><span>Le righe “Da pagamento” e “Da abbonamento” sono gestite automaticamente e non vanno modificate qui.</span></div></div><div class="table-wrap"><table class="table"><thead><tr><th>Data effettiva</th><th>Cliente</th><th>Tipo</th><th>Categoria</th><th>Descrizione</th><th>Importo</th><th>Origine / Azioni</th></tr></thead><tbody>${tableRows||'<tr><td colspan="7" class="empty">Nessun movimento effettivo registrato.</td></tr>'}</tbody></table></div></div>`;
  const txMeta={title:'Movimento',entity:'transactions',fields:[['client_id','Cliente collegato','client'],['direction','Direzione','select:Entrata|Uscita'],['date','Data','date'],['category','Categoria','select:Cliente|Progetto|Abbonamenti|Software|Attrezzatura|Trasporti|Advertising EFFE|Commercialista|Hosting|Telefonia|Formazione|Altro'],['amount','Importo','number'],['description','Descrizione','text',1],['notes','Note','textarea',1]]};
  $('#addTx').onclick=()=>openForm(txMeta);
  $$('.editTx').forEach(b=>b.onclick=()=>openForm(txMeta,rows.find(x=>String(x.id)===String(b.dataset.id))));
  $$('.delTx').forEach(b=>b.onclick=async()=>{if(!confirm('Eliminare questo movimento manuale?'))return;await api('/api/data/transactions/'+b.dataset.id,{method:'DELETE'});financePage()})
}

// Preventivi: vedi /assets/pages/quotes.js

async function documentsPage(){const d=await api('/api/data/documents');const rows=d.items||[];$('#content').innerHTML=`<div class="page-head"><div><h1>Documenti</h1><p>Archivio file in Cloudflare R2 collegato ai clienti.</p></div><button class="btn btn-primary" id="uploadDoc">＋ Carica documento</button></div><div class="card"><div class="table-wrap"><table class="table"><thead><tr><th>Documento</th><th>Cliente</th><th>Categoria</th><th>Data</th><th>Azioni</th></tr></thead><tbody>${rows.map(x=>`<tr><td>${esc(x.name)}</td><td>${esc(x.client_name||'—')}</td><td>${esc(x.category||'Altro')}</td><td>${fmtDate(x.created_date)}</td><td><a class="btn btn-ghost" href="/api/files/${encodeURIComponent(x.storage_key)}" target="_blank">Apri</a></td></tr>`).join('')||'<tr><td colspan="5" class="empty">Nessun documento.</td></tr>'}</tbody></table></div></div>`;$('#uploadDoc').onclick=()=>uploadDocument()}
function uploadDocument(){modal('Carica documento',`<form id="uploadForm"><div class="form-grid">${fieldHtml('client_id','Cliente','client','')}${fieldHtml('category','Categoria','select:Contratto|Preventivo|Fattura|Report|Materiale cliente|Amministrativo|Altro','Altro')}<div class="field span-2"><label>File</label><input class="input" type="file" name="file" required></div></div></form>`,async()=>{const fd=new FormData($('#uploadForm'));const r=await fetch('/api/files/upload',{method:'POST',body:fd});const d=await r.json();if(!r.ok)return toast(d.error||'Errore upload');closeModal();documentsPage();toast('Documento caricato')})}
function parseReportSocial(r){try{const x=JSON.parse(r?.social_results_json||'[]');return Array.isArray(x)?x:[]}catch{return []}}
const reportMetrics={followers:'Follower',follower_growth_pct:'Crescita follower %',reach:'Reach',views:'Visualizzazioni',interactions:'Interazioni',engagement_rate_pct:'Engagement %',profile_visits:'Visite profilo',clicks:'Click',leads:'Lead'};
const reportPercentMetrics=new Set(['follower_growth_pct','engagement_rate_pct']);
const reportMetricOrder=['followers','follower_growth_pct','reach','views','interactions','engagement_rate_pct','profile_visits','clicks','leads'];
function reportMetricValue(v){const n=Number(v);return Number.isFinite(n)&&n>0?n:null}
function aggregateReport(r,platform='all'){
  let rows=parseReportSocial(r);if(platform!=='all')rows=rows.filter(x=>String(x.platform)===String(platform));
  const out={followers:null,follower_growth_pct:null,reach:null,views:null,interactions:null,engagement_rate_pct:null,profile_visits:null,clicks:null,leads:null};
  for(const k of reportMetricOrder){const vals=rows.map(x=>reportMetricValue(x[k])).filter(v=>v!==null);if(!vals.length)continue;out[k]=reportPercentMetrics.has(k)?vals.reduce((a,b)=>a+b,0)/vals.length:vals.reduce((a,b)=>a+b,0)}
  return out
}
function reportPeriodLabel(v){if(!v)return '—';const [y,m]=String(v).split('-').map(Number);return new Intl.DateTimeFormat('it-IT',{month:'long',year:'numeric'}).format(new Date(y,m-1,1))}
function reportDelta(a,b,percent=false){if(a===null||a===undefined||b===null||b===undefined)return '';const d=Number(a)-Number(b),cls=d>0?'up':d<0?'down':'neutral',txt=(d>0?'+':'')+(percent?d.toFixed(2)+'%':Math.round(d).toLocaleString('it-IT'));return `<span class="report-delta ${cls}">${txt}</span>`}
function formatReportMetric(k,v){if(v===null||v===undefined||Number(v)<=0)return '—';return reportPercentMetrics.has(k)?Number(v).toFixed(2)+'%':Number(v).toLocaleString('it-IT')}
function trendSvg(points,metric){const usable=points.filter(x=>reportMetricValue(x[metric])!==null);if(!usable.length)return '<div class="empty">Nessun valore registrato per questa metrica.</div>';const vals=usable.map(x=>Number(x[metric])),max=Math.max(...vals,1),min=Math.min(...vals),range=Math.max(1,max-min),w=760,h=220,pad=28;const xy=vals.map((v,i)=>({x:usable.length===1?w/2:pad+i*(w-pad*2)/(usable.length-1),y:h-pad-((v-min)/range)*(h-pad*2)}));const poly=xy.map(p=>`${p.x},${p.y}`).join(' ');return `<div class="report-chart-wrap"><svg class="report-chart" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><line x1="${pad}" y1="${h-pad}" x2="${w-pad}" y2="${h-pad}" class="chart-axis"/><polyline points="${poly}" class="chart-line"/>${xy.map((p,i)=>`<circle cx="${p.x}" cy="${p.y}" r="4" class="chart-dot"><title>${reportPeriodLabel(usable[i].period)}: ${formatReportMetric(metric,vals[i])}</title></circle>`).join('')}</svg><div class="report-chart-labels">${usable.map(x=>`<span>${reportPeriodLabel(x.period).split(' ')[0].slice(0,3)}</span>`).join('')}</div></div>`}
function reportPlatforms(items,clientId){const set=new Set();items.filter(x=>String(x.client_id)===String(clientId)).forEach(r=>parseReportSocial(r).forEach(x=>{if(x.platform)set.add(x.platform)}));return [...set]}
function latestPlatformCards(items,clientId){const clientItems=items.filter(x=>String(x.client_id)===String(clientId)).sort((a,b)=>String(a.period).localeCompare(String(b.period)));if(!clientItems.length)return '';const latest=clientItems[clientItems.length-1],rows=parseReportSocial(latest).filter(x=>reportMetricOrder.some(k=>reportMetricValue(x[k])!==null));if(!rows.length)return '';return `<div class="card report-platform-card"><div class="section-title"><div><h2>Statistiche per social</h2><span>${reportPeriodLabel(latest.period)} · ogni piattaforma resta separata</span></div></div><div class="report-platform-grid">${rows.map(x=>{const metrics=reportMetricOrder.filter(k=>reportMetricValue(x[k])!==null);return `<div class="report-platform-box"><div class="report-platform-title">${esc(x.platform||'Profilo')}</div><div class="report-platform-metrics">${metrics.map(k=>`<div><span>${reportMetrics[k]}</span><b>${formatReportMetric(k,x[k])}</b></div>`).join('')}</div></div>`}).join('')}</div></div>`}
function reportTrendPanel(items,clientId,metric='reach',platform='all'){
  const base=items.filter(x=>String(x.client_id)===String(clientId)).sort((a,b)=>String(a.period).localeCompare(String(b.period)));
  if(!base.length)return '<div class="card report-trend-card"><div class="empty">Nessun dato mensile registrato per questo cliente.</div></div>';
  const platforms=reportPlatforms(items,clientId);
  const rows=base.map(r=>({period:r.period,...aggregateReport(r,platform)}));
  const availableMetrics=reportMetricOrder.filter(k=>rows.some(x=>reportMetricValue(x[k])!==null));
  if(!availableMetrics.includes(metric))metric=availableMetrics[0]||'reach';
  const latest=rows[rows.length-1],prev=rows.length>1?rows[rows.length-2]:null;
  const latestMetrics=availableMetrics.filter(k=>reportMetricValue(latest[k])!==null);
  const tableMetrics=availableMetrics;
  const summaryTitle=platform==='all'?'Riepilogo completo di tutti i social':`Andamento ${platform}`;
  const latestGrid=latestMetrics.length?`<div class="report-latest-grid">${latestMetrics.map(k=>`<div class="report-latest"><span>${reportMetrics[k]}</span><strong>${formatReportMetric(k,latest[k])}</strong>${reportDelta(latest[k],prev?.[k],reportPercentMetrics.has(k))}</div>`).join('')}</div>`:'<div class="empty">Nessun valore maggiore di zero registrato nel mese selezionato.</div>';
  const table=tableMetrics.length?`<div class="table-wrap" style="margin-top:12px"><table class="table"><thead><tr><th>Mese</th>${tableMetrics.map(k=>`<th>${reportMetrics[k]}</th>`).join('')}</tr></thead><tbody>${rows.slice().reverse().map(x=>`<tr><td>${reportPeriodLabel(x.period)}</td>${tableMetrics.map(k=>`<td>${formatReportMetric(k,x[k])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:'';
  return `${platform==='all'?latestPlatformCards(items,clientId):''}<div class="card report-trend-card" style="margin-top:16px"><div class="section-title"><div><h2>${summaryTitle}</h2><span>${reportPeriodLabel(latest.period)} · i valori a 0 non vengono mostrati</span></div><div class="report-filter-group"><select id="reportPlatform" class="select report-platform-select"><option value="all" ${platform==='all'?'selected':''}>Tutti i social</option>${platforms.map(p=>`<option value="${esc(p)}" ${p===platform?'selected':''}>${esc(p)}</option>`).join('')}</select>${availableMetrics.length?`<select id="reportMetric" class="select report-metric-select">${availableMetrics.map(k=>`<option value="${k}" ${k===metric?'selected':''}>${reportMetrics[k]}</option>`).join('')}</select>`:''}</div></div>${latestGrid}${availableMetrics.length?`<div id="reportTrendChart">${trendSvg(rows,metric)}</div>`:''}${table}</div>`;
}
// Dedicated, safe diagnostics for the Meta pilot. Do not reveal response bodies from HTML/error pages.
async function socialMetaApi(url){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),16000);
  try{
    const response=await fetch(url,{method:'GET',credentials:'same-origin',
      headers:{Accept:'application/json'},cache:'no-store',signal:controller.signal});
    const type=(response.headers.get('content-type')||'').toLowerCase();
    if(!type.includes('application/json')){
      const help=response.status===404?'Endpoint Meta non distribuito su Cloudflare.'
        :response.status>=500?'Errore interno Cloudflare; controllare il deployment e i log delle Functions.'
        :response.status===401?'Sessione amministratore scaduta. Effettua nuovamente l’accesso.'
        :'Risposta non JSON dal server.';
      throw new Error(help+' (HTTP '+response.status+')');
    }
    const data=await response.json().catch(()=>null);
    if(!data||typeof data!=='object')throw new Error('Risposta JSON non valida (HTTP '+response.status+').');
    if(!response.ok){
      const safe=(typeof data.message==='string'&&data.message.length<300)?data.message:
        (typeof data.error==='string'&&data.error.length<100?data.error:'Richiesta Meta non riuscita');
      throw new Error(safe+' (HTTP '+response.status+(data.status?', '+String(data.status).slice(0,40):'')+').');
    }
    return data;
  }catch(e){
    if(e?.name==='AbortError')throw new Error('Timeout della verifica Meta. Controllare i log Cloudflare.');
    throw e;
  }finally{clearTimeout(timer)}
}
async function loadLiveMetaInsights(){
  const output=$('#metaLiveInsights'),month=$('#metaInsightsMonth')?.value,button=$('#refreshMetaInsights');
  if(!output||!/^\d{4}-\d{2}$/.test(month||''))return;
  if(button)button.disabled=true;
  output.textContent='Lettura statistiche Meta in corso…';
  try{
    const [year,mon]=month.split('-').map(Number);
    const start=month+'-01',end=new Date(Date.UTC(year,mon,1)).toISOString().slice(0,10);
    const today=new Date().toISOString().slice(0,10);
    const exclusiveUntil=end>today?today:end;
    if(exclusiveUntil<=start){output.textContent='Nessun giorno concluso per il mese selezionato.';return}
    const data=await socialMetaApi('/api/social/meta-insights?since='+encodeURIComponent(start)+'&until='+encodeURIComponent(exclusiveUntil));
    if(!$('#metaLiveInsights'))return;
    if(!data.connected){output.textContent=data.message||'Account Meta non collegato.';return}
    const m=data.metrics||{};
    const number=x=>x===null||x===undefined?'Non disponibile':Number(x).toLocaleString('it-IT');
    const box=(label,value)=>`<div class="metric"><b>${esc(number(value))}</b><span>${esc(label)}</span></div>`;
    const issues=Object.entries(data.checks||{}).filter(([,v])=>v!=='ok').map(([k])=>k);
    output.innerHTML=`<div class="strong" style="margin-bottom:12px">@${esc(data.account?.username||'Account Meta')} — ${esc(month)} (fino al ${esc(exclusiveUntil)}, escluso)</div><div class="metric-row">${box('Follower attuali',m.followers_count)}${box('Contenuti totali attuali',m.media_count)}${box('Visualizzazioni periodo',m.views)}${box('Copertura periodo',m.reach)}${box('Interazioni periodo',m.total_interactions)}</div><p class="small muted" style="margin-top:12px">I follower e il numero di contenuti sono valori attuali. La copertura non si ottiene sommando le reach giornaliere. Dati letti da Meta, non salvati nei report.</p>${issues.length?'<p class="small muted">Metriche temporaneamente non disponibili: '+esc(issues.join(', '))+'</p>':''}`;
  }catch(e){if($('#metaLiveInsights'))output.textContent='Errore lettura Meta: '+String(e.message||e)}
  finally{if(button)button.disabled=false}
}

async function multiMetaRequest(url,payload=null){
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),75000);
  try{
    const r=await fetch(url,{method:payload?'POST':'GET',credentials:'same-origin',cache:'no-store',
      headers:{'Accept':'application/json',...(payload?{'Content-Type':'application/json'}:{})},
      body:payload?JSON.stringify(payload):undefined,signal:ctrl.signal});
    const d=await r.json().catch(()=>null);
    if(!r.ok)throw new Error((d&&typeof d.error==='string'?d.error:'Errore richiesta Meta')+' (HTTP '+r.status+')');
    if(!d||typeof d!=='object')throw new Error('Risposta Meta non valida');
    return d;
  }catch(e){if(e?.name==='AbortError')throw new Error('Timeout lettura Meta. Riprova con meno account.');throw e}
  finally{clearTimeout(timer)}
}
async function loadMultiMeta(clients){
  const area=$('#metaMultiArea'),month=$('#metaMultiMonth')?.value||monthKey();
  if(!area)return;
  area.textContent='Caricamento archivio clienti…';
  try{
    const data=await multiMetaRequest('/api/social/manager?month='+encodeURIComponent(month));
    if(!$('#metaMultiArea'))return;
    if(data.setup_required){
      area.innerHTML='<p>Attiva l’archivio separato delle statistiche. Questa operazione non modifica i report esistenti.</p><button class="btn btn-primary" id="metaMultiSetup">Attiva archivio Meta</button>';
      $('#metaMultiSetup').onclick=async()=>{
        try{await multiMetaRequest('/api/social/manager',{action:'setup'});toast('Archivio Meta inizializzato');loadMultiMeta(clients)}
        catch(e){toast(e.message)}
      };
      return;
    }
    const linked=new Map((data.accounts||[]).map(a=>[Number(a.client_id),a]));
    const saved=new Map((data.months||[]).map(m=>[Number(m.client_id),m]));
    const num=x=>x===null||x===undefined?'—':Number(x).toLocaleString('it-IT');
    const rows=clients.map(c=>{
      const a=linked.get(Number(c.id)),m=saved.get(Number(c.id));
      const status=a?'@'+esc(a.username||'Instagram'):'Non associato';
      return '<tr><td><strong>'+esc(c.name)+'</strong></td><td>'+status+'</td><td>'+num(m?.views)+'</td><td>'+num(m?.reach)+'</td><td>'+num(m?.interactions)+'</td><td>'+num(m?.followers_current)+'</td><td>'+(m?'Aggiornato '+esc(String(m.collected_at||'').slice(0,16)):a?'Dati da acquisire':'—')+'</td></tr>';
    }).join('');
    area.innerHTML='<div class="section-title"><div><h3>Account Instagram clienti</h3><span>'+linked.size+' profili associati · '+saved.size+' riepiloghi per '+esc(month)+'</span></div></div>'+
      '<div class="actions" style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px">'+
      '<button class="btn btn-ghost" id="metaMultiSuggestions">Trova associazioni</button>'+
      '<button class="btn btn-ghost" id="metaMultiManual">Associa manualmente</button>'+
      '<button class="btn btn-primary" id="metaMultiSync" '+(!linked.size?'disabled':'')+'>Aggiorna tutti i clienti collegati</button>'+
      '<button class="btn btn-ghost" id="metaMultiCsv" '+(!saved.size?'disabled':'')+'>Esporta CSV</button></div>'+
      '<div id="metaMultiSuggestionArea" class="small muted"></div>'+
      '<div class="table-wrap"><table class="table"><thead><tr><th>Cliente</th><th>Profilo</th><th>Views</th><th>Reach</th><th>Interazioni</th><th>Follower attuali</th><th>Ultimo dato</th></tr></thead><tbody>'+rows+'</tbody></table></div>'+
      '<p class="small muted" style="margin-top:12px">Le metriche sono lette dall’API Instagram. Follower = dato corrente; visualizzazioni, copertura e interazioni = periodo selezionato. I report manuali e le statistiche Facebook restano separati.</p>';
    $('#metaMultiSuggestions').onclick=async()=>{
      const display=$('#metaMultiSuggestionArea');
      display.textContent='Ricerca degli account autorizzati in corso…';
      try{
        const d=await multiMetaRequest('/api/social/manager?action=suggest');
        const found=d.suggestions||[];
        if(!found.length){display.textContent='Nessuna associazione automatica certa. Gli account non riconosciuti richiedono una verifica prima del collegamento.';return}
        display.innerHTML='<p>Proposte basate su nomi già verificati: controllale prima di confermare.</p>'+
          found.map(x=>'<label style="display:block;padding:6px"><input type="checkbox" class="metaLinkChoice" value="'+Number(x.client_id)+'" checked> '+esc(x.client_name)+' → @'+esc(x.username)+'</label>').join('')+
          '<button class="btn btn-primary" id="metaMultiApply">Collega account selezionati</button>';
        $('#metaMultiApply').onclick=async()=>{
          const selected=$$('.metaLinkChoice:checked').map(x=>Number(x.value));
          if(!selected.length)return toast('Nessun account selezionato');
          if(!confirm('Confermi l’associazione di '+selected.length+' account Instagram ai clienti EFFE?'))return;
          const b=$('#metaMultiApply');b.disabled=true;
          try{
            const saved=await multiMetaRequest('/api/social/manager',{action:'auto_link',confirm:true,client_ids:selected});
            toast((saved.linked||[]).length+' account associati');loadMultiMeta(clients)
          }catch(e){b.disabled=false;toast(e.message)}
        };
      }catch(e){display.textContent='Impossibile cercare le associazioni: '+e.message}
    };
    $('#metaMultiManual').onclick=async()=>{
      const display=$('#metaMultiSuggestionArea');
      display.textContent='Lettura degli account disponibili…';
      try{
        const d=await multiMetaRequest('/api/social/manager?action=discover');
        if(!d.ok)throw new Error(d.error||'Permessi Meta insufficienti');
        const possibleClients=clients.filter(x=>!linked.has(Number(x.id)));
        const used=new Set((data.accounts||[]).map(x=>String(x.ig_user_id)));
        const possibleProfiles=(d.accounts||[]).filter(x=>!used.has(String(x.ig_user_id)));
        if(!possibleClients.length||!possibleProfiles.length){display.textContent='Nessun cliente o profilo disponibile da associare.';return}
        display.innerHTML='<p>Seleziona il cliente e il profilo Instagram corretto. Non verrà cambiato alcun collegamento esistente.</p>'+
          '<div class="form-grid"><div class="field"><label>Cliente EFFE</label><select class="select" id="metaManualClient">'+possibleClients.map(x=>'<option value="'+Number(x.id)+'">'+esc(x.name)+'</option>').join('')+'</select></div>'+
          '<div class="field"><label>Account Meta autorizzato</label><select class="select" id="metaManualProfile">'+possibleProfiles.map((x,i)=>'<option value="'+i+'">'+esc(x.page_name)+' — @'+esc(x.username)+'</option>').join('')+'</select></div></div>'+
          '<button class="btn btn-primary" id="metaManualSave">Conferma collegamento</button>';
        $('#metaManualSave').onclick=async()=>{
          const clientId=Number($('#metaManualClient').value),p=possibleProfiles[Number($('#metaManualProfile').value)];
          if(!p||!clientId)return;
          if(!confirm('Associare @'+p.username+' al cliente selezionato?'))return;
          const button=$('#metaManualSave');button.disabled=true;
          try{await multiMetaRequest('/api/social/manager',{action:'link',client_id:clientId,ig_user_id:p.ig_user_id,fb_page_id:p.fb_page_id});toast('Account collegato');loadMultiMeta(clients)}
          catch(e){button.disabled=false;toast(e.message)}
        };
      }catch(e){display.textContent='Impossibile caricare i profili: '+String(e.message||e)}
    };
    $('#metaMultiSync').onclick=async()=>{
      const b=$('#metaMultiSync');b.disabled=true;b.textContent='Recupero dati in corso…';
      try{
        const result=await multiMetaRequest('/api/social/manager',{action:'sync',month});
        const failed=(result.results||[]).filter(x=>x.status!=='saved');
        toast(result.updated+' profili aggiornati'+(failed.length?', '+failed.length+' non disponibili':''));
        loadMultiMeta(clients);
      }catch(e){toast(e.message)}finally{if($('#metaMultiSync')){b.disabled=false;b.textContent='Aggiorna tutti i clienti collegati'}}
    };
    $('#metaMultiCsv').onclick=()=>{
      const header=['Cliente','Instagram','Periodo','Fine esclusiva','Follower attuali','Media attuali','Views','Reach','Interazioni','Aggiornato'];
      const rows=(data.months||[]).map(m=>[m.client_name,'@'+(m.username||''),m.period,m.period_end,m.followers_current,m.media_count_current,m.views,m.reach,m.interactions,m.collected_at]);
      const quote=v=>'"'+String(v===null||v===undefined?'':v).replace(/"/g,'""')+'"';
      const csv='\ufeff'+[header,...rows].map(r=>r.map(quote).join(';')).join('\n');
      const u=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
      const link=document.createElement('a');link.href=u;link.download='effe-instagram-'+month+'.csv';
      document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(u),3000);
    };
  }catch(e){if($('#metaMultiArea'))area.textContent='Errore archivio Meta: '+String(e.message||e)}
}
async function reportsPage(){
  try{
    const [saved,analytics]=await Promise.all([api('/api/data/reports'),apiCached('/api/analytics',20000)]);
    const items=saved.items||[],clients=(analytics.clientStats||[]).filter(c=>c.status==='Attivo');
    const firstClient=clients[0]?.id||items[0]?.client_id||'';
    const automaticRows=clients.map(c=>`<tr><td><strong>${esc(c.name)}</strong></td><td>${fmtEUR(c.monthlyValue)}</td><td>${fmtEUR(c.paymentsPending)}</td><td>${fmtEUR(c.overduePayments)}</td><td>${c.packageEnd?fmtDate(c.packageEnd):'—'}</td></tr>`).join('');
    const automaticText=['EFFE OS — Riepilogo operativo generato dai dati presenti','Data: '+new Date().toLocaleDateString('it-IT'),...clients.map(c=>
      [c.name,'Canone: '+fmtEUR(c.monthlyValue),'Pagamenti aperti: '+fmtEUR(c.paymentsPending),'Scaduto: '+fmtEUR(c.overduePayments),'Scadenza pacchetto: '+(c.packageEnd||'non indicata')].join(' | ')
    ),'Nota: i risultati social (reach, follower, visualizzazioni, interazioni) non sono disponibili automaticamente senza collegamento autorizzato ai social.'].join('\n');
    const socialOverview=clients.map(c=>{
      const history=items.filter(r=>String(r.client_id)===String(c.id)).sort((a,b)=>String(b.period||'').localeCompare(String(a.period||'')));
      const available=history.find(r=>parseReportSocial(r).some(p=>reportMetricOrder.some(k=>reportMetricValue(p[k])!==null)));
      return {id:c.id,name:c.name,period:available?.period||null,platforms:available?parseReportSocial(available).map(p=>p.platform).filter(Boolean):[]};
    });
    const socialOverviewRows=socialOverview.map(c=>`<tr><td><strong>${esc(c.name)}</strong></td><td>${c.period?esc(reportPeriodLabel(c.period)):'—'}</td><td>${c.platforms.length?esc([...new Set(c.platforms)].join(', ')):'Nessun dato disponibile'}</td><td>${c.period?'<span class="badge info">Storico disponibile</span>':'<span class="badge warn">Nessun dato registrato</span>'}</td></tr>`).join('');
    const historyRows=items.slice().sort((a,b)=>String(b.period).localeCompare(String(a.period))).map(r=>{const a=aggregateReport(r);const vals=[a.followers,a.reach,a.views,a.interactions,a.leads].map((v,i)=>formatReportMetric(['followers','reach','views','interactions','leads'][i],v));return `<tr><td>${reportPeriodLabel(r.period)}</td><td><strong>${esc(r.client_name||'—')}</strong></td>${vals.map(v=>`<td>${v}</td>`).join('')}<td><button class="btn btn-ghost editReport" data-id="${r.id}">Modifica</button> <button class="btn btn-danger delReport" data-id="${r.id}">Elimina</button></td></tr>`}).join('');
    $('#content').innerHTML=`<div class="page-head"><div><h1>Report</h1><p>Statistiche Instagram automatiche per i clienti collegati, report storici e riepiloghi economici in un unico pannello.</p></div><button class="btn btn-primary" id="addReport">＋ Registra mese</button></div><div class="card"><div class="section-title"><div><h2>Analisi cliente</h2><span>Seleziona il cliente per vedere social separati, riepilogo e andamento mensile</span></div><select id="reportClientFilter" class="select report-client-select">${clients.map(c=>`<option value="${c.id}" ${String(c.id)===String(firstClient)?'selected':''}>${esc(c.name)}</option>`).join('')}</select></div></div><div class="card" style="margin-top:16px"><div class="section-title"><div><h2>Statistiche social — stato delle fonti</h2><span>Tutti i clienti in un'unica vista: dati storici soltanto se effettivamente registrati</span></div><button type="button" class="btn btn-ghost" id="testMetaInsights">Verifica collegamento Meta</button></div><div id="metaInsightsTestResult" class="small muted" style="margin-bottom:12px">Nessun profilo Meta verificato automaticamente.</div><div class="card" style="margin:12px 0 16px;padding:16px"><div class="section-title"><div><h3>Report Instagram — tutti i clienti</h3><span>Statistiche archiviate per mese, senza trascrizione manuale</span></div></div><div class="field" style="max-width:260px;margin-bottom:12px"><label for="metaMultiMonth">Periodo di riferimento</label><input type="month" id="metaMultiMonth" class="input" value="${esc(monthKey())}" max="${esc(monthKey())}"></div><div id="metaMultiArea" aria-live="polite"></div></div><div class="card" style="margin:12px 0 16px;padding:16px"><div class="section-title"><div><h3>Instagram — dati live Meta (account pilota)</h3><span>Recupero diretto dalle API, senza trascrizione e senza salvare valori nei report dei clienti</span></div><button class="btn btn-ghost" type="button" id="refreshMetaInsights">Aggiorna statistiche</button></div><div class="field" style="max-width:250px;margin-bottom:12px"><label for="metaInsightsMonth">Mese da analizzare</label><input id="metaInsightsMonth" class="input" type="month" value="${esc(monthKey())}" max="${esc(monthKey())}"></div><div id="metaLiveInsights" class="small muted" aria-live="polite">Caricamento dati Meta…</div></div><div class="table-wrap"><table class="table"><thead><tr><th>Cliente</th><th>Ultimo mese con dati</th><th>Profili registrati</th><th>Stato</th></tr></thead><tbody>${socialOverviewRows||'<tr><td colspan="4">Nessun cliente attivo.</td></tr>'}</tbody></table></div><p class="small muted" style="margin-top:12px">La verifica Meta utilizza soltanto un account pilota, se configurato da Cloudflare. Non riempie i report mensili, non pubblica post e non imposta valori mancanti a zero.</p></div><div class="card" style="margin-top:16px"><div class="section-title"><div><h2>Riepilogo automatico clienti</h2><span>Generato dai dati del gestionale, senza compilazione mensile. Non sono statistiche social.</span></div><button class="btn btn-ghost" type="button" id="copyAutomaticReport">Copia riepilogo</button></div><div class="table-wrap"><table class="table"><thead><tr><th>Cliente</th><th>Canone</th><th>Da incassare (registrato)</th><th>Scaduto</th><th>Fine pacchetto</th></tr></thead><tbody>${automaticRows||'<tr><td colspan="5">Nessun cliente attivo.</td></tr>'}</tbody></table></div></div><div id="reportTrendPanel" style="margin-top:16px">${reportTrendPanel(items,firstClient)}</div><div class="card" style="margin-top:16px"><div class="section-title"><div><h2>Storico mensile complessivo</h2><span>I valori non registrati o pari a 0 vengono ignorati</span></div></div><div class="table-wrap"><table class="table"><thead><tr><th>Mese</th><th>Cliente</th><th>Follower</th><th>Reach</th><th>Views</th><th>Interazioni</th><th>Lead</th><th>Azioni</th></tr></thead><tbody>${historyRows||'<tr><td colspan="8" class="empty">Nessun mese registrato.</td></tr>'}</tbody></table></div></div>`;
    $('#metaMultiMonth').onchange=()=>loadMultiMeta(clients);
    loadMultiMeta(clients);
    $('#refreshMetaInsights').onclick=()=>loadLiveMetaInsights();
    $('#metaInsightsMonth').onchange=()=>loadLiveMetaInsights();
    loadLiveMetaInsights();
    $('#testMetaInsights').onclick=async()=>{
      const output=$('#metaInsightsTestResult'),button=$('#testMetaInsights');
      button.disabled=true;output.textContent='Verifica lettura Meta in corso…';
      try{
        const data=await socialMetaApi('/api/social/meta-test');
        if(data.connected){
          const a=data.account||{};
          output.textContent='Connesso: '+(a.username?'@'+a.username:'account '+(a.id||''))+' — follower attuali: '+(a.followers_count??'non disponibili')+'. Questa verifica non crea un report.';
        }else{
          output.textContent=data.message||'Account Meta non ancora configurato.';
        }
      }catch(e){output.textContent='Impossibile verificare Meta: '+String(e.message||e)}
      finally{button.disabled=false}
    };
    $('#addReport').onclick=()=>reportEditor();
    $('#copyAutomaticReport').onclick=async()=>{try{await navigator.clipboard.writeText(automaticText);toast('Riepilogo automatico copiato')}catch{const blob=new Blob([automaticText],{type:'text/plain;charset=utf-8'});const link=document.createElement('a'),u=URL.createObjectURL(blob);link.href=u;link.download='effe-report-automatico.txt';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(u),3000);toast('Riepilogo automatico scaricato')}};
    $('#reportClientFilter').onchange=e=>{const id=e.target.value;$('#reportTrendPanel').innerHTML=reportTrendPanel(items,id);bindReportControls(items,id)};
    bindReportControls(items,firstClient);
    $$('.editReport').forEach(b=>b.onclick=()=>reportEditor(items.find(x=>x.id==b.dataset.id)));
    $$('.delReport').forEach(b=>b.onclick=async()=>{if(confirm('Eliminare i risultati di questo mese?')){await api('/api/data/reports/'+b.dataset.id,{method:'DELETE'});reportsPage()}});
  }catch(e){pageLoadError('Report',e)}
}
function bindReportControls(items,clientId){const metricEl=$('#reportMetric'),platformEl=$('#reportPlatform');const redraw=()=>{const m=metricEl?.value||'reach',p=platformEl?.value||'all';$('#reportTrendPanel').innerHTML=reportTrendPanel(items,clientId,m,p);bindReportControls(items,clientId)};if(metricEl)metricEl.onchange=redraw;if(platformEl)platformEl.onchange=redraw}
function reportEditor(item={}){
  let social=parseReportSocial(item);if(!social.length)social=[{platform:'Instagram',followers:'',follower_growth_pct:'',reach:'',views:'',interactions:'',engagement_rate_pct:'',profile_visits:'',clicks:'',leads:''}];
  const body=`<form id="reportForm"><div class="form-grid">${fieldHtml('client_id','Cliente','client',item.client_id)}${fieldHtml('period','Mese di riferimento','month',item.period||today().slice(0,7))}${fieldHtml('contents','Contenuti pubblicati','number',item.contents||0)}<div class="field span-2"><label>Risultati numerici dei profili</label><p class="small muted" style="margin:4px 0 12px">Inserisci solo valori numerici o percentuali. Puoi registrare un mese alla volta e modificarlo in seguito.</p><div id="reportSocialRows"></div><button type="button" class="btn btn-ghost" id="addReportSocial" style="margin-top:10px">＋ Aggiungi profilo</button></div></div></form>`;
  modal(item.id?'Modifica risultati mensili':'Registra risultati mensili',body,async()=>{
    const data=Object.fromEntries(new FormData($('#reportForm')).entries());
    const rows=$$('.report-social-row').map(r=>({platform:$('[name=platform]',r).value,followers:Number($('[name=followers]',r).value||0),follower_growth_pct:Number($('[name=follower_growth_pct]',r).value||0),reach:Number($('[name=reach]',r).value||0),views:Number($('[name=views]',r).value||0),interactions:Number($('[name=interactions]',r).value||0),engagement_rate_pct:Number($('[name=engagement_rate_pct]',r).value||0),profile_visits:Number($('[name=profile_visits]',r).value||0),clicks:Number($('[name=clicks]',r).value||0),leads:Number($('[name=leads]',r).value||0)}));
    data.title=`Risultati ${data.period||''}`;data.social_results_json=JSON.stringify(rows);data.followers=rows.reduce((s,x)=>s+x.followers,0);data.reach=rows.reduce((s,x)=>s+x.reach,0);data.views=rows.reduce((s,x)=>s+x.views,0);data.interactions=rows.reduce((s,x)=>s+x.interactions,0);data.leads=rows.reduce((s,x)=>s+x.leads,0);data.cpl=0;data.ad_spend=0;data.worked='';data.wins='';data.improve='';data.next_strategy='';
    try{
      let targetId=item.id;
      if(!targetId){const existing=await api('/api/data/reports');const same=(existing.items||[]).find(x=>String(x.client_id)===String(data.client_id)&&String(x.period)===String(data.period));if(same)targetId=same.id}
      if(targetId)await api('/api/data/reports/'+targetId,{method:'PUT',body:JSON.stringify(data)});else await api('/api/data/reports',{method:'POST',body:JSON.stringify(data)});
      closeModal();clearApiCache();reportsPage();toast(targetId&&!item.id?'Mese già presente: risultati aggiornati':'Risultati mensili salvati')
    }catch(e){toast(e.message)}
  });
  const render=()=>{const el=$('#reportSocialRows');el.innerHTML=social.map((x,i)=>`<div class="report-social-row report-social-numeric"><div class="report-platform"><label>Profilo</label><select class="select" name="platform">${['Instagram','Facebook','TikTok','LinkedIn','YouTube','Google Business','Altro'].map(p=>`<option ${p===x.platform?'selected':''}>${p}</option>`).join('')}</select></div>${[['followers','Follower','1'],['follower_growth_pct','Crescita follower %','0.01'],['reach','Reach','1'],['views','Visualizzazioni','1'],['interactions','Interazioni','1'],['engagement_rate_pct','Engagement %','0.01'],['profile_visits','Visite profilo','1'],['clicks','Click','1'],['leads','Lead','1']].map(([k,l,step])=>`<div><label>${l}</label><input class="input" name="${k}" type="number" step="${step}" min="0" placeholder="0" value="${x[k]??''}"></div>`).join('')}<button type="button" class="xbtn removeReportSocial" data-i="${i}" title="Rimuovi profilo">×</button></div>`).join('');$$('.removeReportSocial').forEach(b=>b.onclick=()=>{social.splice(Number(b.dataset.i),1);if(!social.length)social.push({platform:'Instagram'});render()})};
  render();$('#addReportSocial').onclick=()=>{social.push({platform:'Instagram'});render()};
}
function clientStatsPanel(c){
  if(!c)return '<div class="card empty">Seleziona un cliente per vedere le statistiche.</div>';
  const monthlyRows=(c.monthly||[]).map(m=>`<tr><td>${esc(m.month)}</td><td>${fmtEUR(m.revenue)}</td><td>${fmtEUR(m.expense)}</td><td>${fmtEUR(Number(m.revenue)-Number(m.expense))}</td></tr>`).join('');
  return `<div class="grid grid-kpi" style="margin-top:16px">${kpi('Canone mensile',fmtEUR(c.pausedCurrentMonth?0:c.monthlyValue),c.pausedCurrentMonth?'Sospeso per il mese corrente':'Pacchetto attuale')}${kpi('Valore 12 mesi + una tantum',fmtEUR(c.annualRecurring),'12 mensilità dalla partenza + lavori singoli')}${kpi('Valore fino al 31/12',fmtEUR(c.remainingYearValue),'Dalla data di inizio al 31 dicembre + una tantum dell’anno')}${kpi('Incassato',fmtEUR(c.actualIncome),'Entrate registrate')}${kpi('Uscite attribuite',fmtEUR(c.actualExpense),'Costi del cliente')}${kpi('Netto registrato',fmtEUR(c.netActual),'Entrate meno uscite')}${kpi('Da incassare',fmtEUR(c.paymentsPending),'Pagamenti aperti')}</div>
  <div class="grid two-col" style="margin-top:16px"><div class="card"><div class="section-title"><div><h2>Situazione economica</h2><span>${esc(c.name)}</span></div></div><div class="finance-detail-grid"><div><span>Fatture emesse</span><b>${fmtEUR(c.invoiceIssued)}</b></div><div><span>Fatture pagate</span><b>${fmtEUR(c.invoicePaid)}</b></div><div><span>Pagamenti confermati</span><b>${fmtEUR(c.paymentsPaid)}</b></div><div><span>Scaduto / insoluto</span><b>${fmtEUR(c.overduePayments)}</b></div><div><span>Valore 12 mesi + una tantum</span><b>${fmtEUR(c.annualRecurring)}</b></div><div><span>Solo canone su 12 mesi</span><b>${fmtEUR(c.fullYearValue)}</b></div><div><span>Periodo pacchetto</span><b>${c.packageStart?fmtDate(c.packageStart):'—'} → ${c.packageEnd?fmtDate(c.packageEnd):'Aperto'}</b></div></div></div><div class="card"><div class="section-title"><div><h2>Pacchetto cliente</h2><span>Configurazione attiva</span></div></div><div class="metric-row"><div class="metric"><b>${c.social?.posts||0}</b><span>post / mese</span></div><div class="metric"><b>${c.social?.reels||0}</b><span>reel / mese</span></div><div class="metric"><b>${c.social?.stories||0}</b><span>storie / mese</span></div><div class="metric"><b>${c.social?.total||0}</b><span>contenuti previsti</span></div></div><div class="small muted" style="margin-top:18px">Servizi: ${(c.services||[]).map(esc).join(' · ')||'Nessun servizio configurato'}</div></div></div>
  <div class="card" style="margin-top:16px"><div class="section-title"><div><h2>Andamento economico</h2><span>Ultimi 12 mesi</span></div></div><div class="table-wrap"><table class="table client-month-table"><thead><tr><th>Mese</th><th>Entrate</th><th>Uscite</th><th>Netto</th></tr></thead><tbody>${monthlyRows}</tbody></table></div></div>`;
}
async function analyticsPage(){
  const d=await apiCached('/api/analytics',20000);
  const list=(d.clientStats||[]).filter(x=>x.status==='Attivo');
  const first=list[0];
  $('#content').innerHTML=`<div class="page-head"><div><h1>Statistiche clienti</h1><p>Analisi economica personalizzata per ogni cliente EFFE, alimentata da pagamenti, fatture e pacchetto.</p></div><div class="client-stat-select"><label>Cliente</label><select class="select" id="analyticsClient">${list.map(c=>`<option value="${c.id}" ${String(c.id)===String(first?.id)?'selected':''}>${esc(c.name)}</option>`).join('')}</select></div></div>
  <div class="grid portfolio-kpis">${kpi('Clienti attivi',d.activeClients,'Portafoglio EFFE')}${kpi('MRR agenzia',fmtEUR(d.mrr),'Ricavi ricorrenti previsti')}${kpi('Valore 12 mesi complessivo',fmtEUR(d.annualProjection),'12 mesi effettivi per ogni canone + lavori una tantum')}${kpi('Valore previsto fino al 31/12',fmtEUR(d.remainingYearProjection),'Dalla partenza di ogni lavoro al 31 dicembre + una tantum dell’anno')}${kpi('Netto registrato',fmtEUR(d.actualNet),'Movimenti EFFE attribuiti')}</div>
  <div class="client-switcher">${list.map(c=>`<button class="client-chip ${String(c.id)===String(first?.id)?'active':''}" data-client="${c.id}"><span>${esc(c.name)}</span><b>${fmtEUR(c.remainingYearValue)} fino a fine anno</b></button>`).join('')}</div><div id="clientAnalyticsDetail">${clientStatsPanel(first)}</div>`;
  const show=id=>{const c=list.find(x=>String(x.id)===String(id));$('#clientAnalyticsDetail').innerHTML=clientStatsPanel(c);$$('.client-chip').forEach(x=>x.classList.toggle('active',String(x.dataset.client)===String(id)));if($('#analyticsClient'))$('#analyticsClient').value=id};
  $('#analyticsClient')?.addEventListener('change',e=>show(e.target.value));$$('.client-chip').forEach(b=>b.onclick=()=>show(b.dataset.client));
}
async function controlPage(){
  try{
    const d=await apiCached('/api/control',20000),g=d.guide||{};
    $('#content').innerHTML=`<div class="page-head"><div><h1>Controllo Agenzia</h1><p>Rapporto automatico tra quantità di lavoro prevista e canone mensile.</p></div></div><div class="grid two-col"><div class="card"><div class="section-title"><h2>Carico / valore per cliente</h2><span>${d.clients?.length||0} analizzati</span></div><div class="list">${(d.clients||[]).map(c=>`<div class="list-row control-client"><div class="grow"><div class="strong">${esc(c.name)}</div><div class="small muted">${esc(c.summary||'Nessun servizio configurato')} · ${fmtEUR(c.monthly_value)}/mese</div><div class="progress"><i style="width:${Math.min(100,c.score)}%"></i></div></div><span class="badge ${c.risk==='Alto'?'danger':c.risk==='Medio'?'warn':'ok'}">${c.risk}</span></div>`).join('')||'<div class="empty">Configura i pacchetti cliente per ottenere l’analisi.</div>'}</div></div><div class="card"><div class="section-title"><h2>Indicatori</h2></div><div class="metric-row"><div class="metric"><b>${d.overdue||0}</b><span>incassi scaduti</span></div><div class="metric"><b>${d.packages30||0}</b><span>pacchetti entro 30 gg</span></div><div class="metric"><b>${d.openLeads||0}</b><span>lead aperti</span></div><div class="metric"><b>${d.clients?.length||0}</b><span>clienti attivi</span></div></div><div class="section-title" style="margin-top:22px"><h2>Gestione Social complessiva</h2></div><div class="metric-row"><div class="metric"><b>${d.social?.posts||0}</b><span>post/mese</span></div><div class="metric"><b>${d.social?.reels||0}</b><span>reel/mese</span></div><div class="metric"><b>${d.social?.stories||0}</b><span>storie/mese</span></div><div class="metric"><b>${d.social?.total||0}</b><span>contenuti/mese</span></div></div></div></div><div class="card control-guide" style="margin-top:16px"><div class="section-title"><div><h2>Come leggere Basso, Medio e Alto</h2><span>Indice Carico / Valore: più sale, più lavoro stai includendo rispetto al canone.</span></div></div><div class="guide-grid"><div class="guide-item"><span class="badge ok">Basso</span><strong>Rapporto sostenibile</strong><p>Fino a ${g.lowMax||3.5} punti di lavoro ogni 100 € di canone.</p></div><div class="guide-item"><span class="badge warn">Medio</span><strong>Da controllare</strong><p>Tra ${g.lowMax||3.5} e ${g.mediumMax||6} punti ogni 100 €. Verifica richieste extra e marginalità.</p></div><div class="guide-item"><span class="badge danger">Alto</span><strong>Possibile sottoprezzo</strong><p>Oltre ${g.mediumMax||6} punti ogni 100 €. Il pacchetto può essere troppo carico rispetto al prezzo.</p></div></div><div class="small muted" style="margin-top:16px">Pesi usati: Post = ${g.weights?.post||1} · Reel = ${g.weights?.reel||2} · Storia = ${g.weights?.story||0.25}. Gli altri servizi hanno pesi dedicati. È un indicatore gestionale, non un calcolo di ore.</div></div>`;
  }catch(e){pageLoadError('Controllo Agenzia',e)}
}
function pageLoadError(title,e){console.error(title,e);$('#content').innerHTML=`<div class="page-head"><div><h1>${esc(title)}</h1><p>Si è verificato un errore nel caricamento.</p></div></div><div class="card"><div class="notice danger"><strong>Errore:</strong> ${esc(e?.message||'Errore sconosciuto')}</div><button class="btn btn-primary" id="retryPage" style="margin-top:16px">Riprova</button></div>`;$('#retryPage').onclick=()=>navigate(state.page)}
async function settingsPage(){
  const d=await api('/api/settings');
  $('#content').innerHTML=`<div class="page-head"><div><h1>Impostazioni</h1><p>Identità del gestionale, dati EFFE e controllo integrità.</p></div></div>
  <div class="card"><form id="settingsForm"><div class="form-grid">${fieldHtml('agency_name','Nome attività','text',d.agency_name||'EFFE Digital Strategy',1)}${fieldHtml('owner_name','Titolare','text',d.owner_name||'Francesco Fera')}${fieldHtml('email','Email','email',d.email||'')}${fieldHtml('phone','Telefono','text',d.phone||'')}${fieldHtml('whatsapp_reminder_number','WhatsApp promemoria','text',d.whatsapp_reminder_number||'')}${fieldHtml('vat','P.IVA','text',d.vat||'')}${fieldHtml('tax_code','Codice fiscale','text',d.tax_code||'')}${fieldHtml('iban','IBAN','text',d.iban||'',1)}${fieldHtml('website','Sito web','text',d.website||'')}${fieldHtml('address','Indirizzo','text',d.address||'',1)}</div><button class="btn btn-primary" style="margin-top:12px">Salva impostazioni</button></form></div>
  <div class="card" style="margin-top:16px"><div class="section-title"><div><h2>Integrità sistema</h2><span>Controllo read-only di pagamenti, acconti e rate automatiche.</span></div><button class="btn btn-ghost" type="button" id="runHealthCheck">Esegui controllo</button></div><div id="healthCheckResult" class="small muted" style="margin-top:12px">Nessun controllo eseguito in questa sessione.</div></div>`;

  $('#settingsForm').onsubmit=async e=>{
    e.preventDefault();
    await api('/api/settings',{method:'PUT',body:JSON.stringify(Object.fromEntries(new FormData(e.target).entries()))});
    toast('Impostazioni salvate');
  };

  $('#runHealthCheck').onclick=async()=>{
    const button=$('#runHealthCheck'),target=$('#healthCheckResult');
    button.disabled=true;button.textContent='Controllo…';target.textContent='Verifica integrità in corso…';
    try{
      const h=await api('/api/health');
      const labels={
        overpaid:'Pagamenti con incasso superiore al dovuto',
        paid_with_residual:'Pagamenti segnati pagati con residuo',
        invalid_partial_status:'Stati parziali incoerenti',
        duplicate_auto_periods:'Rate automatiche duplicate',
        orphan_receipts:'Acconti senza pagamento collegato'
      };
      const rows=Object.entries(h.checks||{}).map(([k,v])=>`<div class="metric-row" style="padding:8px 0"><div class="grow">${esc(labels[k]||k)}</div><span class="badge ${Number(v)>0?'danger':'ok'}">${Number(v)||0}</span></div>`).join('');
      target.innerHTML=`<div style="margin-bottom:8px"><span class="badge ${h.ok?'ok':'danger'}">${h.ok?'Nessuna anomalia':'Verificare anomalie'}</span> <span class="muted">· ${Number(h.issues||0)} problemi rilevati</span></div>${rows}`;
    }catch(e){target.textContent='Controllo non disponibile: '+String(e.message||e)}
    finally{button.disabled=false;button.textContent='Esegui controllo'}
  };
}
function modal(title,body,onSave,extra='',documentMode=false){const el=document.createElement('div');el.className='modal-backdrop';el.id='modal';el.innerHTML=`<div class="modal ${documentMode?'document-modal':''}"><div class="modal-head no-print"><h3>${title}</h3><button class="xbtn" id="closeModal">×</button></div><div class="modal-body">${body}</div><div class="modal-foot no-print">${extra}<button class="btn btn-ghost" id="cancelModal">Chiudi</button>${onSave?'<button class="btn btn-primary" id="saveModal">Salva</button>':''}</div></div>`;document.body.appendChild(el);$('#closeModal').onclick=closeModal;$('#cancelModal').onclick=closeModal;if(onSave)$('#saveModal').onclick=onSave}
function closeModal(){$('#modal')?.remove()}
function toast(t){const x=document.createElement('div');x.className='toast';x.textContent=t;document.body.appendChild(x);setTimeout(()=>x.remove(),2800)}
function quickAdd(){const options=[['Appuntamento','appointments'],['Cliente','clients'],['Lead','leads'],['Preventivo','quotes'],['Fattura','invoices'],['Pagamento','payments']];modal('Creazione rapida',`<div class="grid three-col">${options.map(([l,p])=>`<button class="btn btn-ghost quick" data-p="${p}" style="min-height:80px">${l}</button>`).join('')}</div>`,null);$$('.quick').forEach(b=>b.onclick=()=>{closeModal();navigate(b.dataset.p);setTimeout(()=>{if(b.dataset.p==='appointments')$('#newAppointment')?.click();else if(b.dataset.p==='quotes')$('#newQuote')?.click();else if(b.dataset.p==='payments')$('#addPayment')?.click();else $('#addEntity')?.click()},250)})}
async function globalSearch(e){const q=e.target.value.trim();if(q.length<2)return;const d=await api('/api/search?q='+encodeURIComponent(q));modal(`Risultati per “${esc(q)}”`,`<div class="list">${(d.items||[]).map(x=>`<button class="list-row" style="width:100%;color:inherit;text-align:left" data-page="${x.page}"><div class="grow"><div class="strong">${esc(x.title)}</div><div class="small muted">${esc(x.subtitle||'')}</div></div><span class="badge info">${esc(x.type)}</span></button>`).join('')||'<div class="empty">Nessun risultato.</div>'}</div>`,null);$$('#modal [data-page]').forEach(b=>b.onclick=()=>{closeModal();navigate(b.dataset.page)})}
function debounce(fn,ms){let t;return(...a)=>{clearTimeout(t);t=setTimeout(()=>fn(...a),ms)}}
window.addEventListener('hashchange',()=>{if(state.session?.authenticated)navigate(location.hash.slice(1)||'dashboard')});init();
