import test from 'node:test';
import assert from 'node:assert/strict';
import {execute} from '../server/core.js';
import {operate} from '../server/storage.js';

function hospital() {
  let state;
  return (action,body={},now=1000) => {
    const {result,next} = execute(action,body,state,now);
    state=next;
    return result;
  };
}
const trip={start:'Pharmacy',destination:'Pediatrics'};
const order={department:'Emergency', equipment_id:1, priority:'Critical', quantity:14};
test('Cross-floor trips and the blocked elevator',()=>{
  const api=hospital();
  assert.equal(api('departments').length,12);
  assert.equal(api('edges').length,15);
  assert.deepEqual(api('route',trip).path,['Pharmacy','Laboratory','Reception','Elevator','Cardiology','Pediatrics']);
  const change={source:'Cardiology',target:'Elevator',blocked:true};
  api('corridor',change);
  const route=api('route',trip);
  assert.equal(route.found,false);
  assert.equal(route.distance,null);
  assert.deepEqual(route.path,[]);
  assert.equal(api('dashboard').navigation_requests,1);
  const {bfs,dfs,adjacency}=api('dsa');
  assert.equal(bfs.length,8);
  assert.equal(dfs.length,8);
  assert.equal(adjacency.Elevator.find(e=>e.to==='Cardiology').blocked,true);
  api('corridor',{...change,blocked:false});
  assert.equal(api('route',trip).found,true);
  assert.equal(api('route',{start:'ICU',destination:'ICU'}).distance,0);
  assert.equal(api('route',{start:'Main Entrance',destination:'Cardiology'}).estimated_minutes,1.2);
});
test('Priority, partial fulfillment, stock skipping and recent events',()=>{
  const api=hospital();
  assert.match(api('allocate-next').message,/no pending/);
  api('create',{...order,quantity:1,priority:'Low',equipment_id:4});
  api('create',order);
  api('create',{...order,quantity:2,equipment_id:2});
  const result=api('allocate-next');
  assert.equal(result.request_id,2);
  assert.equal(result.allocated,12);
  assert.equal(result.status,'Partially fulfilled');
  assert.equal(api('requests')[1].quantity,2);
  assert.equal(api('allocate-next').request_id,3);
  assert.equal(api('allocate-next').request_id,1);
  assert.match(api('allocate-next').message,/currently available/);
  const d=api('dashboard');
  assert.equal(d.available_equipment,48);
  assert.equal(d.pending_requests,1);
  assert.equal(d.completed_allocations,2);
  assert.equal(d.events.length,6);
  assert.equal(d.events[0].message,'Allocated 1 ECG Machine to Emergency');
});
test('Invalid data never updates the state',()=>{
  const api=hospital();
  for(const change of [{priority:'Urgent'},{department:'Not a room'},{equipment_id:0},{equipment_id:9},
    {quantity:1.5},{quantity:0},{quantity:4294967297},{department:'ICU\0bad'}]) {
    assert.throws(()=>api('create',{...order,...change}));
  }
  assert.throws(()=>api('route',{start:'nowhere',destination:'ICU'}));
  assert.throws(()=>api('corridor',{source:'ICU',target:'Reception',blocked:true}));
  assert.equal(api('requests').length,0);
  assert.equal(api('dashboard').events.length,1);
});
test('Two simultaneous allocations cannot consume the same inventory',async()=>{
  let state=null;
  const store={read:async()=>state,commit:async(old,next)=>{
    if(state!==old)return false;
    state=next;
    return true;
  }};
  await operate(store,'create',order);
  const both=await Promise.all([operate(store,'allocate-next'),operate(store,'allocate-next')]);
  assert.equal(both.reduce((sum,r)=>sum+(r.allocated||0),0),12);
  assert.equal((await operate(store,'equipment'))[0].available,0);
});
