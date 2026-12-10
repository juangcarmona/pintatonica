import {setUnsaved} from './unsaved';
import {doc,runTransaction,type Firestore} from 'firebase/firestore';
import {button,element,field,input,setStatus} from './dom';
import {validatePreparation} from './preparation';
import {safeURL,type Song} from './repertoire';
import {songMusic} from './song-details';
import {orderEditor} from './order-editor';
import type {Rehearsal} from './rehearsals';
export function preparationEditor(db:Firestore,id:string) {
  const form=element('form',undefined,'preparation-editor');
  const choices=element('fieldset'),focus=element('textarea'),notes=element('textarea'),recordings=element('div'),status=element('p'),links=element('div');
  status.role='status';status.setAttribute('aria-live','polite');
  const save=element('button','Guardar preparación','button compact');save.type='submit';
  let alive=true,dirty=false,saving=false,revision=-1,current:Rehearsal,songs:Song[]|null=null,ordered:string[]=[];
  const order=orderEditor(()=>ordered,id=>songs?.find(song=>song.id===id)?.title??current.songTitles?.[id]??'Canción no disponible',()=>{markDirty();renderChoices();});
  const reload=button('Recargar preparación guardada',()=>{if(dirty&&!window.confirm('¿Descartar la preparación sin guardar?'))return;dirty=false;setUnsaved(form,false);revision=-1;refresh();});
  form.append(element('h4','Preparación musical'),choices,element('h4','Orden de trabajo'),order.list,field('Foco / notas del ensayo',focus),field('Notas de la sesión',notes),element('h4','Grabaciones del ensayo'),recordings,button('Añadir grabación',()=>{addRecording();markDirty();}),save,reload,status,links);
  function disabled(value:boolean){for(const node of form.querySelectorAll<HTMLInputElement|HTMLTextAreaElement|HTMLButtonElement>('input,textarea,button'))node.disabled=value||node.dataset.unavailable==='true';}
  function markDirty(){dirty=true;setUnsaved(form,true);setStatus(status,'Preparación sin guardar.','warning');}
  function addRecording(recording={label:'',url:''}){
    const row=element('div',undefined,'resource-row'),label=input('text',recording.label),url=input('url',recording.url);url.required=true;label.dataset.recordingLabel='';url.dataset.recordingUrl='';
    row.append(field('Nombre de la grabación',label),field('Enlace de la grabación',url),button('Quitar grabación',()=>{row.remove();markDirty();},'button destructive compact'));recordings.append(row);
  }
  function resources(ids:string[]){links.replaceChildren();for(const id of ids){const song=songs?.find(item=>item.id===id);if(song)links.append(element('h4',song.title),songMusic(song));}}
  function renderChoices(){
    choices.replaceChildren(element('legend','Canciones para este ensayo'));
    if(!songs?.some(song=>!song.deleted))choices.append(element('p','Añade primero canciones al repertorio.'));
    for(const song of songs??[]){
      if(song.deleted&&!ordered.includes(song.id))continue;
      const check=input('checkbox');check.value=song.id;check.checked=ordered.includes(song.id);
      check.addEventListener('change',()=>{if(check.checked)ordered.push(song.id);else ordered=ordered.filter(id=>id!==song.id);order.render();markDirty();});
      const label=field(song.title,check);label.classList.add('check-field');choices.append(label);
    }
  }
  function refresh(){
    disabled(songs===null||saving);if(!current||songs===null)return;
    resources(current.songIds??[]);
    if(dirty||saving)return;
    const version=current.preparationRevision??0;
    if(revision!==version){
      ordered=[...(current.songIds??[])];focus.value=current.focus??'';notes.value=current.notes??'';
      recordings.replaceChildren();for(const recording of current.recordings??[])addRecording(recording);
      revision=version;setStatus(status,'Preparación guardada cargada.','neutral');
    }
    renderChoices();order.render();disabled(false);
  }
  form.addEventListener('input',markDirty);
  form.addEventListener('submit',event=>{event.preventDefault();if(saving||songs===null)return;void(async()=>{
    try {
      const draft=validatePreparation(ordered,focus.value,[...new Set([...songs.map(song=>song.id),...(current.songIds??[])])]);
      const savedRecordings=Array.from(recordings.children).map(row=>({label:row.querySelector<HTMLInputElement>('[data-recording-label]')!.value.trim()||'Grabación del ensayo',url:safeURL(row.querySelector<HTMLInputElement>('[data-recording-url]')!.value)}));
      const songTitles=Object.fromEntries(ordered.map(id=>[id,songs?.find(song=>song.id===id)?.title??current.songTitles?.[id]??'Canción no disponible']));
      saving=true;setUnsaved(form,true);disabled(true);setStatus(status,'Guardando preparación…','neutral');
      await runTransaction(db,async tx=>{
        const ref=doc(db,'rehearsals',id),stored=await tx.get(ref);
        if(!stored.exists())throw Error('missing-rehearsal');
        if((stored.data().preparationRevision??0)!==revision)throw Error('shared-conflict');
        for(const songId of draft.songIds)if(!(current.songIds??[]).includes(songId)&&!(await tx.get(doc(db,'songs',songId))).exists())throw Error('missing-song');
        tx.update(ref,{...draft,songTitles,notes:notes.value,recordings:savedRecordings,preparationRevision:revision+1});
      });
      if(alive){revision++;dirty=false;setUnsaved(form,false);setStatus(status,'Preparación guardada y compartida.','positive');resources(draft.songIds);}
    }catch(error){if(alive)setStatus(status,error instanceof Error&&error.message==='shared-conflict'?'Otra persona ha cambiado la preparación. Tu borrador sigue aquí; recarga antes de editar.':'No se ha guardado la preparación. Tu borrador sigue aquí.','error');}
    finally{saving=false;if(alive)disabled(songs===null);}
  })();});
  disabled(true);
  return {form,update:(item:Rehearsal,items:Song[]|null)=>{current=item;songs=items;refresh();},dispose:()=>{alive=false;form.remove();}};
}
