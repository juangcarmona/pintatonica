import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { after, afterEach, before, describe, it } from 'node:test';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc, writeBatch } from 'firebase/firestore';
import {saveReservation} from '../../band/room-store.ts';
import {changeOccupancy,emptyOccupancy,validateReservation} from '../../band/room.ts';

let env;

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-pintatonica',
    firestore: {
      host: '127.0.0.1',
      port: 8080,
      rules: readFileSync(new URL('../../firebase/firestore.rules', import.meta.url), 'utf8'),
    },
  });
});

afterEach(() => env.clearFirestore());
after(() => env.cleanup());

const seedMembers = () =>
  env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'members/alice'), { name: 'Alice', email: 'a@x.test', active: true, role: 'member' });
    await setDoc(doc(db, 'members/bob'), { name: 'Bob', email: 'b@x.test', active: true, role: 'member' });
    await setDoc(doc(db, 'members/former'), { name: 'Former', email: 'f@x.test', active: false, role: 'member' });
    await setDoc(doc(db, 'rehearsals/r1'), { start: '2026-11-02T18:00' });
  });

describe('firestore rules', () => {
  const booking={date:'2026-12-10',start:'18:00',end:'20:00',title:'Ensayo',responsible:'Pablo',rehearsalId:''};
  const memberDB=id=>env.authenticatedContext(id,{firebase:{sign_in_provider:'google.com'}}).firestore();
  it('room reservations serialize simultaneous overlaps, allow adjacency and reject forged or standalone writes',async()=>{
    await seedMembers();const alice=memberDB('alice'),bob=memberDB('bob');
    const results=await Promise.allSettled([saveReservation(alice,'a',0,booking),saveReservation(bob,'b',0,booking)]);
    assert.equal(results.filter(result=>result.status==='fulfilled').length,1);
    assert.equal(results.filter(result=>result.status==='rejected').length,1);
    await assertSucceeds(saveReservation(alice,'adjacent',0,{...booking,start:'20:00',end:'21:00'}));
    await assertFails(setDoc(doc(alice,'roomReservations/forged'),{...validateReservation(booking),revision:1,cancelled:false}));
    const empty={prefix:'',span:'',suffix:''},proof=changeOccupancy(emptyOccupancy(),1080,1200,true),oldDay=(await getDoc(doc(alice,'roomDays',booking.date))).data();
    const batch=writeBatch(alice);
    batch.set(doc(alice,'roomReservations/forged'),{...validateReservation(booking),revision:1,cancelled:false});
    batch.set(doc(alice,'roomDays',booking.date),{revision:oldDay.revision+1,bookingId:'forged',bookingRevision:1,mask:proof.mask,released:emptyOccupancy(),release:empty,reserve:{prefix:proof.prefix,span:proof.span,suffix:proof.suffix}});
    await assertFails(batch.commit());
    const impossible=writeBatch(alice);
    impossible.set(doc(alice,'roomReservations/impossible'),{...validateReservation(booking),date:'2026-02-31',revision:1,cancelled:false});
    impossible.set(doc(alice,'roomDays/2026-02-31'),{revision:1,bookingId:'impossible',bookingRevision:1,mask:proof.mask,released:emptyOccupancy(),release:empty,reserve:{prefix:proof.prefix,span:proof.span,suffix:proof.suffix}});
    await assertFails(impossible.commit());
    await assertFails(setDoc(doc(alice,'roomDays',booking.date),{...oldDay,revision:oldDay.revision+1}));
    for(const id of [null,'stranger','former']){
      const db=id?memberDB(id):env.unauthenticatedContext().firestore();
      await assertFails(getDocs(collection(db,'roomReservations')));await assertFails(getDoc(doc(db,'roomDays',booking.date)));
      await assertFails(saveReservation(db,'denied',0,{...booking,start:'21:00',end:'22:00'}));
    }
  });
  it('rescheduling is atomic across dates and cancellation frees only its interval',async()=>{
    await seedMembers();const db=memberDB('alice');
    await saveReservation(db,'moving',0,booking);await saveReservation(db,'other',0,{...booking,start:'20:00',end:'21:00'});
    await assert.rejects(saveReservation(db,'moving',1,{...booking,start:'19:00',end:'20:30'}),/room-conflict/);
    assert.equal((await getDoc(doc(db,'roomReservations/moving'))).data().start,'18:00');
    await saveReservation(db,'moving',1,{...booking,start:'18:30',end:'20:00'});
    await saveReservation(db,'moving',2,{...booking,date:'2026-12-11'});
    assert.equal((await getDoc(doc(db,'roomDays',booking.date))).data().mask.slice(1080,1200),'0'.repeat(120));
    assert.equal((await getDoc(doc(db,'roomDays',booking.date))).data().mask.slice(1200,1260),'1'.repeat(60));
    await assert.rejects(saveReservation(db,'moving',2,{...booking,date:'2026-12-12'}),/shared-conflict/);
    await saveReservation(db,'moving',3,{...booking,date:'2026-12-11'},true);
    await saveReservation(db,'reuse',0,{...booking,date:'2026-12-11'});
    await assertFails(deleteDoc(doc(db,'roomDays',booking.date)));
    await assertFails(deleteDoc(doc(db,'roomReservations/other')));
  });
  it('linked reservations match rehearsal timing, are unique, and cannot drift through direct rehearsal edits',async()=>{
    await seedMembers();const db=memberDB('alice');
    const rehearsal={date:booking.date,start:booking.start,end:booking.end};
    await setDoc(doc(db,'rehearsals/linked'),rehearsal);
    await assertSucceeds(saveReservation(db,'rehearsal-linked',0,{...booking,rehearsalId:'linked'}));
    await assert.rejects(saveReservation(db,'wrong-id',0,{...booking,date:'2026-12-11',rehearsalId:'linked'}),/rehearsal-mismatch/);
    await setDoc(doc(db,'rehearsals/second'),{...rehearsal,start:'21:00',end:'22:00'});
    await assertFails(saveReservation(db,'wrong-id',0,{...booking,start:'21:00',end:'22:00',rehearsalId:'second'}));
    await assertFails(setDoc(doc(db,'rehearsals/linked'),{...rehearsal,start:'17:00'}));
    await assertSucceeds(setDoc(doc(db,'rehearsals/linked'),{completed:true},{merge:true}));
    await saveReservation(db,'rehearsal-linked',1,{...booking,rehearsalId:'linked'},true);
    await assertSucceeds(setDoc(doc(db,'rehearsals/linked'),{...rehearsal,start:'17:00'}));
  });
  it('gig publication exposes only the explicit whitelist and never private preparation or setlists',async()=>{
    await seedMembers();const member=env.authenticatedContext('alice',{firebase:{sign_in_provider:'google.com'}}).firestore(),anonymous=env.unauthenticatedContext().firestore();
    const gig={title:'Actuación',date:'2026-11-02',time:'19:00',venue:'Lugar',info:'Info pública',notes:'Privado',public:true};
    const projection={title:gig.title,date:gig.date,time:gig.time,venue:gig.venue,info:gig.info};
    await assertFails(setDoc(doc(member,'gigs/g1'),gig));
    let batch=writeBatch(member);batch.set(doc(member,'gigs/g1'),gig);batch.set(doc(member,'publicGigs/g1'),projection);await assertSucceeds(batch.commit());
    assert.deepEqual((await assertSucceeds(getDoc(doc(anonymous,'publicGigs/g1')))).data(),projection);
    await assertFails(getDoc(doc(anonymous,'gigs/g1')));await assertFails(getDocs(collection(anonymous,'setlists')));
    await assertFails(setDoc(doc(member,'publicGigs/g1'),{...projection,notes:'Privado'}));await assertFails(setDoc(doc(member,'gigs/g1'),{...gig,public:false}));
    for(const uid of ['stranger','former']){const db=env.authenticatedContext(uid,{firebase:{sign_in_provider:'google.com'}}).firestore();await assertFails(getDoc(doc(db,'gigs/g1')));await assertFails(setDoc(doc(db,'gigs/g1'),{...gig,public:false}));}
    batch=writeBatch(member);batch.set(doc(member,'gigs/g1'),{...gig,public:false});batch.delete(doc(member,'publicGigs/g1'));await assertSucceeds(batch.commit());assert.equal((await getDoc(doc(anonymous,'publicGigs/g1'))).exists(),false);
  });
  it('shared rehearsal preparation is editable by active members and denied to all other callers',async()=>{
    await seedMembers();
    for(const id of ['alice','bob']){const db=env.authenticatedContext(id,{firebase:{sign_in_provider:'google.com'}}).firestore();await assertSucceeds(setDoc(doc(db,'rehearsals/r1'),{songIds:['s1'],focus:'Trabajar puente',preparationRevision:1},{merge:true}));}
    for(const id of [null,'stranger','former']){const db=id?env.authenticatedContext(id,{firebase:{sign_in_provider:'google.com'}}).firestore():env.unauthenticatedContext().firestore();await assertFails(setDoc(doc(db,'rehearsals/r1'),{focus:'No permitido'},{merge:true}));}
  });
  it('public song selection is atomic and exposes no private material', async()=>{
    await seedMembers();
    const member=env.authenticatedContext('alice',{firebase:{sign_in_provider:'google.com'}}).firestore();
    const anonymous=env.unauthenticatedContext().firestore();
    const song={title:'Tema',artist:'Artista',public:false,publicMediaUrl:'',notes:'Privado',resources:[{url:'https://drive.google.com/private'}],revision:1};
    await assertSucceeds(setDoc(doc(member,'songs/s1'),song));
    await assertFails(setDoc(doc(member,'publicSongs/s1'),{title:'Tema',artist:'Artista',mediaUrl:''}));
    let batch=writeBatch(member);batch.set(doc(member,'songs/s1'),{...song,public:true});batch.set(doc(member,'publicSongs/s1'),{title:'Tema',artist:'Artista',mediaUrl:''});await assertSucceeds(batch.commit());
    const publicRows=await assertSucceeds(getDocs(collection(anonymous,'publicSongs')));assert.equal(publicRows.size,1);assert.deepEqual(publicRows.docs[0].data(),{title:'Tema',artist:'Artista',mediaUrl:''});
    await assertFails(getDoc(doc(anonymous,'songs/s1')));
    batch=writeBatch(member);batch.set(doc(member,'songs/s1'),{...song,public:true});batch.set(doc(member,'publicSongs/s1'),{title:'Tema',artist:'Artista',mediaUrl:'',notes:'Privado'});await assertFails(batch.commit());
    await assertFails(setDoc(doc(member,'songs/s1'),song));
    await assertFails(deleteDoc(doc(member,'publicSongs/s1')));
    batch=writeBatch(member);batch.set(doc(member,'songs/s1'),song);batch.delete(doc(member,'publicSongs/s1'));await assertSucceeds(batch.commit());
    assert.equal((await getDoc(doc(anonymous,'publicSongs/s1'))).exists(),false);
    assert.equal((await getDoc(doc(member,'songs/s1'))).data().notes,'Privado');
  });
  it('all active members edit shared songs; other identities cannot read or publish them',async()=>{
    await seedMembers();
    const alice=env.authenticatedContext('alice',{firebase:{sign_in_provider:'google.com'}}).firestore();
    const bob=env.authenticatedContext('bob',{firebase:{sign_in_provider:'google.com'}}).firestore();
    const song={title:'Tema',artist:'Artista',public:false,publicMediaUrl:'',revision:1};
    await assertSucceeds(setDoc(doc(alice,'songs/shared'),song));await assertSucceeds(setDoc(doc(bob,'songs/shared'),{...song,title:'Cambio compartido',revision:2}));
    for(const id of ['stranger','former']){
      const db=env.authenticatedContext(id,{firebase:{sign_in_provider:'google.com'}}).firestore();
      await assertFails(getDoc(doc(db,'songs/shared')));await assertFails(setDoc(doc(db,'songs/shared'),song));await assertFails(setDoc(doc(db,'publicSongs/shared'),{title:'Tema',artist:'Artista',mediaUrl:''}));
    }
  });
  it('denies a non-Google identity even when its member record is active', async () => {
    await seedMembers();
    const db = env.authenticatedContext('alice', { firebase: { sign_in_provider: 'password' } }).firestore();
    await assertFails(getDoc(doc(db, 'rehearsals/r1')));
    await assertFails(getDoc(doc(db, 'members/alice')));
    await assertFails(setDoc(doc(db, 'availability/alice'), { weekly: [] }));
  });
  it('denies unauthenticated access to private data', async () => {
    await seedMembers();
    const db = env.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(db, 'rehearsals/r1')));
    await assertFails(getDoc(doc(db, 'members/alice')));
    await assertFails(setDoc(doc(db, 'availability/alice'), { weekly: [] }));
  });

  it('denies an authenticated non-member', async () => {
    await seedMembers();
    const db = env.authenticatedContext('stranger', { firebase: { sign_in_provider: 'google.com' } }).firestore();
    await assertFails(getDoc(doc(db, 'rehearsals/r1')));
    await assertFails(getDoc(doc(db, 'members/alice')));
    await assertFails(setDoc(doc(db, 'availability/stranger'), { weekly: [] }));
    await assertFails(setDoc(doc(db, 'members/stranger'), { active: true }));
    await assertFails(setDoc(doc(db, 'rehearsals/not-allowed'), {date:'2026-11-02',expected:['stranger']}));
  });

  it('denies a deactivated member', async () => {
    await seedMembers();
    const db = env.authenticatedContext('former', { firebase: { sign_in_provider: 'google.com' } }).firestore();
    await assertFails(getDoc(doc(db, 'rehearsals/r1')));
    await assertFails(setDoc(doc(db, 'rehearsals/former-attempt'), {date:'2026-11-02',expected:['former']}));
  });

  it('lets a user read only their own member record to learn their status', async () => {
    await seedMembers();
    const db = env.authenticatedContext('stranger', { firebase: { sign_in_provider: 'google.com' } }).firestore();
    await assertSucceeds(getDoc(doc(db, 'members/stranger')));
  });

  it('lets an active member read private data and the roster', async () => {
    await seedMembers();
    const db = env.authenticatedContext('alice', { firebase: { sign_in_provider: 'google.com' } }).firestore();
    await assertSucceeds(getDoc(doc(db, 'rehearsals/r1')));
    await assertSucceeds(getDoc(doc(db, 'members/bob')));
  });

  it('lets a member write own availability and overrides, with multiple intervals', async () => {
    await seedMembers();
    const db = env.authenticatedContext('alice', { firebase: { sign_in_provider: 'google.com' } }).firestore();
    await assertSucceeds(
      setDoc(doc(db, 'availability/alice'), {
        weekly: [
          { day: 1, start: '18:00', end: '20:00' },
          { day: 1, start: '21:00', end: '22:00' },
        ],
      }),
    );
    await assertSucceeds(setDoc(doc(db, 'availability/alice/overrides/2026-11-02'), { intervals: [] }));
    await assertSucceeds(getDoc(doc(db, 'availability/bob')));
  });

  it("denies a member mutating another member's availability or identity", async () => {
    await seedMembers();
    const db = env.authenticatedContext('alice', { firebase: { sign_in_provider: 'google.com' } }).firestore();
    await assertFails(setDoc(doc(db, 'availability/bob'), { weekly: [] }));
    await assertFails(setDoc(doc(db, 'availability/bob/overrides/2026-11-02'), { intervals: [] }));
    await assertFails(setDoc(doc(db, 'members/bob'), { name: 'Hacked', active: true }));
    await assertFails(deleteDoc(doc(db, 'members/bob')));
  });

  it('lets a member manage rehearsals and setlists; denies unknown collections', async () => {
    await seedMembers();
    const db = env.authenticatedContext('alice', { firebase: { sign_in_provider: 'google.com' } }).firestore();
    await assertSucceeds(setDoc(doc(db, 'setlists/s1'), { songs: [] }));
    await assertSucceeds(setDoc(doc(db, 'rehearsals/r2'), { start: '2026-11-09T18:00' }));
    await assertFails(setDoc(doc(db, 'whatever/x'), { a: 1 }));
  });
});
