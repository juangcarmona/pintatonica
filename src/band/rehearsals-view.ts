import {setUnsaved} from "./unsaved";
import {collection,doc,onSnapshot,setDoc,runTransaction,type Firestore} from 'firebase/firestore';
import {attendance,upcoming,type Rehearsal} from './rehearsals';
import {dateLabel} from './availability';
import type {Window} from './opportunities';
import type {MemberAvailability} from './availability-view';
import {button,element,field,input,setStatus,editorDisclosure} from './dom';
import {preparationEditor} from './preparation-view';
import {safeURL,type Song} from './repertoire';
import {songMusic} from './song-details';
export function confirmationForm(db:Firestore,uid:string,date:string,slot:Window,members:MemberAvailability[]) {
  const form=element('form',undefined,'confirmation-form');
  const id=doc(collection(db,'rehearsals')).id;
  const names=Object.fromEntries(members.map(member=>[member.uid,member.name]));
  const required=members.map(member=>member.uid);
  const attendanceGroup=element('fieldset');attendanceGroup.append(element('legend','Miembros esperados en este ensayo'));
  for(const member of members){const check=input('checkbox');check.value=member.uid;check.checked=slot.members.includes(member.uid);check.dataset.expected='';const label=field(`${member.name}${slot.members.includes(member.uid)?' · disponible':' · sin disponibilidad en esta ventana'}`,check);label.classList.add('check-field');attendanceGroup.append(label);}
  const agreed=input('checkbox');agreed.required=true;const agreement=field('La banda ha acordado este horario y esta asistencia.',agreed);agreement.classList.add('check-field');
  const submit=element('button','Confirmar ensayo','button compact');submit.type='submit';
  const status=element('p');status.role='status';status.setAttribute('aria-live','polite');
  form.append(attendanceGroup,agreement,submit,status);
  form.addEventListener('input',()=>setUnsaved(form,true));
  form.addEventListener('submit',(event)=>{event.preventDefault();void(async()=>{
    try {
      if(!upcoming([{date,start:slot.start,end:slot.end}]).length)throw Error('La ventana ha terminado.');
      const expected=Array.from(form.querySelectorAll<HTMLInputElement>('[data-expected]:checked')).map(check=>check.value);
      const decision=attendance(required,expected);
      if(!agreed.checked)throw Error('Confirma el acuerdo.');
      for(const node of form.querySelectorAll<HTMLInputElement|HTMLButtonElement>('input,button'))node.disabled=true;
      setUnsaved(form,true);setStatus(status,'Guardando confirmación…','neutral');
      await setDoc(doc(db,'rehearsals',id),{date,start:slot.start,end:slot.end,required,available:slot.members,expected:decision.expected,kind:decision.kind,names,confirmedBy:uid});
      setUnsaved(form,false);setStatus(status,'Ensayo confirmado. Ya está en la lista compartida.','positive');
    } catch {setStatus(status,'No se ha confirmado el ensayo. Revisa la asistencia y vuelve a intentarlo.','error');for(const node of form.querySelectorAll<HTMLInputElement|HTMLButtonElement>('input,button'))node.disabled=false;}
  })();});
  return form;
}
export function mountRehearsals(db:Firestore,host:HTMLElement) {
  let alive=true,loaded=false,stored:Rehearsal[]=[],visibleIds='',songs:Song[]|null=null,history=false,anchorApplied=false;
  const cards=new Map<string,{card:HTMLElement;summary:HTMLElement;editor:ReturnType<typeof preparationEditor>}>();
  const tabs=element('div',undefined,'action-group'),list=element('div'),empty=element('p','Cargando ensayos confirmados…');
  const next=button('Próximos ensayos',()=>switchView(false)),past=button('Ensayos realizados',()=>switchView(true));
  tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Ver ensayos');tabs.append(next,past);
  host.append(element('h2','Ensayos'),tabs,empty,list);
  function switchView(value:boolean){
    if(value===history)return;
    if([...cards.values()].some(entry=>entry.editor.form.hasAttribute('data-unsaved'))&&!window.confirm('¿Cambiar de vista y descartar la preparación sin guardar?'))return;
    for(const entry of cards.values())setUnsaved(entry.editor.form,false);
    history=value;render(true);
  }
  function render(force=false) {
    if(!alive||!loaded)return;
    if(!anchorApplied){anchorApplied=true;const target=stored.find(item=>location.hash===`#preparation-${item.id}`);if(target?.completed)history=true;}
    next.setAttribute('aria-pressed',String(!history));past.setAttribute('aria-pressed',String(history));
    const pending=stored.filter(item=>!item.completed),future=upcoming(pending);
    const rehearsals=history?stored.filter(item=>item.completed).sort((a,b)=>b.date.localeCompare(a.date)||b.start.localeCompare(a.start)):[...future,...pending.filter(item=>!future.includes(item)).sort((a,b)=>b.date.localeCompare(a.date))];
    for(const [id,entry] of cards)if(entry.editor.form.hasAttribute('data-unsaved')&&!rehearsals.some(item=>item.id===id)){const changed=stored.find(item=>item.id===id);if(changed)rehearsals.push(changed);}
    const ids=rehearsals.map(item=>item.id).join(',');
    if(!force&&ids===visibleIds)return;visibleIds=ids;
    for(const [id,entry] of cards)if(!rehearsals.some(item=>item.id===id)){entry.editor.dispose();entry.card.remove();cards.delete(id);}
    empty.hidden=rehearsals.length>0;empty.textContent=history?'Los ensayos realizados aparecerán aquí con sus notas y grabaciones.':'Todavía no hay ensayos confirmados próximos.';
    for(const [index,item] of rehearsals.entries()) {
      let entry=cards.get(item.id);
      if(!entry){const card=element('article',undefined,'panel'),summary=element('div'),editor=preparationEditor(db,item.id);card.dataset.rehearsal=item.id;editor.form.id=`preparation-${item.id}`;editor.form.tabIndex=-1;card.append(summary,editorDisclosure('Editar preparación',editor.form));entry={card,summary,editor};cards.set(item.id,entry);}
      entry.summary.replaceChildren(element('h3',`${dateLabel(item.date)} · ${item.start}–${item.end} · Madrid`),element('p',item.completed?'Ensayo realizado':future.includes(item)?'Ensayo confirmado':'Ensayo pasado · pendiente de cerrar'),element('p',item.kind==='full'?'Grupo completo':'Asistencia parcial'),element('p',`Esperados: ${item.expected.map(id=>item.names[id]??'Miembro').join(', ')}`),element('p',`Disponibles al confirmar: ${item.available.map(id=>item.names[id]??'Miembro').join(', ')}`));
      entry.summary.append(element('h4','Preparación guardada'),element('p',item.focus||'Todavía no hay foco compartido.','musical-text'));
      const order=element('ol',undefined,'rehearsal-songs');
      for(const id of item.songIds??[]){
        const song=songs?.find(song=>song.id===id),row=element('li'),details=element('details');
        details.append(element('summary',song?.title??item.songTitles?.[id]??'Canción no disponible'));
        if(song)details.append(songMusic(song));row.append(details);order.append(row);
      }
      if(order.children.length)entry.summary.append(order);else entry.summary.append(element('p','Todavía no hay canciones seleccionadas.'));
      if(item.notes)entry.summary.append(element('h4','Notas de la sesión'),element('p',item.notes,'musical-text'));
      for(const recording of item.recordings??[]){try{const a=element('a',`Grabación: ${recording.label}`);a.href=safeURL(recording.url);a.target='_blank';a.rel='noopener noreferrer';entry.summary.append(a,element('br'));}catch{entry.summary.append(element('p','Grabación con enlace no válido. Revísala en la preparación.'));}}
      const room=element('a','Reserva de la sala Frank Zappa','button secondary compact');room.href=`/band/sala/?ensayo=${encodeURIComponent(item.id)}`;
      const status=element('p');status.role='status';
      if(Boolean(item.completed)!==history)setStatus(status,'Este ensayo ha cambiado de estado. Tu preparación sin guardar sigue aquí; recarga antes de editar.','warning');
      const completed=button(item.completed?'Volver a próximos':'Marcar como realizado',()=>{void(async()=>{
        const editor=cards.get(item.id)!.editor;
        const hadDraft=editor.form.hasAttribute('data-unsaved');
        if(hadDraft&&!window.confirm('¿Descartar la preparación sin guardar y cambiar el estado del ensayo?'))return;
        setUnsaved(editor.form,false);
        completed.disabled=true;
        try{
          await runTransaction(db,async tx=>{const ref=doc(db,'rehearsals',item.id),record=await tx.get(ref);if(!record.exists()||(record.data().preparationRevision??0)!==(item.preparationRevision??0))throw Error('shared-conflict');tx.update(ref,{completed:!item.completed,preparationRevision:(item.preparationRevision??0)+1});});
        }catch{if(hadDraft)setUnsaved(editor.form,true);setStatus(status,'No se ha cambiado el estado. Revisa la versión compartida y vuelve a intentarlo.','error');completed.disabled=false;}
      })();});
      entry.summary.append(element('div',undefined,'action-group'));entry.summary.lastElementChild!.append(room,completed);entry.summary.append(status);
      entry.editor.update(item,songs);const position=list.children[index]??null;if(position!==entry.card)list.insertBefore(entry.card,position);
    }
  }
  const stop=onSnapshot(collection(db,'rehearsals'),{includeMetadataChanges:true},snapshot=>{
    if(!alive||snapshot.metadata.fromCache||snapshot.metadata.hasPendingWrites)return;
    stored=snapshot.docs.map(record=>({...record.data(),id:record.id} as Rehearsal));loaded=true;render(true);
  },()=>{loaded=false;if(alive){for(const entry of cards.values()){entry.editor.dispose();entry.card.remove();}cards.clear();empty.hidden=false;empty.textContent='No se han podido cargar los ensayos. Vuelve a entrar para reintentar.';}});
  const stopSongs=onSnapshot(collection(db,'songs'),{includeMetadataChanges:true},snapshot=>{if(!alive||snapshot.metadata.fromCache||snapshot.metadata.hasPendingWrites)return;songs=snapshot.docs.map(record=>({...record.data(),id:record.id} as Song)).sort((a,b)=>a.title.localeCompare(b.title));render(true);},()=>{songs=null;render(true);});
  const timer=window.setInterval(()=>render(),60_000);
  return ()=>{alive=false;clearInterval(timer);stop();stopSongs();for(const entry of cards.values())entry.editor.dispose();host.replaceChildren();};
}
