import {collection,doc,onSnapshot,type Firestore} from 'firebase/firestore';
import {button,element,field,input,setStatus,editorDisclosure} from './dom';
import {madridDate,dateLabel} from './availability';
import {saveReservation} from './room-store';
import type {Reservation,ReservationDraft} from './room';
import type {Rehearsal} from './rehearsals';
import {setUnsaved} from './unsaved';

export function mountRoom(db:Firestore,host:HTMLElement){
  let alive=true,saving=false,dirty=false,id='',revision=0,selectedDate=madridDate(),reservations:Reservation[]=[],rehearsals:Rehearsal[]=[],queryApplied=false;
  const ready=new Set<string>();
  const status=element('p','Cargando reservas…'),calendar=element('div',undefined,'room-calendar'),dayList=element('div'),form=element('form',undefined,'panel room-editor');
  status.role='status';status.setAttribute('aria-live','polite');
  const day=input('date',selectedDate),month=element('h3'),date=input('date',selectedDate),start=input('time','18:00'),end=input('time','20:00'),title=input('text'),responsible=input('text'),rehearsal=element('select');
  for(const control of [day,date,start,end,title,responsible])control.required=true;
  title.maxLength=responsible.maxLength=200;
  const save=element('button','Guardar reserva','button compact');save.type='submit';
  const cancel=button('Cancelar reserva',()=>{if(saving||!id||revision===0||!window.confirm('¿Cancelar esta reserva y liberar la sala?'))return;void persist(true);},'button destructive compact');
  const reload=button('Recargar reserva guardada',()=>select(reservations.find(item=>item.id===id)));
  form.append(element('h3','Reserva de sala'),field('Ensayo vinculado',rehearsal),field('Fecha de la reserva',date),field('Inicio de la reserva',start),field('Fin de la reserva',end),field('Motivo de la reserva',title),field('Persona responsable',responsible),element('div',undefined,'action-group'));
  form.lastElementChild!.append(save,reload,cancel);
  const disclosure=editorDisclosure('Nueva reserva / editar reserva',form);
  const months=element('div',undefined,'action-group');months.append(button('Mes anterior',()=>moveMonth(-1)),month,button('Mes siguiente',()=>moveMonth(1)));
  host.append(element('h2','Sala Frank Zappa'),element('p','Consulta la ocupación y reserva un horario libre. Horas de Madrid.'),status,months,field('Fecha del calendario',day),calendar,dayList,button('Nueva reserva',()=>{if(select())disclosure.open=true;}),disclosure);
  function disabled(){
    for(const control of form.querySelectorAll<HTMLInputElement|HTMLButtonElement|HTMLSelectElement>('input,button,select'))control.disabled=saving||ready.size!==2;
    for(const control of [date,start,end])control.disabled=saving||ready.size!==2||Boolean(rehearsal.value);
    rehearsal.disabled=saving||ready.size!==2||revision>0;
    cancel.hidden=revision===0||Boolean(reservations.find(item=>item.id===id)?.cancelled);
  }
  function markDirty(){dirty=true;setUnsaved(form,true);setStatus(status,'Reserva sin guardar.','warning');}
  form.addEventListener('input',event=>{if(event.target!==rehearsal)markDirty();});
  function select(item?:Reservation){
    if(saving||dirty&&!window.confirm('¿Descartar los cambios de la reserva sin guardar?'))return false;
    dirty=false;setUnsaved(form,false);id=item?.id??doc(collection(db,'roomReservations')).id;revision=item?.revision??0;
    date.value=item?.date??selectedDate;start.value=item?.start??'18:00';end.value=item?.end??'20:00';title.value=item?.title??'';responsible.value=item?.responsible??'';rehearsal.value=item?.rehearsalId??'';
    disabled();return true;
  }
  function linkRehearsal(){
    const item=rehearsals.find(item=>item.id===rehearsal.value);
    if(!item){if(revision===0)id=doc(collection(db,'roomReservations')).id;disabled();markDirty();return;}
    const existing=reservations.find(reservation=>reservation.rehearsalId===item.id);
    if(existing){if(select(existing)){if(existing.cancelled){date.value=item.date;start.value=item.start;end.value=item.end;}selectedDate=date.value;day.value=selectedDate;renderCalendar();disclosure.open=true;}return;}
    id=`rehearsal-${item.id}`;revision=0;date.value=item.date;start.value=item.start;end.value=item.end;title.value='Ensayo de Pintatónica';selectedDate=item.date;day.value=selectedDate;renderCalendar();disabled();markDirty();
  }
  rehearsal.addEventListener('change',linkRehearsal);
  function moveMonth(amount:number){
    const value=new Date(selectedDate+'T12:00:00Z');value.setUTCDate(1);value.setUTCMonth(value.getUTCMonth()+amount);selectedDate=value.toISOString().slice(0,10);day.value=selectedDate;renderCalendar();
  }
  day.addEventListener('change',()=>{if(day.value){selectedDate=day.value;renderCalendar();}});
  function renderCalendar(){
    if(!alive)return;
    calendar.replaceChildren();dayList.replaceChildren();
    const first=new Date(selectedDate.slice(0,7)+'-01T12:00:00Z'),last=new Date(first);last.setUTCMonth(last.getUTCMonth()+1);last.setUTCDate(0);
    month.textContent=new Intl.DateTimeFormat('es-ES',{month:'long',year:'numeric',timeZone:'UTC'}).format(first);
    calendar.setAttribute('role','group');calendar.setAttribute('aria-label',`Calendario ${month.textContent}`);
    for(const label of ['L','M','X','J','V','S','D'])calendar.append(element('span',label,'calendar-weekday'));
    for(let index=0;index<(first.getUTCDay()+6)%7;index++)calendar.append(element('span'));
    for(let number=1;number<=last.getUTCDate();number++){
      const value=selectedDate.slice(0,7)+'-'+String(number).padStart(2,'0'),count=reservations.filter(item=>item.date===value&&!item.cancelled).length;
      const choose=button(String(number),()=>{selectedDate=value;day.value=value;renderCalendar();},'calendar-day');
      choose.setAttribute('aria-label',`${dateLabel(value)}${ready.has('roomReservations')?` · ${count} reservas`:''}`);choose.setAttribute('aria-pressed',String(value===selectedDate));choose.disabled=!ready.has('roomReservations');
      if(count)choose.append(element('span',String(count),'calendar-count'));calendar.append(choose);
    }
    dayList.append(element('h3',`${dateLabel(selectedDate)} · Reservas`));
    if(!ready.has('roomReservations')){dayList.append(element('p','La ocupación aún no está disponible.'));return;}
    const daily=reservations.filter(item=>item.date===selectedDate&&!item.cancelled).sort((a,b)=>a.start.localeCompare(b.start));
    if(!daily.length)dayList.append(element('p','No hay reservas para esta fecha.'));
    for(const item of daily){
      const card=element('article',undefined,'panel');card.dataset.reservation=item.id;
      card.append(element('h4',`${item.start}–${item.end} · ${item.title}`),element('p',`Responsable: ${item.responsible}`),button('Ver / editar reserva',()=>{if(select(item))disclosure.open=true;}));
      if(item.rehearsalId){const link=element('a','Abrir preparación del ensayo');link.href=`/band/ensayos/#preparation-${encodeURIComponent(item.rehearsalId)}`;card.append(link);}
      dayList.append(card);
    }
  }
  async function persist(cancelled=false){
    if(saving||ready.size!==2)return;
    const draft:ReservationDraft=cancelled?reservations.find(item=>item.id===id)!:{date:date.value,start:start.value,end:end.value,title:title.value,responsible:responsible.value,rehearsalId:rehearsal.value};
    try{
      saving=true;disabled();setUnsaved(form,true);setStatus(status,cancelled?'Cancelando reserva…':'Guardando reserva…');
      await saveReservation(db,id,revision,draft,cancelled);
      if(alive){revision++;dirty=false;setUnsaved(form,false);selectedDate=draft.date;day.value=selectedDate;renderCalendar();setStatus(status,cancelled?'Reserva cancelada. El horario queda libre.':'Reserva guardada y compartida.','positive');}
    }catch(error){if(alive)setStatus(status,error instanceof Error&&error.message==='room-conflict'?'Ese horario ya está reservado. Tu borrador sigue aquí; elige otro horario.':error instanceof Error&&error.message==='shared-conflict'?'Otra persona ha cambiado esta reserva. Tu borrador sigue aquí; recarga antes de editar.':error instanceof Error&&error.message==='rehearsal-mismatch'?'El horario del ensayo ha cambiado. Recarga antes de reservar.':'No se ha guardado la reserva. Tu borrador sigue aquí; revisa los datos y vuelve a intentarlo.','error');}
    finally{saving=false;if(alive)disabled();}
  }
  form.addEventListener('submit',event=>{event.preventDefault();void persist();});
  const stops=['roomReservations','rehearsals'].map(path=>onSnapshot(collection(db,path),{includeMetadataChanges:true},snapshot=>{
    if(!alive||snapshot.metadata.fromCache||snapshot.metadata.hasPendingWrites)return;
    if(path==='roomReservations')reservations=snapshot.docs.map(row=>({...row.data(),id:row.id} as Reservation));
    else{
      rehearsals=snapshot.docs.map(row=>({...row.data(),id:row.id} as Rehearsal));const selected=rehearsal.value;
      rehearsal.replaceChildren(element('option','Sin ensayo vinculado'));rehearsal.firstElementChild!.setAttribute('value','');
      for(const item of rehearsals){const option=element('option',`${dateLabel(item.date)} · ${item.start}–${item.end}${item.completed?' · realizado':''}`);option.value=item.id;rehearsal.append(option);}rehearsal.value=selected;
    }
    ready.add(path);renderCalendar();disabled();
    if(ready.size===2&&!queryApplied){queryApplied=true;select();setStatus(status,'Calendario actualizado.');const linked=new URLSearchParams(location.search).get('ensayo');if(linked&&rehearsals.some(item=>item.id===linked)){rehearsal.value=linked;linkRehearsal();disclosure.open=true;}}
    else if(!dirty&&!saving){const current=reservations.find(item=>item.id===id);if(current&&current.revision!==revision)select(current);}
  },()=>{ready.delete(path);disabled();renderCalendar();setStatus(status,'No se han podido cargar los datos de sala. Vuelve a entrar para reintentar.','error');}));
  renderCalendar();disabled();return ()=>{alive=false;stops.forEach(stop=>stop());host.replaceChildren();};
}
