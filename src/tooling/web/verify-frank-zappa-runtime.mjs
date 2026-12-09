import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {memberSession,seedData,visitArea,cancelAreaLeave,origin} from './band-session.mjs';
const output='artifacts/runtime/frank-zappa';await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL??'chromium'}),observations=[];
async function captureReadingView(page,device,name,target){
  const open=await page.locator('[data-editor-disclosure][open]').elementHandles();
  for(const disclosure of open)await disclosure.evaluate(node=>{node.open=false;});
  await page.evaluate(()=>document.activeElement?.blur());
  await page.locator(target).first().evaluate(node=>{
    const header=document.querySelector('.site-header').getBoundingClientRect().height;
    const navigation=document.querySelector('.band-navigation').getBoundingClientRect().height;
    scrollTo(0,node.getBoundingClientRect().top+scrollY-header-navigation-12);
  });
  await page.evaluate(()=>document.fonts.ready);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.screenshot({path:`${output}/${device}-result-${name}.png`});
  await page.evaluate(()=>scrollTo(0,0));
  await page.screenshot({fullPage:true,path:`${output}/${device}-full-${name}.png`});
  for(const disclosure of open){await disclosure.evaluate(node=>{node.open=true;});await disclosure.dispose();}
}
let activePage;
try{
  for(const [width,viewport] of [['mobile',{width:390,height:844}],['tablet',{width:820,height:1180}],['tablet-landscape',{width:1180,height:820}],['desktop',{width:1440,height:1000}]]){
    const {page,context,uid,dates,errors}=await memberSession(browser,`frank-zappa-${width}`,viewport,{area:'repertorio',openEditors:false,contextOptions:{locale:'es-ES',isMobile:width!=='desktop',hasTouch:width!=='desktop',deviceScaleFactor:1}});activePage=page;
    const date=dates.at(-1),song={artist:'Prueba',status:'En trabajo',key:'Am',tempo:'100',arrangement:'Arreglo anterior conservado',notes:'',public:false,publicMediaUrl:'',resources:[],revision:1};
    await seedData('songs/a',{...song,title:'Enjoy the silence'});await seedData('songs/b',{...song,title:'Come together'});
    await page.getByRole('button',{name:'Enjoy the silence · Prueba',exact:true}).click();await page.getByText('Editar canción',{exact:true}).click();
    const songForm=page.locator('.song-editor');
    await songForm.getByLabel('Acordes',{exact:true}).fill('Am | F | C | G\nPuente: Dm | G');
    for(const block of ['Intro (piano)','Estribillo','Puente','Estribillo']){await songForm.getByLabel('Nuevo bloque (intro, estrofa, estribillo…)',{exact:true}).fill(block);await songForm.getByRole('button',{name:'Añadir bloque',exact:true}).click();}
    page.once('dialog',dialog=>dialog.accept('Puente instrumental'));await songForm.getByRole('button',{name:'Editar Puente (3)',exact:true}).click();
    await songForm.getByRole('button',{name:'Subir Puente instrumental (3)',exact:true}).click();
    await songForm.getByRole('button',{name:'Guardar canción',exact:true}).click();await page.getByText('Canción guardada y compartida.',{exact:true}).waitFor();
    assert.deepEqual(await page.locator('.song-details .structure-blocks li').allTextContents(),['Intro (piano)','Puente instrumental','Estribillo','Estribillo']);
    for(const scheme of ['light','dark']){await page.emulateMedia({colorScheme:scheme});await page.evaluate(()=>scrollTo(0,0));await page.screenshot({fullPage:true,path:`${output}/${width}-${scheme}-song.png`});}
    await captureReadingView(page,width,'song','[data-song-details=a]');
    await page.reload();await page.getByRole('button',{name:'Enjoy the silence · Prueba',exact:true}).click();await page.getByText('Editar canción',{exact:true}).click();assert.match(await songForm.getByLabel('Acordes',{exact:true}).inputValue(),/Puente: Dm/);assert.equal(await songForm.getByLabel('Estructura / arreglo',{exact:true}).inputValue(),'Arreglo anterior conservado');
    await visitArea(page,'Ensayos');
    const create=page.locator('.rehearsal-form');await create.getByLabel('Fecha del ensayo',{exact:true}).fill(date);await create.getByLabel('La banda ha acordado este horario y esta asistencia.',{exact:true}).check();await create.getByRole('button',{name:'Crear ensayo',exact:true}).click();await create.getByText('Ensayo creado. Ya puedes preparar las canciones y reservar la sala.',{exact:true}).waitFor();
    const card=page.locator('[data-rehearsal]').first(),id=await card.getAttribute('data-rehearsal');await card.locator('[data-editor-disclosure] summary').click();
    const prep=card.locator('.preparation-editor');await prep.getByLabel('Enjoy the silence',{exact:true}).check();await prep.getByLabel('Come together',{exact:true}).check();await prep.getByRole('button',{name:'Subir Come together (2)',exact:true}).click();
    await prep.getByLabel('Foco / notas del ensayo',{exact:true}).fill('Trabajar las entradas y el puente');await prep.getByLabel('Notas de la sesión',{exact:true}).fill('Repetir el final despacio');await prep.getByRole('button',{name:'Añadir grabación',exact:true}).click();await prep.getByLabel('Nombre de la grabación',{exact:true}).fill('Toma completa');await prep.getByLabel('Enlace de la grabación',{exact:true}).fill('https://drive.google.com/file/d/synthetic-rehearsal');
    await prep.getByRole('button',{name:'Guardar preparación',exact:true}).click();await prep.getByText('Preparación guardada y compartida.',{exact:true}).waitFor();
    assert.deepEqual(await card.locator('.rehearsal-songs > li > details > summary').allTextContents(),['Come together','Enjoy the silence']);
    await captureReadingView(page,width,'rehearsal','[data-rehearsal]');
    await card.getByRole('link',{name:'Reserva de la sala Frank Zappa',exact:true}).click();await page.waitForURL(/\/band\/sala\//);
    const room=page.locator('.room-editor');await room.getByLabel('Persona responsable',{exact:true}).waitFor();await room.getByLabel('Persona responsable',{exact:true}).fill('Pablo');await room.getByRole('button',{name:'Guardar reserva',exact:true}).click();await page.getByText('Reserva guardada y compartida.',{exact:true}).waitFor();
    await page.reload();await page.locator('[data-reservation]').first().waitFor();
    await page.locator('[data-reservation]').getByRole('button',{name:'Ver / editar reserva',exact:true}).click();assert.equal(await room.getByLabel('Persona responsable',{exact:true}).inputValue(),'Pablo');
    for(const scheme of ['light','dark']){await page.emulateMedia({colorScheme:scheme});await page.evaluate(()=>scrollTo(0,0));await page.screenshot({fullPage:true,path:`${output}/${width}-${scheme}-room.png`});}
    await captureReadingView(page,width,'room','.room-calendar');
    await page.getByRole('button',{name:'Nueva reserva',exact:true}).click();await room.getByLabel('Fecha de la reserva',{exact:true}).fill(date);await room.getByLabel('Inicio de la reserva',{exact:true}).fill('19:00');await room.getByLabel('Fin de la reserva',{exact:true}).fill('21:00');await room.getByLabel('Motivo de la reserva',{exact:true}).fill('Curso');await room.getByLabel('Persona responsable',{exact:true}).fill('Darío');await room.getByRole('button',{name:'Guardar reserva',exact:true}).click();await page.getByText('Ese horario ya está reservado. Tu borrador sigue aquí; elige otro horario.',{exact:true}).waitFor();assert.equal(await room.getByLabel('Persona responsable',{exact:true}).inputValue(),'Darío');
    await cancelAreaLeave(page,'Repertorio');
    await room.getByLabel('Inicio de la reserva',{exact:true}).fill('20:00');await room.getByLabel('Fin de la reserva',{exact:true}).fill('21:00');await room.getByRole('button',{name:'Guardar reserva',exact:true}).click();await page.getByText('Reserva guardada y compartida.',{exact:true}).waitFor();
    await room.getByLabel('Inicio de la reserva',{exact:true}).fill('21:00');await room.getByLabel('Fin de la reserva',{exact:true}).fill('22:00');await room.getByRole('button',{name:'Guardar reserva',exact:true}).click();await page.getByText('Reserva guardada y compartida.',{exact:true}).waitFor();
    page.once('dialog',dialog=>dialog.accept());await room.getByRole('button',{name:'Cancelar reserva',exact:true}).click();await page.getByText('Reserva cancelada. El horario queda libre.',{exact:true}).waitFor();
    await visitArea(page,'Ensayos');const same=page.locator(`[data-rehearsal="${id}"]`);
    const localPrep=same.locator('.preparation-editor');await localPrep.getByLabel('Notas de la sesión',{exact:true}).fill('Borrador conservado ante cierre remoto');
    const closed=await fetch(`http://127.0.0.1:8080/v1/projects/demo-pintatonica/databases/(default)/documents/rehearsals/${id}?updateMask.fieldPaths=completed&updateMask.fieldPaths=preparationRevision`,{method:'PATCH',headers:{'Content-Type':'application/json',Authorization:'Bearer owner'},body:JSON.stringify({fields:{completed:{booleanValue:true},preparationRevision:{integerValue:'2'}}})});assert.equal(closed.ok,true);
    await same.getByText('Este ensayo ha cambiado de estado. Tu preparación sin guardar sigue aquí; recarga antes de editar.',{exact:true}).waitFor();assert.equal(await localPrep.getByLabel('Notas de la sesión',{exact:true}).inputValue(),'Borrador conservado ante cierre remoto');
    await localPrep.getByRole('button',{name:'Guardar preparación',exact:true}).click();await localPrep.getByText('Otra persona ha cambiado la preparación. Tu borrador sigue aquí; recarga antes de editar.',{exact:true}).waitFor();
    page.once('dialog',dialog=>dialog.accept());await localPrep.getByRole('button',{name:'Recargar preparación guardada',exact:true}).click();await page.getByRole('button',{name:'Ensayos realizados',exact:true}).click();await same.waitFor();assert.match(await same.innerText(),/Repetir el final despacio/);assert.equal(await same.getByRole('link',{name:'Grabación: Toma completa',exact:true}).getAttribute('href'),'https://drive.google.com/file/d/synthetic-rehearsal');
    for(const scheme of ['light','dark']){await page.emulateMedia({colorScheme:scheme});await page.evaluate(()=>scrollTo(0,0));await page.screenshot({fullPage:true,path:`${output}/${width}-${scheme}-history.png`});}
    await captureReadingView(page,width,'history','[data-rehearsal]');
    await visitArea(page,'Inicio',{openEditors:false});await page.locator('.home-rehearsal').getByText('Todavía no hay ensayos confirmados próximos.',{exact:true}).waitFor();
    await visitArea(page,'Repertorio');await page.getByRole('button',{name:'Enjoy the silence · Prueba',exact:true}).click();page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Eliminar canción',exact:true}).click();await page.getByText('Canción eliminada del repertorio.',{exact:true}).waitFor();assert.equal(await page.locator('.repertoire-list').getByRole('button',{name:'Enjoy the silence · Prueba',exact:true}).count(),0);
    await visitArea(page,'Ensayos');await page.getByRole('button',{name:'Ensayos realizados',exact:true}).click();assert.match(await same.innerText(),/Enjoy the silence/);
    await same.getByRole('button',{name:'Volver a próximos',exact:true}).click();await same.waitFor({state:'detached'});await page.getByRole('button',{name:'Próximos ensayos',exact:true}).click();await same.waitFor();await same.getByRole('button',{name:'Marcar como realizado',exact:true}).click();await same.waitFor({state:'detached'});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.deepEqual(errors,[]);
    observations.push({viewport:width,dimensions:viewport,touch:width!=='desktop',lightAndDark:true,blockOrderAndRepetition:true,blockRename:true,remoteCompletionPreservesDraft:true,chordsAndLegacyArrangementRetained:true,manualRehearsal:true,orderedPreparation:true,linkedReservationAndReload:true,conflictingBookingPreservesDraft:true,adjacentBooking:true,rescheduleAndCancel:true,unsavedLeaveChoice:true,completedHistoryWithRecording:true,reopenCompleted:true,deletedSongRetainedInHistory:true,noOverflow:true,pageErrors:0});await context.close();
  }
  await writeFile(`${output}/runtime.json`,JSON.stringify({origin,observations},null,2)+'\n');console.log(JSON.stringify(observations));
}catch(error){if(activePage&&!activePage.isClosed()){console.error(await activePage.locator('[data-band-workspace]').innerText());await activePage.screenshot({path:`${output}/failure.png`,fullPage:true});}throw error;}
finally{await browser.close();}
