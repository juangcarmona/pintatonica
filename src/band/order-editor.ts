import {button,element} from './dom';

export function orderEditor<T>(items:()=>T[],label:(item:T)=>string,changed:()=>void,edit?:(index:number)=>void) {
  const list=element('ol',undefined,'order-editor');
  function render(){
    list.replaceChildren();
    items().forEach((item,index)=>{
      const name=label(item),row=element('li'),actions=element('div',undefined,'action-group');
      function move(delta:number){const values=items();[values[index+delta],values[index]]=[values[index],values[index+delta]];render();changed();list.children[index+delta]?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();}
      const up=button(`Subir ${name} (${index+1})`,()=>move(-1));
      const down=button(`Bajar ${name} (${index+1})`,()=>move(1));
      up.disabled=index===0;down.disabled=index===items().length-1;
      up.dataset.unavailable=String(up.disabled);down.dataset.unavailable=String(down.disabled);
      actions.append(up,down,button(`Quitar ${name} (${index+1})`,()=>{items().splice(index,1);render();changed();},'button destructive compact'));
      if(edit)actions.append(button(`Editar ${name} (${index+1})`,()=>{edit(index);render();}));
      row.append(element('span',name),actions);list.append(row);
    });
  }
  return {list,render};
}
