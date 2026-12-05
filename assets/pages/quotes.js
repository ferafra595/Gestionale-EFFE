// EFFE OS v31 — Preventivi
// Generatore preventivi, sconti, anteprima, duplicazione e conversioni.
// Dipende dagli helper globali definiti in assets/app.js.

function quoteParseJSON(v,fallback){try{const x=JSON.parse(v||'');return x??fallback}catch{return fallback}}
function quoteAddDays(dateStr,days){const d=new Date((dateStr||today())+'T12:00:00');d.setDate(d.getDate()+days);return d.toISOString().slice(0,10)}
function quoteNextNumber(items=[]){const year=new Date().getFullYear(),prefix=`PREV-${year}-`;let max=0;for(const q of items){const m=String(q.quote_number||'').match(new RegExp(`^PREV-${year}-(\\d+)$`));if(m)max=Math.max(max,Number(m[1]||0))}return `${prefix}${String(max+1).padStart(3,'0')}`}
function quoteClientSnapshot(contact){if(!contact)return {};return {name:contact.name||'',contact_name:contact.contact_name||'',phone:contact.phone||'',email:contact.email||'',address:contact.address||'',vat:contact.vat||''}}
function quoteFrequencyLabel(v){return ({'Una tantum':'Una tantum','Mensile':'al mese','Trimestrale':'ogni 3 mesi','Semestrale':'ogni 6 mesi','Annuale':'all’anno','Personalizzato':'periodicità personalizzata'})[v]||v||'Una tantum'}
function quoteDiscountInfo(r){const qty=Math.max(0,Number(r.qty||1)),price=Math.max(0,Number(r.price||0)),originalNet=qty*price,type=r.discount_type||((Number(r.discount_amount||0)>0)?'amount':'percent'),raw=type==='amount'?Number(r.discount_value??r.discount_amount??0):Number(r.discount_value??r.discount_pct??0);let discount=0,label='';if(type==='amount'){discount=Math.min(originalNet,Math.max(0,raw));if(discount>0)label=`${fmtEUR(discount)}`}else{const pct=Math.min(100,Math.max(0,raw));discount=originalNet*pct/100;if(discount>0)label=`${pct}%`}return {type,value:Math.max(0,raw),originalNet,discount,net:Math.max(0,originalNet-discount),label}}
function quoteRowGross(r){const d=quoteDiscountInfo(r),vat=Math.max(0,Number(r.vat_rate||0));return d.net*(1+vat/100)}
function quoteTotals(rows){const out={oneoff:0,recurring:{Mensile:0,Trimestrale:0,Semestrale:0,Annuale:0,Personalizzato:0},original_net:0,discount:0,net:0,vat:0};for(const r of rows){const d=quoteDiscountInfo(r),net=d.net,vat=net*Math.max(0,Number(r.vat_rate||0))/100,gross=net+vat;out.original_net+=d.originalNet;out.discount+=d.discount;out.net+=net;out.vat+=vat;if((r.frequency||'Una tantum')==='Una tantum')out.oneoff+=gross;else out.recurring[r.frequency||'Personalizzato']=(out.recurring[r.frequency||'Personalizzato']||0)+gross}out.gross=out.net+out.vat;return out}
function quoteTotalsSummary(t,compact=false){const rec=Object.entries(t.recurring||{}).filter(([,v])=>Number(v)>0);if(compact){const parts=[];if(Number(t.oneoff)>0)parts.push(`${fmtEUR(t.oneoff)} una tantum`);for(const [f,v] of rec)parts.push(`${fmtEUR(v)} ${quoteFrequencyLabel(f)}`);if(Number(t.discount)>0)parts.push(`sconto ${fmtEUR(t.discount)}`);return parts.join(' · ')||fmtEUR(t.gross||0)}return `<div class="quote-total-lines">${Number(t.oneoff)>0?`<div><span>Una tantum</span><strong>${fmtEUR(t.oneoff)}</strong></div>`:''}${rec.map(([f,v])=>`<div><span>${esc(f)}</span><strong>${fmtEUR(v)} <small>${esc(quoteFrequencyLabel(f))}</small></strong></div>`).join('')}${Number(t.discount)>0?`<div class="quote-total-sub"><span>Sconti applicati</span><strong>− ${fmtEUR(t.discount)}</strong></div>`:''}${Number(t.vat)>0?`<div class="quote-total-sub"><span>IVA complessiva sulle voci</span><strong>${fmtEUR(t.vat)}</strong></div>`:''}</div>`}
function quoteStatusClass(s){return /accett/i.test(s)?'ok':/rifiut|scad/i.test(s)?'danger':/inviat/i.test(s)?'info':'warn'}
async function quotesPage(){
  const d=await api('/api/data/quotes'),items=d.items||[];
  const openId=Number(window.effeQuoteOpenId||0);if(openId){window.effeQuoteOpenId=null;const target=items.find(x=>Number(x.id)===openId);if(target)return quoteEditor(target,items,{})}
  const context=window.effeQuoteContext||null;
  if(context){window.effeQuoteContext=null;return quoteEditor(null,items,context)}
  $('#content').innerHTML=`<div class="page-head"><div><h1>Preventivi</h1><p>Proposte commerciali collegate a clienti e lead, con stato, accettazione e conversione.</p></div><button class="btn btn-primary" id="newQuote">＋ Nuovo preventivo</button></div><div class="quote-list-grid">${items.map(q=>{const t=quoteParseJSON(q.totals_json,null)||quoteTotals(quoteParseJSON(q.items_json,[])),name=q.client_name||q.lead_name||quoteParseJSON(q.client_snapshot_json,{}).name||'Contatto';return `<article class="card quote-list-card"><div class="quote-list-top"><div><div class="quote-number">${esc(q.quote_number||`PREV-${q.id}`)}</div><h3>${esc(q.title||'Preventivo')}</h3><p>${esc(name)}${q.lead_id&&!q.client_id?' · Lead':''}</p></div><span class="badge ${quoteStatusClass(q.status)}">${esc(q.status||'Bozza')}</span></div><div class="quote-list-meta"><span>Emesso ${fmtDate(q.issue_date)}</span><span>Valido fino al ${fmtDate(q.valid_until)}</span></div><div class="quote-list-value">${esc(quoteTotalsSummary(t,true))}</div><div class="quote-list-actions">
    <button class="btn btn-primary editQuote" data-id="${q.id}">Apri</button><button class="btn btn-ghost previewQuote" data-id="${q.id}">PDF</button>
    ${q.status==='Bozza'? `<button class="btn btn-ghost sendQuote" data-id="${q.id}">Segna inviato</button>`:''}
    ${['Bozza','Inviato'].includes(q.status)?`<button class="btn btn-ghost acceptQuote" data-id="${q.id}">Accetta</button><button class="btn btn-ghost rejectQuote" data-id="${q.id}">Rifiuta</button>`:''}
    ${q.status==='Accettato'&&q.lead_id&&!q.client_id?`<button class="btn btn-primary convertQuoteLead" data-id="${q.id}">Converti in cliente</button>`:''}
    ${q.status==='Accettato'&&q.client_id?`<button class="btn btn-ghost contractQuote" data-id="${q.id}">Crea contratto</button><button class="btn btn-ghost packageQuote" data-id="${q.id}">Attiva servizi</button>`:''}
    <button class="btn btn-ghost duplicateQuote" data-id="${q.id}">Duplica</button><button class="btn btn-danger delQuote" data-id="${q.id}">Elimina</button></div>
    ${q.accepted_at?`<div class="small muted" style="margin-top:10px">Accettato il ${fmtDate(String(q.accepted_at).slice(0,10))}</div>`:q.sent_at?`<div class="small muted" style="margin-top:10px">Inviato il ${fmtDate(String(q.sent_at).slice(0,10))}</div>`:''}
  </article>`}).join('')||'<div class="card empty">Nessun preventivo.</div>'}</div>`;
  $('#newQuote').onclick=()=>quoteEditor(null,items,{});
  qsa('.editQuote').forEach(b=>b.onclick=()=>quoteEditor(items.find(x=>String(x.id)===String(b.dataset.id)),items));
  qsa('.previewQuote').forEach(b=>b.onclick=()=>previewDocument(items.find(x=>String(x.id)===String(b.dataset.id))));
  qsa('.duplicateQuote').forEach(b=>b.onclick=()=>duplicateQuote(items.find(x=>String(x.id)===String(b.dataset.id)),items));
  qsa('.sendQuote').forEach(b=>b.onclick=()=>quoteSetStatus(items.find(x=>String(x.id)===String(b.dataset.id)),'Inviato'));
  qsa('.acceptQuote').forEach(b=>b.onclick=()=>quoteSetStatus(items.find(x=>String(x.id)===String(b.dataset.id)),'Accettato'));
  qsa('.rejectQuote').forEach(b=>b.onclick=()=>quoteSetStatus(items.find(x=>String(x.id)===String(b.dataset.id)),'Rifiutato'));
  qsa('.convertQuoteLead').forEach(b=>b.onclick=()=>quoteConvertLead(items.find(x=>String(x.id)===String(b.dataset.id))));
  qsa('.contractQuote').forEach(b=>b.onclick=()=>quoteCreateContract(items.find(x=>String(x.id)===String(b.dataset.id))));
  qsa('.packageQuote').forEach(b=>b.onclick=()=>quoteCreatePackage(items.find(x=>String(x.id)===String(b.dataset.id))));
  qsa('.delQuote').forEach(b=>b.onclick=async()=>{if(confirm('Eliminare definitivamente questo preventivo?')){await api('/api/data/quotes/'+b.dataset.id,{method:'DELETE'});quotesPage()}})
}

async function quoteSetStatus(q,status){
  if(!q)return;
  const labels={Inviato:'segnare questo preventivo come inviato',Accettato:'segnare questo preventivo come accettato',Rifiutato:'segnare questo preventivo come rifiutato'};
  if(!confirm(`Confermi di ${labels[status]||'aggiornare lo stato'}?`))return;
  const data={status},stamp=new Date().toISOString();
  if(status==='Inviato')data.sent_at=stamp;
  if(status==='Accettato'){data.accepted_at=stamp;data.rejected_at=null}
  if(status==='Rifiutato'){data.rejected_at=stamp;data.accepted_at=null}
  await api('/api/data/quotes/'+q.id,{method:'PUT',body:JSON.stringify(data)});
  if(q.lead_id&&!q.client_id&&status==='Inviato')await api('/api/data/leads/'+q.lead_id,{method:'PUT',body:JSON.stringify({stage:'Preventivo'})}).catch(()=>{});
  if(q.lead_id&&!q.client_id&&status==='Accettato')await api('/api/data/leads/'+q.lead_id,{method:'PUT',body:JSON.stringify({stage:'Negoziazione',probability:90})}).catch(()=>{});
  toast('Stato preventivo aggiornato');quotesPage();
}

async function quoteConvertLead(q){
  if(!q?.lead_id)return toast('Preventivo non collegato a un lead.');
  if(!confirm('Convertire il lead in cliente attivo mantenendo preventivo e storico commerciale?'))return;
  await api('/api/data/leads/'+q.lead_id,{method:'PUT',body:JSON.stringify({stage:'Cliente',probability:100})});
  const profile=await api('/api/leads/'+q.lead_id+'/profile');
  const clientId=Number(profile.lead?.converted_client_id||0);
  if(!clientId)return toast('Conversione cliente non completata.');
  await api('/api/data/quotes/'+q.id,{method:'PUT',body:JSON.stringify({client_id:clientId})});
  await loadClients();toast('Lead convertito. Il preventivo ora è collegato al cliente.');navigate('clients');setTimeout(()=>clientProfile(clientId),60);
}

async function quoteEditor(item=null,allItems=[],context={}){
  const leadData=await api('/api/data/leads').catch(()=>({items:[]})),leads=leadData.items||[];
  const isEdit=!!item?.id,issue=item?.issue_date||today(),valid=item?.valid_until||quoteAddDays(issue,30),number=item?.quote_number||quoteNextNumber(allItems),template=item?.template||'premium';
  const ctx=context||{},initialMode=item?.client_id||ctx.client_id?'client':item?.lead_id||ctx.lead_id?'lead':'new';
  let rows=quoteParseJSON(item?.items_json,[]);if(!rows.length)rows=[{name:'',description:'',qty:1,price:0,discount_type:'percent',discount_value:0,discount_pct:0,vat_rate:0,frequency:'Una tantum',custom_frequency:''}];
  const snapshot=quoteParseJSON(item?.client_snapshot_json,{});

  $('#content').innerHTML=`<div class="page-head quote-editor-head"><div><button class="btn btn-ghost" id="backQuotes">← Preventivi</button><h1>${isEdit?'Modifica preventivo':'Nuovo preventivo'}</h1><p>${esc(number)} · il contatto può essere cliente, lead esistente o nuovo lead.</p></div><div class="page-head-actions"><button class="btn btn-ghost" id="previewQuoteEditor">Anteprima</button><button class="btn btn-primary" id="saveQuoteEditor">Salva preventivo</button></div></div>
  <div class="quote-editor-layout"><form id="quoteFormPage" class="quote-editor-main">
    <section class="card quote-editor-section"><div class="section-title"><div><h2>1. Destinatario e documento</h2><span>Un nuovo contatto viene salvato automaticamente nel CRM Lead.</span></div></div>
      <div class="quote-contact-switch"><label><input type="radio" name="contact_mode" value="client" ${initialMode==='client'?'checked':''}> Cliente</label><label><input type="radio" name="contact_mode" value="lead" ${initialMode==='lead'?'checked':''}> Lead esistente</label><label><input type="radio" name="contact_mode" value="new" ${initialMode==='new'?'checked':''}> Nuovo contatto</label></div>
      <div id="quoteExistingClient" class="quote-contact-panel"><div class="form-grid">${fieldHtml('client_id','Cliente','client',item?.client_id||ctx.client_id||'')}</div></div>
      <div id="quoteExistingLead" class="quote-contact-panel"><div class="form-grid"><div class="field span-2"><label>Lead</label><select class="select" name="lead_id"><option value="">— Seleziona lead —</option>${leads.map(l=>`<option value="${l.id}" ${String(l.id)===String(item?.lead_id||ctx.lead_id||'')?'selected':''}>${esc(l.name)} · ${esc(l.stage||'')}</option>`).join('')}</select></div></div></div>
      <div id="quoteNewLead" class="quote-contact-panel"><div class="form-grid">${fieldHtml('new_name','Nome / attività','text',snapshot.name||'',1)}${fieldHtml('new_contact_name','Referente','text',snapshot.contact_name||'')}${fieldHtml('new_phone','Telefono','text',snapshot.phone||'')}${fieldHtml('new_email','Email','email',snapshot.email||'')}${fieldHtml('new_address','Indirizzo','text',snapshot.address||'',1)}${fieldHtml('new_vat','P.IVA / CF','text',snapshot.vat||'')}</div></div>
      <div class="form-grid">${fieldHtml('quote_number','Numero preventivo','text',number)}${fieldHtml('issue_date','Data emissione','date',issue)}${fieldHtml('valid_until','Valido fino al','date',valid)}${fieldHtml('status','Stato','select:Bozza|Inviato|Accettato|Rifiutato|Scaduto',item?.status||'Bozza')}${fieldHtml('title','Titolo proposta','text',item?.title||'',1)}</div><div id="quoteClientPreview" class="quote-client-preview"></div>
    </section>
    <section class="card quote-editor-section"><div class="section-title"><div><h2>2. Presentazione</h2><span>Testi introduttivi facoltativi.</span></div></div><div class="form-grid">${fieldHtml('introduction','Introduzione','textarea',item?.introduction||'',1)}${fieldHtml('objectives','Obiettivi','textarea',item?.objectives||'',1)}${fieldHtml('strategy','Strategia proposta','textarea',item?.strategy||'',1)}</div></section>
    <section class="card quote-editor-section"><div class="section-title"><div><h2>3. Servizi e investimento</h2><span>Ogni voce mantiene periodicità, prezzo e sconto indipendenti.</span></div><button type="button" class="btn btn-primary" id="addQuoteItem">＋ Servizio</button></div><div id="quoteItems" class="quote-items"></div><div id="quoteTotals" class="quote-editor-totals"></div></section>
    <section class="card quote-editor-section"><div class="section-title"><div><h2>4. Condizioni</h2><span>Durata e condizioni commerciali.</span></div></div><div class="form-grid">${fieldHtml('duration','Durata / decorrenza','text',item?.duration||'')}${fieldHtml('payment_terms','Modalità di pagamento','text',item?.payment_terms||'')}${fieldHtml('conditions','Condizioni e note','textarea',item?.conditions||'',1)}${fieldHtml('acceptance_notes','Note accettazione','textarea',item?.acceptance_notes||'',1)}</div></section>
    <section class="card quote-editor-section"><div class="section-title"><div><h2>5. Design PDF</h2><span>Tre impaginazioni disponibili.</span></div></div><div class="quote-template-picker">${[['premium','EFFE Premium','Blu notte, elegante e distintivo'],['minimal','Minimal White','Pulito e corporate'],['executive','Executive','Impostazione editoriale']].map(([id,n,d])=>`<label class="quote-template-option ${template===id?'active':''}"><input type="radio" name="template" value="${id}" ${template===id?'checked':''}><span class="quote-template-swatch ${id}"></span><strong>${n}</strong><small>${d}</small></label>`).join('')}</div></section>
  </form><aside class="quote-editor-side"><div class="card quote-side-sticky"><div class="small muted">RIEPILOGO</div><h3 id="quoteSideTitle">${esc(item?.title||'Nuovo preventivo')}</h3><div id="quoteSideClient" class="muted">Destinatario</div><div id="quoteSideTotals"></div><hr><div class="quote-side-actions"><button class="btn btn-primary" id="sideSaveQuote">Salva</button><button class="btn btn-ghost" id="sidePreviewQuote">Anteprima / PDF</button></div></div></aside></div>`;

  const form=$('#quoteFormPage');
  const contactMode=()=>($('[name=contact_mode]:checked',form)?.value||'new');
  const contactData=()=>{
    const mode=contactMode();
    if(mode==='client'){const x=state.clients.find(v=>String(v.id)===String($('[name=client_id]',form).value));return {mode,record:x,snapshot:quoteClientSnapshot(x)}}
    if(mode==='lead'){const x=leads.find(v=>String(v.id)===String($('[name=lead_id]',form).value));return {mode,record:x,snapshot:quoteClientSnapshot(x)}}
    const x={name:$('[name=new_name]',form).value.trim(),contact_name:$('[name=new_contact_name]',form).value.trim(),phone:$('[name=new_phone]',form).value.trim(),email:$('[name=new_email]',form).value.trim(),address:$('[name=new_address]',form).value.trim(),vat:$('[name=new_vat]',form).value.trim()};
    return {mode,record:x,snapshot:quoteClientSnapshot(x)};
  };
  const renderContact=()=>{const info=contactData(),data=info.snapshot;$('#quoteExistingClient').style.display=info.mode==='client'?'block':'none';$('#quoteExistingLead').style.display=info.mode==='lead'?'block':'none';$('#quoteNewLead').style.display=info.mode==='new'?'block':'none';$('#quoteClientPreview').innerHTML=data.name?`<div><strong>${esc(data.name)}</strong>${data.contact_name?`<span>${esc(data.contact_name)}</span>`:''}${data.address?`<span>${esc(data.address)}</span>`:''}${data.vat?`<span>P.IVA / CF: ${esc(data.vat)}</span>`:''}${data.email?`<span>${esc(data.email)}</span>`:''}${data.phone?`<span>${esc(data.phone)}</span>`:''}</div>`:'<div class="muted">Seleziona o inserisci il destinatario.</div>';$('#quoteSideClient').textContent=data.name||'Destinatario'};
  const collectRows=()=>qsa('.quoteItem',form).map(r=>{const discount_type=$('[name=item_discount_type]',r)?.value||'percent',discount_value=Math.max(0,Number($('[name=item_discount]',r)?.value||0));return {name:$('[name=item_name]',r)?.value.trim()||'',description:$('[name=item_description]',r)?.value.trim()||'',qty:Math.max(0,Number($('[name=item_qty]',r)?.value||1)),price:Math.max(0,Number($('[name=item_price]',r)?.value||0)),discount_type,discount_value,discount_pct:discount_type==='percent'?Math.min(100,discount_value):0,discount_amount:discount_type==='amount'?discount_value:0,vat_rate:Math.max(0,Number($('[name=item_vat]',r)?.value||0)),frequency:$('[name=item_frequency]',r)?.value||'Una tantum',custom_frequency:$('[name=item_custom_frequency]',r)?.value.trim()||''}});
  const refreshTotals=()=>{const t=quoteTotals(collectRows());$('#quoteTotals').innerHTML=quoteTotalsSummary(t);$('#quoteSideTotals').innerHTML=quoteTotalsSummary(t);$('#quoteSideTitle').textContent=$('[name=title]',form).value||'Nuovo preventivo'};
  const renderRows=()=>{renderQuoteItems(rows);qsa('.quoteItem input,.quoteItem textarea,.quoteItem select',form).forEach(el=>el.addEventListener('input',refreshTotals));refreshTotals()};
  const buildData=()=>{const raw=Object.fromEntries(new FormData(form).entries()),currentRows=collectRows().filter(r=>r.name||r.description||r.price>0),totals=quoteTotals(currentRows),contact=contactData();const data={...raw};delete data.contact_mode;['new_name','new_contact_name','new_phone','new_email','new_address','new_vat'].forEach(k=>delete data[k]);data.items_json=JSON.stringify(currentRows);data.totals_json=JSON.stringify(totals);data.client_snapshot_json=JSON.stringify(contact.snapshot);data.total=totals.gross||0;return {data,contact,totals,currentRows}};
  const save=async(keepEditor=false)=>{
    const built=buildData(),data=built.data,contact=built.contact;
    if(!String(data.title||'').trim())return toast('Inserisci il titolo del preventivo.');
    if(!built.currentRows.length)return toast('Inserisci almeno un servizio.');
    try{
      data.client_id=null;data.lead_id=null;
      if(contact.mode==='client'){
        if(!contact.record)return toast('Seleziona il cliente.');data.client_id=contact.record.id;
      }else if(contact.mode==='lead'){
        if(!contact.record)return toast('Seleziona il lead.');data.lead_id=contact.record.id;
        if(!['Cliente','Perso'].includes(contact.record.stage))await api('/api/data/leads/'+contact.record.id,{method:'PUT',body:JSON.stringify({stage:'Preventivo',expected_value:built.totals.gross})});
      }else{
        if(!contact.record.name)return toast('Inserisci il nome del nuovo contatto.');
        const lr=await api('/api/data/leads',{method:'POST',body:JSON.stringify({...contact.record,stage:'Preventivo',expected_value:built.totals.gross,probability:50,source:'Preventivo EFFE'})});
        data.lead_id=lr.id;
      }
      const stamp=new Date().toISOString();
      if(data.status==='Inviato'&&!item?.sent_at)data.sent_at=stamp;
      if(data.status==='Accettato'){if(!item?.accepted_at)data.accepted_at=stamp;data.rejected_at=null}else data.accepted_at=null;
      if(data.status==='Rifiutato'){if(!item?.rejected_at)data.rejected_at=stamp;data.accepted_at=null}else data.rejected_at=null;
      let id=item?.id;
      if(id)await api('/api/data/quotes/'+id,{method:'PUT',body:JSON.stringify(data)});
      else{const r=await api('/api/data/quotes',{method:'POST',body:JSON.stringify(data)});id=r.id}
      toast('Preventivo salvato e CRM aggiornato');
      if(keepEditor){const all=(await api('/api/data/quotes')).items||[];return all.find(x=>String(x.id)===String(id))}
      quotesPage();
    }catch(e){toast(e.message)}
  };
  const preview=async()=>{const built=buildData();await previewDocument({...(item||{}),...built.data,id:item?.id||null})};
  $('#backQuotes').onclick=()=>quotesPage();$('#saveQuoteEditor').onclick=()=>save(false);$('#sideSaveQuote').onclick=()=>save(false);$('#previewQuoteEditor').onclick=preview;$('#sidePreviewQuote').onclick=preview;
  qsa('[name=contact_mode]',form).forEach(x=>x.onchange=renderContact);$('[name=client_id]',form)?.addEventListener('change',renderContact);$('[name=lead_id]',form)?.addEventListener('change',renderContact);qsa('#quoteNewLead input',form).forEach(x=>x.addEventListener('input',renderContact));
  $('[name=title]',form).addEventListener('input',refreshTotals);$('[name=issue_date]',form).addEventListener('change',e=>{if(!$('[name=valid_until]',form).value)$('[name=valid_until]',form).value=quoteAddDays(e.target.value,30)});qsa('[name=template]',form).forEach(x=>x.onchange=()=>qsa('.quote-template-option',form).forEach(l=>l.classList.toggle('active',$('input',l).checked)));
  $('#addQuoteItem').onclick=()=>{rows=collectRows();rows.push({name:'',description:'',qty:1,price:0,discount_type:'percent',discount_value:0,discount_pct:0,vat_rate:0,frequency:'Una tantum',custom_frequency:''});renderRows()};
  renderRows();renderContact();
}

function renderQuoteItems(items){
  const host=$('#quoteItems');if(!host)return;host.innerHTML=items.map((x,i)=>{const d=quoteDiscountInfo(x),originalGross=d.originalNet*(1+Math.max(0,Number(x.vat_rate||0))/100),final=quoteRowGross(x),type=x.discount_type||((Number(x.discount_amount||0)>0)?'amount':'percent'),value=type==='amount'?Number(x.discount_value??x.discount_amount??0):Number(x.discount_value??x.discount_pct??0);return `<div class="quoteItem" data-index="${i}"><div class="quote-item-head"><strong>Servizio ${i+1}</strong><button type="button" class="xbtn removeItem" data-i="${i}">×</button></div><div class="quote-item-grid"><div class="field quote-item-name"><label>Servizio</label><input class="input" name="item_name" placeholder="Es. Gestione Social Media" value="${esc(x.name||x.description||'')}"></div><div class="field quote-item-desc"><label>Descrizione dettagliata</label><textarea class="textarea" name="item_description" placeholder="Cosa è incluso, quantità di contenuti, attività, consegne…">${esc(x.name?x.description||'':'')}</textarea></div><div class="field"><label>Tipologia</label><select class="select" name="item_frequency">${['Una tantum','Mensile','Trimestrale','Semestrale','Annuale','Personalizzato'].map(v=>`<option ${v===(x.frequency||'Una tantum')?'selected':''}>${v}</option>`).join('')}</select></div><div class="field"><label>Quantità</label><input class="input" name="item_qty" type="number" min="0" step="1" value="${Number(x.qty||1)}"></div><div class="field"><label>Prezzo unitario</label><input class="input" name="item_price" type="number" min="0" step="0.01" value="${Number(x.price||0)}"></div><div class="field"><label>Tipo sconto</label><select class="select" name="item_discount_type"><option value="percent" ${type==='percent'?'selected':''}>Percentuale %</option><option value="amount" ${type==='amount'?'selected':''}>Importo €</option></select></div><div class="field"><label>Sconto <span class="discount-unit">${type==='amount'?'€':'%'}</span></label><input class="input" name="item_discount" type="number" min="0" ${type==='percent'?'max="100"':''} step="0.01" value="${value}" placeholder="0"></div><div class="field"><label>IVA %</label><select class="select" name="item_vat">${[0,4,5,10,22].map(v=>`<option value="${v}" ${Number(x.vat_rate||0)===v?'selected':''}>${v}%</option>`).join('')}</select></div><div class="field quote-custom-frequency ${x.frequency==='Personalizzato'?'':'hidden'}"><label>Periodicità personalizzata</label><input class="input" name="item_custom_frequency" placeholder="Es. ogni 2 mesi" value="${esc(x.custom_frequency||'')}"></div><div class="quote-item-subtotal"><span>${d.discount>0?`Totale voce · sconto ${d.label}`:'Totale voce'}</span><strong>${d.discount>0?`<small style="text-decoration:line-through;opacity:.55;margin-right:8px">${fmtEUR(originalGross)}</small>`:''}${fmtEUR(final)}</strong></div></div></div>`}).join('');
  qsa('.removeItem',host).forEach(b=>b.onclick=()=>{const all=qsa('.quoteItem',host),idx=Number(b.dataset.i);if(all.length===1){toast('Il preventivo deve avere almeno una riga servizio.');return}all[idx]?.remove();qsa('.quoteItem',host).forEach((r,j)=>{$('.quote-item-head strong',r).textContent=`Servizio ${j+1}`;$('.removeItem',r).dataset.i=j});$('#quoteFormPage')?.dispatchEvent(new Event('input',{bubbles:true}))});
  qsa('[name=item_frequency]',host).forEach(s=>s.addEventListener('change',()=>{$('.quote-custom-frequency',s.closest('.quoteItem'))?.classList.toggle('hidden',s.value!=='Personalizzato')}));
  const updateRow=r=>{const type=$('[name=item_discount_type]',r).value||'percent',discountInput=$('[name=item_discount]',r),unit=$('.discount-unit',r);if(unit)unit.textContent=type==='amount'?'€':'%';if(type==='percent')discountInput.setAttribute('max','100');else discountInput.removeAttribute('max');const obj={qty:$('[name=item_qty]',r).value,price:$('[name=item_price]',r).value,discount_type:type,discount_value:discountInput.value,vat_rate:$('[name=item_vat]',r).value},d=quoteDiscountInfo(obj),originalGross=d.originalNet*(1+Math.max(0,Number(obj.vat_rate||0))/100);$('.quote-item-subtotal span',r).textContent=d.discount>0?`Totale voce · sconto ${d.label}`:'Totale voce';$('.quote-item-subtotal strong',r).innerHTML=`${d.discount>0?`<small style="text-decoration:line-through;opacity:.55;margin-right:8px">${fmtEUR(originalGross)}</small>`:''}${fmtEUR(quoteRowGross(obj))}`};
  qsa('[name=item_discount_type]',host).forEach(el=>el.addEventListener('change',()=>updateRow(el.closest('.quoteItem'))));
  qsa('.quoteItem input,.quoteItem select',host).forEach(el=>el.addEventListener('input',()=>updateRow(el.closest('.quoteItem'))))
}
async function previewDocument(item){
  const rows=quoteParseJSON(item.items_json,[]),t=quoteParseJSON(item.totals_json,null)||quoteTotals(rows),liveClient=state.clients.find(c=>String(c.id)===String(item.client_id)),client={...quoteClientSnapshot(liveClient),...quoteParseJSON(item.client_snapshot_json,{})},agency=await api('/api/settings'),template=item.template||'premium';
  const one=rows.filter(r=>(r.frequency||'Una tantum')==='Una tantum'),rec=rows.filter(r=>(r.frequency||'Una tantum')!=='Una tantum');
  const agencyLines=[agency.address,agency.vat?`P.IVA ${agency.vat}`:'',agency.tax_code?`CF ${agency.tax_code}`:'',agency.email,agency.phone,agency.website].filter(Boolean);
  const clientLines=[client.contact_name,client.address,client.vat?`P.IVA / CF ${client.vat}`:'',client.email,client.phone].filter(Boolean);
  const rowsHtml=list=>`<div class="quote-doc-services">${list.map(r=>{const d=quoteDiscountInfo(r),original=d.originalNet*(1+Math.max(0,Number(r.vat_rate||0))/100);return `<div class="quote-doc-service"><div class="quote-doc-service-main"><strong>${esc(r.name||'Servizio')}</strong>${r.description?`<p>${esc(r.description).replace(/\n/g,'<br>')}</p>`:''}<small>${Number(r.qty||1)>1?`Quantità: ${Number(r.qty)} · `:''}${esc(r.custom_frequency||quoteFrequencyLabel(r.frequency))}${d.discount>0?` · Sconto ${esc(d.label)}`:''}${Number(r.vat_rate||0)>0?` · IVA ${Number(r.vat_rate)}%`:''}</small></div><div class="quote-doc-price">${d.discount>0?`<small style="display:block;text-decoration:line-through;opacity:.55">${fmtEUR(original)}</small>`:''}${fmtEUR(quoteRowGross(r))}</div></div>`}).join('')}</div>`;
  const sections=[item.introduction?`<section class="quote-doc-section"><h2>Introduzione</h2><p>${esc(item.introduction).replace(/\n/g,'<br>')}</p></section>`:'',item.objectives?`<section class="quote-doc-section"><h2>Obiettivi</h2><p>${esc(item.objectives).replace(/\n/g,'<br>')}</p></section>`:'',item.strategy?`<section class="quote-doc-section"><h2>Strategia proposta</h2><p>${esc(item.strategy).replace(/\n/g,'<br>')}</p></section>`:''].join('');
  const html=`<div class="quote-document quote-doc-${esc(template)}"><div class="quote-doc-cover"><div class="quote-doc-cover-top"><img src="${template==='premium'?'/assets/logo-white.png':'/assets/logo-blue.png'}"><span>${esc(item.quote_number||'PREVENTIVO')}</span></div><div class="quote-doc-cover-copy"><div class="quote-doc-kicker">PROPOSTA COMMERCIALE</div><h1>${esc(item.title||'Proposta commerciale')}</h1><p>Preparata per <strong>${esc(client.name||'Cliente')}</strong></p></div><div class="quote-doc-cover-bottom"><span>Data ${fmtDate(item.issue_date)}</span><span>Valido fino al ${fmtDate(item.valid_until)}</span></div></div><div class="quote-doc-body"><div class="quote-doc-parties"><div><small>DA</small><strong>${esc(agency.agency_name||'EFFE Digital Strategy')}</strong>${agencyLines.map(x=>`<span>${esc(x)}</span>`).join('')}</div><div><small>PER</small><strong>${esc(client.name||'Cliente')}</strong>${clientLines.map(x=>`<span>${esc(x)}</span>`).join('')}</div></div>${sections}${one.length?`<section class="quote-doc-section"><div class="quote-doc-section-title"><div><small>INVESTIMENTO</small><h2>Attività una tantum</h2></div><strong>${fmtEUR(t.oneoff)}</strong></div>${rowsHtml(one)}</section>`:''}${rec.length?`<section class="quote-doc-section"><div class="quote-doc-section-title"><div><small>SERVIZI CONTINUATIVI</small><h2>Servizi ricorrenti</h2></div></div>${rowsHtml(rec)}${quoteTotalsSummary(t)}</section>`:''}<section class="quote-doc-section quote-doc-terms"><h2>Condizioni commerciali</h2>${item.duration?`<div><strong>Durata / decorrenza</strong><p>${esc(item.duration)}</p></div>`:''}${item.payment_terms?`<div><strong>Modalità di pagamento</strong><p>${esc(item.payment_terms)}</p></div>`:''}${item.conditions?`<div><strong>Condizioni e note</strong><p>${esc(item.conditions).replace(/\n/g,'<br>')}</p></div>`:''}</section><section class="quote-doc-section quote-doc-acceptance"><div><small>ACCETTAZIONE DELLA PROPOSTA</small><h2>Per accettazione</h2><p>Il cliente dichiara di accettare contenuti, condizioni economiche e modalità indicate nel presente preventivo.</p></div>${item.accepted_at?`<div class="quote-accepted-stamp"><strong>Accettato</strong><span>${fmtDate(String(item.accepted_at).slice(0,10))}</span>${item.acceptance_notes?`<small>${esc(item.acceptance_notes)}</small>`:''}</div>`:`<div class="quote-signature-grid"><div><span>Data</span><i></i></div><div><span>Nome e cognome / Ragione sociale</span><i></i></div><div class="signature-wide"><span>Firma per accettazione</span><i></i></div></div>`}</section><div class="quote-doc-footer"><div><img src="/assets/logo-blue.png"><span>${esc(agency.agency_name||'EFFE Digital Strategy')}</span></div><span>${esc(item.quote_number||'')}</span></div></div></div>`;
  modal('Anteprima preventivo',html,null,'<button class="btn btn-primary" id="printNow">Stampa / Salva PDF</button>',true);$('#printNow').onclick=()=>window.print()
}
async function duplicateQuote(item,items){if(!item)return;const data={...item};delete data.id;delete data.created_at;delete data.updated_at;delete data.client_name;delete data.client_status;data.quote_number=quoteNextNumber(items);data.issue_date=today();data.valid_until=quoteAddDays(today(),30);data.status='Bozza';data.sent_at=null;data.accepted_at=null;data.rejected_at=null;data.acceptance_notes='';data.title=`${item.title||'Preventivo'} - copia`;try{const r=await api('/api/data/quotes',{method:'POST',body:JSON.stringify(data)});toast('Preventivo duplicato');const all=(await api('/api/data/quotes')).items||[];quoteEditor(all.find(x=>String(x.id)===String(r.id)),all)}catch(e){toast(e.message)}}
async function quoteCreateContract(q){if(!q?.client_id)return toast('Cliente non collegato.');const rows=quoteParseJSON(q.items_json,[]),t=quoteParseJSON(q.totals_json,null)||quoteTotals(rows),body=rows.map(r=>`${r.name||'Servizio'} — ${r.description||''} — ${fmtEUR(quoteRowGross(r))} ${quoteFrequencyLabel(r.frequency)}`).join('\n\n');if(!confirm(`Creare una bozza di contratto da ${q.quote_number||'questo preventivo'}?`))return;try{await api('/api/data/contracts',{method:'POST',body:JSON.stringify({client_id:q.client_id,title:q.title||'Contratto di collaborazione',type:'Personalizzato',status:'Bozza',value:Number(t.oneoff||0),start_date:today(),payment_terms:q.payment_terms||'',body:`Preventivo di riferimento: ${q.quote_number||''}\n\n${body}\n\n${q.conditions||''}`})});toast('Bozza contratto creata');navigate('contracts')}catch(e){toast(e.message)}}
async function quoteCreatePackage(q){
  if(!q?.client_id)return toast('Prima converti il lead in cliente.');
  if(q.status!=='Accettato'&&!confirm('Il preventivo non risulta Accettato. Vuoi comunque attivare i servizi?'))return;
  const rows=quoteParseJSON(q.items_json,[]).filter(r=>r.name||r.price>0);
  if(!rows.length)return toast('Nessun servizio da attivare.');
  const existing=(await api('/api/data/client_services')).items||[];
  if(existing.some(x=>String(x.client_id)===String(q.client_id)&&String(x.notes||'').includes(`source_quote_id:${q.id}`)))return toast('I servizi di questo preventivo risultano già attivati.');
  if(!confirm(`Creare ${rows.length} servizi separati nella scheda cliente e generare i relativi pagamenti?`))return;
  try{
    for(const r of rows){
      const recurring=(r.frequency||'Una tantum')!=='Una tantum';
      const total=Number(quoteRowGross(r).toFixed(2));
      await api('/api/data/client_services',{method:'POST',body:JSON.stringify({
        client_id:q.client_id,service_id:null,custom_name:r.name||'Servizio',quantity:1,price:total,
        billing_type:recurring?'Ricorrente':'Progetto',
        recurrence:recurring?(r.frequency==='Personalizzato'?'Mensile':r.frequency):null,
        start_date:today(),end_date:null,due_date:recurring?null:today(),
        billing_day:new Date().getDate(),auto_billing:1,status:'Attivo',
        period:recurring?'month':'once',
        notes:`source_quote_id:${q.id}\nPreventivo ${q.quote_number||''}\n${r.description||''}`
      })});
    }
    await loadClients();await syncPayments(true);toast('Servizi attivati e pagamenti generati separatamente');navigate('clients');setTimeout(()=>clientProfile(Number(q.client_id)),60);
  }catch(e){toast(e.message)}
}
