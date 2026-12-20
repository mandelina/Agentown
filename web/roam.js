// Simulation coordinates are in the room's XZ plane. Keep all motion separate
// from session data so a directory refresh cannot restart a walk.
const loungeActions = ["쿠키 냠냠","공놀이 중","그림책 읽는 중","공 주고받기","공 주고받기","콩콩 춤추는 중","꾸벅꾸벅","산책 중","친구랑 인사 중","앞장서는 중","졸졸 따라가요"];
const leading = 9, following = 10;
const walking = action => action===7 || action===leading || action===following;
const guestKey = s => s.Workspace + "/" + s.ID;
function loungeColumns(count) {
  return Math.min(count,Math.max(3,Math.ceil(Math.sqrt(count*1.65))));
}
function loungeLife(guests, previous) {
  const count = guests.length, cols = loungeColumns(count), rows = Math.ceil(count/(cols || 1));
  const scale = Math.min(1.06,4.1/(cols||1),2.05/(rows||1));
  const spacing = 2.72*scale;
  const greetingRange = 4.15*scale;
  const dist = (p,q) => Math.hypot(p.x-q.x,p.z-q.z);
  const friends = new Map();
  let paused;
  const randomSpot = () => ({x:Math.random()*15-7.5,z:Math.random()*8.1-5.1});
  const stations = [
    {x:0,z:2.9,action:0}, {x:-5.1,z:2.75,action:0}, {x:4.8,z:2.8,action:0},
    {x:-7.45,z:-3.6,action:2}, {x:-7.4,z:1.7,action:6}, {x:0,z:-4.9,action:6},
    {x:6.7,z:-4.9,action:5}, {x:0,z:-0.6,action:5}, {x:5.6,z:-0.6,action:1}
  ];
  function grid(i) {
    const row = Math.floor(i/cols), size = Math.min(cols,count-row*cols);
    return {x:(i%cols-(size-1)/2)*Math.min(5.5,16/cols),
      z:-1.1+(row-(rows-1)/2)*Math.min(5.5,8.6/rows)};
  }
  // Preserve the other guests when mail arrives or leaves. If the new
  // scale no longer fits, use the evenly spaced layout as a fallback.
  const seats = new Map();
  for (const s of guests) {
    const old = previous?.friends.get(guestKey(s));
    if (old) seats.set(guestKey(s),{x:old.x,z:old.z});
  }
  const free = p => [...seats.values()].every(q=>dist(p,q)>=spacing);
  if (seats.size) {
    for (const [key,p] of seats) {
      if ([...seats].some(([k,q])=>k!==key && dist(p,q)<spacing)) { seats.clear(); break; }
    }
  }
  if (seats.size) for (const s of guests) {
    if (seats.has(guestKey(s))) continue;
    const spot = [...stations,...Array.from({length:50},randomSpot)].find(free);
    if (!spot) { seats.clear(); break; }
    seats.set(guestKey(s),spot);
  }
  guests.forEach((s,i) => {
    const key = guestKey(s), old = previous?.friends.get(key);
    const pos = seats.get(key) || grid(i);
    const action = old && [0,1,2,5,6].includes(old.action) ? old.action : i%3;
    friends.set(key,{x:pos.x,z:pos.z,action,goal:null,
      wait:i===0 ? 1.2 : 2.4+Math.random()*3, speed:(2.05+Math.random()*0.95)*Math.sqrt(scale),
      yaw:0,step:0,walkBlend:0,cooldown:0});
  });
  // A planned path reserves a capsule, including its endpoints. This also
  // prevents two characters cutting through each other between frames.
  function distanceToLine(p,a,b) {
    const dx=b.x-a.x, dz=b.z-a.z;
    const f=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1)));
    return Math.hypot(p.x-a.x-f*dx,p.z-a.z-f*dz);
  }
  function side(a,b,p) { return (p.x-a.x)*(b.z-a.z)-(p.z-a.z)*(b.x-a.x); }
  function clearPath(a,b,companion) {
    for (const c of friends.values()) {
      if (a===c || c===companion) continue;
      if (distanceToLine(c,a,b)<spacing) return false;
      if (!c.goal) continue;
      const d=c.goal;
      if (distanceToLine(d,a,b)<spacing || distanceToLine(a,c,d)<spacing ||
          distanceToLine(b,c,d)<spacing || (side(a,b,c)*side(a,b,d)<0 && side(c,d,a)*side(c,d,b)<0)) return false;
    }
    return true;
  }
  function choose(a) {
    if (a.cooldown<=0) {
      for (const b of friends.values()) {
        if (a===b || b===paused || b.partner || b.cooldown>0 || b.goal || Math.random()>0.32) continue;
        if (invite(a,b)) return;
      }
    }
    for (let i=0;i<28;i++) {
      const spot=i<4 ? stations[Math.floor(Math.random()*stations.length)] : randomSpot();
      const length=dist(a,spot);
      if (length<Math.min(2.9,spacing)*0.8 || length>10 || !clearPath(a,spot)) continue;
      a.goal=spot;
      a.action=7;
      return;
    }
    a.wait=0.9+Math.random();
  }
  function invite(a,b) {
    for (const dir of [Math.sign(a.x-b.x)||1,Math.sign(b.x-a.x)||-1]) {
      const spot={x:b.x+dir*4*scale,z:b.z};
      if (Math.abs(spot.x)>7.55 || dist(a,spot)<0.3 || !clearPath(a,spot)) continue;
      a.action=7;
      a.goal=spot;
      b.wait=dist(a,spot)/a.speed+2;
      return true;
    }
    return false;
  }
  function greet(a,b) {
    a.goal=b.goal=null;
    a.walkBlend=b.walkBlend=0;
    a.partner=b; b.partner=a;
    a.action=b.action=8;
    a.wait=b.wait=2.6;
    a.cooldown=b.cooldown=10;
  }
  function meetWalkers(walkers) {
    for (let i=0;i<walkers.length;i++) {
      const a=walkers[i];
      if (a.partner) continue;
      for (let j=0;j<i;j++) {
        const b=walkers[j];
        if (b.partner) continue;
        // Compare actual steps, including the slowdown near a destination.
        const gap=dist(a,b);
        if (gap>greetingRange || gap>=Math.hypot(a.prevX-b.prevX,a.prevZ-b.prevZ)-1e-6) continue;
        greet(a,b);
        break;
      }
    }
  }
  function afterCatch(a,b) {
    const gap=dist(a,b);
    if (gap<=greetingRange) return greet(a,b);
    // Only two guests are here, so both can approach along the ball's path.
    const fraction=(gap-3.45*scale)/(2*gap);
    const dx=(b.x-a.x)*fraction, dz=(b.z-a.z)*fraction;
    a.partner=b.partner=null;
    a.cooldown=b.cooldown=0;
    a.action=b.action=7;
    a.goal={x:a.x+dx,z:a.z+dz};
    b.goal={x:b.x-dx,z:b.z-dz};
  }
  function lead(a,b) {
    // Extend the line between the two friends. Both reserve their own
    // segment, and the follower starts a beat later at the leader's pace.
    const gap=dist(a,b), dx=(a.x-b.x)/gap, dz=(a.z-b.z)/gap;
    for (const strides of [6.4,4.5,3.25]) {
      const length=strides*scale;
      const end={x:a.x+dx*length,z:a.z+dz*length};
      if (Math.abs(end.x)>7.55 || end.z>3 || end.z< -5.1 || !clearPath(b,end,a)) continue;
      a.action=leading; b.action=following;
      a.goal=end;
      b.goal={x:b.x+dx*length,z:b.z+dz*length};
      a.yaw=b.yaw=Math.atan2(dx,dz);
      a.step=b.step=0;
      a.wait=0; b.wait=0.22;
      return true;
    }
    return false;
  }
  function arrive(a) {
    a.x=a.goal.x; a.z=a.goal.z;
    a.walkBlend=0;
    a.action=a.goal.action ?? [0,1,2,5,6][Math.floor(Math.random()*5)];
    a.goal=null;
    a.wait=3.4+Math.random()*4;
    if (a.cooldown>0) return;
    for (const b of friends.values()) {
      if (a===b || b===paused || b.goal || b.cooldown>0 || b.partner || dist(a,b)>4.8*scale) continue;
      if (Math.abs(a.z-b.z)<0.8*scale && count<=8 && (count===2 || Math.random()<0.4)) {
        const left=a.x<b.x?a:b, right=left===a?b:a;
        left.action=3; right.action=4;
        left.partner=right; right.partner=left;
        left.wait=right.wait=4.5;
        left.cooldown=right.cooldown=10;
      } else greet(a,b);
      break;
    }
  }
  if (count===2) {
    const [a,b]=[...friends.values()].sort((a,b)=>a.x-b.x);
    if (Math.abs(a.z-b.z)<0.8*scale && dist(a,b)<5.8*scale) {
      a.partner=b; b.partner=a;
      a.action=3; b.action=4;
      a.wait=b.wait=3.2;
      a.cooldown=b.cooldown=9;
    } else if (!invite(a,b)) invite(b,a);
  }
  function move(a,dt,speed) {
    const len=dist(a,a.goal);
    if (!len) return true;
    const step=Math.min(len,dt*speed*Math.min(1,0.36+len));
    const dx=(a.goal.x-a.x)/len, dz=(a.goal.z-a.z)/len;
    a.yaw=Math.atan2(dx,dz);
    // Ease into the first step and settle the feet before starting a pastime.
    a.walkBlend=Math.min(1,(a.walkBlend||0)+dt*6,(len-step)/(0.24*speed));
    a.step+=step*3.4/scale;
    if (step>=len) {
      a.x=a.goal.x; a.z=a.goal.z;
      return true;
    }
    a.x+=dx*step; a.z+=dz*step;
    return false;
  }
  function advance(dt,hold,selection) {
    const held=friends.get(hold), walkers=[];
    paused=friends.get(selection);
    // End a shared activity so the other guest can keep playing independently.
    if (paused?.partner) {
      for (const friend of [paused,paused.partner]) {
        friend.partner=friend.goal=null;
        friend.action=5;
        friend.wait=1;
      }
    }
    for (const [key,a] of friends) {
      if (a===paused || key===hold || a.partner && held===a.partner) continue;
      a.cooldown-=dt;
      if (a.action===following) continue;
      if (a.action===leading) {
        const b=a.partner;
        const done=move(a,dt,a.speed);
        b.wait-=dt;
        if (b.wait<=0 && move(b,dt,a.speed) && done) {
          a.partner=b.partner=null;
          a.cooldown=b.cooldown=6;
          arrive(a); arrive(b);
        }
        continue;
      }
      if (!a.goal) {
        a.wait-=dt;
        if (a.wait>0) continue;
        if (a.partner) {
          const b=a.partner;
          if (count===2 && a.action!==8) {
            afterCatch(a,b);
            continue;
          }
          if (a.action===8 && (lead(a,b) || lead(b,a))) continue;
          a.partner=b.partner=null;
          b.wait=1.1; b.action=5;
        }
        a.action=5;
        choose(a);
      }
      if (!a.goal) continue;
      a.prevX=a.x; a.prevZ=a.z;
      if (move(a,dt,a.speed)) arrive(a);
      else if (a.cooldown<=0) walkers.push(a);
    }
    meetWalkers(walkers);
  }
  return {friends,scale,advance};
}
