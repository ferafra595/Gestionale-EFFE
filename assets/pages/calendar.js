// EFFE OS v32 — Calendario stile Google Calendar
// Usa gli helper globali definiti in assets/app.js.

function isoDateLocal(d){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
function dateFromISO(v){return new Date(String(v||today())+'T12:00:00')}
function addDaysISO(v,n){const d=dateFromISO(v);d.setDate(d.getDate()+n);return isoDateLocal(d)}
function weekStartISO(v){const d=dateFromISO(v),day=(d.getDay()+6)%7;d.setDate(d.getDate()-day);return isoDateLocal(d)}
function shiftMonthKey(v,n){const d=dateFromISO(v);d.setDate(1);d.setMonth(d.getMonth()+n);return isoDateLocal(d)}
function calendarMonthLabel(v){return new Intl.DateTimeFormat('it-IT',{month:'long',year:'numeric'}).format(dateFromISO(v))}
function calendarViewLabel(view,anchor){
  if(view==='month')return calendarMonthLabel(anchor);
  if(view==='day')return new Intl.DateTimeFormat('it-IT',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(dateFromISO(anchor));
  const start=weekStartISO(anchor),end=addDaysISO(start,6);
  return `${new Intl.DateTimeFormat('it-IT',{day:'numeric',month:'short'}).format(dateFromISO(start))} – ${new Intl.DateTimeFormat('it-IT',{day:'numeric',month:'short',year:'numeric'}).format(dateFromISO(end))}`;
}
function shiftCalendarAnchor(view,anchor,dir){
  if(view==='day')return addDaysISO(anchor,dir);
  if(view==='week')return addDaysISO(anchor,dir*7);
  return shiftMonthKey(anchor,dir);
}
function calendarEventLabel(a){return `${a.start_time?String(a.start_time).slice(0,5)+' ':''}${esc(a.title||'Appuntamento')}`}
function calendarEventClass(a){
  const t=String(a.type||'Altro').toLowerCase();
  if(t.includes('shoot'))return 'shoot';
  if(t.includes('call'))return 'call';
  if(t.includes('commercial'))return 'sales';
  if(t.includes('consegna'))return 'delivery';
  return 'default';
}
function calendarEventButton(a,compact=false){
  return `<button type="button" draggable="true" class="gcal-event ${calendarEventClass(a)} ${/annull/i.test(String(a.status||''))?'cancelled':''}" data-event-id="${a.id}" title="${esc(a.title||'Appuntamento')}"><span>${compact?calendarEventLabel(a):esc(a.title||'Appuntamento')}</span>${!compact&&a.start_time?`<small>${esc(String(a.start_time).slice(0,5))}${a.client_name?` · ${esc(a.client_name)}`:a.lead_name?` · ${esc(a.lead_name)}`:''}</small>`:''}</button>`;
}

function calendarMonth(items,anchor){
  const base=dateFromISO(anchor);base.setDate(1);
  const start=new Date(base);start.setDate(1-((base.getDay()+6)%7));
  const weekdays=['Lun','Mar','Mer','Gio','Ven','Sab','Dom'];
  let cells='';
  for(let i=0;i<42;i++){
    const d=new Date(start);d.setDate(start.getDate()+i);
    const key=isoDateLocal(d),outside=d.getMonth()!==base.getMonth(),isToday=key===today();
    const dayItems=items.filter(x=>x.appointment_date===key&&!/annull/i.test(String(x.status||''))).sort((a,b)=>String(a.start_time||'99:99').localeCompare(String(b.start_time||'99:99')));
    cells+=`<div class="gcal-month-cell ${outside?'outside':''} ${isToday?'today':''}" data-date="${key}">
      <div class="gcal-day-number">${d.getDate()}</div>
      <div class="gcal-day-events">${dayItems.slice(0,4).map(x=>calendarEventButton(x,true)).join('')}${dayItems.length>4?`<button class="gcal-more" data-date="${key}">+${dayItems.length-4} altri</button>`:''}</div>
    </div>`;
  }
  return `<div class="gcal-month"><div class="gcal-weekdays">${weekdays.map(x=>`<div>${x}</div>`).join('')}</div><div class="gcal-month-grid">${cells}</div></div>`;
}

function minutesOf(v,def=9*60){
  const m=String(v||'').match(/^(\d{1,2}):(\d{2})/);return m?Number(m[1])*60+Number(m[2]):def;
}
function timeLabel(mins){return `${String(Math.floor(mins/60)).padStart(2,'0')}:00`}
function eventPosition(a,startHour=7,endHour=21){
  const start=Math.max(startHour*60,minutesOf(a.start_time,startHour*60));
  const rawEnd=minutesOf(a.end_time,start+60),end=Math.max(start+30,Math.min(endHour*60,rawEnd));
  const total=(endHour-startHour)*60;
  return {top:((start-startHour*60)/total)*100,height:Math.max(3,((end-start)/total)*100)};
}
function calendarTimeGrid(items,anchor,view){
  const startHour=7,endHour=21,totalHours=endHour-startHour;
  const start=view==='week'?weekStartISO(anchor):anchor;
  const days=view==='week'?Array.from({length:7},(_,i)=>addDaysISO(start,i)):[anchor];
  const hours=Array.from({length:totalHours+1},(_,i)=>startHour+i);
  const dayHeads=days.map(key=>{const d=dateFromISO(key);return `<div class="gcal-day-head ${key===today()?'today':''}" data-date="${key}"><span>${new Intl.DateTimeFormat('it-IT',{weekday:'short'}).format(d)}</span><b>${d.getDate()}</b></div>`}).join('');
  const cols=days.map(key=>{
    const ev=items.filter(x=>x.appointment_date===key&&!/annull/i.test(String(x.status||'')));
    const blocks=ev.map(a=>{const p=eventPosition(a,startHour,endHour),rangeA={s:minutesOf(a.start_time,startHour*60),e:minutesOf(a.end_time,minutesOf(a.start_time,startHour*60)+60)},overlaps=ev.filter(b=>{const s=minutesOf(b.start_time,startHour*60),e=minutesOf(b.end_time,s+60);return s<rangeA.e&&e>rangeA.s}).sort((x,y)=>minutesOf(x.start_time)-minutesOf(y.start_time)||Number(x.id)-Number(y.id)),col=Math.max(0,overlaps.findIndex(x=>String(x.id)===String(a.id))),cols=Math.max(1,overlaps.length),left=(col/cols)*100,width=100/cols;return `<button type="button" draggable="true" class="gcal-timed-event ${calendarEventClass(a)}" data-event-id="${a.id}" style="top:${p.top}%;height:${p.height}%;left:calc(${left}% + 3px);width:calc(${width}% - 6px);right:auto"><strong>${esc(a.title||'Appuntamento')}</strong><span>${esc(String(a.start_time||'').slice(0,5))}${a.end_time?`–${esc(String(a.end_time).slice(0,5))}`:''}</span><small>${esc(a.client_name||a.lead_name||a.location||'')}</small></button>`}).join('');
    const slots=hours.slice(0,-1).map((h,i)=>`<div class="gcal-hour-slot" data-date="${key}" data-time="${String(h).padStart(2,'0')}:00" style="top:${(i/totalHours)*100}%;height:${100/totalHours}%"></div>`).join('');
    const now=new Date(),nowKey=isoDateLocal(now),mins=now.getHours()*60+now.getMinutes();
    const line=key===nowKey&&mins>=startHour*60&&mins<=endHour*60?`<div class="gcal-now-line" style="top:${((mins-startHour*60)/((endHour-startHour)*60))*100}%"></div>`:'';
    return `<div class="gcal-time-column" data-date="${key}">${slots}${blocks}${line}</div>`;
  }).join('');
  return `<div class="gcal-time-wrap"><div class="gcal-time-head ${view==='day'?'single':''}"><div class="gcal-time-corner"></div>${dayHeads}</div><div class="gcal-time-body"><div class="gcal-hours">${hours.slice(0,-1).map(h=>`<div>${timeLabel(h*60)}</div>`).join('')}</div><div class="gcal-time-columns ${view==='day'?'single':''}">${cols}</div></div></div>`;
}

async function appointmentsPage(anchor=state.appointmentAnchor||today()){
  try{
    if(/^\d{4}-\d{2}$/.test(anchor))anchor+='-01';
    state.appointmentAnchor=anchor;
    const mobile=window.matchMedia?.('(max-width:760px)').matches;
    const view=state.appointmentView||(mobile?'day':'week');
    state.appointmentView=view;
    const d=await api('/api/data/appointments'),items=d.items||[];
    const calendarHtml=view==='month'?calendarMonth(items,anchor):calendarTimeGrid(items,anchor,view);
    const upcoming=items.filter(x=>x.appointment_date>=today()&&!/annull/i.test(String(x.status||''))).sort((a,b)=>`${a.appointment_date} ${a.start_time||''}`.localeCompare(`${b.appointment_date} ${b.start_time||''}`)).slice(0,8);
    $('#content').innerHTML=`<div class="page-head gcal-page-head"><div><h1>Calendario</h1><p>Agenda EFFE: clienti, lead, shooting, call e riunioni in una vista unica.</p></div><div class="page-head-actions"><button class="btn btn-ghost" id="appointmentToday">Oggi</button><button class="btn btn-primary" id="newAppointment">＋ Crea</button></div></div>
    <div class="gcal-toolbar card"><div class="gcal-nav"><button class="btn btn-ghost" id="prevAppointment">‹</button><button class="btn btn-ghost" id="nextAppointment">›</button><h2>${esc(calendarViewLabel(view,anchor))}</h2></div><div class="appointment-view-switch"><button class="appointment-view-btn ${view==='month'?'active':''}" data-view="month">Mese</button><button class="appointment-view-btn ${view==='week'?'active':''}" data-view="week">Settimana</button><button class="appointment-view-btn ${view==='day'?'active':''}" data-view="day">Giorno</button></div></div>
    <div class="gcal-layout"><div class="card gcal-main">${calendarHtml}</div><aside class="card gcal-side"><div class="section-title"><div><h2>Prossimi</h2><span>I prossimi 8 appuntamenti</span></div></div><div class="appointment-list">${upcoming.map(a=>`<button class="gcal-upcoming editAppointment" data-id="${a.id}"><span class="gcal-upcoming-date"><b>${new Date(a.appointment_date+'T00:00:00').getDate()}</b><small>${new Intl.DateTimeFormat('it-IT',{month:'short'}).format(new Date(a.appointment_date+'T00:00:00'))}</small></span><span class="grow"><strong>${esc(a.title||'Appuntamento')}</strong><small>${esc(String(a.start_time||'').slice(0,5))}${a.client_name?` · ${esc(a.client_name)}`:a.lead_name?` · ${esc(a.lead_name)}`:''}</small></span></button>`).join('')||'<div class="empty">Nessun appuntamento futuro.</div>'}</div></aside></div>`;

    $('#prevAppointment').onclick=()=>appointmentsPage(shiftCalendarAnchor(view,anchor,-1));
    $('#nextAppointment').onclick=()=>appointmentsPage(shiftCalendarAnchor(view,anchor,1));
    $('#appointmentToday').onclick=()=>appointmentsPage(today());
    $('#newAppointment').onclick=()=>appointmentForm({appointment_date:view==='day'?anchor:today()});
    qsa('.appointment-view-btn').forEach(b=>b.onclick=()=>{state.appointmentView=b.dataset.view;appointmentsPage(anchor)});
    qsa('.editAppointment,.gcal-event,.gcal-timed-event').forEach(b=>b.onclick=e=>{e.stopPropagation();appointmentForm(items.find(x=>String(x.id)===String(b.dataset.id||b.dataset.eventId)))});
    qsa('.gcal-month-cell').forEach(cell=>cell.addEventListener('click',e=>{if(e.target.closest('[data-event-id],.gcal-more'))return;state.appointmentView='day';appointmentsPage(cell.dataset.date)}));
    qsa('.gcal-hour-slot').forEach(slot=>slot.addEventListener('click',e=>{if(e.target.closest('[data-event-id]'))return;appointmentForm({appointment_date:slot.dataset.date,start_time:slot.dataset.time,end_time:addHour(slot.dataset.time)})}));
    qsa('.gcal-more').forEach(b=>b.onclick=e=>{e.stopPropagation();state.appointmentView='day';appointmentsPage(b.dataset.date)});
    if(window.matchMedia?.('(pointer:fine)').matches){
      qsa('[draggable="true"][data-event-id]').forEach(el=>el.addEventListener('dragstart',e=>{e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',el.dataset.eventId);el.classList.add('dragging')}));
      qsa('[draggable="true"][data-event-id]').forEach(el=>el.addEventListener('dragend',()=>el.classList.remove('dragging')));
      qsa('.gcal-month-cell,.gcal-hour-slot').forEach(zone=>{zone.addEventListener('dragover',e=>{e.preventDefault();e.dataTransfer.dropEffect='move';zone.classList.add('drop-target')});zone.addEventListener('dragleave',()=>zone.classList.remove('drop-target'));zone.addEventListener('drop',async e=>{e.preventDefault();zone.classList.remove('drop-target');const id=Number(e.dataTransfer.getData('text/plain')),a=items.find(x=>Number(x.id)===id);if(!a)return;await moveCalendarAppointment(a,zone.dataset.date,zone.dataset.time||null)})});
    }
  }catch(e){pageLoadError('Calendario',e)}
}

async function moveCalendarAppointment(item,date,time=null){
  const payload={...item,appointment_date:date};
  delete payload.id;delete payload.client_name;delete payload.client_status;delete payload.lead_name;delete payload.lead_stage;delete payload.created_at;delete payload.updated_at;
  if(time){
    const oldStart=minutesOf(item.start_time,9*60),oldEnd=minutesOf(item.end_time,oldStart+60),duration=Math.max(30,oldEnd-oldStart),newStart=minutesOf(time,9*60),newEnd=Math.min(23*60+59,newStart+duration);
    payload.start_time=`${String(Math.floor(newStart/60)).padStart(2,'0')}:${String(newStart%60).padStart(2,'0')}`;
    payload.end_time=`${String(Math.floor(newEnd/60)).padStart(2,'0')}:${String(newEnd%60).padStart(2,'0')}`;
  }
  try{await api('/api/data/appointments/'+item.id,{method:'PUT',body:JSON.stringify(payload)});clearApiCache();toast('Appuntamento spostato');appointmentsPage(date)}
  catch(e){toast(e.message)}
}

function addHour(v){const [h,m]=String(v||'09:00').split(':').map(Number);return `${String(Math.min(23,h+1)).padStart(2,'0')}:${String(m||0).padStart(2,'0')}`}

async function appointmentForm(item={}){
  const leadData=await api('/api/data/leads').catch(()=>({items:[]}));
  const clients=state.clients.filter(c=>c.status==='Attivo'),leads=(leadData.items||[]).filter(l=>!['Cliente','Perso'].includes(String(l.stage||'')));
  const current=item.client_id?`client:${item.client_id}`:item.lead_id?`lead:${item.lead_id}`:'';
  const options=`<option value="">— Nessun collegamento —</option><optgroup label="Clienti">${clients.map(c=>`<option value="client:${c.id}" ${current===`client:${c.id}`?'selected':''}>${esc(c.name)}</option>`).join('')}</optgroup><optgroup label="Lead">${leads.map(l=>`<option value="lead:${l.id}" ${current===`lead:${l.id}`?'selected':''}>${esc(l.name)}</option>`).join('')}</optgroup>`;
  const body=`<div class="form-grid"><div class="field span-2"><label>Titolo appuntamento</label><input class="input" id="apptTitle" value="${esc(item.title||'')}"></div><div class="field span-2"><label>Cliente / Lead</label><select class="select" id="apptContact">${options}</select></div><div class="field"><label>Tipo</label><select class="select" id="apptType">${['Call','Riunione','Shooting','Consulenza','Consegna','Commerciale','Altro'].map(x=>`<option ${x===item.type?'selected':''}>${x}</option>`).join('')}</select></div><div class="field"><label>Stato</label><select class="select" id="apptStatus">${['Confermato','Da confermare','Completato','Annullato'].map(x=>`<option ${x===(item.status||'Confermato')?'selected':''}>${x}</option>`).join('')}</select></div><div class="field"><label>Data</label><input class="input" type="date" id="apptDate" value="${esc(item.appointment_date||today())}"></div><div class="field"><label>Ora inizio</label><input class="input" type="time" id="apptStart" value="${esc(String(item.start_time||'09:00').slice(0,5))}"></div><div class="field"><label>Ora fine</label><input class="input" type="time" id="apptEnd" value="${esc(String(item.end_time||'10:00').slice(0,5))}"></div><div class="field"><label>Luogo / link</label><input class="input" id="apptLocation" value="${esc(item.location||'')}"></div><div class="field"><label>Telefono</label><input class="input" id="apptPhone" value="${esc(item.phone||'')}"></div><div class="field span-2"><label>Note</label><textarea class="textarea" id="apptNotes">${esc(item.notes||'')}</textarea></div></div>`;
  const extra=item.id?`<button class="btn btn-danger" id="deleteAppointment">Elimina</button>`:'';
  modal(item.id?'Modifica appuntamento':'Nuovo appuntamento',body,async()=>{
    const contact=$('#apptContact').value;
    const payload={client_id:null,lead_id:null,title:$('#apptTitle').value.trim(),appointment_date:$('#apptDate').value,start_time:$('#apptStart').value||null,end_time:$('#apptEnd').value||null,type:$('#apptType').value,status:$('#apptStatus').value,location:$('#apptLocation').value.trim(),phone:$('#apptPhone').value.trim(),notes:$('#apptNotes').value.trim()};
    if(contact.startsWith('client:'))payload.client_id=Number(contact.split(':')[1]);
    if(contact.startsWith('lead:'))payload.lead_id=Number(contact.split(':')[1]);
    if(!payload.title||!payload.appointment_date)return toast('Titolo e data sono obbligatori.');
    await api('/api/data/appointments'+(item.id?'/'+item.id:''),{method:item.id?'PUT':'POST',body:JSON.stringify(payload)});
    closeModal();clearApiCache();toast('Appuntamento salvato');
    if(state.page==='clients'&&payload.client_id)return clientProfile(Number(payload.client_id));
    if(state.page==='leads'&&payload.lead_id)return leadProfile(Number(payload.lead_id));
    appointmentsPage(payload.appointment_date);
  },extra);
  if(item.id)$('#deleteAppointment').onclick=async()=>{if(!confirm('Eliminare questo appuntamento?'))return;await api('/api/data/appointments/'+item.id,{method:'DELETE'});closeModal();clearApiCache();toast('Appuntamento eliminato');if(state.page==='clients'&&item.client_id)return clientProfile(Number(item.client_id));if(state.page==='leads'&&item.lead_id)return leadProfile(Number(item.lead_id));appointmentsPage(item.appointment_date||today())};
}

async function sendAppointmentWhatsapp(){try{const d=await api('/api/appointments/whatsapp',{method:'POST'});if(d.sent){toast('Riepilogo WhatsApp inviato');return}if(d.link){window.open(d.link,'_blank','noopener');return}toast(d.error||'Impossibile preparare WhatsApp')}catch(e){toast(e.message)}}
