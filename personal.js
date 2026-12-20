const personalMode=true;
const names = [
  "치이카와",
  "하치와레",
  "우사기",
  "모몽가",
  "랏코",
  "쿠리만쥬",
  "시사",
  "헌책방",
];
const palette = [
  "#ffaebe",
  "#8dcbed",
  "#ffdb64",
  "#c2a3e8",
  "#ffadb1",
  "#c3da86",
  "#ffb35d",
  "#f4a7c8",
];

const characterLabels=["치이카와","가르마","토끼","하늘다람쥐","해달","밤만쥬","시사","헌책방"];
// Face artwork is shared by the roster and the curved 3D heads.
function expression(g, k, big, blink = false) {
  const ink = big ? "#381f1c" : "#493d40";
  function p(d, w = 2.2, col = ink, fill) {
    let a = new Path2D(d);
    if (fill) {
      g.fillStyle = fill;
      g.fill(a);
    }
    g.lineCap = g.lineJoin = "round";
    g.strokeStyle = col;
    g.lineWidth = w;
    g.stroke(a);
  }
  function e(x, y, a, b, f) {
    g.beginPath();
    g.ellipse(x, y, a, b, 0, 0, 7);
    g.fillStyle = f;
    g.fill();
  }
  for (let side of [-1, 1]) {
    g.save();
    g.scale(side, 1);
    const x = k === 3 ? 14 : 13.4,
      y = big ? 1 : 2.1;
    const blush = g.createRadialGradient(24, 8, 1, 24, 8, 9);
    blush.addColorStop(0, "#ffafbd");
    blush.addColorStop(0.7, "#ffc0cb");
    blush.addColorStop(1, "#ffdae000");
    g.save();
    g.translate(24, 8);
    g.scale(1, 0.72);
    g.translate(-24, -8);
    e(24, 8, 9, 9, blush);
    g.restore();
    for (let i = 0; i < (big ? 4 : 3); i++) {
      let u = big ? 19.7 + i * 2.85 : 21.4 + i * 2.8;
      g.save();
      g.scale(side, 1);
      p("M" + (side * u - 0.6) + " 9.4 l1.2 -3.1", 1.36, "#754044");
      g.restore();
    }
    if (blink) p("M8 3 Q13 -1 18 3", 2.25);
    else {
      e(x, y, k === 3 ? 6.3 : 5.18, k === 3 ? 4.36 : 5.32, ink);
      e(x - 0.62, y - 1.71, 2.07, 1.52, "white");
      p("M" + (x - 2.5) + " " + (y + 2.1) + " q2.5 1.85 5 0", 1.14, "#fff4dc");
    }
    if (k === 2) p(big ? "M8 -23Q22 -22 24 -9" : "M8 -14Q19 -13 23 -4", 1.86);
    else if (k === 6)
      p(
        "M10 -9C8 -20 25 -17 19 -9Q15 -5 13 -10Q13 -14 17 -11",
        2.1,
        ink,
        "#ffd5a9",
      );
    else if (k === 0 || k === 7) p("M10 -9q3 -2 6 -1", 1.6);
    else if (k !== 5) p("M10 -10l2.5 -1", 1.4);
    if (k === 3) p("M34 -4l7 -2M35 4l8 .2M34 11l6 3", 1.6);
    g.restore();
  }
  if (!big && [0, 2, 3, 6, 7].includes(k))
    p("M-3 -21C-13 -15 -1 -8 3 -13C6 -18 0 -18 0 -16", 2.5);
  if (k === 4) {
    p("M-21 -22L-15 -17L-8 -21L-13 -14L-10 -9L-16 -12L-22 -8L-19 -15Z",1.3,"#785948","#f0c989");
    p("M-5 -13l1 -3 M0 -13v-4 M5 -13l-1 -3");
    e(0, 9, 3, 2, ink);
    p("M0 10v3M-4 13q4 1 8 0", 1.8);
    return;
  }
  if (k===5) {
    for (const [x,y] of [[-5,-1],[0,-2],[5,-1],[-2.5,2],[2.5,2]]) e(x,y,0.89,0.95,"#774f40");
  }
  if (k === 3) e(0, -2, 5, 4, "#dceefa");
  if (k === 2 || k === 6 || (!big && k === 0)) {
    let h = k === 2 ? 17.3 : 14.5;
    p(
      "M-3 9.8 Q-3 " + h + " 0 " + h + " Q3 " + h + " 3 9.8Z",
      1.7,
      ink,
      "#ffadb3",
    );
  }
  p("M-5 8.3 C-4.7 10.7 -1.5 10.9 0 8.5 C1.5 10.9 4.7 10.7 5 8.3", 2.08);
  e(0, 7.9, 1.36, 1.33, ink);
  if (k !== 2 && k !== 6 && (k !== 0 || big))
    p("M-1.35 13q1.35 .7 2.7 0", 1.35);
}
function wearsBib(k, big) { return !big || k === 1 || k === 2; }
function portrait(g, k, big) {
  g.clearRect(0, 0, 240, 240);
  g.save();
  g.translate(120, 111);
  g.scale(1.83, 1.83);
  const ink = big ? "#402621" : "#51474a",
    fur = [
      "#fff",
      "#fff",
      "#fff0ce",
      "#fff",
      "#fff1d5",
      "#ffe2c6",
      "#fff8e2",
      "#fff1e8",
    ][k];
  function p(d, f = fur, w = 2.35) {
    const a = new Path2D(d);
    g.lineJoin = g.lineCap = "round";
    g.fillStyle = f;
    g.strokeStyle = ink;
    g.lineWidth = w;
    g.fill(a);
    g.stroke(a);
  }
  const dressed = wearsBib(k, big);
  if (!dressed) {
    p(
      "M-33 11Q-41 22 -34 33Q-35 52 -9 59Q-6 69 -3 60L3 60Q8 69 9 59Q34 52 34 33Q42 24 33 12",
    );
  } else {
    p(
      "M-36 19Q-48 17 -46 26Q-46 31 -39 31Q-38 49 -30 51Q-25 64 -18 55Q-2 61 20 55Q28 64 32 51Q39 46 39 31Q49 29 45 21Q43 18 36 19",
      palette[k] + "99",
    );
    p("M-24 26C-21 56 20 56 24 26", "#fff");
    p("M0 43Q-10 36 -4 36Q-1 35 0 38Q5 33 6 38Z", palette[k], 0.3);
  }
  if (k === 7) {
    p(
      "M-41 21Q-55 -9 -34 -26Q-49 -44 -31 -42Q-22 -52 -18 -31L17 -31Q22 -52 31 -42Q49 -44 34 -26Q55 -9 41 21Z",
      "#ffb6c0",
    );
  }
  let top = [
    "Q-34 -45 -21 -30Q0 -36 21 -30Q34 -45 34 -21",
    "L-20 -36L-11 -30Q0 -33 13 -30L27 -34L34 -21",
    big
      ? "Q-30 -27 -16 -29C-30 -67 -8 -69 -4 -32L1 -32C1 -69 26 -67 14 -29Q28 -27 34 -21"
      : "Q-27 -28 -12 -29Q-9 -52 0 -40Q17 -51 10 -30Q27 -28 34 -21",
    "Q-36 -43 -19 -30Q0 -36 20 -30Q36 -43 34 -21",
    "Q0 -47 34 -21",
    "Q-22 -31 -3 -32L0 -36L4 -32Q24 -30 34 -21",
    "Q-42 -30 -28 -32Q-21 -41 -18 -31Q0 -36 18 -31Q21 -40 28 -32Q42 -30 34 -21",
    "Q0 -45 34 -21",
  ][k];
  if (k === 6)
    p(
      "M-39 -17Q-53 -13 -51 -3Q-57 6 -47 17L46 17Q57 6 51 -3Q53 -13 39 -17Z",
      "#f59a68",
    );
  p(
    "M-34 -21" +
      top +
      (!dressed
        ? "C48 -11 52 17 36 27Q32 23 30 32Q29 39 35 35Q34 52 10 59Q4 69 3 60L-3 60Q-6 69 -9 59Q-34 52 -34 35Q-28 38 -30 30Q-32 24 -37 27C-53 14 -44 -13 -34 -21Z"
        : "C50 -7 51 23 32 29Q0 40 -32 29C-51 23 -50 -7 -34 -21Z"),
  );
  if (k === 1)
    p(
      big
        ? "M-34 -21L-20 -37Q-17 -38 -11 -30Q0 -33 13 -30L27 -35L34 -21Q19 -11 0 -23Q-14 -13 -34 -21"
        : "M-34 -21L-20 -36L-11 -30Q0 -33 13 -30L27 -34L34 -21Q15 -18 0 -23Q-16 -17 -34 -21",
      big ? "#78a7c1" : "#a8d8e9",
      big ? 1.8 : 0.35,
    );
  if (k === 5) p("M-26 -26Q0 -39 26 -26Q1 -9 -26 -26", "#a76950", 1.4);
  expression(g, k, big);
  g.restore();
}

const cleanerStory = "파자마파티즈가 방을 돌보다가 쉬기도 하고, 친구와 어울려 놀기도 해요.";
const cleanerHint = "파자마파티즈와 함께하는 쉬는 시간";
// A standing suit including its hood is about 4.5 units tall. The office
// character is about 3 units tall at the same camera distance.
const pajamaScale = 0.68;
const pajamaTeam = [
  {job:"cloth", color:"#ded5fc", x:-6.3, z:-1.71},
  {job:"broom", color:"#d6ef95", x:-2.13, z:0.88},
  {job:"mop", color:"#ff99a5", x:2.13, z:0.95},
  {job:"dust", color:"#fffefd", x:6.3, z:-1.71},
];
// These preferences only affect animation. No work status, message or session
// is ever changed. Each character has its own pace and appetite for company.
function dailyRoutine(id, random) {
  const hobbies=["read","dance","snack","butterfly","nap","stretch"];
  const favorite=hobbies[id%hobbies.length];
  const pace=0.85+random()*0.36;
  let tired=random()*0.55, hungry=random()*0.61, last="";
  const routine={
    pace, favorite, social:0.22+random()*0.64,
    tick(dt,action) {
      tired=Math.max(0,Math.min(1.2,tired+dt*(action==="nap" ? -0.35 : action==="walk" ? 0.045 : 0.019)*pace));
      hungry=Math.max(0,Math.min(1.2,hungry+dt*(action==="snack" ? -0.42 : 0.023)*pace));
      routine.social=Math.min(1,routine.social+dt*(0.033+0.009*(id%4)));
    },
    choose(extra=[]) {
      let best=-Infinity, choice;
      const choices=[...hobbies,...extra];
      for (const name of choices) {
        const impulse=random() + (name===favorite ? 0.31 : 0) +
          (name==="nap" ? tired*tired : name==="snack" ? hungry*hungry : 0) -
          (name===last ? 1.4 : 0);
        if (impulse>best) { best=impulse; choice=name; }
      }
      last=choice;
      return last;
    }
  };
  return routine;
}

// Session actors keep their desk assignments. Animation only borrows the
// room's existing furniture-aware route planner, never its session controls.
function officeLife(members, route, room, random=Math.random) {
  const actors=members.filter(a=>a.body);
  const activities={snack:0,ball:1,read:2,dance:5,nap:6,butterfly:11,stretch:12};
  const distance=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
  const position=a=>a.a.position;
  for (const [i,a] of actors.entries()) {
    a.day={routine:dailyRoutine(a.k,random), clock:random()*5, wait:3+i*1.16+random()*2,
      mode:"desk", action:-1, step:0, walkBlend:0, yaw:0, cooldown:0, partner:null};
    a.props=new Map();
    a.facing=0;
  }
  function settle(a,mode,wait) {
    const d=a.day;
    d.mode=mode;
    d.action=activities[mode] ?? -1;
    d.wait=wait;
    d.walkBlend=0;
    d.partner=null;
    if (a.toy) a.toy.visible=false;
    a.action=undefined;
  }
  function interrupt(a) {
    if (!a.day) return;
    const other=a.day.partner;
    if (other?.day.partner===a) settle(other,"stretch",1.8);
    settle(a,"manual",14);
  }
  function social(a,held) {
    const d=a.day;
    if (d.cooldown>0 || d.routine.social<0.57) return false;
    const b=actors.find(b=>b!==a && !held(b) && !b.day.partner &&
      !b.path.length && b.day.cooldown<=0 && !["manual","nap","walk"].includes(b.day.mode) &&
      distance(position(a),position(b))<4.65);
    if (!b) return false;
    const together=random()<0.43;
    for (const [member,other] of [[a,b],[b,a]]) {
      const m=member.day;
      m.partner=other;
      m.mode=together ? "dance" : "greet";
      m.action=together ? 5 : 8;
      m.wait=together ? 3.5 : 2.6;
      m.clock=0;
      m.cooldown=12;
      m.routine.social=0;
    }
    return true;
  }
  function destination(a,mode,held) {
    if (mode==="desk") return a;
    const d=a.day;
    if (d.routine.social>0.68 && d.cooldown<=0) {
      const neighbour=actors.find(b=>b!==a && !held(b) && !b.day.partner &&
        !b.path.length && !["manual","nap"].includes(b.day.mode));
      if (neighbour) {
        const p=position(neighbour);
        return {x:p.x+(p.x>0?-3.55:3.55),z:p.z};
      }
    }
    if (mode==="read") return {x:-7.8,z:-1+random()*2};
    if (mode==="nap") return {x:-6.5,z:3.7};
    if (mode==="snack" && room.table) return {x:room.tableX+(a.x<0?-3:3),z:5.5};
    if (mode==="butterfly") return {x:7.3,z:random()<0.5?-3.7:4.3};
    return {x:random()*14-7,z:3+random()*3.1};
  }
  function startTrip(a,mode,held) {
    const d=a.day;
    const goal=destination(a,mode,held);
    route(a,goal);
    if (mode!=="desk" && a.path.length<2 && distance(position(a),goal)>1.5)
      route(a,{x:random()*15-7.5,z:random()*9-4});
    d.mode="walk";
    d.next=mode;
    d.action=7;
    d.walkBlend=0;
  }
  function advance(dt,held) {
    const finished=new Set();
    for (const a of actors) {
      const d=a.day;
      if (held(a) || finished.has(a)) continue;
      // Selecting one character should never pin their playmate in place.
      if (d.partner && (held(d.partner) || d.partner.day.partner!==a)) {
        settle(a,"stretch",1.65);
        continue;
      }
      d.routine.tick(dt,d.mode);
      d.clock+=dt;
      d.cooldown-=dt;
      if (a.path.length) {
        const p=position(a), to=a.path[0];
        d.action=7;
        d.yaw=Math.atan2(to.x-p.x,to.z-p.z);
        d.walkBlend=Math.min(1,d.walkBlend+dt*5,a.path.length*0.45);
        d.step+=Math.min(distance(p,to),dt*d.speed)*3.8;
        continue;
      }
      if (d.mode==="walk") {
        if (d.next!=="desk" && social(a,held)) {
          finished.add(d.partner);
          continue;
        }
        const work=d.next==="desk";
        settle(a,d.next,work ? (a.s.Status===0 ? 9 : 5)+random()*6 : 3.3+random()*2.9);
        if (work && distance(position(a),a)>0.52) settle(a,"retry",1.6+random());
        continue;
      }
      if (d.mode==="manual") d.action=-1;
      d.wait-=dt;
      if (d.wait>0) continue;
      if (d.partner) {
        const other=d.partner;
        finished.add(other);
        settle(other,"stretch",1.6+random());
        settle(a,"stretch",1.4);
      } else if (d.mode==="nap") settle(a,"stretch",1.95);
      else {
        const mode=d.mode==="desk" ? d.routine.choose(["ball"]) : "desk";
        startTrip(a,mode,held);
      }
    }
  }
  for (const a of actors) a.day.speed=2.65*a.day.routine.pace;
  return {advance,interrupt};
}

// Independent timers for chores and breaks. Neighbours share one invitation
// and one clock, so neither partner can wander off halfway through a game.
function pajamaLife(random = Math.random) {
  function smooth(x) {
    const u = Math.max(0, Math.min(1, x));
    return u*u*(3-2*u);
  }
  const friends = pajamaTeam.map(({x,z},i) => ({
    id:i, x, z, routine:dailyRoutine(i,random), cooldown:0, action:"clean", elapsed:1, duration:[3.6,7,8,5.5][i],
    partner:null, previous:null, step:0, mix:1, walk:0, turn:0
  }));
  let time=0, inviteAt=2.35, lastGame="";
  const choose = items => items[Math.floor(random()*items.length)];
  const games = {catch:5.7, highFive:3.9, dance:5.3};
  function start(a,action,duration) {
    a.action=action;
    a.elapsed=0;
    a.duration=duration;
  }
  function walk(a,x,z,next,duration) {
    const length=Math.hypot(x-a.x,z-a.z);
    a.fromX=a.x; a.fromZ=a.z;
    a.toX=x; a.toZ=z;
    a.next=next;
    a.distance=length;
    start(a,"walk",duration ?? Math.max(0.85,length/(2.13*a.routine.pace)));
  }
  // Reserve the swept path, not just the destination. A new walk or a pair
  // of friends can then finish even if another character changes its mind.
  const dist=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
  function closest(p,a,b) {
    const x=b.x-a.x,z=b.z-a.z;
    const u=Math.max(0,Math.min(1,((p.x-a.x)*x+(p.z-a.z)*z)/(x*x+z*z || 1)));
    return Math.hypot(p.x-a.x-u*x,p.z-a.z-u*z);
  }
  const side=(a,b,c)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
  function clear(a,b,partner) {
    if (Math.abs(b.x)>7.55 || Math.abs(b.z)>4.1 || Math.abs(0.905*b.z-0.426*b.x)>5.55) return false;
    for (const c of friends) {
      if (c===a || c===partner) continue;
      const d=c.action==="walk" ? {x:c.toX,z:c.toZ} :
        c.action==="invite" ? {x:c.destination,z:c.meetZ} : c;
      if (closest(c,a,b)<2.87 || closest(d,a,b)<2.87 ||
          closest(a,c,d)<2.87 || closest(b,c,d)<2.87 ||
          (side(a,b,c)*side(a,b,d)<0 && side(c,d,a)*side(c,d,b)<0)) return false;
    }
    return true;
  }
  function wander(a,activity) {
    const spots={
      read:[-7,-0.7], nap:[-5.4,2.9], snack:[0,2.8],
      butterfly:[6.75,1.15], dance:[0,0], stretch:[2,-3]
    };
    const spot=spots[activity];
    for (let i=0;i<36;i++) {
      const angle=random()*Math.PI*2, radius=1.7+random()*4.8;
      const b=i<3 && spot ? {x:spot[0]+random()*2-1,z:spot[1]+random()*2-1} :
        {x:a.x+Math.sin(angle)*radius,z:a.z+Math.cos(angle)*radius};
      if (dist(a,b)<1.5 || dist(a,b)>7 || !clear(a,b)) continue;
      // Leave enough floor ahead of a broom or mop.
      if (activity==="clean" && (b.z>2.45 || 0.905*b.z-0.426*b.x>4.35)) continue;
      return walk(a,b.x,b.z,activity);
    }
    start(a,activity,3+random()*2.5);
  }
  function invite() {
    if (friends.some(a=>a.partner)) return;
    const available=friends.filter(a=>a.action==="clean" && a.elapsed>2.2 && a.cooldown<=0);
    available.sort((a,b)=>b.routine.social-a.routine.social);
    for (const host of available) {
      if (host.routine.social<0.59) break;
      const guests=available.filter(b=>b!==host && dist(host,b)<8.8)
        .sort((a,b)=>Number(a.id===host.previous)-Number(b.id===host.previous) || dist(host,a)-dist(host,b));
      for (const guest of guests) {
        const [a,b]=host.x<guest.x ? [host,guest] : [guest,host];
        const game=choose(Object.keys(games).filter(g=>g!==lastGame));
        const half=game==="catch" ? 2.4 : game==="highFive" ? 2.16*pajamaScale : 1.81;
        // Check the distance throughout the synchronized approach, in relative coordinates.
        if (closest({x:0,z:0},{x:b.x-a.x,z:b.z-a.z},{x:2*half,z:0})<2.87) continue;
        for (let i=0;i<10;i++) {
          const x=(a.x+b.x)/2 + random()*2-1, z=(a.z+b.z)/2+random()*3.8-1.9;
          const left={x:x-half,z}, right={x:x+half,z};
          if (!clear(a,left,b) || !clear(b,right,a)) continue;
          const duration=Math.max(1.05,dist(a,left)/2.15,dist(b,right)/2.15);
          a.partner=b; b.partner=a;
          lastGame=game;
          for (const f of [a,b]) {
            f.side=f===a ? 1 : -1;
            f.destination=x-half*f.side;
            f.meetZ=z;
            f.previous=f.partner.id;
            f.game=game;
            f.travel=duration;
            f.routine.social=0;
            f.cooldown=duration+games[game]+5;
            start(f,"invite",0.86);
          }
          return;
        }
      }
    }
  }
  function next(a) {
    if (a.action==="invite") return walk(a,a.destination,a.meetZ,a.game,a.travel);
    if (a.action==="walk") {
      a.x=a.toX; a.z=a.toZ;
      if (a.partner) return start(a,a.next,games[a.next]);
      return start(a,a.next,a.next==="clean" ? 5+random()*5 : 3+random()*2.4);
    }
    if (a.partner) {
      a.partner=null;
      return wander(a,"clean");
    }
    if (a.action==="nap") return start(a,"stretch",1.85);
    wander(a,a.action==="clean" ? a.routine.choose() : "clean");
  }
  function advance(dt) {
    if (dt<=0) return;
    time+=dt;
    if (time>=inviteAt) {
      invite();
      inviteAt=time+0.5;
    }
    for (const a of friends) {
      a.cooldown-=dt;
      a.routine.tick(dt,a.action);
      a.elapsed+=dt;
      if (a.elapsed>=a.duration) next(a);
      const u=a.elapsed/a.duration;
      a.mix=smooth(Math.min(a.elapsed,a.duration-a.elapsed)/0.37);
      a.walk=0;
      if (a.action==="walk") {
        const p=smooth(u);
        const x=a.fromX+(a.toX-a.fromX)*p, z=a.fromZ+(a.toZ-a.fromZ)*p;
        a.step+=Math.hypot(a.x-x,a.z-z)*4.9;
        a.walk=Math.min(1,6*u*(1-u)*a.distance/a.duration*0.58);
        a.x=x; a.z=z;
      }
      const facing=a.partner ? a.side*(a.action==="dance" ? 0.13 : 0.54) : 0;
      if (a.action==="walk") {
        const heading=Math.atan2(a.toX-a.fromX,a.toZ-a.fromZ);
        const delta=Math.atan2(Math.sin(heading-facing),Math.cos(heading-facing));
        a.turn=facing+delta*smooth(Math.min(u,1-u)*3.5);
      } else a.turn+=(facing-a.turn)*(1-Math.exp(-dt*6));
    }
  }
  return {friends,advance};
}

// A toss includes a brief hold on either end, then a parabolic flight.
function pajamaToss(elapsed) {
  const beat=Math.max(0,elapsed-0.39)/1.23;
  const u=Math.max(0,Math.min(1,(beat%1-0.16)/0.84));
  const x=Math.floor(beat)%2 ? 1-u : u;
  return {x, height:4*x*(1-x)};
}

function pajamaFace(g) {
  g.strokeStyle = "#462d31";
  g.lineWidth = 0.058;
  g.lineCap = "round";
  g.fillStyle = "#7c938f";
  g.beginPath();
  g.ellipse(0, -0.216, 0.783, 0.552, 0, 0, Math.PI*2);
  g.fill();
  g.stroke();
  g.lineWidth = 0.049;
  for (const d of [-1,1]) for (const j of [-1,0,1]) {
    const x = d*0.489 + 0.111*j;
    g.beginPath();
    g.moveTo(x+0.017,-0.26);
    g.lineTo(x-0.017,-0.175);
    g.stroke();
  }
  g.fillStyle = "#fff6db";
  for (const y of [0.47,0.666]) {
    g.beginPath();
    g.arc(0,y,0.052,0,Math.PI*2);
    g.fill();
    g.stroke();
  }
}

let flatParty;
function drawPersonalCleaners(t) {
  if (!flatParty) flatParty = {life:pajamaLife(), last:t};
  if (t>flatParty.last) flatParty.life.advance(Math.min(t-flatParty.last,0.23));
  flatParty.last=t;
  for (const a of flatParty.life.friends) {
    const {id:i,x,z,action,mix,elapsed}=a;
    const {job,color}=pajamaTeam[i];
    at(236+x*17,205+z*10,()=>{
      const s = Math.sin(t*2.8+i*1.51), d = job==="broom" ? -1 : 1;
      const dance=action==="dance" || action==="highFive";
      const nap=action==="nap" ? mix : 0;
      const wave=Math.sin(elapsed*5.4);
      const hop=dance ? Math.max(0,wave)*mix : 0;
      oval(0,0,22,4,"#76485740");
      c.scale(17,17.5);
      c.translate(0,-0.31*hop-0.065*a.walk*Math.abs(Math.cos(a.step)));
      c.scale(1,1-0.18*nap);
      c.strokeStyle = "#462d31";
      c.lineWidth = 0.06;
      c.fillStyle = color;
      function puff(x,y,w,h,a=0) {
        c.beginPath();
        c.ellipse(x,y,w,h,a,0,Math.PI*2);
        c.fill();
        c.stroke();
      }
      for (const side of [-1,1]) {
        puff(side*(0.19+0.17*nap),-0.15+0.06*side*(a.walk ? Math.sin(a.step) : s),0.1,0.17);
        const greet=a.side===side && (action==="highFive" || action==="invite" || action==="catch");
        const lift=greet ? 0.32+0.24*wave : dance || action==="stretch" ? 0.35+0.19*side*wave : 0;
        puff(side*(greet ? 1.19 : 0.96),-0.9-lift, greet ? 0.32 : 0.22,0.105,-side*(lift+0.33*s));
      }
      at(0,-1.14+0.04*s,()=>{
        c.rotate(0.06*s+0.28*nap+(dance ? 0.19*wave : 0));
        if (job==="dust") puff(-0.02,-0.96,0.14,0.23,0.52);
        else for (const side of [-1,1]) {
          puff(side*0.56,-0.81,0.133,job==="mop"?0.24:0.16,side*(job==="mop"?1.02:0.42));
          if (job==="broom") puff(side*0.25,-0.97,0.092,0.18,side*0.19);
        }
        puff(0,0,1,1);
        pajamaFace(c);
      });
      if (action!=="clean") {
        if (action==="read") {
          c.fillStyle="#8165bf";
          c.fillRect(-0.62,-0.7,1.24,0.59);
          c.fillStyle="#fff2d5";
          c.fillRect(-0.03,-0.69,0.06,0.56);
        }
        if (action==="butterfly") {
          c.fillStyle="#ff7695";
          for (const d of [-1,1]) puff(1.25*Math.sin(t*2)+d*0.12,-2.32+0.26*s,0.12,0.17,d*0.4);
        }
        if (action==="snack") {
          c.fillStyle="#f3b069";
          puff(0,-0.52-0.09*wave,0.31,0.31);
          c.fillStyle="#8a503e";
          for (const d of [-1,1]) c.fillRect(0.13*d,-0.59+0.07*d-0.09*wave,0.08,0.08);
        }
        if (action==="catch" && a.side===1) {
          const toss=pajamaToss(elapsed);
          c.fillStyle="#ffba42";
          puff(1.16+toss.x*(a.partner.x-x-2.32),-1.38-toss.height*1.56,0.36*mix,0.36*mix);
        }
        c.font="bold 0.72px sans-serif";
        c.fillStyle=nap ? "#5476ac" : "#985ba8";
        if (nap || action==="dance") c.fillText(nap ? "Z" : "♫",0.69,-2.33+0.12*wave);
        if (action==="highFive" && a.side===1) {
          c.fillStyle="#f34c78";
          c.fillText("♥",1.17,-2.15-0.3*hop);
        }
        return;
      }
      if (job==="cloth") {
        c.fillStyle = "#d45370";
        c.fillRect(-0.65+s*0.34,-0.17,1.3,0.36);
        c.fillStyle = "#ffaac4";
        c.fillRect(-0.65+s*0.34,-0.17,1.3,0.28);
        c.fillStyle = color;
        for (const side of [-1,1])
          puff(0.54*side+0.16*s,-0.29,0.11,0.34,side*0.47-0.46*s);
      } else at(d*1.04,-0.87,()=>{
        c.rotate(job==="dust" ? -0.42+s*0.33 : s*0.36);
        c.fillStyle = "#ac6942";
        c.fillRect(-0.055,-0.34,0.11,job==="dust" ? 0.59 : 1.28);
        if (job==="dust") {
          c.fillStyle = "#afe4ff";
          puff(0,-0.69,0.23,0.56);
          for (let j=0;j<6;j++) {
            c.fillStyle = j%2 ? "#ace1fa" : "#d4f4ff";
            c.beginPath();
            c.arc(j%2 ? 0.1 : -0.1,-1.02+j*0.126,0.15,0,Math.PI*2);
            c.fill();
          }
        } else {
          c.fillStyle = job==="mop" ? "#6ed6cc" : "#f5b650";
          c.fillRect(-0.45,0.76,0.9,0.28);
          c.fillStyle = job==="mop" ? "#d4f3ff" : "#f2897f";
          c.fillRect(-0.45,job==="mop" ? 0.96 : 0.76,0.9,0.082);
        }
        c.fillStyle = color;
        puff(0,0,0.108,0.116);
      });
    });
  }
}

function createCharacterKit({T,group,mesh,box,ball,shade,tex,heart,white,cream,mint,cam,cookie}) {
  let angle=0;
  const skins = new Map(),
    parts = new Map();
  const ink = new T.MeshBasicMaterial({ color: "#493035", side: T.BackSide });
  const coat = [
    "#fffdfc",
    "#fffefd",
    "#ffefc7",
    "#fffeff",
    "#fff1d4",
    "#ffe2c6",
    "#fff6dd",
    "#ffece4",
  ];
  const cap = (b) => (b ? "#78a7c1" : "#acdced");
  // Use a continuous texture across the cheeks, with a separate back hemisphere.
  function shape(type) {
    if (parts.has(type)) return parts.get(type);
    const geo = new T.SphereGeometry(
      1,
      type === "head" || type === "suit" ? 64 : 28,
      type === "head" || type === "suit" ? 40 : 20,
    );
    const { position: v, uv } = geo.attributes;
    let colors = [];
    for (let i = 0; i < v.count; i++) {
      let x = v.getX(i),
        y = v.getY(i),
        z = v.getZ(i);
      if (type === "head") {
        // Full cheeks, a soft chin and a slightly narrower crown.
        const cheekBand = Math.exp(-((y + 0.29) ** 2) / 0.17);
        x *= 1 - 0.055 * y + 0.045 * cheekBand;
        z *= 1 - 0.035 * y + 0.026 * cheekBand * x * x;
        if (y < 0) y *= 1 - 0.065 * y * y;
        const back = uv.getX(i) > 0.5;
        const cheek = x * (0.82 + 0.18*x*x);
        uv.setXY(i, back ? 0.75 - cheek * 0.237 : 0.25 + cheek * 0.237, 0.5 + y * 0.39);
      }
      if (type === "suit") {
        // Lift the print towards the room camera and leave the back unprinted.
        const back = uv.getX(i) > 0.5;
        uv.setXY(i, back ? 0.75 - 0.234375*x : 0.25 + 0.234375*x, 0.5 + 0.46875*(y*0.953-z*0.303));
        x *= 1 + 0.105*y;
        z *= 1 + 0.06*y;
      }
      if (type === "tuft" || type === "curl") {
        x *= 1-0.75*y;
        z *= 1-0.58*y;
        if (type === "curl") x += 1.48*y*y - 0.36;
      }
      if (type === "catEar") {
        x *= 1 - 0.36 * y;
        z = z * (1 - 0.36 * y) - 0.16*y;
      }
      if (type === "plume") {
        x *= 1 + 0.26*y;
        z = z*(1 + 0.22*y) + 0.72*y*y - 0.18*y;
      }
      if (type === "tail") {
        x *= 1 + 0.2*y;
        z += 1.05 * y*y;
      }
      if (type === "body") {
        x *= 1 - 0.12 * y;
        z *= 1 - 0.09 * y;
      }
      if (type === "paw") {
        // Tuck the shoulder in and round out the tip of the paw.
        x *= 1 - 0.14 * y;
        z = z * (1 - 0.1 * y) - 0.32 * y;
      }
      if (type === "foot") {
        z = z * (1 - 0.18 * y) - 0.18 * y;
        if (y > 0) y *= 1.42;
        else y *= 1 - 0.12 * y * y;
      }
      if (type === "bunny") {
        x *= 1 - 0.07 * y + 0.24*y*y;
        z = z * (1 + 0.1 * y) - 0.48 * y * y;
      }
      v.setXYZ(i, x, y, z);
      // Bake soft light and contact shadows into each shared mesh.
      const light = 0.68 * y + 0.58 * z - 0.35 * x;
      const shade = Math.max(0, 0.82 - light) ** 1.6;
      const contact = type === "body" ? Math.max(0, y + 0.08) ** 1.3
        : type === "paw" || type === "foot" ? Math.max(0, y) * 0.42 : 0;
      const tint = Math.min(1.35, shade + contact);
      colors.push(1 - 0.135 * tint, 1 - 0.235 * tint, 1 - 0.19 * tint);
    }
    geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    parts.set(type, geo);
    return geo;
  }
  function face(k, big, blink) {
    const key = [k, big, blink].join();
    if (!skins.has(key)) {
      const map = tex(1024, (g) => {
        g.fillStyle = coat[k];
        g.fillRect(0, 0, 1024, 1024);
        g.translate(256, 512);
        g.scale(5.15, 11.2);
        if (k === 1) {
          g.fillStyle = cap(big);
          let hair = new Path2D(
            "M-50 -54H150V-15Q100 -9 50 -15H39Q14 -8 0 -21Q-14 -8 -39 -15H-50Z",
          );
          g.fill(hair);
          if (big) {
            g.lineWidth = 1.45;
            g.strokeStyle = "#442b30";
            g.stroke(hair);
          }
        }
        if (k === 5 || k === 7) {
          const chestnut = k === 5;
          g.fillStyle = chestnut ? "#a76950" : "#f9acb0";
          const crown = new Path2D(chestnut
            ? "M-50 -50H150V-34Q100 -2 50 -34Q0 -2 -50 -34Z"
            : "M-50 -50H150V-28Q100 -18 50 -28Q0 -19 -50 -28Z");
          g.fill(crown);
          g.strokeStyle = chestnut ? "#673d34" : "#cd828a";
          g.lineWidth = 1.2;
          g.stroke(crown);
        }
        expression(g, k, big, blink);
      });
      map.anisotropy = 4;
      skins.set(key, new T.MeshBasicMaterial({ map, vertexColors: true }));
    }
    return skins.get(key);
  }
  function plush(p, type, x, y, z, w, h, d, col, line = 0.052) {
    if (typeof col === "string") {
      if (!skins.has(col))
        skins.set(
          col,
          new T.MeshBasicMaterial({ color: col, vertexColors: true }),
        );
      col = skins.get(col);
    }
    const geo = shape(type),
      m = mesh(p, geo, col, x, y, z, w, h, d);
    if (line)
      mesh(m, geo, ink, 0, 0, 0, 1 + line / w, 1 + line / h, 1 + line / d);
    return m;
  }
  function actor(s, x, z, parent) {
    const a = group(parent, x, 0, z),
      body = group(a),
      k = s.color,
      b = s.big,
      fur = coat[k];
    shade(a, 0, 0, 3.1, 2.1);
    const feet = [],
      arms = [];
    const dressed = wearsBib(k, b);
    const pawColor = k === 4 ? "#674439" : fur;
    plush(
      body,
      "body",
      0,
      0.92,
      0,
      0.942,
      0.81,
      0.81,
      dressed ? palette[k] : fur,
    );
    if (dressed) {
      plush(body, "round", 0, 0.71, 0.61, 0.57, 0.415, 0.31, "#fffdfa", 0.015);
      for (let j of [-1, 1])
        plush(
          body,
          "round",
          j * 0.065,
          0.66,
          0.914,
          0.085,
          0.125,
          0.02,
          palette[k],
          0,
        ).rotation.z = -j * 0.65;
    }
    const skull = group(body, 0, 1.92, 0.085);
    const head = plush(
      skull,
      "head",
      0,
      0,
      0,
      1.27,
      1.09,
      1.095,
      face(k, b, false),
      0.055,
    );
    for (let j of [-1, 1]) {
      feet.push(
        plush(
          body,
          "foot",
          j * (b ? 0.32 : 0.41),
          0.19,
          0.28,
          0.18,
          0.24,
          0.235,
          pawColor,
          0.035,
        ),
      );
      const paw = plush(body, "paw", j * 0.86, 0.92, 0.49, 0.188, 0.25, 0.20, pawColor, 0.034);
      paw.rotation.z = -j * 0.22;
      arms.push(paw);
      if (k === 0 || k === 3) {
        let m = k === 3;
        plush(
          skull,
          "round",
          j * (m ? 0.76 : 0.65),
          m ? 1.00 : 0.945,
          -0.08,
          m ? 0.355 : 0.196,
          m ? 0.385 : 0.195,
          m ? 0.26 : 0.18,
          fur,
          0.045,
        );
        if (m)
          plush(
            skull,
            "round",
            j * 0.775,
            1.044,
            0.122,
            0.208,
            0.238,
            0.075,
            "#c2dfed",
            0,
          );
      }
      if (k === 1)
        plush(
          skull,
          "catEar",
          j * 0.635,
          0.87,
          -0.045,
          0.38,
          0.43,
          0.36,
          cap(b),
          0.05,
        ).rotation.z = -j * 0.22;
      if (k === 2) {
        const ear = group(skull, j * (b ? 0.30 : 0.225), b ? 1.405 : 1.17, -0.05);
        ear.rotation.z = b ? 0.11 - j * 0.13 : -0.23 - j * 0.12;
        ear.rotation.x = j * 0.13;
        plush(
          ear,
          "bunny",
          0,
          0,
          0,
          0.193,
          b ? 0.72 : 0.405,
          0.165,
          fur,
          0.048,
        );
        plush(
          ear,
          "bunny",
          0,
          0.018,
          0.095,
          0.096,
          b ? 0.583 : 0.305,
          0.084,
          "#ffbdc0",
          0,
        );
      }
      if (k === 6) {
        plush(skull,"catEar",j*0.78,0.89,0,0.25,0.31,0.22,fur,0.038).rotation.z=-j*0.37;
        plush(skull,"round",j*0.81,0.98,0.16,0.065,0.12,0.05,"#e9a36b",0).rotation.z=-j*0.37;
        for (let n=0; n<5; n++) {
          const t = (n-2)*0.36;
          const tuft = group(skull,j*1.31*Math.cos(t),0.07-1.08*Math.sin(t),-0.14);
          tuft.rotation.z = -j*t;
          plush(tuft,"round",0,0,0,0.285,0.29,0.38,"#f59a68",0.034);
          plush(tuft,"round",j*0.125,0,0.22,0.148,0.123,0.14,"#ffb17a",0.019);
        }
      }
      if (k === 7) {
        const claw=group(skull,j*0.75,1.07,-0.08);
        claw.rotation.z=-j*0.26;
        plush(claw,"round",0,-0.06,0,0.285,0.27,0.216,"#ffb6c0",0.04);
        for (const lobe of [-1,1])
          plush(claw,"round",lobe*0.144,0.113,0,0.143,0.168,0.168,"#ffb6c0",0.031);
      }
      if (k === 5)
        plush(skull, "round", j * 1.025, 0.63, -0.05, 0.15, 0.115, 0.16, fur, 0.035);
      if (k === 4) {
        plush(skull,"round",j*1.21,0.37,-0.08,0.156,0.14,0.15,"#674439",0.025);
      }
    }
    if (k===0 || k===2)
      plush(body,"round",0,0.61,-0.79,k===2?0.29:0.2,0.215,0.21,fur,0.033);
    if (k===1 || k===6)
      plush(body,"tail",0,0.86,-1.02,0.14,0.56,0.182,k===1?cap(b):"#f59a68",0.036).rotation.z=-0.31;
    if (k===3)
      plush(body,"plume",0.51,1.38,-1.2,0.63,1.23,0.52,"#bde2f3",0.045).rotation.z=-0.48;
    if (k===7) {
      plush(body,"round",0,0.685,0.845,0.325,0.29,0.105,"#ffe299",0.023);
      for(let n=0;n<5;n++) {
        const t=n*2*Math.PI/5;
        plush(body,"round",0.265*Math.sin(t),0.685+0.265*Math.cos(t),0.85,0.135,0.14,0.085,"#ffe299",0);
      }
    }
    if (k === 4) {
      plush(body,"round",0,1.035,0.04,1.17,0.19,1.04,"#fffaf6",0.035);
      plush(body,"round",0,0.89,0,1.11,0.138,0.99,"#f4eff9",0.032);
      plush(body,"paw",0.82,0.76,-0.55,0.27,0.56,0.12,"#fffaf6",0.035).rotation.z=0.58;
      for (let n = 0; n < 11; n++) {
        const f = (n-5)*0.21;
        plush(
          skull,
          "round",
          1.29 * Math.sin(f),
          1.085 * Math.cos(f),
          0.12 * Math.sin(4*n),
          0.017,
          0.11,
          0.03,
          "#836253",
          0,
        ).rotation.z = -f-0.29;
      }
    }
    return { labelHeight:b && k===2 ? 4.69 : 3.84, a, body, arms, feet, head, k, b, x, z, path: [], s };
  }


  // A single rounded onesie, including the hood. The face and buttons use
  // the same drawing as the flat view and wrap over the front of the suit.
  function suitMaterial(color) {
    const key = "suit:" + color;
    if (!skins.has(key)) {
      const map = tex(768, g => {
        g.fillStyle = color;
        g.fillRect(0, 0, 768, 768);
        g.translate(192, 384);
        g.scale(180, 360);
        pajamaFace(g);
      });
      map.anisotropy = 4;
      skins.set(key, new T.MeshBasicMaterial({map, vertexColors:true}));
    }
    return skins.get(key);
  }

  function cleaners(p, mini) {
    const team = group(p);
    team.rotation.y = 0.44;
    if (mini) {
      // Keep the outside pair clear of the right wall and the map heart.
      team.scale.setScalar(0.77);
      team.position.set(-0.76, 0, 0.46);
    }
    const up = new T.Vector3(0, 1, 0), axis = new T.Vector3();
    function reach(arm, shoulder, hand) {
      axis.subVectors(hand, shoulder);
      arm.position.lerpVectors(shoulder, hand, 0.5);
      arm.scale.y = axis.length() / 2 + 0.17;
      if (arm.children.length) arm.children[0].scale.y = 1 + 0.06/arm.scale.y;
      arm.quaternion.setFromUnitVectors(up, axis.normalize());
    }
    const actors = pajamaTeam.map(({color, job, x, z}, index) => {
      const root = group(team, mini ? 0.86*x : x, 0, mini ? 1.42*z : z);
      root.scale.setScalar(mini ? 0.8 : pajamaScale);
      const cloth = job === "cloth", dust = job === "dust", mop = job === "mop";
      const side = mop || dust ? 1 : -1;
      root.rotation.y = -side * (cloth || dust ? 0.22 : 0.08);
      const body = group(root, 0, 2.18, 0);
      const outline = mini ? 0 : 0.064;
      shade(root, 0, 0, 5, 3.6);
      plush(body, "suit", 0, 0, 0, 1.82, 1.92, 1.43, suitMaterial(color), 0.071);
      for (const d of [-1,1]) {
        if (job === "broom") {
          plush(body, "round", d*1.09, 1.56, -0.58, 0.226, 0.246, 0.23, color, outline);
          plush(body, "tuft", d*0.45, 1.85, -0.47, 0.186, 0.346, 0.195, color, outline).rotation.z = -d*0.17;
        } else if (mop) {
          plush(body, "round", d*1.05, 1.575, -0.53, 0.218, 0.407, 0.24, color, outline).rotation.z = -d*0.99;
        } else if (cloth) {
          plush(body, "round", d*0.87, 1.645, -0.88, 0.225, 0.285, 0.236, color, outline).rotation.z = -d*0.28;
        }
      }
      if (dust) plush(body, "curl", -0.06, 1.86, -0.52, 0.263, 0.421, 0.24, color, outline);
      const feet = [-1,1].map(d =>
        plush(root, "round", d*0.32, 0.27, 0.08, 0.17, 0.352, 0.22, color, outline));
      const arms = [-1,1].map(() => plush(root, "round", 0, 0, 0, 0.195, 0.49, 0.2, color, outline));
      const gear = group(root);
      const tool = group(gear);
      const shoulder = new T.Vector3(), hand = new T.Vector3();
      const grip = new T.Vector3(), pivot = new T.Vector3();
      const wood = "#a56141", mint = "#52bcb4", rose = "#fa8591";
      let shaft, handle, paw;
      if (dust) {
        box(tool, 0, 0.34, 0, 0.2, 1.42, 0.2, wood, 0.095);
        ball(tool, 0, -0.33, 0, 0.15, 0.14, 0.15, rose);
        ball(tool, 0, 1.61, 0, 0.42, 0.94, 0.41, "#a3d4ee");
        if (!mini) for (let j=0; j<12; j++) {
          const a = j * 2.4;
          ball(tool, 0.26*Math.sin(a), 0.98+j*0.125, 0.26*Math.cos(a),
            0.23, 0.32, 0.23, j%2 ? "#afddff" : "#d8f3ff");
        }
      } else {
        shade(tool, 0, 0, 3.1, 1.6);
        if (cloth) {
          box(tool, 0, 0.125, 0, 2.08, 0.23, 1.27, "#d85c79", 0.11);
          box(tool, 0, 0.23, 0, 2.14, 0.2, 1.29, "#ff9cb1", 0.09);
          for (const d of [-1,1]) box(tool, d*0.81, 0.335, 0, 0.092, 0.018, 1.17, white);
        } else {
          shaft = box(gear, 0, 0, 0, 0.16, 1, 0.16, wood, 0.071);
          paw = plush(root, "round", 0, 0, 0, 0.203, 0.219, 0.213, color, outline);
          handle = ball(gear, 0, 0, 0, 0.135, 0.155, 0.135, mop ? mint : rose);
          if (mop) {
            box(tool, 0, 0.16, 0, 2.14, 0.25, 0.86, "#ddf4ff", 0.12);
            if (!mini) for (let j=-5; j<=5; j++)
              ball(tool, j*0.196, 0.13, 0, 0.132, 0.13, 0.55, j%2 ? white : "#b7e6ff");
            box(tool, 0, 0.33, 0, 2.05, 0.26, 0.74, mint, 0.11);
            ball(tool, 0, 0.48, 0, 0.22, 0.19, 0.21, "#a7f3df");
          } else {
            if (mini) box(tool, 0, 0.39, 0, 1.7, 0.78, 0.56, "#ffcb66", 0.13);
            else for (let j=-4; j<=4; j++)
              ball(tool, j*0.177, 0.43, 0, 0.16, 0.46, 0.27, j%2 ? "#ed9931" : "#ffce65").rotation.z = j*0.093;
            box(tool, 0, 0.82, 0, 1.44, 0.23, 0.57, rose, 0.09);
            box(tool, 0, 0.97, 0, 1.29, 0.15, 0.46, "#af534b", 0.07);
          }
        }
      }

      const speed = [3.05, 2.81, 2.52, 3.42][index];
      const props = {a:root,body:root,props:new Map()};
      const rest = new T.Vector3();
      const baseYaw = root.rotation.y;
      const glint = group(gear, side*1.65, 0.38, 2.45);
      if (!mini) {
        ball(glint, 0, 0, 0, 0.064, 0.33, 0.064, "#fff8ae");
        ball(glint, 0, 0, 0, 0.24, 0.075, 0.08, white);
      }
      return (t, a) => {
        const {action, elapsed, mix, walk, turn} = a;
        const clean = action==="clean" ? mix : action==="invite" ? Math.max(0,1-elapsed*3.5) : 0;
        const phase=t*speed + index*1.51, stroke=Math.sin(phase), sway=Math.cos(phase);
        const nap=action==="nap" ? mix : 0, snack=action==="snack" ? mix : 0;
        const reading=action==="read" ? mix : 0, chasing=action==="butterfly" ? mix : 0;
        const dance=action==="dance" ? mix : 0, stretch=action==="stretch" ? mix : 0;
        const five=action==="highFive" ? mix : 0;
        const beat=elapsed*5.4, wiggle=Math.sin(beat), breath=Math.sin(t*2.3+index);
        const hop=Math.max(0,Math.sin(beat-0.55));
        const jump=hop*(0.58*dance+0.39*five);
        const clap=five*Math.pow(hop,0.5);
        const armUp=stretch*(0.91+0.09*breath);
        const stride=Math.sin(a.step), weight=Math.cos(a.step);
        const chew=(0.5-0.5*Math.cos(elapsed*5))*snack;
        const toss=action==="catch" ? pajamaToss(elapsed) : null;
        const nod=nap*(0.52+0.11*breath);
        const bob=jump + 0.055*Math.abs(sway)*clean + 0.15*walk*weight*weight +
          0.04*breath - nap*0.41 + armUp*0.12 - chew*0.084;
        if (!mini) {
          root.position.set(a.x,0,a.z);
          root.rotation.y=baseYaw*clean+turn;
        }
        body.rotation.set(-0.136+(cloth ? 0.148+0.073*sway : 0.044*sway)*clean+
          nod+0.26*reading-0.21*armUp+0.085*chew-(toss ? 0.24*toss.height : 0),
          0.08*stroke*clean+0.27*chasing*Math.sin(2*t)+0.11*reading*sway, (cloth ? -0.095 : 0.071)*stroke*clean +
          0.13*walk*weight + 0.29*wiggle*dance + nap*0.25 - (a.side||0)*clap*0.13);
        body.position.set(0.095*stroke*clean + 0.14*weight*walk+0.17*dance*wiggle,
          2.245-(cloth ? 0.39*clean : 0)+bob,cloth ? clean*(0.38+0.16*sway) : 0);
        body.scale.y=1-(cloth ? 0.13*clean : 0)-0.14*nap+0.065*armUp-0.055*dance*Math.max(0,-wiggle);
        gear.visible=clean>0;
        gear.scale.setScalar(clean);
        glint.scale.setScalar(0.12+Math.max(0,Math.sin(t*3.1+index*2.7)));
        if (cloth) {
          tool.position.set(0.54*stroke, 0, 2.085 + 0.335*sway);
          tool.rotation.y = 0.18*stroke;
        } else if (dust) {
          tool.position.set(2.02 + 0.14*stroke, 1.92 + 0.36*sway, 0.83);
          tool.rotation.set(0.22 + 0.17*sway, 0, -0.41 - 0.32*stroke);
        } else {
          const yaw = mop ? 0.19 + 0.16*stroke : -0.15 + 0.66*stroke;
          grip.set(side*(1.55 + 0.13*stroke), 2.33 + 0.12*sway, 1.04 + (mop ? 0.42*sway : 0));
          pivot.y = mop ? 0.46 : 0.97;
          const length = mop ? 2.61 : 2.15;
          const radius = Math.sqrt(length**2 - (grip.y-pivot.y)**2);
          pivot.x = grip.x + radius*Math.sin(yaw);
          pivot.z = grip.z + radius*Math.cos(yaw);
          tool.position.set(pivot.x, 0, pivot.z);
          tool.rotation.y = mop ? 0.12 : -0.3*stroke;
          shaft.position.lerpVectors(pivot, grip, 0.5);
          shaft.scale.y = length;
          shaft.quaternion.setFromUnitVectors(up, axis.subVectors(grip, pivot).normalize());
          handle.position.copy(grip);
        }
        for (let i=0; i<2; i++) {
          const d=i ? 1 : -1, lift=Math.max(0,d*sway)*clean;
          feet[i].position.set(d*(0.34+0.1*lift+0.28*nap+0.16*dance),
            0.322+jump+0.164*lift+0.29*walk*Math.max(0,d*weight),
            0.48+d*(0.175*stroke*clean+0.48*walk*stride)+0.55*nap);
          feet[i].rotation.x=-0.22-0.47*lift-0.58*walk*d*stride-0.93*nap;
          shoulder.set(d*1.31+body.position.x,1.63+bob-(cloth ? 0.43*clean : 0),0.51+(cloth ? 0.54*clean : 0));
          rest.set(d*1.72,1.16+bob+0.18*breath,0.55-0.64*walk*d*stride);
          if (nap) rest.lerp(hand.set(d*0.84,0.88,1.23),nap);
          if (reading) rest.lerp(hand.set(d*0.91,1.54,1.66),reading);
          if (chasing && d*Math.sin(t*2)>0) rest.lerp(hand.set(d*1.91,2.62+0.4*Math.cos(t*3),0.88),chasing*Math.abs(Math.sin(t*2)));
          if (snack) rest.lerp(hand.set(d*0.52,1.48+0.55*chew,1.62),snack);
          if (dance || stretch) rest.lerp(hand.set(d*1.87+body.position.x,2.83+jump+d*wiggle*dance*0.58,0.48),dance+armUp);
          if (a.side===d) {
            if (action==="invite") rest.lerp(hand.set(d*1.92,2.52+0.42*Math.sin(elapsed*16),0.79),mix);
            if (five) rest.lerp(hand.set(d*1.63,1.95+clap*1.14,0.45+clap*0.88),five);
            if (toss) {
              rest.lerp(hand.set(d*1.26,1.73+0.55*toss.height,1.48),mix);
              // Store the actual palm in team coordinates for the shared ball.
              palms[index].copy(rest).applyQuaternion(root.quaternion).multiplyScalar(root.scale.x).add(root.position);
            }
          }
          if (cloth) hand.set(tool.position.x+d*0.6, 0.51, tool.position.z-0.14);
          else if (dust && d===side) hand.copy(tool.position);
          else if (d===side) hand.lerpVectors(pivot, grip, 0.78);
          else hand.set(d*1.77, 1.87 + 0.36*stroke, 0.52 + 0.31*sway);
          hand.lerp(rest,1-clean);
          reach(arms[i], shoulder, hand);
          if (d===side && shaft) {
            paw.position.copy(hand);
            paw.scale.set(0.203*clean,0.219*clean,0.213*clean);
            paw.visible=clean>0;
          }
        }
        // The lounge's cookie, music notes and sleep symbols are cached per actor.
        const symbol=snack ? 0 : nap ? 6 : dance ? 5 : reading ? 2 : chasing ? 11 : -1;
        if (props.toy) props.toy.visible=false;
        if (symbol>=0) {
          equip(props,symbol);
          const prop=props.toy;
          prop.visible=true;
          prop.rotation.y=-turn;
          if (chasing) {
            flutter(prop,t,1.36);
            prop.scale.setScalar(mix*1.3);
          } else if (reading) {
            prop.position.set(0,1.58+0.045*breath,1.73);
            prop.scale.setScalar(1.16*mix);
            prop.rotation.set(-0.36,0.13*sway,0);
          } else if (snack) {
            prop.position.set(0,1.54+0.57*chew,1.745);
            prop.scale.setScalar(mix*(1.22-0.45*elapsed/a.duration));
          } else {
            prop.position.set(0.91, (nap ? 4.34 : 5.33)+0.22*wiggle,0);
            prop.scale.setScalar(mix*(1.12+0.12*breath));
          }
        }
      };
    });
    const palms=actors.map(()=>new T.Vector3());
    const life=pajamaLife();
    const render=t=>actors.forEach((pose,i)=>pose(t,life.friends[i]));
    render(0);
    if (mini) return;
    const shared={a:team,props:new Map()};
    let last;
    return t => {
      life.advance(last===undefined ? 0 : Math.min(0.1,t-last));
      last=t;
      render(t);
      if (shared.toy) shared.toy.visible=false;
      for (const a of life.friends) {
        if (!a.partner || a.side!==1 || (a.action!=="catch" && a.action!=="highFive")) continue;
        const passing=a.action==="catch";
        equip(shared,passing ? 3 : 8);
        const toy=shared.toy;
        toy.visible=true;
        if (passing) {
          const toss=pajamaToss(a.elapsed);
          toy.position.lerpVectors(palms[a.id],palms[a.partner.id],toss.x);
          toy.position.y+=pajamaScale*(0.57+2.68*toss.height);
          toy.rotation.z=toss.x*Math.PI*2;
          toy.scale.setScalar(a.mix*pajamaScale*1.23);
        } else {
          const pulse=Math.max(0,Math.sin(a.elapsed*5.4-0.55));
          toy.position.set((a.x+a.partner.x)/2,pajamaScale*(4.58+0.56*pulse),a.z);
          toy.scale.setScalar(a.mix*pajamaScale*(0.84+0.86*pulse));
        }
      }
    };
  }

  function cleaningCorner(p) {
    // A decorative pose, separate from the session actors and their click targets.
    const corner=group(p,-1,0,-0.7);
    corner.rotation.y=0.25;
    corner.scale.setScalar(1.68);
    const {body,arms,head,feet}=actor({color:0,big:true},0,0,corner);
    head.parent.rotation.set(-0.39,0.1,-0.11);
    feet[1].position.z+=0.24;
    const mop=group(body,1.23,0.205,1.48);
    shade(mop,0,0,2.4,1.25,-0.15);
    for(let i=-5;i<=5;i++)
      ball(mop,i*0.17,-0.092,0,0.14,0.115,0.39,i%2 ? "#ccf6ff" : white);
    box(mop,0,0,0,1.86,0.21,0.59,"#469693",0.09);
    box(mop,0,0.071,0,1.76,0.18,0.53,mint,0.09);
    const handle=group(mop);
    const slope=1.01;
    handle.rotation.z=slope;
    box(handle,0,1.52,0,0.112,3.04,0.112,"#bb7856",0.05);
    box(handle,0,2.87,0,0.18,0.55,0.18,"#f37398",0.085);
    ball(mop,0,0.15,0,0.19,0.18,0.19,"#338e92");
    for (const [i,d] of [2.15,1.03].entries()) {
      const x=mop.position.x-Math.sin(slope)*d, y=mop.position.y+Math.cos(slope)*d;
      plush(body,"paw",x,y,1.03,0.184,0.21,0.49,white,0.026);
      arms[i].position.set(x,y,1.52);
      arms[i].rotation.z=-0.55;
    }
    const bucket=group(corner,-2.35,0,0.34);
    shade(bucket,0,0,2,1.7);
    box(bucket,0,0.51,0,1.21,1.05,1.07,"#ee86a0",0.23);
    box(bucket,0,0.95,0,1.34,0.19,1.18,"#ffc4c6",0.09);
    heart(bucket,0,0.52,0.55,0.29);
    for(let i=0;i<9;i++)
      ball(bucket,0.39*Math.cos(i*2.4),1.04+(i%3)*0.08,0.31*Math.sin(i*2.4),0.24,0.22,0.23,i%2?white:"#c3f6ff");
    for(const [x,z,r] of [[-1.51,1.17,0.17],[-1.21,1.29,0.11],[2.39,1.34,0.17],[2.23,1.65,0.09],[0.18,1.79,0.13]]) {
      ball(corner,x,r,z,r,r,r,"#ace9fe");
      ball(corner,x-r*0.29,r*1.77,z+r*0.52,r*0.27,r*0.2,r*0.24,white);
    }
    for(const [x,y,z] of [[2.44,0.78,1.01],[1.99,1.15,0.81],[-1.98,1.99,0.16]]) {
      ball(corner,x,y,z,0.057,0.24,0.055,"#fff6ba");
      ball(corner,x,y,z,0.17,0.06,0.065,white);
    }
  }

  // Props are lazy and decorative. The character underneath is the click target.
  function equip(a,action) {
    if (a.action===action) return;
    if (a.toy) a.toy.visible=false;
    a.action=action;
    let toy=a.props.get(action);
    if (!toy) {
      toy=group(action===3 || action===8 || action===5 || action===6 ? a.a : a.body,0,0.86,1.26);
      a.props.set(action,toy);
      if (action===0) cookie(toy);
      if (action===1 || action===3) {
        ball(toy,0,0,0,0.49,0.49,0.49,"#ffb530");
        ball(toy,0,0,0,0.51,0.27,0.51,white);
        heart(toy,0,0,0.51,0.19);
      }
      if (action===2) {
        for (const side of [-1,1]) {
          const cover=group(toy,side*0.47,0,0);
          cover.rotation.y=side*0.4;
          box(cover,0,0,0,1,1,0.14,"#8270cf",0.06);
          box(cover,0,0.04,-0.12,0.93,0.98,0.11,cream);
          heart(cover,0,0,0.08,0.27);
        }
      }
      if (action===5) {
        for (const side of [-1,1]) {
          const note=group(toy,side*0.23,side*0.08,0);
          ball(note,-0.13,0,0,0.2,0.14,0.1,"#9862cc");
          box(note,0,0.32,0,0.09,0.64,0.08,"#9862cc");
        }
        box(toy,0,0.62,0,0.55,0.14,0.09,"#9862cc").rotation.z=0.32;
      }
      if (action===6) {
        for (const y of [-0.24,0.24]) box(toy,0,y,0,0.59,0.12,0.09,"#648bd0");
        box(toy,0,0,0,0.12,0.67,0.09,"#648bd0").rotation.z=-0.81;
      }
      if (action===8) heart(toy,0,0,0,0.7);
      if (action===11) {
        toy.userData.wings=[-1,1].map(side=>{
          const wing=group(toy);
          ball(wing,side*0.19,0.12,0,0.22,0.28,0.05,"#ff8eab").rotation.z=-side*0.52;
          ball(wing,side*0.15,-0.13,0,0.163,0.145,0.05,"#ffcc65");
          ball(wing,side*0.26,0.16,0.046,0.072,0.086,0.026,white);
          return wing;
        });
        ball(toy,0,0,0,0.054,0.24,0.061,"#754754");
      }
    }
    toy.visible=true;
    a.toy=toy;
  }
  function waddle(a, phase, blend = 1) {
    const mix = (from, to) => from + (to - from) * blend;
    const swing = Math.sin(phase), weight = Math.cos(phase);
    // Linger on the split pose and lift only the foot crossing the other one.
    const stride = swing * (1.3 - 0.3 * swing * swing);
    const heading = a.body.rotation.y - angle;
    const across = Math.sin(heading), profile = Math.abs(across);
    // Narrow the stance in profile so the belly doesn't hide the far paw.
    const stance = (a.b ? 0.32 : 0.41) * (1 - 0.67 * profile);
    const lean = 0.115 * weight * blend;
    const rise = mix(a.body.position.y, 0.11 + 0.075 * weight * weight + 0.15 * profile);
    const cos = Math.cos(lean), sin = Math.sin(lean);
    a.body.rotation.z = lean;
    a.body.position.y = rise;
    a.head.parent.rotation.z = mix(a.head.parent.rotation.z, -0.045 * weight);
    a.feet.forEach((foot, j) => {
      const side = j ? 1 : -1, step = side * stride;
      const lift = Math.max(0, side * weight);
      // Counter the torso's roll and bounce to keep the planted paw on the rug.
      const x = mix(foot.position.x, side * stance - 0.115 * across);
      const y = mix(foot.position.y, 0.31 + 0.105 * lift * lift) - rise;
      const z = mix(foot.position.z, 0.20 * Math.cos(heading) + (0.32 + 0.16 * profile) * step);
      foot.position.set(x * cos + y * sin, y * cos - x * sin, z);
      foot.scale.set(mix(0.15, 0.18), mix(0.16, 0.24), mix(0.21, 0.235));
      foot.rotation.x = -0.34 * step * blend;
      const arm = a.arms[j];
      arm.position.y = mix(arm.position.y, 1.14 + 0.09 * step);
      arm.position.z = mix(arm.position.z, 0.61 - 0.10 * step);
      arm.rotation.x = mix(arm.rotation.x, -step * 0.85);
    });
  }
  function flutter(toy,t,scale) {
    toy.position.set(1.66*Math.sin(t*2)*scale,(2.25+0.46*Math.cos(t*3))*scale,1.55*scale);
    toy.rotation.z=0.28*Math.sin(3*t);
    toy.userData.wings.forEach((wing,i)=>wing.rotation.y=(i ? 1 : -1)*(0.66+0.62*Math.sin(16*t)));
  }
  function play(a,i,t,dt) {
    const m=a.motion || a.day, action=m.action;
    equip(a,action);
    if (a.motion && a.s.activity!==action) updateGuestAction(i,action);
    const toy=a.toy, wave=Math.sin(t*4);
    let facing=angle;
    a.arms.forEach(arm=>{arm.rotation.x=0.8;});
    if (walking(action)) {
      facing=m.yaw;
    } else if (action===0) {
      const lift=Math.max(0,Math.sin(t*1.8));
      toy.position.set(0.18,0.78+lift*0.63,1.32);
      a.head.parent.rotation.x+=lift*(0.1+0.07*Math.sin(14*t));
    } else if (action===1) {
      const u=(t*0.72)%1;
      toy.position.set(1.25*Math.cos(Math.PI*2*u),0.64+4*u*(1-u)*1.46,1.56);
      toy.rotation.z=t*3;
      a.head.parent.rotation.z=-0.13*toy.position.x;
    } else if (action===3 || action===4) {
      const left=action===3, phase=(3.2-m.wait)*0.68+2;
      const u=phase%1, progress=Math.floor(phase)%2 ? 1-u : u;
      const near=left?1-progress:progress;
      facing=angle*0.75+(left?0.52:-0.52);
      a.head.parent.rotation.z=(left?1:-1)*0.1*(1-near);
      a.arms[left?1:0].position.y=1+near*0.6;
      if (left) {
        const gap=(m.partner.x-m.x)/loungeState.scale;
        toy.position.set(0.83+progress*(gap-1.66),1.15+4*u*(1-u)*1.4,1.04+progress*(m.partner.z-m.z)/loungeState.scale);
        toy.rotation.z=phase*4;
      }
    } else if (action===11) {
      flutter(toy,t,1);
      a.head.parent.rotation.y=0.33*Math.sin(2*t);
      a.head.parent.rotation.x-=0.11*Math.cos(3*t);
      a.arms[toy.position.x<0?0:1].position.y=1.25+0.25*wave;
    } else if (action===12) {
      const lift=Math.sin(Math.PI*Math.max(0,Math.min(1,m.wait/1.85)));
      a.head.parent.rotation.x-=0.27*lift;
      a.body.position.y+=0.13*lift;
      for (const arm of a.arms) {
        arm.position.x*=1+0.42*lift;
        arm.position.y+=0.61*lift;
        arm.rotation.x=0.8+1.63*lift;
      }
    } else if (action===2) {
      toy.rotation.x=-0.38;
      toy.rotation.y=Math.sin(t)*0.13;
      a.head.parent.rotation.x+=0.25+0.035*Math.sin(t*3);
    } else {
      toy.position.set(1.42,2.86+0.18*wave,0);
      toy.quaternion.copy(cam.quaternion);
      if (action===6) {
        a.head.material=face(a.k,a.b,true);
        a.head.parent.rotation.x+=0.4+0.06*wave;
        a.body.position.y=-0.18+0.026*Math.sin(t*2);
        toy.scale.setScalar(0.82+0.21*Math.sin(t*2));
      } else if (action===5) {
        a.body.rotation.z=wave*0.19;
        a.body.position.y=Math.abs(wave)*0.4;
        a.arms.forEach(arm=>arm.position.y=1.24+0.28*wave);
      } else {
        const origin=a.motion || a.a.position, other=a.motion ? m.partner : m.partner.a.position;
        const dx=other.x-origin.x, dz=other.z-origin.z;
        const bearing=Math.atan2(dx,dz)-angle;
        const dir=Math.sin(bearing)>=0 ? 1 : -1;
        // Turn toward each other, then wave and return the greeting a beat later.
        facing=angle+dir*0.7*Math.acos(Math.cos(bearing));
        const elapsed=Math.max(0,2.6-m.wait-(dir<0 ? 0.35 : 0));
        const hello=Math.sin(Math.PI*Math.min(1,elapsed/2.15));
        const flutter=Math.sin(elapsed*12);
        const paw=a.arms[dir>0?0:1];
        paw.position.x+=dir*0.42*hello;
        paw.position.z+=0.53*hello;
        paw.position.y+=(0.39+0.19*flutter)*hello;
        a.head.parent.rotation.x+=0.22*hello*Math.sin(elapsed*6);
        a.body.position.y+=0.11*hello*Math.abs(Math.sin(elapsed*6));
        toy.position.set(dir*1.24*Math.cos(angle),2.62+elapsed*0.31,-dir*1.24*Math.sin(angle));
        toy.scale.setScalar(hello*(0.85+0.12*flutter));
      }
    }
    const delta=facing-a.facing;
    a.facing+=Math.atan2(Math.sin(delta),Math.cos(delta))*Math.min(1,dt*9);
    a.body.rotation.y=a.facing;
  }

  function pose(a,i,time,dt,goal,yaw,tilt) {
    angle=yaw;
    a.body.rotation.y = angle * 0.91 + Math.sin(time * 1.8) * 0.055;
    a.body.rotation.z = 0;
    a.body.position.y = 0.025 * Math.sin(time * 3);
    a.feet.forEach((f, j) => {
      f.position.set((j ? 1 : -1) * (a.b ? 0.32 : 0.41), 0.19, 0.28);
      f.scale.set(0.15, 0.16, 0.21);
      f.rotation.x = 0;
      a.arms[j].position.set(j ? 0.86 : -0.86, 0.92, 0.49);
      a.arms[j].rotation.x =
        a.s.Status === 0
          ? 0.65 + Math.sin(time * 10 + j * 3) * 0.32
          : 0;
    });
    a.head.parent.rotation.x = 0;
    a.head.parent.rotation.y = 0;
    a.head.parent.rotation.z =
      0.034 * Math.sin(time * 1.6) + (a.k === 0 ? 0.078 : 0);
    a.head.material = face(a.k, a.b, time % 4.3 < 0.12);
    const motion=a.motion || a.day;
    if (motion && motion.action>=0) play(a,i,time,dt);
    if (motion && walking(motion.action)) waddle(a, motion.step, motion.walkBlend);
    else if (goal) waddle(a, time * 9);
    // A profile needs a level chin. Only look up toward the lens when facing it.
    const heading=a.body.rotation.y-angle, look=Math.min(0.85,tilt*0.93);
    a.head.parent.rotation.x-=look*(0.36+0.64*Math.max(0,Math.cos(heading)));
    a.head.parent.rotation.z-=look*Math.sin(heading);

  }
  return {actor,pose,cleaningCorner,cleaners,officeLife};
}
