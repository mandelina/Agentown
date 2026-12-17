const fs = require("node:fs"), vm = require("node:vm"), assert = require("node:assert/strict");
let seed=112358;
const math=Object.create(Math);
math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
const life=vm.runInNewContext(fs.readFileSync("web/roam.js","utf8")+"\nloungeLife",{Math:math});
const guests=Array.from({length:100},(_,i)=>({Workspace:"room"+i%5,ID:"guest"+i}));
const seen=new Set();
let state;
for(const n of [1,2,3,6,9,24,100,12,4,2,1,0]) {
  state=life(guests.slice(0,n),state);
  const actors=[...state.friends.values()];
  assert.equal(actors.length,n);
  const moved=new Set();
  for(let i=0;i<600;i++){
    state.advance(0.1,null);
    for(const [index,a] of actors.entries()){
      assert(Number.isFinite(a.x) && Number.isFinite(a.z));
      assert(Math.abs(a.x)<=8 && a.z>=-5.5 && a.z<=3.3);
      if (a.partner) assert.equal(a.partner.partner,a);
      if ([3,4,8,9,10].includes(a.action)) assert(a.partner);
      if ([9,10].includes(a.action)) assert.equal(a.partner.action,19-a.action);
      if([7,9,10].includes(a.action)) {
        assert(a.walkBlend>=0 && a.walkBlend<=1 && Number.isFinite(a.step));
        moved.add(a);
      } else assert.equal(a.walkBlend ?? 0,0);
      seen.add(a.action);
      for(let j=0;j<index;j++) {
        const b=actors[j];
        assert((a.x-b.x)**2+(a.z-b.z)**2>=(2.72*state.scale)**2-1e-6,"collision "+n);
      }
    }
  }
  if(n>0)assert(moved.size>=n*0.75,"too few walkers "+moved.size+" of "+n);
}
assert.equal(seen.size,11);
const solo=life(guests.slice(0,1));
const [key,walker]=[...solo.friends.entries()][0];
Object.assign(walker,{action:7,goal:{x:walker.x+3,z:walker.z},speed:2});
solo.advance(0.05,null);
assert(walker.walkBlend>0 && walker.walkBlend<1);
const step=walker.step;
solo.advance(0.1,key);
assert.equal(walker.step,step);
for(let i=0;i<16;i++) solo.advance(0.05,null);
assert.equal(walker.walkBlend,1);
for(let i=0;walker.goal && i<100;i++) solo.advance(0.05,null);
assert.equal(walker.walkBlend,0);
assert(Math.abs(walker.step-3*3.4/solo.scale)<1e-6);
function encounter(blocked=false) {
  const room=life(guests.slice(0,blocked?4:2));
  const [a,b,...others]=room.friends.values();
  for(const [i,actor] of [a,b].entries()){
    const dir=i?1:-1;
    Object.assign(actor,{action:7,partner:null,cooldown:0,x:dir*3,z:0,
      goal:{x:dir*1.6,z:0},speed:2+i});
  }
  others.forEach((actor,i)=>Object.assign(actor,{x:i?6:-6,z:0,wait:20,cooldown:20}));
  for(let i=0;i<15 && a.action===7;i++) room.advance(0.05,null);
  assert.deepEqual([a.action,b.action],[8,8]);
  assert(!a.goal && !b.goal);
  const keys=[...room.friends.keys()];
  const remaining=a.wait;
  room.advance(0.1,keys[0]);
  assert.equal(b.wait,remaining);
  for(let i=0;i<60 && a.action===8;i++) room.advance(0.05,null);
  if(blocked) {
    assert(!a.partner && !b.partner);
    return;
  }
  assert.deepEqual([a.action,b.action],[9,10]);
  const start=[a.x,b.x];
  room.advance(0.1,null);
  assert(a.x<start[0] && b.x===start[1],"the leader goes first");
  for(let i=0;i<8;i++) room.advance(0.05,null);
  assert(b.x<start[1] && a.step>b.step && a.x<b.x);
  for(const key of keys) {
    const pose=[a.x,b.x,a.step,b.step];
    room.advance(0.1,key);
    assert.deepEqual([a.x,b.x,a.step,b.step],pose);
  }
  const lastGuest=life([guests[1]],room).friends.get(keys[1]);
  assert(!lastGuest.partner && !lastGuest.goal && lastGuest.x===b.x);
  for(let i=0;i<100 && a.partner;i++){
    room.advance(0.05,null);
    assert(b.x-a.x>=2.72*room.scale);
  }
  assert(!a.partner && !b.partner && !a.goal && !b.goal);
}
encounter();
encounter(true);
console.log("PASS walks, greeting, delayed follow, blocked path, hover, removal, spacing and 0–100 guests");
