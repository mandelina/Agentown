function createWorld() {
  const T = THREE,
    canvas = $("#scene"),
    renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  const sun = new T.DirectionalLight(0xfff0d8, 2.15);
  sun.position.set(6, 15, 10);
  scene.add(sun, new T.HemisphereLight(0xfffaff, 0xffdddf, 2));
  const ballGeo = new T.SphereGeometry(1, 24, 16),
    cube = new T.BoxGeometry(),
    geos = new Map(),
    mats = new Map();
  function group(parent, x = 0, y = 0, z = 0) {
    let a = new T.Group();
    parent.add(a);
    a.position.set(x, y, z);
    return a;
  }
  function mesh(p, geo, color, x, y, z, a = 1, b = 1, d = 1) {
    if (typeof color === "string") {
      if (!mats.has(color))
        mats.set(color, new T.MeshLambertMaterial({ color }));
      color = mats.get(color);
    }
    let m = new T.Mesh(geo, color);
    p.add(m);
    m.position.set(x, y, z);
    m.scale.set(a, b, d);
    return m;
  }
  function box(p, x, y, z, w, h, d, f, r = 0) {
    if (!r) return mesh(p, cube, f, x, y, z, w, h, d);
    const key = [w, h, d, r].join();
    if (!geos.has(key)) geos.set(key, new T.RoundedBoxGeometry(w, h, d, 2, r));
    return mesh(p, geos.get(key), f, x, y, z);
  }
  function ball(p, x, y, z, w, h, d, f) {
    return mesh(p, ballGeo, f, x, y, z, w, h, d);
  }
  function tex(size, fn) {
    let a = document.createElement("canvas");
    a.width = a.height = size;
    fn(a.getContext("2d"));
    let t = new T.CanvasTexture(a);
    t.colorSpace = T.SRGBColorSpace;
    return t;
  }
  const shadow = new T.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    map: tex(128, (g) => {
      let f = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      f.addColorStop(0, "#532d4090");
      f.addColorStop(1, "#532d4000");
      g.fillStyle = f;
      g.fillRect(0, 0, 128, 128);
    }),
  });
  const plane = new T.PlaneGeometry();
  function shade(p, x, z, w, d, y = 0.065) {
    mesh(p, plane, shadow, x, y, z, w, d, 1).rotation.x = -Math.PI / 2;
  }
  const wood = "#b87351",
    cream = "#ffefd3",
    dark = "#423349",
    green = "#5c9980",
    white = "#fffaf2";
  let room3,
    crew = [],
    layout = "",
    pick = [],
    blocks = [],
    angle = 0.44,
    tilt = 0.64,
    focus = new T.Vector3(0, 1.7, 0),
    zoom3 = 1,
    span = 30;
  function plant(p, x, z, s) {
    let a = group(p, x, 0, z);
    a.scale.setScalar(s);
    shade(a, 0, 0, 2.4, 2);
    box(a, 0, 0.52, 0, 1, 1, 1, "#e48669", 0.22);
    box(a, 0, 1, 0, 1.15, 0.26, 1.15, cream, 0.09);
    for (let j = 0; j < 9; j++) {
      let leaf = group(a, 0, 1, 0);
      leaf.rotation.y = j * 2.4;
      ball(
        leaf,
        0.43,
        0.7 + (j % 3) * 0.21,
        0,
        0.31,
        0.91,
        0.19,
        [green, "#84be78", "#487e67"][j % 3],
      ).rotation.z = -0.66 + (j % 3) * 0.18;
    }
  }
  const rose = "#ff7596", mint = "#68cfc0";
  function heart(p, x, y, z, size) {
    const a = group(p, x, y, z);
    a.scale.setScalar(size);
    for (const side of [-1, 1])
      ball(a, 0.22 * side, 0, 0, 0.36, 0.58, 0.19, "#ed436b").rotation.z = -side * 0.64;
  }
  function bunnyEars(p, x, y, z, scale) {
    const pair = group(p, x, y, z);
    pair.scale.setScalar(scale);
    for (const side of [-1, 1]) {
      const ear = group(pair, side * 0.49);
      ear.rotation.z = -side * 0.23;
      ball(ear, 0, 0, 0, 0.29, 0.69, 0.22, white);
      ball(ear, 0, 0.03, 0.15, 0.16, 0.48, 0.1, "#ffaabe");
    }
  }
  function decorateRoom(p) {
    const ask = filter === questionRoom;
    // Scalloped awning and a little greeter by the entrance.
    for (let i = 0; i < 21; i++) {
      const color = i % 2 ? white : ask ? mint : rose;
      const x = (i - 10) * 1.14;
      box(p, x, 6, -7.36, 1.15, 0.21, 1.32, color, 0.09).rotation.x = 0.29;
      ball(p, x, 5.8, -6.78, 0.575, 0.48, 0.15, color);
    }
    const pal = group(p, 10.35, 0, 5.65);
    pal.rotation.y = 0.18;
    shade(pal, 0, 0, 5.2, 3.3);
    if (ask) {
      ball(pal, 0, 1.36, 0, 1.24, 1.29, 1.04, white);
      for (const side of [-1, 1]) {
        ball(pal, side * 1.04, 0.94, 0, 0.86, 0.86, 0.87, white);
        ball(pal, side * 0.54, 0.31, 0.54, 0.42, 0.28, 0.46, "#ffc464");
      }
      for (let j = 0; j < 3; j++) {
        const key = "rainbow" + j;
        if (!geos.has(key))
          geos.set(key, new T.TorusGeometry(1.15 + j * 0.24, 0.135, 8, 32, Math.PI));
        mesh(pal, geos.get(key), [mint, "#ffcd64", rose][j], 0, 1.93, -0.39);
      }
    } else {
      box(pal, 0, 0.25, 0, 3, 0.5, 2.28, "#cf496a", 0.24);
      box(pal, 0, 1.75, 0, 2.74, 3, 1.98, rose, 0.44);
      bunnyEars(pal, 0, 3.53, 0, 1.18);
      box(pal, 0, 2.48, 1, 2.04, 0.46, 0.12, white, 0.06);
      box(pal, 0, 2.48, 1.07, 1.76, 0.21, 0.09, dark, 0.04);
      heart(pal, 0, 0.83, 1, 0.48);
    }
    for (const side of [-1, 1]) {
      ball(pal, side * 0.43, 1.63, 1, 0.1, 0.155, 0.08, dark);
      ball(pal, side * 0.76, 1.4, 1, 0.23, 0.11, 0.065, ask ? "#ffb3bf" : "#ffced6");
      ball(pal, side * 0.07, 1.43, 1.06, 0.09, 0.046, 0.05, dark).rotation.z = side * 0.41;
    }
  }
  function build() {
    if (room3) scene.remove(room3);
    let p = (room3 = group(scene)),
      wall = filter === questionRoom ? "#91e2d8" :
        quietRoom() ? "#b9afe0" : inLounge() ? "#ffbacc" : filter === readingRoom ? "#ffc4d3" : ["#f5ccaf", "#aedacb", "#d5c6e8"][prefs.theme];
    const tiles = specialRoom() ? ["#ffe1ba", "#ffdab2", "#ffe6c5", "#ffdfbe"] :
      ["#edba88", "#e8af81", "#f1c697", "#f0be91"];
    if (specialRoom()) decorateRoom(p);
    box(p, 0, -0.53, 0, 24.5, 0.87, 16.5, wood, 0.22);
    for (let j = 0; j < 20; j++)
      for (let i = 0; i < 4; i++)
        box(
          p,
          -9 + i * 6,
          -0.08,
          -7.6 + j * 0.8,
          5.985,
          0.15,
          0.786,
          tiles[
            (i * 7 + j * 5 + Math.floor(j / 3)) % 4
          ],
        );
    box(p, 0, 3, -8, 24.45, 6, 0.4, wall, 0.09);
    box(p, -12, 3, 0, 0.4, 6, 16.4, wall, 0.09);
    for (let y of [0.24, 6]) {
      box(p, 0, y, -7.94, 24.5, 0.33, 0.58, wood, 0.07);
      box(p, -11.94, y, 0, 0.58, 0.33, 16.42, wood, 0.07);
    }
    for (let x of [-7, 0, 7]) {
      let a = group(p, x, 3.35, -7.66);
      box(a, 0, 0, 0, 5.35, 4, 0.24, wood, 0.1);
      box(a, 0, 0, 0.15, 5, 3.64, 0.12, quietRoom()?"#6865ac":"#91d7f5");
      if (quietRoom()) {
        ball(a,1.33,0.88,0.24,0.54,0.54,0.03,"#ffdf8f");
        ball(a,1.51,1.02,0.28,0.48,0.48,0.03,"#6865ac");
        for (let i=0;i<7;i++) {
          const star=group(a,-2+i*0.57,Math.sin(i*2.6)*1.1,0.28);
          box(star,0,0,0,0.05,0.27,0.03,cream);
          box(star,0,0,0,0.2,0.05,0.03,cream);
        }
      } else for (let j = 0; j < 3; j++)
        ball(
          a,
          -1.5 + j * 0.56,
          0.85 + (j % 2) * 0.22,
          0.23,
          0.59,
          0.32,
          0.06,
          white,
        );
      for (let j = 0; j < 9; j++)
        ball(
          a,
          -2 + j * 0.5,
          -1.6,
          0.29,
          0.52,
          0.5 + Math.cos(j * 7) * 0.22,
          0.13,
          j % 2 ? "#9cc876" : "#72aa80",
        );
      for (let j of [-2.5, 0, 2.5]) box(a, j, 0, 0.42, 0.14, 3.8, 0.17, cream);
      box(a, 0, 0.1, 0.42, 5, 0.12, 0.17, cream);
      box(a, 0, -1.88, 0.35, 5.7, 0.23, 0.79, cream, 0.07);
    }
    for (let j = 0; j < 2; j++) {
      let a = group(p, -11, 0, -5 + j * 4.2);
      a.rotation.y = Math.PI / 2;
      shade(a, 0, 0, 5, 2);
      box(a, 0, 1.8, 0, 3.65, 3.6, 1.15, wood, 0.08);
      for (let row = 0; row < 3; row++) {
        box(a, 0, 0.64 + row * 1.12, 0.56, 3.4, 1, 0.12, "#78483e");
        for (let i = 0; i < 9; i++) {
          let h = 0.53 + (((i + row) * 7) % 5) * 0.09;
          box(
            a,
            -1.46 + i * 0.35,
            0.16 + row * 1.12 + h / 2,
            0.69,
            0.32,
            h,
            0.46,
            palette[(i + row) % 8],
            0.025,
          );
        }
      }
    }
    let sofa = group(p, -10.25, 0, 4.45);
    sofa.rotation.y = Math.PI / 2;
    shade(sofa, 0, 0, 6.8, 3.6);
    box(sofa, 0, 0.62, 0, 5, 1, 2.4, "#cb766c", 0.27);
    box(sofa, 0, 1.44, -0.8, 5, 2, 0.78, "#e79684", 0.32);
    for (let x of [-1, 1]) {
      box(sofa, x, 1.14, 0.2, 1.95, 0.48, 1.65, "#ffb59b", 0.2);
      box(sofa, x * 2.34, 1, 0, 0.58, 1.53, 2.5, "#ec9384", 0.2);
      box(sofa, x * 1.33, 1.7, -0.14, 1, 0.93, 0.4, cream, 0.2).rotation.z =
        0.3 * x;
    }
    if (inLounge() || quietRoom() || prefs.plants)
      for (let [x, z, s] of [
        [10, -6, 1.4],
        [-9, -6, 1],
        [10, 6, 1.1],
        [-10, 1.29, 0.94],
      ])
        if (!specialRoom() || x !== 10 || z !== 6) plant(p, x, z, s);
    if (quietRoom()) {
      sleepyCorner(p);
      return;
    }
    if (inLounge()) {
      picnic(p);
      return;
    }
    if (prefs.rug) {
      box(p, 0, 0.015, 5.38, 13, 0.06, 4.3, filter === questionRoom ? mint : filter === readingRoom ? "#ff9cb7" : prefs.rugColor, 0.03);
      if (specialRoom()) {
        for (const x of [-5, -3.5, 3.5, 5]) {
          for (let j = 0; j < 5; j++)
            ball(p, x + 0.34 * Math.sin(j * 1.257), 0.06, 5.4 + 0.34 * Math.cos(j * 1.257), 0.25, 0.035, 0.25, cream);
          ball(p, x, 0.1, 5.4, 0.22, 0.04, 0.22, "#ffb536");
        }
      }
      for (let z of [3.5, 7.25]) box(p, 0, 0.05, z, 12.8, 0.01, 0.085, cream);
    }
    if (prefs.table) {
      const x = prefs.tableX;
      shade(p, x, 5.8, 5.2, 2.8);
      for (const side of [-1, 1])
        box(p, x + side * 1.3, 0.52, 5.8, 0.28, 1, 0.94, wood, 0.06);
      box(p, x, 1.08, 5.8, 3.8, 0.23, 1.48, cream, 0.11);
      box(p, x + 0.56, 1.22, 5.8, 0.96, 0.06, 0.65, "#b9b6ee", 0.025);
      for (let j = 0; j < 2; j++)
        box(
          p,
          x - 0.85 + j * 0.46,
          1.39,
          5.8,
          0.32,
          0.41,
          0.32,
          palette[j],
          0.08,
        );
    }
    if (prefs.cat) {
      let cat = group(p, -7.3, 0, 5.7);
      shade(cat, 0, 0, 3, 2);
      ball(cat, 0, 0.4, 0, 1, 0.53, 0.66, "#f5af60");
      ball(cat, -0.6, 0.56, 0.35, 0.54, 0.47, 0.42, cream);
      for (let j of [-1, 1]) {
        ball(cat, -0.6 + j * 0.31, 0.94, 0.31, 0.14, 0.24, 0.13, wood);
        ball(cat, -0.6 + j * 0.2, 0.58, 0.74, 0.07, 0.035, 0.04, dark);
      }
    }
  }
  const skins = new Map(),
    parts = new Map();
  const ink = new T.MeshBasicMaterial({ color: "#493035", side: T.BackSide });
  const coat = [
    "#fffdfc",
    "#fffefd",
    "#ffefc7",
    "#fffeff",
    "#fff1d4",
    "#fff5e7",
    "#fff6dd",
    "#ffece4",
  ];
  const cap = (b) => (b ? "#78a7c1" : "#acdced");
  // Use a continuous texture across the cheeks, with a separate back hemisphere.
  function shape(type) {
    if (parts.has(type)) return parts.get(type);
    const geo = new T.SphereGeometry(
      1,
      type === "head" ? 64 : 28,
      type === "head" ? 40 : 20,
    );
    const { position: v, uv } = geo.attributes;
    let colors = [];
    for (let i = 0; i < v.count; i++) {
      let x = v.getX(i),
        y = v.getY(i),
        z = v.getZ(i);
      if (type === "head") {
        let w = 1 - 0.045 * y;
        x *= w;
        z *= w;
        if (y < 0) y *= 1 - 0.08 * y * y;
        const back = uv.getX(i) > 0.5;
        const cheek = x * (0.82 + 0.18*x*x);
        uv.setXY(i, back ? 0.75 - cheek * 0.229 : 0.25 + cheek * 0.229, 0.5 + y * 0.39);
      }
      if (type === "catEar") {
        x *= 1 - 0.62 * y;
        z *= 1 - 0.58 * y;
      }
      if (type === "body") {
        x *= 1 + 0.08 * y;
        z *= 1 + 0.16 * y;
      }
      if (type === "bunny") {
        x *= 1 + 0.17 * y;
        z *= 1 + 0.13 * y;
      }
      v.setXYZ(i, x, y, z);
      let a = Math.pow(
        Math.max(0, 0.43 - y * 0.63 - z * 0.36 - x * 0.12),
        1.65,
      );
      colors.push(1 - 0.13 * a, 1 - 0.29 * a, 1 - 0.25 * a);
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
            "M-50 -54H150V-15H41Q19 -6 0 -19Q-19 -6 -41 -15H-50Z",
          );
          g.fill(hair);
          if (big) {
            g.lineWidth = 1.45;
            g.strokeStyle = "#442b30";
            g.stroke(hair);
          }
        }
        if (k === 5) {
          let fade = g.createRadialGradient(0, -36, 4, 0, -36, 18);
          fade.addColorStop(0, "#df9163");
          fade.addColorStop(1, "#edb79900");
          g.fillStyle = fade;
          g.fillRect(-23, -50, 46, 35);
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
  function actor(s, i, x, z) {
    const a = group(room3, x, 0, z),
      body = group(a),
      k = s.color,
      b = s.big,
      fur = coat[k];
    shade(a, 0, 0, 3.1, 2.1);
    const feet = [],
      arms = [];
    const dressed = wearsBib(k, b);
    plush(
      body,
      "body",
      0,
      1.105,
      0,
      1.055,
      0.945,
      1.035,
      dressed ? palette[k] : fur,
    );
    if (dressed) {
      plush(body, "round", 0, 0.86, 0.735, 0.62, 0.49, 0.345, "#fffdfa", 0.018);
      for (let j of [-1, 1])
        plush(
          body,
          "round",
          j * 0.065,
          0.72,
          1.068,
          0.085,
          0.125,
          0.02,
          palette[k],
          0,
        ).rotation.z = -j * 0.65;
    }
    const skull = group(body, 0, 1.84, 0);
    const head = plush(
      skull,
      "head",
      0,
      0,
      0,
      1.27,
      1.09,
      1.145,
      face(k, b, false),
      0.064,
    );
    for (let j of [-1, 1]) {
      feet.push(
        plush(
          body,
          "round",
          j * (b ? 0.32 : 0.41),
          0.19,
          0.28,
          0.18,
          0.24,
          0.235,
          fur,
          0.041,
        ),
      );
      arms.push(
        plush(body, "round", j * 0.935, 1, 0.55, 0.165, 0.195, 0.173, fur, 0.043),
      );
      if (k === 0 || k === 3) {
        let m = k === 3;
        plush(
          skull,
          "round",
          j * (m ? 0.715 : 0.66),
          m ? 0.96 : 1.04,
          m ? 0.015 : -0.035,
          m ? 0.304 : 0.191,
          m ? 0.295 : 0.213,
          0.185,
          fur,
          0.056,
        );
        if (m)
          plush(
            skull,
            "round",
            j * 0.73,
            0.96,
            0.157,
            0.127,
            0.135,
            0.045,
            "#c2dfed",
            0,
          );
      }
      if (k === 1)
        plush(
          skull,
          "catEar",
          j * 0.69,
          0.917,
          0.02,
          0.37,
          0.396,
          0.353,
          cap(b),
          0.05,
        ).rotation.z = j * 0.02;
      if (k === 2) {
        const ear = group(skull, j * (b ? 0.222 : 0.19), b ? 1.37 : 1.055, 0);
        ear.rotation.z = b ? 0.085 - j * 0.065 : -0.32;
        plush(
          ear,
          "bunny",
          0,
          0,
          0,
          0.193,
          b ? 0.738 : 0.315,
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
          b ? 0.583 : 0.214,
          0.084,
          "#ffbdc0",
          0,
        );
      }
      if (k === 6)
        for (let n = 0; n < 4; n++)
          plush(
            skull,
            "round",
            j * 1.158,
            0.495 - n * 0.29,
            0,
            0.27,
            0.27,
            0.32,
            "#f1bd86",
            0.036,
          );
      if (k === 7) {
        plush(
          skull,
          "round",
          j * 0.7,
          0.97,
          0,
          0.29,
          0.31,
          0.25,
          "#d4f0ff",
          0.039,
        );
        plush(
          skull,
          "round",
          j * 0.97,
          1,
          0,
          0.17,
          0.19,
          0.17,
          "#d4f0ff",
          0.034,
        );
      }
      if (k === 5)
        plush(skull, "round", j * 1.024, 0.59, 0, 0.13, 0.11, 0.14, fur, 0.035);
    }
    if (k === 7) plush(skull, "head", 0, 0, -0.22, 1.44, 1.2, 1.04, "#c0e1f2");
    if (k === 4)
      for (let n = 0; n < 21; n++) {
        let f = n * 0.225 - 2.25;
        plush(
          skull,
          "round",
          1.307 * Math.sin(f),
          1.06 * Math.cos(f),
          0,
          0.024,
          0.069,
          0.03,
          "#836253",
          0,
        ).rotation.z = -f;
      }
    a.traverse((o) => {
      if (o.isMesh && o.material !== shadow) {
        o.userData.i = i;
        pick.push(o);
      }
    });
    return { a, body, arms, feet, head, k, b, x, z, path: [], s };
  }

  function cookie(p) {
    ball(p,0,0,0,0.53,0.53,0.16,"#b86839");
    ball(p,0,0.04,0.06,0.49,0.49,0.14,"#ffca77");
    for (const [x,y] of [[0,0],[-0.27,0.2],[0.14,0.32],[0.3,-0.09],[-0.13,-0.23]])
      ball(p,x,y,0.19,0.071,0.07,0.045,"#814434");
  }
  let ambient, napClock=0;
  const napAnimations=[];
  function sleepyCorner(p,mini=false) {
    const bed=group(p,-1.2,0,-0.45);
    bed.scale.setScalar(0.94);
    shade(bed,0,0,9.6,6.7);
    ball(bed,0,0.29,0,4.25,0.56,3.25,"#bf8dc8");
    ball(bed,0,0.56,0,4.16,0.52,3.13,"#f7b6ce");
    ball(bed,0,0.77,0,3.8,0.37,2.82,cream);
    for(let i=0;i<14;i++){
      const theta=i*Math.PI/7;
      ball(bed,3.92*Math.sin(theta),0.78,2.93*Math.cos(theta),0.14,0.12,0.14,white);
    }
    const cat=group(bed,0,1,0);
    cat.rotation.y=0.32;
    const honey="#f4a04f", stripe="#d87a39";
    const tummy=group(cat,0.6,0.89,-0.45);
    ball(tummy,0,0,0,2.12,1.17,1.56,honey);
    for(let j=-1;j<=1;j++)
      ball(tummy,j*0.62,1.055-j*j*0.058,-0.2,0.16,0.15,0.61,stripe);
    const tail=group(cat,1.94,0.56,0.24);
    for(let i=0;i<8;i++) {
      const t=i/7*Math.PI*0.78;
      ball(tail,0.85*Math.cos(t)-0.42,0,1.31*Math.sin(t),0.49,0.45,0.48,i>=6?cream:i%3===2?stripe:honey);
    }
    const head=group(cat,-1.15,1.11,0.37);
    head.rotation.x=-0.32;
    head.rotation.z=-0.15;
    ball(head,0,0,0,1.55,1.22,1.2,honey);
    ball(head,0,-0.31,0.4,1.44,0.93,0.9,cream);
    for(const side of [-1,1]){
      const ear=group(head,side*0.98,0.93,0.02);
      ear.rotation.z=-side*0.45;
      ball(ear,0,0,0,0.44,0.73,0.32,honey);
      ball(ear,0,0,0.22,0.25,0.49,0.15,"#ff9d9d");
      for(const j of [-1,1])
        ball(head,side*0.61+j*0.095,-0.04,1.14-side*j*0.055,0.15,0.049,0.065,dark).rotation.z=j*0.29;
      ball(head,side*0.9,-0.28,1.11,0.22,0.105,0.066,"#ffa1a6");
      ball(head,side*0.087,-0.38,1.307,0.11,0.04,0.035,dark).rotation.z=-side*0.42;
      ball(cat,-1.22+side*0.54,0.35,1.52,0.51,0.35,0.49,white);
    }
    ball(head,0,-0.27,1.3,0.12,0.08,0.07,"#7c4a4a");
    const snores=[0,1,2].map(i=>{
      const z=group(bed,-2.47-i*0.52,4+i*0.78,0.2);
      z.rotation.y=0.45;
      for(const y of [-0.25,0.25]) box(z,0,y,0,0.65,0.13,0.12,"#71559e");
      box(z,0,0,0,0.14,0.76,0.12,"#71559e").rotation.z=-0.8;
      return z;
    });
    const bot=group(p);
    shade(bot,0,0,4.4,3);
    ball(bot,0,0.39,0,1.42,0.41,1.38,"#478c90");
    ball(bot,0,0.69,0,1.47,0.56,1.43,"#84e1cd");
    ball(bot,0,0.91,0,1.31,0.44,1.29,white);
    box(bot,0,0.87,1.17,1.69,0.64,0.37,"#354262",0.18);
    const brushes=[],eyes=[];
    for(const side of [-1,1]){
      ball(bot,side*0.79,1.33,0,0.27,0.43,0.24,mint).rotation.z=-side*0.41;
      eyes.push(ball(bot,side*0.35,0.89,1.38,0.068,0.14,0.046,"#8ffff2"));
      ball(bot,side*0.61,0.77,1.36,0.1,0.045,0.04,rose);
      const brush=group(bot,side*1.17,0.14,0.87);
      for(let j=0;j<3;j++) box(brush,0,0,0,1.16,0.08,0.105,"#71608c").rotation.y=j*Math.PI/3;
      brushes.push(brush);
    }
    heart(bot,0,1.39,0.12,0.46);
    const trail=[0,1,2].map(()=>{
      const star=group(p);
      box(star,0,0,0,0.09,0.52,0.08,white);
      box(star,0,0,0,0.39,0.09,0.08,"#ffe395");
      return star;
    });
    function track(o,t,y) {
      o.position.set(0.6+7.55*Math.cos(t),y,-0.25+5.28*Math.sin(t));
    }
    napAnimations.push(clock=>{
      const t=clock*0.34+0.36;
      track(bot,t,0);
      bot.rotation.y=0.42+Math.sin(t*2)*0.64;
      brushes.forEach((b,i)=>b.rotation.y=clock*(i?9:-9));
      eyes.forEach(e=>e.scale.y=clock%4.3>4.1?0.022:0.14);
      trail.forEach((s,i)=>{
        track(s,t-0.26-i*0.125,0.26);
        s.scale.setScalar(0.77+0.5*Math.sin(clock*5+i*2));
      });
      tummy.scale.y=1+0.065*Math.sin(clock*2.1);
      head.position.y=1.11+0.057*Math.sin(clock*2.1);
      tail.rotation.y=0.11*Math.sin(clock*1.6);
      snores.forEach((z,i)=>{
        z.position.y=4+i*0.78+0.16*Math.sin(clock*2-i);
        z.scale.setScalar(0.75+i*0.11+0.14*Math.sin(clock*2-i));
      });
    });
    if (mini) p.scale.setScalar(0.31);
  }
  const meadow = new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:tex(768,g=>{
    g.translate(384,384);
    for (const [r,color] of [[372,"#76bea7"],[361,"#fff9d4"],[345,"#b3e8c8"]]) {
      g.beginPath(); g.arc(0,0,r,0,Math.PI*2); g.fillStyle=color; g.fill();
    }
    g.setLineDash([8,9]);
    g.lineWidth=4;g.strokeStyle="#80c5a9";
    g.beginPath();g.arc(0,0,329,0,Math.PI*2);g.stroke();
    for(let j=0;j<13;j++){
      g.save();
      g.rotate(j*Math.PI*2/13);
      g.translate(274,0);
      for(let i=0;i<5;i++){
        g.rotate(Math.PI*2/5);
        g.beginPath();g.ellipse(0,18,10,17,0,0,2*Math.PI);
        g.fillStyle=j%3?"#fffdf2":"#ffced6";g.fill();
      }
      g.beginPath();g.arc(0,0,10,0,2*Math.PI);g.fillStyle="#ffb443";g.fill();
      g.restore();
    }
  })});
  function picnic(p) {
    mesh(p,plane,meadow,0,0.02,-1.18,15.9,9.9).rotation.x=-Math.PI/2;
    for (const center of [-7,0,7]) {
      for (let j=-4;j<=4;j++) {
        const y=4.35+j*j*0.054;
        box(p,center+j*0.78,y,-6.98,0.85,0.044,0.05,wood).rotation.z=j*0.137;
        const color=["#ffe072","#ff89a8",mint,"#ba99ed"][Math.abs(j+4)%4];
        ball(p,center+j*0.78,y-0.18,-6.93,0.18,0.22,0.15,color);
        ball(p,center+j*0.78-0.045,y-0.12,-6.8,0.045,0.057,0.03,white);
      }
    }
    const butterfly=group(p);
    const wings=[-1,1].map(side=>{
      const wing=group(butterfly);
      ball(wing,side*0.25,0.13,0,0.28,0.34,0.08,"#ea75a7").rotation.z=-side*0.6;
      ball(wing,side*0.18,-0.17,0,0.19,0.18,0.08,"#fdab63");
      ball(wing,side*0.31,0.21,0.08,0.12,0.15,0.03,cream);
      return wing;
    });
    ball(butterfly,0,0,0,0.07,0.3,0.08,dark);
    const kitty=group(p,-7.55,0,5.45);
    const honey="#f6af61";
    shade(kitty,0,0,3,2.2);
    ball(kitty,0,0.48,0,1.1,0.58,0.69,honey);
    const tail=group(kitty,0.79,0.6,0);
    ball(tail,0.43,0,0,0.65,0.17,0.17,honey);
    ball(tail,0.94,0,0,0.2,0.17,0.17,cream);
    const head=group(kitty,-0.45,0.79,0.43);
    ball(head,0,0,0,0.73,0.62,0.62,cream);
    for(const side of [-1,1]) {
      ball(head,side*0.43,0.5,0,0.19,0.31,0.16,honey).rotation.z=-side*0.25;
      ball(head,side*0.26,0,0.58,0.11,0.032,0.035,dark);
      ball(head,side*0.39,-0.1,0.51,0.09,0.05,0.03,rose);
    }
    ball(head,0,-0.09,0.61,0.07,0.04,0.03,dark);
    ambient=t=>{
      butterfly.position.set(7.6*Math.sin(t*0.46),2.6+0.7*Math.cos(t*2.4),-4.7+1.45*Math.sin(t*0.89));
      butterfly.rotation.z=0.45*Math.cos(t*1.8);
      wings.forEach((wing,i)=>wing.rotation.y=(i?1:-1)*(0.6+0.55*Math.sin(t*15)));
      tail.rotation.z=0.35+0.31*Math.sin(t*2.2);
      head.position.y=0.79+0.04*Math.sin(t*2);
    };
    plant(p,9,2,1.1);
    for (let j=0;j<5;j++) {
      const x=(j-2)*2.75;
      ball(p,x,0,5.4,1.85,0.07,1.9,"#ff8daf");
      ball(p,x,0.05,5.4,1.67,0.06,1.75,"#ffd6dc");
    }
    for (const x of [-4.4,0,4.4]) {
      const table=group(p,x,0,5.45);
      ball(table,0,0.47,0,1.45,0.56,0.89,"#cf8257");
      ball(table,0,0.89,0,2.04,0.24,1.22,cream);
      const plate=group(table,-0.48,1.13,0);
      ball(plate,0,0,0,0.91,0.08,0.76,mint);
      for (let i=0;i<3;i++) {
        const snack=group(plate,0.06*i,0.13+i*0.18,0);
        snack.rotation.x=-1.57;
        snack.scale.setScalar(0.8);
        cookie(snack);
      }
      const cup=group(table,0.9,1.47,0);
      ball(cup,0.38,0,0,0.23,0.24,0.1,rose);
      box(cup,0,0,0,0.74,0.76,0.74,rose,0.19);
      ball(cup,0,0.38,0,0.32,0.035,0.32,"#854436");
      heart(cup,0,0,0.38,0.21);
    }
    if (!people.length) {
      const pillow=group(p,0,0,-1);
      ball(pillow,0,0.2,0,3.2,0.44,2.25,rose);
      ball(pillow,0,0.46,0,3,0.35,2.1,cream);
      const letter=group(pillow,0,1.5,0);
      letter.rotation.x=-0.32;
      box(letter,0,0,0,3.2,2,0.23,white,0.12);
      for (const side of [-1,1])
        box(letter,side*0.74,0.48,0.13,1.73,0.09,0.05,rose).rotation.z=side*0.54;
      heart(letter,0,0,0.22,0.77);
    }
  }
  function loungeActor(s,i) {
    const state=loungeState.friends.get(guestKey(s));
    const a=actor(s,i,state.x,state.z);
    a.a.scale.setScalar(loungeState.scale);
    a.motion=state;
    a.facing=angle;
    a.props=new Map();
    return a;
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
  let loungeClock=0;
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
  function desk3(x, z, i) {
    let a = group(room3, x, 0, z);
    shade(a, 0, 0, 6, 2.9);
    for (let j of [-1, 1])
      box(a, 1.78 * j, 0.62, 0, 0.34, 1.24, 1.39, wood, 0.06);
    box(a, 0, 1.22, 0, 4.8, 0.23, 1.88, "#d38c58", 0.1);
    box(a, 0, 1.34, 0, 4.84, 0.095, 1.9, "#ffcd91", 0.045);
    box(a, 0, 1.45, -0.19, 1.73, 0.1, 0.94, dark, 0.04);
    let lid = group(a, 0, 1.88, 0.25);
    lid.rotation.x = 0.16;
    box(lid, 0, 0, 0, 1.7, 1.04, 0.1, "#565472", 0.05);
    ball(lid, 0, 0, 0.06, 0.105, 0.1, 0.025, white);
    box(a, 1.58, 1.65, 0, 0.41, 0.55, 0.41, palette[i], 0.12);
    ball(a, 1.8, 1.65, 0, 0.14, 0.14, 0.07, palette[i]);
    for (let j = 0; j < 3; j++)
      box(
        a,
        -1.61,
        1.45 + j * 0.135,
        0.06,
        0.92,
        0.13,
        0.69,
        palette[(i + j + 1) % 8],
        0.036,
      ).rotation.y = j * 0.08;
    blocks.push([x, z]);
  }
  const questionMark = new T.MeshBasicMaterial({
    transparent: true,
    map: tex(128, (g) => {
      g.font = "bold 122px Arial";
      g.textAlign = "center";
      g.fillStyle = "#126961";
      g.fillText("?", 64, 107);
    }),
  });
  let anchors = [], destinationZoom = 1, glideState = null;
  function buildMap(entries) {
    if (room3) scene.remove(room3);
    room3 = group(scene);
    const tower = atlas.level === "building";
    const office = atlas.level === "floor";
    const colors = ["#71d4be", "#ffac86", "#b7a1ef", "#fc92af", "#88c8f1", "#ffd468"];
    anchors = [];
    if (!tower) {
      box(room3, 0, -0.5, 0, 25, 0.9, 17, "#73b7a2", 0.4);
      box(room3, 0, -0.1, 0, 24.95, 0.32, 16.95, "#b3e4bd", 0.15);
      box(room3, 0, 0.08, 0, 24, 0.08, 1.3, cream);
      for (const x of [-11.55, 11.55])
        for (const z of [-7, -1.6, 1.6, 7]) plant(room3, x, z, 0.63);
    }
    entries.forEach((entry, i) => {
      const slot = entry.slot ?? i;
      const x = tower ? 0 : (slot % 3 - 1) * 7.65;
      const y = tower ? (i - 1.5) * 4.7 : 0.12;
      const z = tower ? 0 : (Math.floor(slot / 3) - 0.5) * 7.5;
      const unit = group(room3, x, y, z);
      const color = entry.sleeping ? "#afa4df" : colors[(entry.office ?? slot) % colors.length];
      const width = tower ? 20 : 6.5, depth = tower ? 8 : 5.4;
      box(unit, 0, 0, 0, width, 0.58, depth, color, 0.2);
      box(unit, 0, 0.31, 0, width - 0.18, 0.13, depth - 0.2, "#ffe2b7", 0.06);
      const back = 0.25 - depth / 2;
      box(unit, 0, 2, back, width, 3.8, 0.38, color, 0.18);
      for (const side of [-1,1]) {
        box(unit, side * (width / 2 - 0.2), 1.97, 0, 0.36, 3.82, depth, color, 0.16);
        box(unit, side * (width / 2 - 0.2), 3.92, 0, 0.43, 0.18, depth, white, 0.07);
      }
      for (const pos of tower ? [-6,0,6] : [0]) {
        box(unit, pos, 2.35, back + 0.21, 3.9, 2.38, 0.16, white, 0.07);
        box(unit, pos, 2.35, back + 0.31, 3.5, 2, 0.1, entry.sleeping?"#6865ac":"#96d9f1", 0.04);
        box(unit, pos, 2.35, back + 0.39, 0.12, 2, 0.1, white);
        box(unit, pos, 2.35, back + 0.39, 3.5, 0.12, 0.1, white);
        const desk = group(unit, pos, 0.39, 0.6);
        if (entry.sleeping) {
          desk.position.z=0;
          sleepyCorner(desk,true);
          continue;
        }
        if (entry.floor === 4) {
          ball(desk,0,0,0,2.45,0.13,1.55,cream);
          ball(desk,0,0.55,0,1.55,0.62,1,rose);
          box(desk,0,1.26,0.4,2,1.2,0.2,white,0.08);
          heart(desk,0,1.3,0.56,0.56);
          continue;
        }
        box(desk, 0, 0.02, 0.24, 4.3, 0.05, 2.35, color);
        for (const side of [-1,1]) box(desk, side * 1.2, 0.54, 0, 0.24, 1, 1, wood);
        box(desk, 0, 1, 0, 3.24, 0.26, 1.46, cream, 0.1);
        box(desk, 0, 1.55, 0, 1.26, 0.88, 0.14, dark, 0.06);
        box(desk, 0, 1.56, 0.08, 1.05, 0.67, 0.05, "#a4e9ed");
        ball(desk, 1, 1.35, 0, 0.21, 0.25, 0.21, rose);
        if (tower || office) plant(unit, pos - 2.2, 1.5, 0.49);
      }
      if (tower) {
        box(unit, 0, 4, 0, width + 0.4, 0.35, depth + 0.36, color, 0.16);
        for (let j = -9; j <= 9; j++)
          ball(unit, j, 3.8, 4.1, 0.51, 0.42, 0.26, j % 2 ? white : color);
        if (i === 3) bunnyEars(unit, 0, 4.7, 0, 1.6);
      } else if (office) {
        box(unit, 0, 4.04, 0, width + 0.4, 0.38, depth + 0.4, color, 0.17);
        bunnyEars(unit, 0, 4.45, 0, 0.95);
        for (let j = -3; j <= 3; j++)
          ball(unit, j, 3.8, 2.9, 0.51, 0.4, 0.22, j % 2 ? white : color);
      } else {
        heart(unit, -2.2, 1.2, 1.6, 0.72);
      }
      anchors.push(new T.Vector3(x, y + (tower ? 1.25 : office ? 5.3 : 4.25), z + (tower ? 4.4 : 0)));
      unit.traverse(o => {
        if (o.isMesh && o.material !== shadow) {
          o.userData.i = i;
          pick.push(o);
        }
      });
    });
  }
  function glide(inward, leaving, target) {
    return new Promise(resolve => {
      const factor = inward === leaving ? 1.38 : 0.76;
      const aim = leaving && inward && anchors[target] ? anchors[target].clone() : focus.clone();
      glideState = { start: performance.now(), duration: leaving ? 195 : 300, leaving,
        origin: focus.clone(), aim, from: leaving ? zoom3 : factor, to: leaving ? zoom3 * factor : 1, resolve };
      destinationZoom = glideState.to;
    });
  }
  function advanceCamera(t, dt) {
    if (glideState) {
      const g = glideState;
      const p = T.MathUtils.clamp((t - g.start) / g.duration, 0, 1);
      const k = g.leaving ? p * p : 1 - (1 - p) ** 3;
      zoom3 = g.from + (g.to - g.from) * k;
      focus.lerpVectors(g.origin, g.aim, k * 0.74);
      $("#stage").style.opacity = g.leaving ? 1 - k : k;
      if (p === 1) {
        glideState = null;
        g.resolve();
      }
      camera();
    } else if (zoom3 !== destinationZoom) {
      const previous = zoom3;
      zoom3 += (destinationZoom - zoom3) * (1 - Math.exp(-dt * 16));
      if (Math.abs(destinationZoom - zoom3) < 0.002) zoom3 = destinationZoom;
      if (wheelAnchor) panView(wheelAnchor.x * (previous / zoom3 - 1), wheelAnchor.y * (previous / zoom3 - 1));
      camera();
    }
  }

  function sync() {
    // Release the previous room's prop graph when leaving the lounge.
    if (!inLounge()) ambient=null;
    if (mapping() && !inLounge()) {
      const entries = places();
      const key = JSON.stringify([atlas.level, atlas.floor, entries]);
      if (layout !== key) {
        napAnimations.length=0;
        layout = key;
        pointer = null;
        crew = [];
        pick = [];
        buildMap(entries);
        reset();
      }
      return;
    }
    anchors = [];
    const key = JSON.stringify([
      inLounge() ? loungeState.roster : null, !!quietRoom(), filter === readingRoom, filter === questionRoom,
      people.map((s) => [s.ID, s.big, s.color, !!s.Unread, s.Status === questionRoom]),
      prefs.theme,
      prefs.rug,
      prefs.cat,
      prefs.plants,
      prefs.table,
      prefs.tableX,
      prefs.rugColor,
    ]);
    if (key !== layout) {
      pointer = null;
      napAnimations.length=0;
      if (!inLounge() && !quietRoom()) $("#hint").textContent = filter === readingRoom
        ? "클릭하면 Codex 열기 · 목록에서 ‘읽었어요’를 누르면 자리로 돌아가요"
        : filter === questionRoom ? (people.some(s => s.OrcaOnly) ? "말풍선을 눌러 요청이 온 앱을 확인하세요" : "말풍선을 눌러 Codex에서 답해 주세요")
        : people.some(away) ? "빈자리 이름표를 눌러 질문이나 답변을 확인하세요"
        : people.some(s => s.OrcaOnly) ? "Orca 캐릭터를 누르면 상태가 열려요" : "클릭하면 Codex 열기 · 드래그하면 이동";
      layout = key;
      build();
      crew = [];
      pick = [];
      blocks = [];
      let n = Math.max(2, Math.ceil(people.length / 2));
      people.forEach((s, i) => {
        if (inLounge()) {
          crew.push(loungeActor(s,i));
          return;
        }
        let x =
            n === 2
              ? (i < n ? [-3.5, 4.6] : [-4.4, 3.7])[i % 2]
              : [-6, 0, 6][i % 3],
          z = i < n ? -4.5 : 0.5;
        if (specialRoom() && people.length === 1) {
          x = 0;
          z = -1.35;
        }
        const member = away(s) ? { a: group(room3, x, 0, z), x, z } : actor(s, i, x, z);
        if (specialRoom()) {
          ball(room3, x, 0, z, 2.14, 0.095, 1.66, filter === questionRoom ? mint : rose);
          ball(room3, x, 0.045, z, 2, 0.075, 1.51, white);
          const prop = group(member.a, 0, 0.82, 1.24);
          if (filter === questionRoom) {
            member.bubble = prop;
            bunnyEars(prop, 0, 0.95, -0.08, 0.76);
            ball(prop, 0, 0, 0, 0.98, 0.86, 0.18, "#27ab9e");
            ball(prop, 0, 0, 0.06, 0.88, 0.76, 0.17, "#ecfffb");
            ball(prop, -0.58, -0.66, 0, 0.22, 0.21, 0.12, "#27ab9e");
            mesh(prop, plane, questionMark, 0, 0, 0.24, 1.46, 1.46);
          } else {
            prop.rotation.x = -0.28;
            box(prop, 0, 0, 0, 2.18, 1.36, 0.16, cream, 0.08);
            for (const side of [-1, 1])
              box(prop, side * 0.5, 0.29, 0.1, 1.16, 0.07, 0.06, wood).rotation.z = side * 0.55;
            heart(prop, 0, 0, 0.17, 0.54);
          }
          prop.traverse((o) => {
            if (o.isMesh) {
              o.userData.i = i;
              pick.push(o);
            }
          });
        } else {
          desk3(x, z + 1.65, i);
          if (away(s)) {
            const sign = group(member.a, 0, 2.95, 0);
            sign.rotation.x = -0.38;
            if (s.Unread) {
              box(sign, 0, 0, 0, 1.94, 1.18, 0.13, white, 0.06);
              for (const side of [-1,1])
                box(sign, side * 0.44, 0.27, 0.1, 1, 0.065, 0.04, rose).rotation.z = side * 0.55;
              heart(sign, 0, 0, 0.16, 0.48);
            } else {
              ball(sign, 0, 0, 0, 0.85, 0.75, 0.18, mint);
              mesh(sign, plane, questionMark, 0, 0, 0.21, 1.36, 1.36);
            }
            sign.traverse(o => {
              if (o.isMesh) {
                o.userData.i = i;
                pick.push(o);
              }
            });
          }
        }
        crew.push(member);
      });
    }
    crew.forEach((a, i) => {
      a.s = people[i];
      a.label = $("#labels").children[i];
    });
  }
  function camera() {
    let w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    if (canvas.width !== Math.floor(w * renderer.getPixelRatio()) || canvas.height !== Math.floor(h * renderer.getPixelRatio())) renderer.setSize(w, h, false);
    span =
      Math.max(
        25 * Math.abs(Math.cos(angle)) + 17 * Math.abs(Math.sin(angle)) + 1,
        ((Math.sin(tilt) *
          (25 * Math.abs(Math.sin(angle)) + 17 * Math.abs(Math.cos(angle))) +
          7 * Math.cos(tilt) +
          1) *
          w) /
          h,
      ) / zoom3;
    if (atlas.level === "building") span = Math.max(26, 27 * w / h) / zoom3;
    else if (mapping() && !inLounge()) span *= 1.1;
    cam.left = -span / 2;
    cam.right = span / 2;
    cam.top = (span * h) / w / 2;
    cam.bottom = -cam.top;
    cam.position
      .set(
        Math.sin(angle) * Math.cos(tilt),
        Math.sin(tilt),
        Math.cos(angle) * Math.cos(tilt),
      )
      .multiplyScalar(50)
      .add(focus);
    cam.lookAt(focus);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    $("#zoom").textContent = Math.round(zoom3 * 100) + "%";
  }
  let wheelAnchor;
  function magnify(v, event) {
    const rect = canvas.getBoundingClientRect();
    wheelAnchor = event && { x: event.clientX - rect.left - rect.width / 2,
      y: event.clientY - rect.top - rect.height / 2 };
    destinationZoom = T.MathUtils.clamp(v, 0.65, 3.5);
  }
  function panView(dx, dy) {
    const f = span / Math.max(1, canvas.clientWidth);
    const tower = atlas.level === "building";
    if (tower) {
      focus.y = T.MathUtils.clamp(focus.y + f * dy / Math.cos(tilt), -6, 11);
      dy = 0;
    }
    focus.x = T.MathUtils.clamp(
      focus.x - f * (dx * Math.cos(angle) + dy * Math.sin(angle) / Math.sin(tilt)), -12, 12);
    focus.z = T.MathUtils.clamp(
      focus.z + f * (dx * Math.sin(angle) - dy * Math.cos(angle) / Math.sin(tilt)), -8, 8);
  }
  function reset() {
    focus.set(0, 1.7, 0);
    angle = 0.44;
    tilt = 0.64;
    if (inLounge()) {
      angle = 0.15;
      tilt = 0.56;
    }
    if (atlas.level === "building") {
      angle = 0.29;
      tilt = 0.18;
      focus.y = 2.6;
    }
    destinationZoom = zoom3 = 1;
    camera();
  }
  const ray = new T.Raycaster(),
    floor = new T.Plane(new T.Vector3(0, 1, 0), 0);
  function cast(e) {
    let b = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(
        (2 * (e.clientX - b.left)) / b.width - 1,
        1 - (2 * (e.clientY - b.top)) / b.height,
      ),
      cam,
    );
    return ray.ray.intersectPlane(floor, new T.Vector3());
  }
  // Grid paths keep feet clear of desks and furniture.
  function walk(a, dest) {
    if (!a || !dest) return;
    const grid = (v) => [Math.round(v.x * 2), Math.round(v.z * 2)];
    let [tx, tz] = grid(dest),
      start = grid(a.a.position),
      q = [start],
      seen = new Set([start.join()]),
      best = start,
      dist = Infinity;
    for (let j = 0; j < q.length; j++) {
      let node = q[j],
        [x, z] = node,
        m = (x - tx) ** 2 + (z - tz) ** 2;
      if (m < dist) {
        best = node;
        dist = m;
      }
      if (!m) break;
      for (let [u, v] of [
        [x - 1, z],
        [x + 1, z],
        [x, z + 1],
        [x, z - 1],
      ]) {
        if (u < -16 || u > 19 || v < -12 || v > 14 || seen.has(u + "," + v))
          continue;
        if (specialRoom() && u > 14 && v > 6) continue;
        if (
          prefs.table &&
          Math.abs(u / 2 - prefs.tableX) < 2.75 &&
          Math.abs(v / 2 - 5.8) < 1.35
        )
          continue;
        if (
          blocks.some(
            ([bx, bz]) =>
              Math.abs(u / 2 - bx) < 3.1 && Math.abs(v / 2 - bz) < 1.55,
          )
        )
          continue;
        if (
          crew.some(
            (b) =>
              b !== a && !away(b.s) &&
              Math.hypot(u / 2 - b.a.position.x, v / 2 - b.a.position.z) < 2.2,
          )
        )
          continue;
        if ((Math.abs(u) > 16 && Math.abs(v) > 8) || (u < -12 && v > 8))
          continue;
        seen.add(u + "," + v);
        q.push([u, v, node]);
      }
    }
    let exact = dist === 0;
    a.path = [];
    while (best[2]) {
      a.path.unshift(new T.Vector3(best[0] / 2, 0, best[1] / 2));
      best = best[2];
    }
    if (exact && dest.x === a.x && dest.z === a.z) a.path.push(dest);
  }
  let pointer = null;
  function hitPlace(e) {
    cast(e);
    return ray.intersectObjects(pick, false)[0]?.object.userData.i;
  }
  canvas.oncontextmenu = (e) => e.preventDefault();
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary || ![0, 2].includes(e.button)) return;
    canvas.setPointerCapture(e.pointerId);
    pointer = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      rotate: e.button === 2 || e.shiftKey,
      hit: hitPlace(e),
    };
  };
  canvas.onpointermove = (e) => {
    if (!pointer || pointer.id !== e.pointerId) return;
    let dx = e.clientX - pointer.x,
      dy = e.clientY - pointer.y;
    if (!pointer.drag && Math.hypot(dx, dy) < 4) return;
    pointer.drag = true;
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    if (pointer.rotate) {
      angle = T.MathUtils.clamp(angle + dx * 0.005, -0.38, 1.37);
      tilt = T.MathUtils.clamp(tilt + dy * 0.005, atlas.level === "building" ? 0.18 : 0.26, 1.22);
    } else if (mapping() || pointer.hit === undefined) {
      panView(dx, dy);
    }
    camera();
  };
  canvas.onpointerup = (e) => {
    if (!pointer || pointer.id !== e.pointerId) return;
    if (!pointer.rotate && pointer.hit != null) {
      if (mapping() && !inLounge()) {
        if (!pointer.drag) choosePlace(pointer.hit);
        pointer = null;
        return;
      }
      const a = crew[pointer.hit];
      if (pointer.drag) { if (!inLounge() && !away(a.s)) walk(a, cast(e)); }
      else if (
        a &&
        Math.hypot(e.clientX - pointer.x, e.clientY - pointer.y) < 4
      )
        visit(a.s);
    }
    pointer = null;
  };
  canvas.onpointercancel = () => (pointer = null);
  $("#stage").onwheel = (e) => {
    e.preventDefault();
    magnify(destinationZoom * Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.045 : 0.0014)), e);
  };
  $("#plus").onclick = () => magnify(destinationZoom + 0.25);
  $("#minus").onclick = () => magnify(destinationZoom - 0.25);
  $("#zoom").onclick = reset;
  $("#return").onclick = () =>
    crew.forEach((a) => {
      if (!away(a.s)) walk(a, new T.Vector3(a.x, 0, a.z));
    });
  new ResizeObserver(camera).observe(canvas);
  let last = 0;
  function frame(t) {
    requestAnimationFrame(frame);
    if (!room3 || modal.open || document.hidden || (!glideState && zoom3 === destinationZoom && t - last < 50)) return;
    const dt = Math.min(0.24, (t - last) / 1000);
    last = t;
    advanceCamera(t, dt);
    if (napAnimations.length) {
      if (!loungeReduced.matches) napClock+=Math.min(dt,0.1);
      for (const animate of napAnimations) animate(napClock);
    }
    if (inLounge()) {
      const pause=loungeReduced.matches || loungePaused || atlas.busy || pointer;
      const delta=pause?0:Math.min(dt,0.1);
      const held=$("#labels .chosen, #labels button:hover, #labels button:focus-visible");
      if (delta) {
        loungeClock+=delta;
        loungeState.advance(delta,held ? guestKey(people[+held.dataset.open]) : null);
      }
      ambient?.(loungeClock);
    }
    anchors.forEach((anchor, i) => {
      const v = anchor.clone().project(cam);
      const button = $("#labels").children[i];
      button.style.left = (v.x + 1) * 50 + "%";
      button.style.top = (1 - v.y) * 50 + "%";
    });
    crew.forEach((a, i) => {
      const p = a.a.position,
        goal = a.path?.[0],
        time = (a.motion ? loungeClock : t * 0.001) + i * 3;
      if (a.motion) p.set(a.motion.x,0,a.motion.z);
      if (goal) {
        const len = p.distanceTo(goal);
        p.lerp(goal, Math.min(1, (dt * 4) / len));
        if (len < dt * 4 + 0.01) {
          p.copy(goal);
          a.path.shift();
        }
      }
      if (!away(a.s)) {
        if (a.bubble) {
          a.bubble.quaternion.copy(cam.quaternion);
          a.bubble.position.set(1.85 * Math.cos(angle), 2.05 + 0.12 * Math.sin(time * 3), -1.85 * Math.sin(angle));
        }
        a.body.rotation.y = angle * 0.91 + Math.sin(time * 1.8) * 0.055;
        a.body.rotation.z = 0;
        a.body.position.y = 0.025 * Math.sin(time * 3);
        a.feet.forEach((f, j) => {
          f.position.set((j ? 1 : -1) * (a.b ? 0.32 : 0.41), 0.19, 0.28);
          f.scale.set(0.15, 0.16, 0.21);
          f.rotation.x = 0;
          a.arms[j].position.set(j ? 0.935 : -0.935, 1, 0.55);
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
      const v = p.clone();
      v.y = a.b && a.k === 2 ? 4.69 : 3.84;
      if (a.motion) v.y *= a.a.scale.x;
      if (a.bubble) v.y += 0.42;
      v.project(cam);
      a.label.style.left = (v.x + 1) * 50 + "%";
      a.label.style.top = (1 - v.y) * 50 + "%";
    });
    renderer.render(scene, cam);
  }
  reset();
  requestAnimationFrame(frame);
  function meet(ids) {
    let members = crew.filter((a) => ids.includes(a.s.ID));
    members.forEach((a, i) =>
      walk(a, new T.Vector3(prefs.tableX + (i ? 3 : -3), 0, 5.5)),
    );
    return members.length;
  }
  return { sync, meet, glide, reset, hitPlace };
}
