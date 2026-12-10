import {doc,runTransaction,type Firestore} from 'firebase/firestore';
import {changeOccupancy,emptyOccupancy,validateReservation,type ReservationDraft,type Reservation,type RoomDay} from './room.ts';

export async function saveReservation(db:Firestore,id:string,revision:number,draft:ReservationDraft,cancelled=false) {
  const next={...validateReservation(draft),cancelled,revision:revision+1};
  await runTransaction(db,async tx=>{
    const ref=doc(db,'roomReservations',id),record=await tx.get(ref),old=record.exists()?{...record.data(),id} as Reservation:null;
    if((old?.revision??0)!==revision)throw Error('shared-conflict');
    if(next.rehearsalId&&!cancelled){
      const rehearsal=await tx.get(doc(db,'rehearsals',next.rehearsalId)),data=rehearsal.data();
      if(!data||data.date!==next.date||data.start!==next.start||data.end!==next.end)throw Error('rehearsal-mismatch');
    }
    const dates=[...new Set([...(old&&!old.cancelled?[old.date]:[]),...(!cancelled?[next.date]:[])])];
    const days=await Promise.all(dates.map(date=>tx.get(doc(db,'roomDays',date))));
    for(const [index,date] of dates.entries()){
      const before=days[index].data() as RoomDay|undefined;
      let mask=before?.mask??emptyOccupancy();
      let release={prefix:'',span:'',suffix:''},reserve={prefix:'',span:'',suffix:''};
      if(old&&!old.cancelled&&old.date===date){const proof=changeOccupancy(mask,old.from,old.until,false);release={prefix:proof.prefix,span:proof.span,suffix:proof.suffix};mask=proof.mask;}
      const released=mask;
      if(!cancelled&&next.date===date){const proof=changeOccupancy(mask,next.from,next.until,true);reserve={prefix:proof.prefix,span:proof.span,suffix:proof.suffix};mask=proof.mask;}
      tx.set(doc(db,'roomDays',date),{mask,released,release,reserve,revision:(before?.revision??0)+1,bookingId:id,bookingRevision:next.revision});
    }
    tx.set(ref,next);
  });
}
