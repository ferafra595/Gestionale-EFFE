// EFFE OS v32 — CRM e scheda Lead

async function crmPage(){
  try{
    const d=await api('/api/data/leads'),items=d.items||[],open=items.filter(x=>!['Cliente','Perso'].includes(x.stage)),todayStr=today();
    const pipeline=open.reduce((a,x)=>a+Number(x.expected_value||0),0),weighted=open.reduce((a,x)=>a+Number(x.expected_value||0)*(Number(x.probability||0)/100),0),due=open.filter(x=>x.next_contact&&x.next_contact<=todayStr),converted=items.filter(x=>x.stage==='Cliente').length;
    const stages=['Nuovo lead','Da contattare','Contattato','Appuntamento','Preventivo','Negoziazione'];
    const stageCards=stages.map(st=>{const arr=open.filter(x=>x.stage===st);return `<button class="crm-stage crm-stage-filter" data-stage="${esc(st)}"><span>${esc(st)}</span><b>${arr.length}</b><small>${fmtEUR(arr.reduce((a,x)=>a+Number(x.expected_value||0),0))}</small></button>`}).join('');
    const rows=items.map(x=>`<tr data-lead-stage="${esc(x.stage||'')}"><td><div class="strong">${esc(x.name)}</div><div class="small muted">${esc(x.contact_name||x.email||x.phone||'')}</div></td><td>${statusBadge(x.stage)}</td><td>${esc(x.service_interest||'—')}</td><td>${fmtEUR(x.expected_value)}</td><td>${Number(x.probability||0)}%</td><td>${x.next_contact?`<span class="${x.next_contact<=todayStr&&!['Cliente','Perso'].includes(x.stage)?'text-danger':''}">${fmtDate(x.next_contact)}</span>`:'—'}</td><td><button class="btn btn-primary openLeadSheet" data-id="${x.id}">Scheda lead</button></td></tr>`).join('');
    $('#content').innerHTML=`<div class="page-head"><div><h1>CRM Lead</h1><p>Ogni opportunità ha una scheda con anagrafica, preventivi, appuntamenti, note e conversione in cliente.</p></div><button class="btn btn-primary" id="newLead">＋ Nuovo lead</button></div><div class="grid grid-kpi crm-kpis">${kpi('Lead aperti',open.length,'Opportunità attive')}${kpi('Pipeline',fmtEUR(pipeline),'Valore potenziale')}${kpi('Pipeline ponderata',fmtEUR(weighted),'Valore × probabilità')}${kpi('Follow-up da fare',due.length,'Oggi o arretrati')}${kpi('Convertiti',converted,'Storico clienti')}${kpi('Conversione',items.length?Math.round(converted/items.length*100)+'%':'0%','Lead → cliente')}</div><div class="crm-pipeline">${stageCards}</div><div class="card"><div class="table-wrap"><table class="table"><thead><tr><th>Lead</th><th>Fase</th><th>Interesse</th><th>Valore</th><th>Prob.</th><th>Prossimo contatto</th><th>Azioni</th></tr></thead><tbody id="leadTableBody">${rows||'<tr><td colspan="7" class="empty">Nessun lead.</td></tr>'}</tbody></table></div></div>`;
    $('#newLead').onclick=()=>leadForm(null);
    qsa('.openLeadSheet').forEach(b=>b.onclick=()=>leadProfile(Number(b.dataset.id)));
    qsa('.crm-stage-filter').forEach(b=>b.onclick=()=>{const stage=b.dataset.stage;qsa('#leadTableBody tr[data-lead-stage]').forEach(r=>r.style.display=r.dataset.leadStage===stage?'':'none')});
  }catch(e){pageLoadError('CRM',e)}
}

function leadForm(lead=null){
  const l=lead||{};
  const body=`<form id="leadFormV32"><div class="form-grid">
    ${fieldHtml('name','Nome / attività','text',l.name||'',1)}
    ${fieldHtml('contact_name','Referente','text',l.contact_name||'')}
    ${fieldHtml('phone','Telefono','text',l.phone||'')}
    ${fieldHtml('email','Email','email',l.email||'')}
    ${fieldHtml('address','Indirizzo','text',l.address||'',1)}
    ${fieldHtml('vat','P.IVA / Codice fiscale','text',l.vat||'')}
    ${fieldHtml('source','Origine lead','text',l.source||'')}
    ${fieldHtml('service_interest','Servizio interessato','text',l.service_interest||'')}
    ${fieldHtml('stage','Fase','select:Nuovo lead|Da contattare|Contattato|Appuntamento|Preventivo|Negoziazione|Cliente|Perso',l.stage||'Nuovo lead')}
    ${fieldHtml('expected_value','Valore previsto','number',l.expected_value||0)}
    ${fieldHtml('probability','Probabilità %','number',l.probability||0)}
    ${fieldHtml('next_contact','Prossimo contatto','date',l.next_contact||'')}
    ${fieldHtml('notes','Note commerciali','textarea',l.notes||'',1)}
  </div></form>`;
  modal(lead?.id?'Modifica lead':'Nuovo lead',body,async()=>{
    const data=Object.fromEntries(new FormData($('#leadFormV32')).entries());
    if(!String(data.name||'').trim())return toast('Inserisci il nome del lead.');
    try{
      let id=lead?.id;
      if(id)await api('/api/data/leads/'+id,{method:'PUT',body:JSON.stringify(data)});
      else{const r=await api('/api/data/leads',{method:'POST',body:JSON.stringify(data)});id=r.id}
      closeModal();toast(lead?.id?'Lead aggiornato':'Lead creato');leadProfile(Number(id));
    }catch(e){toast(e.message)}
  });
}

async function leadProfile(id){
  try{
    const d=await api('/api/leads/'+id+'/profile'),l=d.lead;
    const quotes=(d.quotes||[]).map(q=>`<button class="client-history-row openLeadQuote" data-id="${q.id}"><span><strong>${esc(q.quote_number||q.title||'Preventivo')}</strong><small>${fmtDate(q.issue_date)} · ${esc(q.status||'Bozza')}</small></span><b>${fmtEUR(q.total||0)}</b></button>`).join('');
    const appts=(d.appointments||[]).map(a=>`<button class="client-history-row openLeadAppointment" data-id="${a.id}"><span><strong>${esc(a.title||'Appuntamento')}</strong><small>${fmtDate(a.appointment_date)} · ${esc(String(a.start_time||'').slice(0,5))}</small></span><span class="badge info">${esc(a.type||'Altro')}</span></button>`).join('');
    $('#content').innerHTML=`<div class="page-head client-profile-head"><div><button class="btn btn-ghost" id="backLeads">← Lead</button><div class="eyebrow">SCHEDA LEAD</div><h1>${esc(l.name)}</h1><p>${esc(l.contact_name||'')}${l.email?` · ${esc(l.email)}`:''}${l.phone?` · ${esc(l.phone)}`:''}</p></div><div class="page-head-actions profile-head-actions"><label class="inline-status-control"><span>Fase</span><select class="select" id="leadStageQuick">${['Nuovo lead','Da contattare','Contattato','Appuntamento','Preventivo','Negoziazione','Cliente','Perso'].map(x=>`<option value="${x}" ${x===l.stage?'selected':''}>${x}</option>`).join('')}</select></label><button class="btn btn-ghost" id="editLeadProfile">Modifica</button>${!['Cliente','Perso'].includes(l.stage)?'<button class="btn btn-primary" id="convertLeadProfile">Diventa cliente</button>':''}</div></div>
    <div class="grid grid-kpi">${kpi('Fase',esc(l.stage||'—'),'Pipeline commerciale')}${kpi('Valore',fmtEUR(l.expected_value||0),'Opportunità')}${kpi('Probabilità',(Number(l.probability||0))+'%','Stima chiusura')}${kpi('Preventivi',(d.quotes||[]).length,'Collegati al lead')}${kpi('Appuntamenti',(d.appointments||[]).length,'Storico commerciale')}${kpi('Prossimo contatto',l.next_contact?fmtDate(l.next_contact):'—','Follow-up')}</div>
    <div class="grid two-col" style="margin-top:16px"><section class="card"><div class="section-title"><div><h2>Anagrafica e note</h2><span>Dati commerciali</span></div></div><div class="profile-data-grid"><div><span>Referente</span><b>${esc(l.contact_name||'—')}</b></div><div><span>Origine</span><b>${esc(l.source||'—')}</b></div><div><span>Email</span><b>${esc(l.email||'—')}</b></div><div><span>Telefono</span><b>${esc(l.phone||'—')}</b></div><div><span>Indirizzo</span><b>${esc(l.address||'—')}</b></div><div><span>P.IVA / CF</span><b>${esc(l.vat||'—')}</b></div><div><span>Interesse</span><b>${esc(l.service_interest||'—')}</b></div><div><span>Stato</span><b>${statusBadge(l.stage)}</b></div></div>${l.notes?`<div class="client-notes"><small>NOTE</small><p>${esc(l.notes)}</p></div>`:''}</section>
    <section class="card"><div class="section-title"><div><h2>Azioni</h2><span>Gestisci l'opportunità da qui</span></div></div><div class="client-action-grid"><button class="btn btn-primary" id="leadNewQuote">Nuovo preventivo</button><button class="btn btn-ghost" id="leadNewAppointment">Nuovo appuntamento</button><button class="btn btn-ghost" id="leadSetFollowup">Imposta follow-up</button>${d.client?`<button class="btn btn-ghost" id="openConvertedClient">Apri cliente</button>`:''}</div></section></div>
    <div class="grid two-col" style="margin-top:16px"><section class="card"><div class="section-title"><div><h2>Preventivi</h2><span>Proposte inviate</span></div></div><div class="client-history-list">${quotes||'<div class="empty">Nessun preventivo.</div>'}</div></section><section class="card"><div class="section-title"><div><h2>Appuntamenti</h2><span>Call, incontri e follow-up</span></div></div><div class="client-history-list">${appts||'<div class="empty">Nessun appuntamento.</div>'}</div></section></div>
    <div class="client-danger-zone"><button class="btn btn-danger" id="deleteLeadProfile">Elimina lead</button></div>`;

    $('#backLeads').onclick=()=>crmPage();$('#editLeadProfile').onclick=()=>leadForm(l);
    $('#leadStageQuick').onchange=async e=>{const stage=e.target.value;try{await api('/api/data/leads/'+l.id,{method:'PUT',body:JSON.stringify({stage})});if(stage==='Cliente')await loadClients();toast('Fase lead aggiornata');const fresh=await api('/api/leads/'+l.id+'/profile');if(stage==='Cliente'&&fresh.lead?.converted_client_id){return clientProfile(Number(fresh.lead.converted_client_id))}leadProfile(l.id)}catch(err){toast(err.message);leadProfile(l.id)}};
    $('#leadNewQuote').onclick=()=>{window.effeQuoteContext={lead_id:l.id};navigate('quotes')};
    $('#leadNewAppointment').onclick=()=>appointmentForm({lead_id:l.id,appointment_date:today(),type:'Commerciale',title:'Follow-up '+l.name});
    $('#leadSetFollowup').onclick=()=>leadForm(l);
    $('#openConvertedClient')?.addEventListener('click',()=>clientProfile(Number(d.client.id)));
    $('#convertLeadProfile')?.addEventListener('click',async()=>{if(!confirm('Convertire questo lead in cliente attivo? Anagrafica e collegamenti verranno mantenuti.'))return;await api('/api/data/leads/'+l.id,{method:'PUT',body:JSON.stringify({stage:'Cliente'})});await loadClients();const fresh=await api('/api/leads/'+l.id+'/profile');toast('Lead convertito in cliente');clientProfile(Number(fresh.lead.converted_client_id))});
    qsa('.openLeadQuote').forEach(b=>b.onclick=()=>{window.effeQuoteOpenId=Number(b.dataset.id);navigate('quotes')});
    qsa('.openLeadAppointment').forEach(b=>b.onclick=()=>appointmentForm((d.appointments||[]).find(x=>String(x.id)===String(b.dataset.id))));
    $('#deleteLeadProfile').onclick=async()=>{if(!confirm('Eliminare definitivamente questo lead?'))return;await api('/api/data/leads/'+l.id,{method:'DELETE'});toast('Lead eliminato');crmPage()};
  }catch(e){pageLoadError('Scheda lead',e)}
}
