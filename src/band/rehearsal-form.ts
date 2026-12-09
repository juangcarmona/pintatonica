import {collection,doc,onSnapshot,setDoc,type Firestore} from 'firebase/firestore';
import {attendance,upcoming} from './rehearsals';
import {minutes,madridDate,validDate} from './availability';
import {element,field,input,setStatus,editorDisclosure} from './dom';
import {setUnsaved} from './unsaved';

export function mountRehearsalForm(db:Firestore,uid:string,host:HTMLElement){
  let ready=false,saving=false,alive=true;
  const form=element('form',undefined,'panel rehearsal-form'),date=input('date',madridDate()),start=input('time','18:00'),end=input('time','20:00'),people=element('fieldset'),agreed=input('checkbox'),status=element('p');
  for(const control of [date,start,end])control.required=true;
  agreed.required=true;status.role='status';status.setAttribute('aria-live','polite');
  const save=element('button','Crear ensayo','button compact');save.type='submit';
  const agreement=field('La banda ha acordado este horario y esta asistencia.',agreed);agreement.classList.add('check-field');
  form.append(field('Fecha del ensayo',date),field('Inicio del ensayo',start),field('Fin del ensayo',end),people,agreement,save,status);
  host.append(editorDisclosure('Nuevo ensayo',form));
  function disable(){for(const control of form.querySelectorAll<HTMLInputElement|HTMLButtonElement>('input,button'))control.disabled=!ready||saving;}
  form.addEventListener('input',()=>setUnsaved(form,true));
  let members:{uid:string;name:string}[]=[];
  const stop=onSnapshot(collection(db,'members'),{includeMetadataChanges:true},snapshot=>{
    if(!alive||snapshot.metadata.fromCache||snapshot.metadata.hasPendingWrites)return;
    const selected=new Set(Array.from(people.querySelectorAll<HTMLInputElement>('input:checked')).map(control=>control.value));
    members=snapshot.docs.filter(row=>row.data().active===true).map(row=>({uid:row.id,name:row.data().name}));
    people.replaceChildren(element('legend','Miembros esperados'));
    for(const member of members){const check=input('checkbox');check.value=member.uid;check.checked=ready?selected.has(member.uid):true;const label=field(member.name,check);label.classList.add('check-field');people.append(label);}
    ready=true;disable();
  },()=>{ready=false;disable();setStatus(status,'No se han podido cargar los miembros. Vuelve a entrar para reintentar.','error');});
  form.addEventListener('submit',event=>{event.preventDefault();if(!ready||saving)return;void(async()=>{
    try{
      if(!validDate(date.value)||minutes(start.value)>=minutes(end.value)||!upcoming([{date:date.value,start:start.value,end:end.value}]).length||!agreed.checked)throw Error('Revisa la fecha, las horas y el acuerdo de la banda.');
      const required=members.map(member=>member.uid),decision=attendance(required,Array.from(people.querySelectorAll<HTMLInputElement>('input:checked')).map(control=>control.value));
      saving=true;disable();
      await setDoc(doc(collection(db,'rehearsals')),{date:date.value,start:start.value,end:end.value,required,available:[],expected:decision.expected,kind:decision.kind,names:Object.fromEntries(members.map(member=>[member.uid,member.name])),confirmedBy:uid});
      if(alive){setUnsaved(form,false);agreed.checked=false;setStatus(status,'Ensayo creado. Ya puedes preparar las canciones y reservar la sala.','positive');}
    }catch(error){if(alive)setStatus(status,error instanceof Error&&error.message.startsWith('Revisa')?error.message:'No se ha creado el ensayo. Revisa la asistencia y vuelve a intentarlo.','error');}
    finally{saving=false;if(alive)disable();}
  })();});
  disable();return ()=>{alive=false;stop();host.replaceChildren();};
}
