// EFFE OS v32 — Clienti e scheda cliente

function clientServiceLabel(s){return s.custom_name||s.service_name||'Servizio'}
function clientBillingLabel(s){
  if(!s.billing_type)return '<span class="badge warn">Da configurare</span>';
  if(String(s.billing_type).toLowerCase()==='ricorrente')return `<span class="badge info">Ricorrente · ${esc(s.recurrence||'Mensile')}</span>`;
  return '<span class="badge info">Progetto</span>';
}
function clientServiceNotes(s){
  try{const n=JSON.parse(s.notes||'');if(n.kind==='social_package')return {social:n,text:n.user_notes||''}}catch{}
  return {social:null,text:s.notes||''};
}
function clientServiceMonthlyEquivalent(s){
  if(String(s.billing_type||'').toLowerCase()!=='ricorrente'||/terminat|annull|sospes/i.test(String(s.status||'')))return 0;
  const amount=Math.max(0,Number(s.price||0))*Math.max(1,Number(s.quantity||1)),r=String(s.recurrence||'Mensile').toLowerCase();
  return r==='trimestrale'?amount/3:r==='semestrale'?amount/6:r==='annuale'?amount/12:amount;
}

async function clientsPage(){
  try{
    const [d,a,sv]=await Promise.all([api('/api/data/clients'),apiCached('/api/analytics',12000),api('/api/data/client_services')]);
    const items=d.items||[],stats=new Map((a.clientStats||[]).map(x=>[String(x.id),x])),services=sv.items||[];
    const rows=items.map(x=>{
      const v=stats.get(String(x.id))||{},clientServices=services.filter(s=>String(s.client_id)===String(x.id)&&!/terminat|annull/i.test(String(s.status||'')));
      const recurring=clientServices.filter(s=>String(s.billing_type||'').toLowerCase()==='ricorrente').length;
      const projects=clientServices.filter(s=>/progetto|una tantum/i.test(String(s.billing_type||''))).length;
      return `<tr><td><div class="strong">${esc(x.name)}</div><div class="small muted">${esc(x.contact_name||x.email||x.phone||'')}</div></td><td>${statusBadge(x.status)}</td><td><strong>${clientServices.length}</strong><div class="small muted">${recurring} ricorrenti · ${projects} progetti</div></td><td>${fmtEUR(x.monthly_value||0)}</td><td>${fmtEUR(v.actualIncome||0)}</td><td>${fmtEUR(v.paymentsPending||0)}</td><td><button class="btn btn-primary openClientSheet" data-id="${x.id}">Scheda cliente</button></td></tr>`;
    }).join('');
    $('#content').innerHTML=`<div class="page-head"><div><h1>Clienti</h1><p>Ogni cliente ha una scheda unica con anagrafica, servizi, pagamenti, preventivi, documenti e storico.</p></div><button class="btn btn-primary" id="newClient">＋ Nuovo cliente</button></div>
    <div class="card"><div class="table-wrap"><table class="table client-value-table"><thead><tr><th>Cliente</th><th>Stato</th><th>Servizi</th><th>MRR equivalente</th><th>Incassato</th><th>Da incassare</th><th>Azioni</th></tr></thead><tbody>${rows||'<tr><td colspan="7" class="empty">Nessun cliente.</td></tr>'}</tbody></table></div></div>`;
    $('#newClient').onclick=()=>clientAnagraphicForm(null);
    qsa('.openClientSheet').forEach(b=>b.onclick=()=>clientProfile(Number(b.dataset.id)));
  }catch(e){pageLoadError('Clienti',e)}
}

function clientAnagraphicForm(client=null){
  const c=client||{};
  const body=`<form id="clientFormV32"><div class="form-grid">
    ${fieldHtml('name','Nome / Ragione sociale','text',c.name||'',1)}
    ${fieldHtml('contact_name','Referente','text',c.contact_name||'')}
    ${fieldHtml('phone','Telefono','text',c.phone||'')}
    ${fieldHtml('email','Email','email',c.email||'')}
    ${fieldHtml('address','Indirizzo','text',c.address||'',1)}
    ${fieldHtml('vat','P.IVA / Codice fiscale','text',c.vat||'')}
    ${fieldHtml('status','Stato','select:Lead|Attivo|Pausa|Disattivato|Terminato|Perso',c.status||'Attivo')}
    ${fieldHtml('relationship_type','Rapporto','select:Mensile|Una tantum|A progetto|Annuale|Misto|Personalizzato|Da definire',c.relationship_type||'Da definire')}
    ${fieldHtml('source','Canale acquisizione','text',c.source||'')}
    ${fieldHtml('notes','Note interne','textarea',c.notes||'',1)}
  </div></form>`;
  modal(client?.id?'Modifica anagrafica':'Nuovo cliente',body,async()=>{
    const data=Object.fromEntries(new FormData($('#clientFormV32')).entries());
    if(!String(data.name||'').trim())return toast('Inserisci il nome del cliente.');
    try{
      let id=client?.id;
      if(id)await api('/api/data/clients/'+id,{method:'PUT',body:JSON.stringify(data)});
      else{const r=await api('/api/data/clients',{method:'POST',body:JSON.stringify(data)});id=r.id}
      closeModal();await loadClients();await syncPayments(true).catch(()=>{});toast(client?.id?'Cliente aggiornato':'Cliente creato. Ora configura i servizi.');clientProfile(Number(id));
    }catch(e){toast(e.message)}
  });
}

async function clientProfile(id){
  try{
    const d=await api('/api/clients/'+id+'/profile'),c=d.client,s=d.summary||{};
    const serviceRows=(d.services||[]).map(x=>{const note=clientServiceNotes(x);return `<div class="client-service-card">
      <div class="client-service-main"><div class="client-service-title"><strong>${esc(clientServiceLabel(x))}</strong>${clientBillingLabel(x)} ${statusBadge(x.status||'Attivo')}</div>
      <div class="small muted">${esc(x.service_category||'Personalizzato')}${note.text?` · ${esc(note.text)}`:''}</div>
      <div class="client-service-meta"><span><small>Prezzo</small><b>${fmtEUR(Number(x.price||0)*Math.max(1,Number(x.quantity||1)))}</b></span>
      <span><small>Periodo</small><b>${String(x.billing_type||'').toLowerCase()==='ricorrente'?esc(x.recurrence||'Mensile'):'Una tantum'}</b></span>
      <span><small>Decorrenza</small><b>${x.start_date?fmtDate(x.start_date):'—'}${x.end_date?` → ${fmtDate(x.end_date)}`:''}</b></span>
      <span><small>Scadenza</small><b>${x.due_date?fmtDate(x.due_date):x.billing_day?`giorno ${x.billing_day}`:'—'}</b></span></div>
      ${note.social?`<div class="small muted" style="margin-top:8px">Social: ${Number(note.social.posts||0)} post/caroselli · ${Number(note.social.reels||0)} reel · ${Number(note.social.stories||0)} stories</div>`:''}</div>
      <div class="client-service-actions">${['Attivo','Sospeso'].includes(String(x.status||'Attivo'))?`<button class="btn btn-ghost toggleClientService" data-id="${x.id}" data-next="${String(x.status||'Attivo')==='Sospeso'?'Attivo':'Sospeso'}">${String(x.status||'Attivo')==='Sospeso'?'Riprendi':'Pausa'}</button>`:''}<button class="btn btn-ghost editClientService" data-id="${x.id}">Modifica</button><button class="btn btn-danger deleteClientService" data-id="${x.id}">Rimuovi</button></div>
    </div>`}).join('');

    const paymentRows=(d.payments||[]).slice(0,20).map(p=>`<tr><td>${p.service_name?esc(p.service_name):'<span class="muted">Generale</span>'}</td><td>${fmtDate(p.due_date)}</td><td>${fmtEUR(p.amount)}</td><td>${statusBadge(p.status)}</td><td>${fmtEUR(p.paid_amount||0)}</td><td><strong>${fmtEUR(p.residual_amount||0)}</strong></td></tr>`).join('');
    const quoteRows=(d.quotes||[]).slice(0,8).map(q=>`<button class="client-history-row openClientQuote" data-id="${q.id}"><span><strong>${esc(q.quote_number||q.title||'Preventivo')}</strong><small>${fmtDate(q.issue_date)} · ${esc(q.status||'Bozza')}</small></span><b>${fmtEUR(q.total||0)}</b></button>`).join('');
    const appointmentRows=(d.appointments||[]).slice(0,8).map(a=>`<button class="client-history-row openClientAppointment" data-id="${a.id}"><span><strong>${esc(a.title||'Appuntamento')}</strong><small>${fmtDate(a.appointment_date)} · ${esc(String(a.start_time||'').slice(0,5))}</small></span><span class="badge info">${esc(a.type||'Altro')}</span></button>`).join('');
    const invoiceRows=(d.invoices||[]).slice(0,6).map(x=>`<div class="client-history-row"><span><strong>${esc(x.number||'Fattura')}</strong><small>${fmtDate(x.issue_date)} · ${esc(x.status||'')}</small></span><span><b>${fmtEUR(x.total||0)}</b> <button class="btn btn-ghost editClientInvoice" data-id="${x.id}">Modifica</button></span></div>`).join('');
    const contractRows=(d.contracts||[]).slice(0,6).map(x=>`<div class="client-history-row"><span><strong>${esc(x.title||'Contratto')}</strong><small>${fmtDate(x.start_date)}${x.end_date?` → ${fmtDate(x.end_date)}`:''}</small></span><span>${statusBadge(x.status)} <button class="btn btn-ghost editClientContract" data-id="${x.id}">Modifica</button></span></div>`).join('');
    const reportRows=(d.reports||[]).slice(0,6).map(x=>`<div class="client-history-row"><span><strong>${esc(x.title||'Report')}</strong><small>${esc(x.period||'')}</small></span><button class="btn btn-ghost editClientReport" data-id="${x.id}">Modifica</button></div>`).join('');
    const documentRows=(d.documents||[]).slice(0,6).map(x=>`<div class="client-history-row"><span><strong>${esc(x.name||'Documento')}</strong><small>${esc(x.category||'Altro')} · ${fmtDate(x.created_date)}</small></span><span class="badge info">File</span></div>`).join('');

    $('#content').innerHTML=`<div class="page-head client-profile-head"><div><button class="btn btn-ghost" id="backClients">← Clienti</button><div class="eyebrow">SCHEDA CLIENTE</div><h1>${esc(c.name)}</h1><p>${esc(c.contact_name||'')}${c.email?` · ${esc(c.email)}`:''}${c.phone?` · ${esc(c.phone)}`:''}</p></div><div class="page-head-actions profile-head-actions"><label class="inline-status-control"><span>Stato</span><select class="select" id="clientStatusQuick"><option value="Lead" ${c.status==='Lead'?'selected':''}>Lead</option><option value="Attivo" ${c.status==='Attivo'?'selected':''}>Cliente attivo</option><option value="Pausa" ${c.status==='Pausa'?'selected':''}>In pausa</option><option value="Disattivato" ${c.status==='Disattivato'?'selected':''}>Disattivato</option><option value="Terminato" ${c.status==='Terminato'?'selected':''}>Terminato</option><option value="Perso" ${c.status==='Perso'?'selected':''}>Perso</option></select></label><button class="btn btn-ghost" id="editClientProfile">Modifica anagrafica</button><button class="btn btn-primary" id="addClientService">＋ Servizio</button></div></div>
    <div class="grid grid-kpi client-profile-kpis">${kpi('Incassato',fmtEUR(s.income||0),'Entrate attribuite')}${kpi('Da incassare',fmtEUR(s.open||0),'Residui aperti')}${kpi('Scaduto',fmtEUR(s.overdue||0),'Da recuperare')}${kpi('MRR equivalente',fmtEUR(c.monthly_value||0),'Servizi ricorrenti')}${kpi('Servizi attivi',s.active_services||0,'Ricorrenti + progetti')}${kpi('Netto cliente',fmtEUR(s.net||0),'Entrate − uscite')}</div>
    <div class="grid two-col client-profile-grid" style="margin-top:16px">
      <section class="card"><div class="section-title"><div><h2>Anagrafica</h2><span>Dati principali del rapporto</span></div></div><div class="profile-data-grid">
        <div><span>Stato</span><b>${statusBadge(c.status)}</b></div><div><span>Rapporto</span><b>${esc(c.relationship_type||'—')}</b></div><div><span>Email</span><b>${esc(c.email||'—')}</b></div><div><span>Telefono</span><b>${esc(c.phone||'—')}</b></div><div><span>Indirizzo</span><b>${esc(c.address||'—')}</b></div><div><span>P.IVA / CF</span><b>${esc(c.vat||'—')}</b></div>
      </div>${c.notes?`<div class="client-notes"><small>NOTE</small><p>${esc(c.notes)}</p></div>`:''}</section>
      <section class="card"><div class="section-title"><div><h2>Azioni rapide</h2><span>Tutto parte dalla scheda cliente</span></div></div><div class="client-action-grid"><button class="btn btn-primary" id="clientNewQuote">Nuovo preventivo</button><button class="btn btn-ghost" id="clientNewAppointment">Nuovo appuntamento</button><button class="btn btn-ghost" id="clientOpenPayments">Vai ai pagamenti</button><button class="btn btn-ghost" id="clientOpenReports">Vai ai report</button></div></section>
    </div>
    <section class="card" style="margin-top:16px"><div class="section-title"><div><h2>Servizi e pacchetti</h2><span>Ogni servizio ha prezzo, natura e pagamenti indipendenti</span></div><button class="btn btn-primary" id="addClientService2">＋ Aggiungi servizio</button></div><div class="client-services-list">${serviceRows||'<div class="empty">Nessun servizio configurato. Aggiungi Social, Sito Web o qualsiasi altro servizio.</div>'}</div></section>
    <section class="card" style="margin-top:16px"><div class="section-title"><div><h2>Pagamenti</h2><span>Ultime 20 rate collegate al cliente</span></div></div><div class="table-wrap"><table class="table"><thead><tr><th>Servizio</th><th>Scadenza</th><th>Importo</th><th>Stato</th><th>Incassato</th><th>Residuo</th></tr></thead><tbody>${paymentRows||'<tr><td colspan="6" class="empty">Nessun pagamento.</td></tr>'}</tbody></table></div></section>
    <div class="grid two-col" style="margin-top:16px"><section class="card"><div class="section-title"><div><h2>Preventivi</h2><span>Storico commerciale</span></div></div><div class="client-history-list">${quoteRows||'<div class="empty">Nessun preventivo.</div>'}</div></section><section class="card"><div class="section-title"><div><h2>Appuntamenti</h2><span>Ultimi appuntamenti</span></div></div><div class="client-history-list">${appointmentRows||'<div class="empty">Nessun appuntamento.</div>'}</div></section></div>
    <section class="card" style="margin-top:16px"><div class="section-title"><div><h2>Amministrazione e archivio</h2><span>Fatture, contratti, report e documenti del cliente</span></div><div class="page-head-actions"><button class="btn btn-ghost" id="newClientInvoice">＋ Fattura</button><button class="btn btn-ghost" id="newClientContract">＋ Contratto</button><button class="btn btn-ghost" id="newClientReport">＋ Report</button></div></div>
      <div class="grid two-col client-admin-grid"><div><h3 class="client-subtitle">Fatture</h3><div class="client-history-list">${invoiceRows||'<div class="empty compact">Nessuna fattura.</div>'}</div></div><div><h3 class="client-subtitle">Contratti</h3><div class="client-history-list">${contractRows||'<div class="empty compact">Nessun contratto.</div>'}</div></div><div><h3 class="client-subtitle">Report</h3><div class="client-history-list">${reportRows||'<div class="empty compact">Nessun report.</div>'}</div></div><div><div class="client-subtitle-row"><h3 class="client-subtitle">Documenti</h3><button class="btn btn-ghost" id="openClientDocuments">Gestisci</button></div><div class="client-history-list">${documentRows||'<div class="empty compact">Nessun documento.</div>'}</div></div></div>
    </section>
    <div class="client-danger-zone"><button class="btn btn-danger" id="deleteClientProfile">Elimina cliente</button></div>`;

    $('#backClients').onclick=()=>clientsPage();
    $('#editClientProfile').onclick=()=>clientAnagraphicForm(c);
    $('#clientStatusQuick').onchange=async e=>{const status=e.target.value;try{await api('/api/data/clients/'+c.id,{method:'PUT',body:JSON.stringify({status})});await loadClients();syncPayments(true).catch(err=>console.warn('Sync pagamenti secondario:',err));toast('Stato cliente aggiornato');clientProfile(c.id)}catch(err){toast(err.message);clientProfile(c.id)}};
    $('#addClientService').onclick=$('#addClientService2').onclick=()=>clientServiceForm(c,null,d.services||[]);
    $('#clientNewAppointment').onclick=()=>appointmentForm({client_id:c.id,appointment_date:today()});
    $('#clientNewQuote').onclick=()=>{window.effeQuoteContext={client_id:c.id};navigate('quotes')};
    $('#clientOpenPayments').onclick=()=>navigate('payments');
    $('#clientOpenReports').onclick=()=>navigate('reports');
    qsa('.toggleClientService').forEach(b=>b.onclick=async()=>{const next=b.dataset.next;try{const payload={status:next};if(next==='Attivo')payload.billing_restart_date=today();const result=await api('/api/data/client_services/'+b.dataset.id,{method:'PUT',body:JSON.stringify(payload)});await loadClients();if(next==='Sospeso')toast('Servizio messo in pausa. Le rate aperte non dovute vengono fermate.');else toast(result?.billing?.payment_id?'Servizio riattivato · rata corrente pronta':'Servizio riattivato');syncPayments(true).catch(err=>console.warn('Sync pagamenti secondario:',err));clientProfile(c.id)}catch(err){toast(err.message)}});
    qsa('.editClientService').forEach(b=>b.onclick=()=>clientServiceForm(c,(d.services||[]).find(x=>String(x.id)===String(b.dataset.id)),d.services||[]));
    qsa('.deleteClientService').forEach(b=>b.onclick=async()=>{if(!confirm('Rimuovere questo servizio? Le rate aperte non incassate verranno eliminate; lo storico incassato resta conservato.'))return;await api('/api/data/client_services/'+b.dataset.id,{method:'DELETE'});await syncPayments(true);await loadClients();toast('Servizio rimosso');clientProfile(c.id)});
    qsa('.openClientQuote').forEach(b=>b.onclick=()=>{window.effeQuoteOpenId=Number(b.dataset.id);navigate('quotes')});
    qsa('.openClientAppointment').forEach(b=>b.onclick=()=>appointmentForm((d.appointments||[]).find(x=>String(x.id)===String(b.dataset.id))));
    $('#newClientInvoice').onclick=()=>clientLinkedEntityForm(meta.invoices,null,c.id);
    $('#newClientContract').onclick=()=>clientLinkedEntityForm(meta.contracts,null,c.id);
    $('#newClientReport').onclick=()=>clientLinkedEntityForm(meta.reports,null,c.id);
    qsa('.editClientInvoice').forEach(b=>b.onclick=()=>clientLinkedEntityForm(meta.invoices,(d.invoices||[]).find(x=>String(x.id)===String(b.dataset.id)),c.id));
    qsa('.editClientContract').forEach(b=>b.onclick=()=>clientLinkedEntityForm(meta.contracts,(d.contracts||[]).find(x=>String(x.id)===String(b.dataset.id)),c.id));
    qsa('.editClientReport').forEach(b=>b.onclick=()=>clientLinkedEntityForm(meta.reports,(d.reports||[]).find(x=>String(x.id)===String(b.dataset.id)),c.id));
    $('#openClientDocuments').onclick=()=>navigate('documents');
    $('#deleteClientProfile').onclick=async()=>{if(!confirm('Eliminare definitivamente questo cliente? Questa azione può scollegare lo storico collegato.'))return;if(!confirm('Conferma finale: eliminare '+c.name+'?'))return;await api('/api/data/clients/'+c.id,{method:'DELETE'});await loadClients();toast('Cliente eliminato');clientsPage()};
  }catch(e){pageLoadError('Scheda cliente',e)}
}

async function clientServiceForm(client,item=null,currentServices=[]){
  const catalog=(await api('/api/data/services')).items||[];
  const note=clientServiceNotes(item||{});
  const inferredType=item?.billing_type||(String(item?.period||'').toLowerCase()==='once'?'Progetto':'Ricorrente');
  const currentServiceId=item?.service_id||'';
  const body=`<form id="clientServiceFormV32"><div class="form-grid">
    <div class="field span-2"><label>Servizio</label><select class="select" name="service_id" id="serviceCatalog"><option value="">Personalizzato / altro</option>${catalog.map(s=>`<option value="${s.id}" ${String(s.id)===String(currentServiceId)?'selected':''}>${esc(s.name)} · ${esc(s.category||'Altro')}</option>`).join('')}</select></div>
    ${fieldHtml('custom_name','Nome personalizzato','text',item?.custom_name||'')}
    ${fieldHtml('billing_type','Tipo economico','select:Ricorrente|Progetto',inferredType)}
    ${fieldHtml('quantity','Quantità','number',item?.quantity||1)}
    ${fieldHtml('price','Prezzo per addebito / progetto','number',item?.price||0)}
    <div class="field recurringField"><label>Frequenza</label><select class="select" name="recurrence">${['Mensile','Trimestrale','Semestrale','Annuale'].map(x=>`<option ${x===(item?.recurrence||'Mensile')?'selected':''}>${x}</option>`).join('')}</select></div>
    <div class="field recurringField"><label>Giorno scadenza</label><input class="input" type="number" min="1" max="31" name="billing_day" value="${Number(item?.billing_day||30)}"></div>
    ${fieldHtml('start_date','Data inizio','date',item?.start_date||today())}
    ${fieldHtml('end_date','Data fine (facoltativa)','date',item?.end_date||'')}
    <div class="field projectField"><label>Scadenza progetto / pagamento</label><input class="input" type="date" name="due_date" value="${esc(item?.due_date||item?.start_date||today())}"></div>
    <div class="field"><label>Pagamenti automatici</label><select class="select" name="auto_billing"><option value="1" ${Number(item?.auto_billing??1)===1?'selected':''}>Attivi</option><option value="0" ${Number(item?.auto_billing??1)===0?'selected':''}>Disattivi</option></select></div>
    <div class="field"><label>Stato servizio</label><select class="select" name="status">${['Attivo','Sospeso','Terminato','Annullato'].map(x=>`<option ${x===(item?.status||'Attivo')?'selected':''}>${x}</option>`).join('')}</select></div>
    <div class="field span-2 socialFields" style="display:none"><label>Pacchetto Social mensile</label><div class="social-pack-grid"><label><span>Post / Caroselli</span><input class="input" type="number" min="0" id="svcPosts" value="${Number(note.social?.posts||0)}"></label><label><span>Reel</span><input class="input" type="number" min="0" id="svcReels" value="${Number(note.social?.reels||0)}"></label><label><span>Stories</span><input class="input" type="number" min="0" id="svcStories" value="${Number(note.social?.stories||0)}"></label></div></div>
    ${fieldHtml('notes','Dettagli / cosa comprende','textarea',note.text||'',1)}
  </div></form>`;
  modal(item?.id?'Modifica servizio':'Aggiungi servizio',body,async()=>{
    const data=Object.fromEntries(new FormData($('#clientServiceFormV32')).entries());
    data.client_id=client.id;data.quantity=Math.max(1,Number(data.quantity||1));data.price=Math.max(0,Number(data.price||0));data.billing_day=Math.min(31,Math.max(1,Number(data.billing_day||30)));data.auto_billing=Number(data.auto_billing||0);
    if(data.billing_type==='Progetto'){data.recurrence=null;data.end_date=null;data.period='once'}else{data.due_date=null;data.period=({Mensile:'month',Trimestrale:'quarter',Semestrale:'semester',Annuale:'year'})[data.recurrence]||'month'};
    if(item?.status==='Sospeso'&&data.status==='Attivo')data.billing_restart_date=today();
    const selected=catalog.find(s=>String(s.id)===String(data.service_id)),name=(data.custom_name||selected?.name||'').toLowerCase();
    if(/social|\b(essential|growth|premium)\b/.test(name)||/social/.test(String(selected?.category||'').toLowerCase())){
      data.notes=JSON.stringify({kind:'social_package',posts:Math.max(0,Number($('#svcPosts').value||0)),reels:Math.max(0,Number($('#svcReels').value||0)),stories:Math.max(0,Number($('#svcStories').value||0)),user_notes:data.notes||''});
    }
    if(!data.service_id)data.service_id=null;
    if(!data.custom_name&&!data.service_id)return toast('Seleziona un servizio o inserisci un nome personalizzato.');
    if(data.price<=0)return toast('Inserisci il prezzo del servizio.');
    if(!data.start_date)return toast('Inserisci la data di inizio del servizio.');
    if(data.billing_type==='Ricorrente'&&data.end_date&&data.end_date<data.start_date)return toast('La data fine non può precedere la data inizio.');
    if(data.billing_type==='Progetto'&&!data.due_date)return toast('Inserisci la scadenza del progetto/pagamento.');
    try{
      const result=item?.id
        ?await api('/api/data/client_services/'+item.id,{method:'PUT',body:JSON.stringify(data)})
        :await api('/api/data/client_services',{method:'POST',body:JSON.stringify(data)});
      await loadClients();closeModal();

      let billing=result?.billing||null;
      let billingError=result?.billing_error||null;

      if(billingError&&String(client.status||'')==='Attivo'&&Number(data.auto_billing||0)===1){
        try{
          await syncPayments(true);
          const payData=await api('/api/data/payments');
          const created=(payData.items||[]).find(p=>String(p.client_service_id)===String(result.id||item?.id));
          if(created){billing={payment_id:created.id,created:1};billingError=null}
        }catch(syncErr){
          billingError=billingError+' · '+String(syncErr?.message||syncErr);
        }
      }else{
        syncPayments(true).catch(err=>console.warn('Sync pagamenti secondario:',err));
      }

      if(String(client.status||'')!=='Attivo'){
        toast('Servizio salvato. Il cliente non è Attivo: nessuna nuova rata generata.');
      }else if(Number(data.auto_billing||0)===0){
        toast('Servizio salvato. Pagamenti automatici disattivati per questo servizio.');
      }else if(billing?.payment_id){
        toast(`Servizio salvato · pagamento ${billing.created?'creato':'aggiornato'} correttamente`);
      }else if(billingError){
        toast('Servizio salvato, ma pagamento non creato: '+billingError);
      }else{
        toast('Servizio salvato. Nessuna rata dovuta nel periodo corrente.');
      }

      clientProfile(client.id);
    }catch(e){toast(e.message)}
  });
  const form=$('#clientServiceFormV32'),type=$('[name=billing_type]',form),catalogSelect=$('#serviceCatalog');
  const refresh=()=>{
    const project=type.value==='Progetto';
    qsa('.recurringField',form).forEach(x=>x.style.display=project?'none':'');
    qsa('.projectField',form).forEach(x=>x.style.display=project?'':'none');
    const selected=catalog.find(s=>String(s.id)===String(catalogSelect.value)),nm=(selected?.name||'')+' '+($('[name=custom_name]',form).value||'')+' '+(selected?.category||'');
    $('.socialFields',form).style.display=/social|\b(essential|growth|premium)\b/i.test(nm)?'block':'none';
  };
  const fillPreset=()=>{const selected=catalog.find(s=>String(s.id)===String(catalogSelect.value));const nm=(selected?.name||'')+' '+($('[name=custom_name]',form).value||'');const m=nm.match(/\b(essential|growth|premium)\b/i);if(m){const k=m[1].toLowerCase();$('#svcPosts').value=k==='premium'?3:2;$('#svcReels').value=({essential:2,growth:4,premium:5})[k];$('#svcStories').value=0}refresh()};
  type.onchange=refresh;catalogSelect.onchange=fillPreset; $('[name=custom_name]',form).onchange=fillPreset;refresh();if(!item?.id)fillPreset();
}


function clientLinkedEntityForm(m,item=null,clientId){
  const current=item||{client_id:clientId};
  const fields=m.fields.map(([name,label,type,wide])=>fieldHtml(name,label,type,current[name]??(name==='client_id'?clientId:''),wide)).join('');
  modal(`${item?.id?'Modifica':'Nuovo'} — ${m.title}`,`<form id="clientLinkedForm"><div class="form-grid">${fields}</div></form>`,async()=>{
    const data=Object.fromEntries(new FormData($('#clientLinkedForm')).entries());data.client_id=clientId;Object.keys(data).forEach(k=>data[k]===''&&(data[k]=null));
    try{
      if(item?.id)await api('/api/data/'+m.entity+'/'+item.id,{method:'PUT',body:JSON.stringify(data)});
      else await api('/api/data/'+m.entity,{method:'POST',body:JSON.stringify(data)});
      closeModal();clearApiCache();toast('Salvato');clientProfile(clientId);
    }catch(e){toast(e.message)}
  });
}
