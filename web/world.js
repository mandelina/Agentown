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
  function build() {
    if (room3) scene.remove(room3);
    let p = (room3 = group(scene)),
      wall = ["#f5ccaf", "#aedacb", "#d5c6e8"][prefs.theme];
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
          ["#edba88", "#e8af81", "#f1c697", "#f0be91"][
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
      box(a, 0, 0, 0.15, 5, 3.64, 0.12, "#91d7f5");
      for (let j = 0; j < 3; j++)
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
    if (prefs.plants)
      for (let [x, z, s] of [
        [10, -6, 1.4],
        [-9, -6, 1],
        [10, 6, 1.1],
        [-10, 1.29, 0.94],
      ])
        plant(p, x, z, s);
    if (prefs.rug) {
      box(p, 0, 0.015, 5.38, 13, 0.06, 4.3, prefs.rugColor, 0.03);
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
        let w = 1 - 0.075 * y;
        x *= w;
        z *= w;
        if (y < 0) y *= 1 - 0.12 * y * y;
        const back = uv.getX(i) > 0.5;
        uv.setXY(i, back ? 0.75 + x * 0.229 : 0.25 + x * 0.229, 0.5 + y * 0.39);
      }
      if (type === "catEar") {
        x *= 1 - 0.62 * y;
        z *= 1 - 0.58 * y;
      }
      if (type === "body") {
        x *= 1 - 0.15 * y;
        z *= 1 - 0.12 * y;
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
            "M-50 -54H150V-18H45Q23 -4 0 -19Q-19 -7 -45 -18H-50Z",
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
      0.98,
      0,
      1.01,
      0.89,
      0.78,
      dressed ? palette[k] : fur,
    );
    if (dressed) {
      plush(body, "round", 0, 0.85, 0.51, 0.63, 0.52, 0.32, "#fffdfa", 0.025);
      for (let j of [-1, 1])
        plush(
          body,
          "round",
          j * 0.065,
          0.63,
          0.826,
          0.085,
          0.125,
          0.02,
          palette[k],
          0,
        ).rotation.z = -j * 0.65;
    }
    let skull = group(body, 0, 1.88, 0.19);
    skull.rotation.x = -0.57;
    const head = plush(
      skull,
      "head",
      0,
      0,
      0,
      1.32,
      1.047,
      1.01,
      face(k, b, false),
      0.064,
    );
    for (let j of [-1, 1]) {
      feet.push(
        plush(
          body,
          "round",
          j * (b ? 0.26 : 0.55),
          0.18,
          0.26,
          0.155,
          0.175,
          0.225,
          fur,
          0.041,
        ),
      );
      arms.push(
        plush(body, "round", j * 0.98, 1, 0.38, 0.187, 0.227, 0.23, fur, 0.043),
      );
      if (k === 0 || k === 3) {
        let m = k === 3;
        plush(
          skull,
          "round",
          j * (m ? 0.715 : 0.76),
          0.9,
          0.015,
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
  function sync() {
    const key = JSON.stringify([
      people.map((s) => [s.ID, s.big, s.color]),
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
      $("#hint").textContent = "클릭하면 Codex 열기 · 드래그하면 이동";
      layout = key;
      build();
      crew = [];
      pick = [];
      blocks = [];
      let n = Math.max(2, Math.ceil(people.length / 2));
      people.forEach((s, i) => {
        let x =
            n === 2
              ? (i < n ? [-3.5, 4.6] : [-4.4, 3.7])[i % 2]
              : [-6, 0, 6][i % 3],
          z = i < n ? -4.5 : 0.5;
        desk3(x, z + 1.65, i);
        crew.push(actor(s, i, x, z));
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
    renderer.setSize(w, h, false);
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
  function magnify(v) {
    zoom3 = T.MathUtils.clamp(v, 0.65, 3.5);
    camera();
  }
  function reset() {
    focus.set(0, 1.7, 0);
    angle = 0.44;
    tilt = 0.64;
    magnify(1);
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
              b !== a &&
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
  canvas.oncontextmenu = (e) => e.preventDefault();
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary || ![0, 2].includes(e.button)) return;
    canvas.setPointerCapture(e.pointerId);
    cast(e);
    pointer = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      rotate: e.button === 2 || e.shiftKey,
      hit: ray.intersectObjects(pick, false)[0]?.object.userData.i,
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
      tilt = T.MathUtils.clamp(tilt + dy * 0.005, 0.26, 1.22);
    } else if (pointer.hit === undefined) {
      let f = span / canvas.clientWidth;
      focus.x = T.MathUtils.clamp(
        focus.x -
          f * (dx * Math.cos(angle) + (dy * Math.sin(angle)) / Math.sin(tilt)),
        -12,
        12,
      );
      focus.z = T.MathUtils.clamp(
        focus.z +
          f * (dx * Math.sin(angle) - (dy * Math.cos(angle)) / Math.sin(tilt)),
        -8,
        8,
      );
    }
    camera();
  };
  canvas.onpointerup = (e) => {
    if (!pointer || pointer.id !== e.pointerId) return;
    if (!pointer.rotate && pointer.hit != null) {
      const a = crew[pointer.hit];
      if (pointer.drag) walk(a, cast(e));
      else if (
        a &&
        Math.hypot(e.clientX - pointer.x, e.clientY - pointer.y) < 4
      )
        goSession(a.s);
    }
    pointer = null;
  };
  canvas.onpointercancel = () => (pointer = null);
  canvas.onwheel = (e) => {
    e.preventDefault();
    magnify(zoom3 * Math.exp(-e.deltaY * 0.0014));
  };
  $("#plus").onclick = () => magnify(zoom3 + 0.25);
  $("#minus").onclick = () => magnify(zoom3 - 0.25);
  $("#zoom").onclick = reset;
  $("#return").onclick = () =>
    crew.forEach((a) => walk(a, new T.Vector3(a.x, 0, a.z)));
  new ResizeObserver(camera).observe(canvas);
  let last = 0;
  function frame(t) {
    requestAnimationFrame(frame);
    if (!room3 || modal.open || document.hidden || t - last < 50) return;
    const dt = Math.min(0.24, (t - last) / 1000);
    last = t;
    crew.forEach((a, i) => {
      const p = a.a.position,
        goal = a.path[0],
        time = t * 0.001 + i * 3;
      if (goal) {
        const len = p.distanceTo(goal);
        p.lerp(goal, Math.min(1, (dt * 4) / len));
        if (len < dt * 4 + 0.01) {
          p.copy(goal);
          a.path.shift();
        }
      }
      a.body.rotation.y = angle * 0.91 + Math.sin(time * 1.8) * 0.055;
      a.body.position.y = goal
        ? Math.abs(Math.sin(time * 9)) * 0.13
        : 0.025 * Math.sin(time * 3);
      a.feet.forEach((f, j) => {
        f.position.z =
          0.26 + (goal ? 0.24 * Math.sin(time * 9 + j * Math.PI) : 0);
        a.arms[j].rotation.x =
          goal || a.s.Status === 0
            ? 0.65 + Math.sin(time * 10 + j * 3) * 0.32
            : 0;
      });
      a.head.parent.rotation.x = -Math.min(0.85, tilt * 0.93);
      a.head.parent.rotation.z =
        0.034 * Math.sin(time * 1.6) + (a.k === 0 ? 0.078 : 0);
      a.head.material = face(a.k, a.b, time % 4.3 < 0.12);
      const v = p.clone();
      v.y = a.b && a.k === 2 ? 4.69 : 3.84;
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
  return { sync, meet };
}
