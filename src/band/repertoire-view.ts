import {setUnsaved} from "./unsaved";
import {collection,doc,onSnapshot,type Firestore} from 'firebase/firestore';
import {resourceKinds,type Song,type SongResource} from './repertoire';
import {saveSong,removeSong} from './repertoire-store';
import {orderEditor} from './order-editor';
import {songMusic} from './song-details';
import {button,element,field,input,setStatus,editorDisclosure} from './dom';
export function mountRepertoire(db:Firestore,host:HTMLElement) {
  let alive=true,loaded=false,dirty=false,saving=false,id='',revision=0;
  let songs:Song[]=[];
  let structure:string[]=[];
  const heading=element('h2','Repertorio'),status=element('p','Cargando repertorio…');status.role='status';status.setAttribute('aria-live','polite');
  const list=element('div',undefined,'repertoire-list'),details=element('div');
  const form=element('form',undefined,'panel song-editor');
  const controls={title:input('text'),artist:input('text'),status:input('text'),key:input('text'),tempo:input('number'),arrangement:element('textarea'),chords:element('textarea'),notes:element('textarea'),publicMediaUrl:input('url')};
  const block=input('text');block.maxLength=200;
  const blocks=orderEditor(()=>structure,value=>value,markDirty,index=>{
    const value=window.prompt('Nombre del bloque musical',structure[index]);
    if(value===null)return;
    if(!value.trim()||value.trim().length>200){setStatus(status,'Escribe un nombre de bloque de entre 1 y 200 caracteres.','error');return;}
    structure[index]=value.trim();markDirty();
  });
  controls.title.required=true;controls.tempo.min='1';controls.tempo.step='any';
  const publicCheck=input('checkbox');const publicLabel=field('Seleccionar para el repertorio público',publicCheck);publicLabel.classList.add('check-field');
  const resources=element('div');
  const disclosure=editorDisclosure('Editar canción',form);
  const newSong=button('Nueva canción',()=>{select();disclosure.open=true;});
  const save=element('button','Guardar canción','button');save.type='submit';
  const reload=button('Recargar versión guardada',()=>select(songs.find(song=>song.id===id)));
  form.append(element('h3','Canción y material de trabajo'));
  for(const [key,label] of [['title','Título'],['artist','Artista original'],['status','Estado'],['key','Tonalidad'],['tempo','Tempo (BPM)'],['arrangement','Estructura / arreglo'],['chords','Acordes'],['notes','Notas de la banda']] as const)form.append(field(label,controls[key]));
  form.append(element('h4','Estructura por bloques'),blocks.list,field('Nuevo bloque (intro, estrofa, estribillo…)',block),button('Añadir bloque',()=>{if(!block.value.trim())return;structure.push(block.value.trim());block.value='';blocks.render();markDirty();}));
  form.append(publicLabel,field('Enlace de media pública (selección explícita)',controls.publicMediaUrl),element('p','Este enlace se publica si seleccionas la canción. El resto de recursos y notas siguen siendo privados.'),element('h4','Recursos privados'),resources,button('Añadir recurso',()=>{addResource();markDirty();}),save,reload);
  host.append(heading,status,newSong,list,details,disclosure);setDisabled(true);
  function setDisabled(value:boolean){for(const control of host.querySelectorAll<HTMLInputElement|HTMLTextAreaElement|HTMLSelectElement|HTMLButtonElement>('input,textarea,select,button'))control.disabled=value||control.dataset.unavailable==='true';}
  function markDirty(){dirty=true;setUnsaved(form,true);setStatus(status,'Cambios de canción sin guardar.','warning');}
  form.addEventListener('input',markDirty);
  function addResource(resource:SongResource={kind:'Partitura',label:'',url:''}) {
    const row=element('div',undefined,'resource-row');const kind=element('select');kind.dataset.resourceKind='';
    for(const value of resourceKinds){const option=element('option',value);option.value=value;kind.append(option);}kind.value=resource.kind;
    const label=input('text',resource.label),url=input('url',resource.url);url.required=true;label.dataset.resourceLabel='';url.dataset.resourceUrl='';
    row.append(field('Tipo de recurso',kind),field('Nombre del recurso',label),field('Enlace privado',url),button('Quitar recurso',()=>{row.remove();markDirty();},'button destructive compact'));resources.append(row);
  }
  function select(song?:Song) {
    if(saving)return;
    if(dirty&&!window.confirm('¿Descartar los cambios de canción sin guardar?'))return;
    id=song?.id??doc(collection(db,'songs')).id;revision=song?.revision??0;dirty=false;setUnsaved(form,false);
    for(const key of Object.keys(controls) as (keyof typeof controls)[])controls[key].value=song?.[key]??'';
    structure=[...(song?.structure??[])];block.value='';blocks.render();
    publicCheck.checked=song?.public===true;resources.replaceChildren();for(const resource of song?.resources??[])addResource(resource);
    renderDetails(song);setStatus(status,song?'Canción cargada.':'Nueva canción. Guarda para compartirla.');
  }
  function renderDetails(song?:Song) {
    details.replaceChildren();if(!song)return;
    const card=element('article',undefined,'panel song-details');card.dataset.songDetails=song.id;
    card.append(element('h3',song.title),element('p',song.artist||'Artista sin especificar'),element('p',`${song.status||'Estado sin especificar'} · ${song.key||'Tonalidad sin especificar'} · ${song.tempo?`${song.tempo} BPM`:'Tempo sin especificar'}`),songMusic(song),element('p',song.public?'Seleccionada para mostrar públicamente':'Canción privada'));
    card.append(button('Eliminar canción',()=>{if(saving||!window.confirm(`¿Eliminar «${song.title}» del repertorio? Se conservará en los ensayos y setlists que ya la usan.`))return;void(async()=>{
      try{saving=true;setDisabled(true);await removeSong(db,song.id,song.revision);dirty=false;setUnsaved(form,false);saving=false;select();details.replaceChildren();setStatus(status,'Canción eliminada del repertorio.','positive');}
      catch{setStatus(status,'No se ha eliminado la canción. Recarga la versión guardada antes de reintentar.','error');}
      finally{saving=false;setDisabled(!loaded);}
    })();},'button destructive compact'));
    details.append(card);
  }
  form.addEventListener('submit',event=>{event.preventDefault();if(saving||!loaded)return;void(async()=>{
    try {
      saving=true;setUnsaved(form,true);setDisabled(true);setStatus(status,'Guardando canción…','neutral');
      const draft={...Object.fromEntries(Object.entries(controls).map(([key,control])=>[key,control.value])),structure:[...structure],public:publicCheck.checked,resources:Array.from(resources.children).map(row=>({kind:row.querySelector<HTMLSelectElement>('[data-resource-kind]')!.value,label:row.querySelector<HTMLInputElement>('[data-resource-label]')!.value,url:row.querySelector<HTMLInputElement>('[data-resource-url]')!.value}))} as Omit<Song,'id'|'revision'>;
      await saveSong(db,id,revision,draft);
      if(alive){revision++;dirty=false;setUnsaved(form,false);renderDetails({...draft,id,revision});setStatus(status,'Canción guardada y compartida.','positive');}
    }catch(error){if(alive)setStatus(status,error instanceof Error&&error.message==='shared-conflict'?'Otra persona ha cambiado esta canción. Tu borrador sigue aquí; recarga la versión guardada antes de volver a editar.':'No se ha guardado la canción. Revisa los datos y los enlaces.','error');}
    finally {saving=false;if(alive)setDisabled(!loaded);}
  })();});
  const stop=onSnapshot(collection(db,'songs'),{includeMetadataChanges:true},snapshot=>{
    if(!alive||snapshot.metadata.fromCache||snapshot.metadata.hasPendingWrites)return;
    songs=snapshot.docs.map(record=>({...record.data(),id:record.id} as Song)).filter(song=>!song.deleted).sort((a,b)=>a.title.localeCompare(b.title));
    list.replaceChildren();if(!songs.length)list.append(element('p','Todavía no hay canciones. Añade el repertorio real de Pintatónica.'));
    for(const song of songs)list.append(button(`${song.title}${song.artist?` · ${song.artist}`:''}`,()=>select(song)));
    if(!loaded){loaded=true;setDisabled(false);select();}
    else if(id&&!dirty&&!saving){const current=songs.find(song=>song.id===id);if(current&&current.revision!==revision)select(current);else if(!current&&revision>0)select();}
  },()=>{if(alive){loaded=false;setStatus(status,'No se ha podido cargar el repertorio. Vuelve a entrar para reintentar.','error');setDisabled(true);}});
  return ()=>{alive=false;stop();host.replaceChildren();};
}
