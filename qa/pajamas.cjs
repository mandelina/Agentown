// Run the actual simulation with a repeatable clock and no browser or session data.
const fs = require("node:fs"), vm = require("node:vm"), assert = require("node:assert/strict");
const {pajamaLife,pajamaToss,officeLife} = vm.runInNewContext(
  fs.readFileSync("personal.js","utf8")+"\n({pajamaLife,pajamaToss,officeLife})");
const seen = new Set(), pairs = new Set();
for (let seed=1;seed<=12;seed++) {
  let state=seed;
  const life=pajamaLife(()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296));
  const previous=life.friends.map(a=>({...a}));
  const cleaned=[0,0,0,0];
  for(let i=0;i<4800;i++){
    const dt=i%2 ? 0.09 : 0.04;
    life.advance(dt);
    let playing=0;
    for (const a of life.friends) {
      seen.add(a.action);
      const old=previous[a.id];
      if (a.action==="clean" && old.action!=="clean") cleaned[a.id]++;
      if (old.action==="nap" && a.action!=="nap") assert.equal(a.action,"stretch");
      assert(Math.hypot(old.x-a.x,old.z-a.z)<0.4);
      assert(Math.abs(a.z)<=4.1 && Math.abs(a.x)<=7.55);
      for(const b of life.friends) if (b!==a)
        assert(Math.hypot(a.x-b.x,a.z-b.z)>2.85,"body overlap");
      if (a.partner) {
        playing++;
        assert.equal(a.partner.partner,a);
        assert.equal(a.action,a.partner.action);
        assert.equal(a.elapsed,a.partner.elapsed);
        if (a.side===1) pairs.add([a.id,a.partner.id].sort().join());
        if (a.action==="catch") {
          const toss=pajamaToss(a.elapsed);
          assert(toss.x>=0 && toss.x<=1 && toss.height>=0 && toss.height<=1);
        }
      }
      Object.assign(old,a);
    }
    assert(playing===0 || playing===2);
  }
  assert(cleaned.every(n=>n>=6),"everyone returns to work");
  const snapshot=life.friends.map(a=>[a.elapsed,a.action,a.x,a.z]);
  life.advance(0);
  assert.deepEqual(snapshot,life.friends.map(a=>[a.elapsed,a.action,a.x,a.z]));
}
assert.equal(pairs.size,6);
for (const name of ["clean","walk","nap","stretch","snack","butterfly","read","invite","dance","highFive","catch"]) assert(seen.has(name));
console.log("PASS individual breaks, rest, all six pairings across the room, shared timing, spacing, resuming work and pause");

// Let two office neighbours meet, then select just one mid-greeting or dance.
for (const roll of [0.2,0.8]) {
  const crew=[0,3,8].map((x,k)=>({k,x,z:0,a:{position:{x,z:0}},body:{},s:{Status:0},path:[]}));
  const [a,b,c]=crew;
  const office=officeLife(crew,()=>{},{},()=>roll);
  Object.assign(a.day,{mode:"walk",next:"read"});
  a.day.routine.social=1;
  office.advance(0.1,()=>false);
  assert.equal(a.day.mode,roll<0.43 ? "dance" : "greet");
  assert.equal(a.day.partner,b);
  assert.equal(b.day.partner,a);
  const time=a.day.clock;
  for (let i=0;i<30;i++) office.advance(0.1,member=>member===a);
  assert.equal(a.day.clock,time);
  assert.equal(b.day.partner,null);
  assert.equal(b.day.mode,"desk");
  assert(c.day.clock>time);
  office.advance(0.1,()=>false);
  assert.equal(a.day.partner,null);
  office.interrupt(b);
  assert.equal(b.day.mode,"manual");
  assert.equal(a.day.mode,"stretch");
}
console.log("PASS office friends resume independently when a playmate is selected");
