import {element} from './dom';
import {safeURL,type Song} from './repertoire';

export function songMusic(song:Song) {
  const content=element('div',undefined,'song-music');
  if(song.structure?.length){
    const blocks=element('ol',undefined,'structure-blocks');blocks.setAttribute('aria-label','Estructura musical');
    for(const block of song.structure)blocks.append(element('li',block));
    content.append(element('h4','Estructura'),blocks);
  }
  if(song.arrangement)content.append(element('p',song.arrangement,'musical-text'));
  if(song.chords)content.append(element('h4','Acordes'),element('p',song.chords,'musical-text'));
  if(song.notes)content.append(element('h4','Notas'),element('p',song.notes,'musical-text'));
  for(const resource of song.resources??[]){
    try{const a=element('a',`${resource.kind}: ${resource.label}`);a.href=safeURL(resource.url);a.target='_blank';a.rel='noopener noreferrer';content.append(a,element('br'));}
    catch{content.append(element('p','Recurso con enlace no válido. Revísalo en el repertorio.'));}
  }
  return content;
}
