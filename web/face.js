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
    p("M-5 -13l1 -3 M0 -13v-4 M5 -13l-1 -3");
    e(0, 9, 3, 2, ink);
    p("M0 10v3M-4 13q4 1 8 0", 1.8);
    return;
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
      "#fff6e8",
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
      "#d9f0ff",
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
      "#f8ca91",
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
  if (k === 5) p("M-16 -28Q0 -35 16 -28Q1 -19 -16 -28", "#dfab8d", 0.2);
  expression(g, k, big);
  g.restore();
}
