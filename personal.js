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

const cleanerStory = "파자마파티즈가 다음 작업을 기다리며 방을 쓸고 닦아요.";
const cleanerHint = "파자마파티즈가 청소 중이에요";
const pajamaTeam = [
  {job:"cloth", color:"#ded5fc", x:-6.3, z:-1.71},
  {job:"broom", color:"#d6ef95", x:-2.13, z:0.88},
  {job:"mop", color:"#ff99a5", x:2.13, z:0.95},
  {job:"dust", color:"#fffefd", x:6.3, z:-1.71},
];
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

function drawPersonalCleaners(t) {
  for (const [i,{color,job,x,z}] of pajamaTeam.entries()) at(236+x*17,205+z*10,()=>{
    const s = Math.sin(t*2.8+i*1.51), d = job==="broom" ? -1 : 1;
    oval(0,0,34,6,"#76485740");
    c.scale(30,33);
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
      puff(side*0.19,-0.15+0.056*side*s,0.1,0.17);
      puff(side*0.91,-0.9,0.22,0.105,-side*0.57*s);
    }
    at(0,-1.14+0.04*s,()=>{
      c.rotate(0.06*s);
      if (job==="dust") puff(-0.02,-0.96,0.14,0.23,0.52);
      else for (const side of [-1,1]) {
        puff(side*0.56,-0.81,0.133,job==="mop"?0.24:0.16,side*(job==="mop"?1.02:0.42));
        if (job==="broom") puff(side*0.25,-0.97,0.092,0.18,side*0.19);
      }
      puff(0,0,1,1);
      pajamaFace(c);
    });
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
      const tool = group(root);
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
          shaft = box(root, 0, 0, 0, 0.16, 1, 0.16, wood, 0.071);
          paw = plush(root, "round", 0, 0, 0, 0.203, 0.219, 0.213, color, outline);
          handle = ball(root, 0, 0, 0, 0.135, 0.155, 0.135, mop ? mint : rose);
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
      return t => {
        const phase = t * speed + index * 1.51;
        const stroke = Math.sin(phase), sway = Math.cos(phase);
        const bob = 0.055 * Math.abs(sway);
        body.rotation.set(cloth ? 0.012 + 0.073*sway : -0.136 + 0.044*sway,
          0.08*stroke, (cloth ? -0.095 : 0.071)*stroke);
        body.position.set(0.095*stroke, (cloth ? 1.855 : 2.245) + bob, cloth ? 0.38 + 0.16*sway : 0);
        body.scale.y = cloth ? 0.87 : 1;
        if (cloth) {
          tool.position.set(0.54*stroke, 0, 2.085 + 0.335*sway);
          tool.rotation.y = 0.18*stroke;
        } else if (dust) {
          tool.position.set(2.02 + 0.14*stroke, 1.92 + 0.36*sway, 0.83);
          tool.rotation.set(0.22 + 0.17*sway, 0, -0.41 - 0.32*stroke);
        } else {
          // A fixed shaft pivots through the hand while the brush runs along the floor.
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
          const d = i ? 1 : -1, lift = Math.max(0, d*sway);
          feet[i].position.set(d*(0.34 + 0.1*lift), 0.322 + 0.164*lift, 0.48 + 0.175*d*stroke);
          feet[i].rotation.x = -0.22 - 0.47*lift;
          shoulder.set(d*1.31 + 0.09*stroke, cloth ? 1.2 : 1.63+bob, cloth ? 1.046 : 0.51);
          if (cloth) hand.set(tool.position.x+d*0.6, 0.51, tool.position.z-0.14);
          else if (dust && d===side) hand.copy(tool.position);
          else if (d===side) hand.lerpVectors(pivot, grip, 0.78);
          else hand.set(d*1.77, 1.87 + 0.36*stroke, 0.52 + 0.31*sway);
          reach(arms[i], shoulder, hand);
          if (d === side && shaft) paw.position.copy(hand);
        }
      };
    });
    for (const animate of actors) animate(0);
    if (mini) return;
    const sparkles = [[-6.93,1.75],[-4.89,2.76],[-2,3.66],[1.08,3.25],[5.53,2.86],[8.3,-0.83]].map(([x,z]) => {
      const glint = group(team, x, 0.38, z);
      ball(glint, 0, 0, 0, 0.064, 0.33, 0.064, "#fff8ae");
      ball(glint, 0, 0, 0, 0.24, 0.075, 0.08, white);
      return glint;
    });
    return t => {
      for (const animate of actors) animate(t);
      sparkles.forEach((g,i) => g.scale.setScalar(0.1+Math.max(0, Math.sin(t*3.1+i*2.7))));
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
  function play(a,i,t,dt) {
    const m=a.motion, action=m.action;
    equip(a,action);
    if (a.s.activity!==action) updateGuestAction(i,action);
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
        const dx=m.partner.x-m.x, dz=m.partner.z-m.z;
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
    a.head.parent.rotation.z =
      0.034 * Math.sin(time * 1.6) + (a.k === 0 ? 0.078 : 0);
    a.head.material = face(a.k, a.b, time % 4.3 < 0.12);
    if (a.motion) play(a,i,time,dt);
    if (a.motion && walking(a.motion.action)) waddle(a, a.motion.step, a.motion.walkBlend);
    else if (goal) waddle(a, time * 9);
    // A profile needs a level chin. Only look up toward the lens when facing it.
    const heading=a.body.rotation.y-angle, look=Math.min(0.85,tilt*0.93);
    a.head.parent.rotation.x-=look*(0.36+0.64*Math.max(0,Math.cos(heading)));
    a.head.parent.rotation.z-=look*Math.sin(heading);

  }
  return {actor,pose,cleaningCorner,cleaners};
}
