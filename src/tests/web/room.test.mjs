import assert from 'node:assert/strict';
import {test} from 'node:test';
import {validateReservation,changeOccupancy,emptyOccupancy} from '../../band/room.ts';

const booking={date:'2026-12-10',start:'18:00',end:'20:00',title:'Ensayo',responsible:'Pablo',rehearsalId:''};
test('room reservations validate dates, timing and contact without inventing privilege rules',()=>{
  assert.equal(validateReservation(booking).from,1080);
  assert.equal(validateReservation({...booking,id:'untrusted-field'}).id,undefined);
  for(const delta of [{date:'2026-02-30'},{start:'20:00'},{end:'17:00'},{title:' '},{responsible:' '},{start:'25:00'}])assert.throws(()=>validateReservation({...booking,...delta}));
});
test('occupancy proofs preserve other bookings, allow adjacency and release only the selected interval',()=>{
  const first=changeOccupancy(emptyOccupancy(),1080,1200,true);
  assert.equal(first.mask.slice(1080,1200),'1'.repeat(120));
  assert.throws(()=>changeOccupancy(first.mask,1199,1260,true));
  const next=changeOccupancy(first.mask,1200,1260,true);
  const released=changeOccupancy(next.mask,1080,1200,false);
  assert.equal(released.mask.slice(1080,1200),'0'.repeat(120));
  assert.equal(released.mask.slice(1200,1260),'1'.repeat(60));
  assert.throws(()=>changeOccupancy(released.mask,1080,1200,false));
  assert.throws(()=>changeOccupancy('',1080,1200,true));
});
