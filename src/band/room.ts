import {minutes,validDate} from './availability.ts';

export type ReservationDraft={date:string;start:string;end:string;title:string;responsible:string;rehearsalId:string};
export type Reservation=ReservationDraft&{id:string;from:number;until:number;cancelled:boolean;revision:number};
export type OccupancyProof={prefix:string;span:string;suffix:string};
export type RoomDay={mask:string;revision:number;bookingId:string;bookingRevision:number;released:string;release:OccupancyProof;reserve:OccupancyProof};
export const emptyOccupancy=()=> '0'.repeat(1440);

export function validateReservation(draft:ReservationDraft) {
  const from=minutes(draft.start),until=minutes(draft.end);
  if(!validDate(draft.date)||from>=until)throw Error('Revisa la fecha y las horas de la reserva.');
  const title=draft.title.trim(),responsible=draft.responsible.trim();
  if(!title||!responsible||title.length>200||responsible.length>200)throw Error('Indica el motivo y la persona responsable (máximo 200 caracteres).');
  return {date:draft.date,start:draft.start,end:draft.end,title,responsible,rehearsalId:draft.rehearsalId,from,until};
}

// One binary character per civil minute lets rules verify a complete interval without trusting a client-side overlap check.
export function changeOccupancy(mask:string,from:number,until:number,reserve:boolean) {
  if(!/^[01]{1440}$/.test(mask)||!Number.isInteger(from)||!Number.isInteger(until)||from<0||until>1440||from>=until)throw Error('Ocupación no válida.');
  if(mask.slice(from,until)!==(reserve?'0':'1').repeat(until-from))throw Error('room-conflict');
  const proof={prefix:mask.slice(0,from),span:(reserve?'1':'0').repeat(until-from),suffix:mask.slice(until)};
  return {...proof,mask:proof.prefix+proof.span+proof.suffix};
}
