let c, seed;
const dark = "#473344",
  wood = "#a46046",
  light = "#ffce86",
  white = "#fff4db";
function r(x, y, w, h, f) {
  c.fillStyle = f;
  c.fillRect(Math.round(x), Math.round(y), w, h);
}
function box(x, y, w, h, f, d = dark) {
  r(x + 1, y, w - 2, h, d);
  r(x, y + 1, w, h - 2, d);
  r(x + 1, y + 1, w - 2, h - 2, f);
}
function oval(x, y, w, h, f) {
  for (let i = -h; i <= h; i++) {
    let a = Math.round(w * Math.sqrt(1 - (i * i) / h / h));
    r(x - a, y + i, a * 2 + 1, 1, f);
  }
}
function rand(n) {
  seed = (seed * 16807) % 2147483647;
  return Math.floor((n * seed) / 2147483647);
}
function at(x, y, fn) {
  c.save();
  c.translate(x, y);
  fn();
  c.restore();
}
function plant(x, y, m = 1) {
  at(x, y, () => {
    c.scale(m, m);
    oval(0, 0, 11, 3, "#69344640");
    box(-7, -12, 15, 13, "#db7851");
    r(-5, -10, 7, 10, "#f6a361");
    box(-9, -14, 19, 5, "#ffbf78");
    for (let [a, b] of [
      [-7, -25],
      [6, -26],
      [0, -32],
      [-10, -19],
      [10, -20],
      [1, -21],
    ]) {
      r(Math.min(a, 0), b, Math.abs(a) + 1, 2, "#315443");
      r(0, b, 2, -12 - b, "#315443");
      oval(a, b, 5, 7, "#29463b");
      oval(a, b - 1, 4, 5, "#42814a");
      r(a - 3, b - 4, 5, 4, "#81b849");
      r(a - 2, b - 5, 3, 2, "#bbe269");
    }
  });
}
function books(x, y, n) {
  for (let i = 0; i < n; i++) {
    let h = 9 + rand(7);
    box(
      x + i * 5,
      y - h,
      6,
      h,
      ["#bf5460", "#629792", "#f8b755", "#8684ae"][rand(4)],
    );
    r(x + i * 5 + 1, y - h + 3, 4, 1, white);
  }
}
function cabinet(x, y, w) {
  box(x, y, w, 33, wood);
  r(x + 3, y + 4, w - 6, 25, "#603c39");
  for (let j of [15, 29]) {
    books(x + 5, y + j, Math.floor((w - 8) / 5));
    r(x + 1, y + j, w - 2, 2, "#e39959");
  }
  box(x - 2, y - 3, w + 4, 5, light);
}
function windowArt(x) {
  box(x, 12, 87, 74, wood);
  box(x + 3, 15, 81, 67, "#88ccf1");
  r(x + 4, 39, 79, 42, "#afe6fa");
  for (let i = 0; i < 6; i++) {
    let a = x + 12 + rand(58),
      b = 22 + rand(31);
    r(a - 6, b, 19, 3, white);
    r(a, b - 3, 9, 4, white);
  }
  for (let i = 0; i < 8; i++) {
    let a = x + 4 + i * 10,
      b = 50 + rand(17);
    r(a, b, 9, 79 - b, "#91bbd5");
    for (let j = 0; j < 3; j++) r(a + 2, b + 3 + j * 5, 4, 2, "#c4eaf4");
  }
  for (let j = 0; j < 90; j++) {
    let a = x + 6 + rand(75),
      b = 68 + rand(10);
    oval(a, b, 3, 3, ["#568f69", "#95c667", "#bcdf79"][rand(3)]);
  }
  for (let j of [28, 55]) {
    r(x + j, 15, 4, 66, wood);
    r(x + j, 15, 2, 66, light);
  }
  r(x + 3, 44, 80, 4, wood);
  r(x + 3, 44, 80, 2, light);
  box(x - 3, 80, 93, 6, light);
  for (let j of [0, 75]) {
    box(x + j, 11, 12, 34, "#ffecbd", wood);
    r(x + j + 3, 12, 3, 31, "#e8ae79");
    box(x + j + 1, 43, 10, 5, wood);
    box(x + j, 47, 10, 28, "#ffecbd", wood);
    r(x + j + 3, 48, 2, 26, "#e8ae79");
  }
  box(x - 3, 8, 93, 5, "#de9151");
}
function room() {
  seed = 173;
  let theme = [
    ["#f9deb0", "#e5a368", "#bd7250", "#fac689", "#75a18a"],
    ["#d6efe2", "#c69770", "#966953", "#eac29c", "#5a9c98"],
    ["#e6dbfb", "#d59c89", "#ac746d", "#f8bda0", "#a78aca"],
  ][prefs.theme];
  r(0, 0, 480, 336, theme[0]);
  for (let y = 0; y < 95; y += 8)
    for (let x = y % 16 ? 6 : 0; x < 480; x += 13) {
      r(x, y, 2, 2, "#ad594715");
    }
  r(0, 88, 480, 15, wood);
  r(0, 89, 480, 3, light);
  for (let y = 101; y < 340; y += 13) {
    r(0, y, 480, 13, theme[2]);
    for (let x = -rand(60); x < 480; x += 61) {
      r(x, y + 1, 60, 12, theme[1]);
      r(x, y + 1, 60, 1, theme[3]);
      for (let j = 0; j < 7; j++)
        r(
          x + rand(42),
          y + 2 + rand(10),
          rand(18) + 1,
          1,
          j % 2 ? "#fff0b52b" : "#87322a18",
        );
    }
  }
  for (let x of [67, 289]) {
    windowArt(x);
    for (let k = 0; k < 56; k++)
      for (let j of [0, 26, 52]) r(x + j - k / 2, 102 + k, 22, 1, "#fffab830");
  }
  cabinet(5, 73, 47);
  plant(19, 70, 0.8);
  books(31, 70, 3);
  box(9, 18, 40, 34, light);
  box(12, 21, 34, 28, white);
  for (let i = 0; i < 5; i++) {
    let a = 15 + rand(22),
      b = 24 + rand(15);
    r(a, b, 7, 8, i % 2 ? "#ffa696" : "#9fd8b0");
    r(a + 2, b, 2, 1, dark);
  }
  oval(221, 31, 16, 16, dark);
  oval(221, 31, 14, 14, wood);
  oval(221, 31, 12, 12, white);
  for (let i = 0; i < 12; i++)
    r(
      221 + 10 * Math.cos((i * Math.PI) / 6),
      31 + 10 * Math.sin((i * Math.PI) / 6),
      1,
      1,
      dark,
    );
  r(220, 24, 2, 9, dark);
  r(221, 31, 6, 2, dark);
  box(176, 77, 90, 6, light);
  books(181, 77, 5);
  plant(251, 77, 0.7);
  box(217, 61, 16, 16, wood);
  r(219, 63, 12, 12, white);
  oval(225, 69, 4, 4, "#fea350");
  cabinet(408, 72, 64);
  box(416, 49, 28, 20, "#606077");
  box(418, 51, 24, 6, "#b9bad0");
  r(422, 58, 16, 10, dark);
  r(427, 61, 7, 6, white);
  plant(460, 69, 0.77);
  if (prefs.plants) {
    plant(390, 110, 1.35);
    plant(165, 108, 1.1);
    plant(17, 151, 1.25);
    plant(458, 183, 1.4);
    plant(371, 308, 1.2);
  }
  if (prefs.rug) {
    box(87, 219, 302, 83, theme[4], "#765259");
    for (let j of [222, 296]) r(90, j, 296, 2, "#fff0bf");
    for (let i = 0; i < 26; i++)
      for (let j of [227, 291]) r(93 + i * 11, j, 4, 2, "#fff0bf");
  }
  oval(32, 281, 36, 8, "#79384740");
  box(2, 204, 63, 72, "#ab573e");
  box(5, 206, 56, 51, "#ec8851");
  for (let j of [10, 34]) {
    box(j, 210, 25, 29, "#ffad62", wood);
    box(j, 240, 25, 22, "#ffbc73", wood);
  }
  for (let j of [2, 54]) box(j, 232, 12, 35, "#f4934d");
  box(13, 224, 17, 17, white);
  r(16, 227, 11, 11, "#ffa897");
  plant(29, 203, 1.25);
  cabinet(416, 249, 60);
  plant(462, 246, 0.85);
  box(421, 221, 25, 25, "#855642");
  box(424, 224, 19, 14, "#514255");
  r(426, 226, 13, 4, "#a09ca8");
  r(425, 241, 3, 2, light);
  r(431, 241, 10, 2, dark);
  if (personalMode && quietRoom() && cleaningRoom()) {
    const cleaner = document.createElement("canvas");
    cleaner.width = cleaner.height = 240;
    portrait(cleaner.getContext("2d"),0,true);
    c.drawImage(cleaner,174,98,116,116);
    at(230,184,()=>{
      c.rotate(0.59);
      box(-38,-2,85,5,"#c98856");
    });
    box(249,208,43,6,white);
    box(248,203,44,7,"#68cfc0");
    box(167,183,25,23,"#ff9fb8");
    for (let i=0;i<4;i++) oval(169+7*i,182-i%2*4,6,5,white);
  } else if (prefs.cat && !(personalMode && quietRoom())) {
    at(190, 316, () => {
      oval(0, 0, 19, 4, "#78354144");
      oval(2, -6, 13, 9, dark);
      oval(2, -6, 12, 8, "#ffae56");
      for (let j of [-15, -5]) box(j, -17, 6, 7, "#ffae56");
      box(-15, -13, 16, 12, "#ffbf64");
      for (let j of [-12, -5]) r(j, -8, 4, 1, dark);
      r(-9, -5, 3, 1, dark);
      r(0, -5, 12, 4, white);
    });
  }
}
function desk(i, x, y, t) {
  at(x, y, () => {
    oval(0, 22, 50, 7, "#76393c40");
    box(-17, -19, 34, 33, "#504657");
    let avatar = document.createElement("canvas");
    avatar.width = avatar.height = 240;
    portrait(avatar.getContext("2d"), people[i].color, people[i].big);
    const size = 47;
    if (!away(people[i])) c.drawImage(avatar, -size / 2, -59, size, size);
    if (filter === questionRoom) {
      for (const x of [22, 32]) {
        oval(x, -49, 3, 7, white);
        oval(x, -49, 1, 5, "#ff9cb7");
      }
      oval(27, -37, 12, 11, "#149990");
      oval(27, -37, 10, 9, "#ecfffb");
      oval(18, -28, 2, 2, "#149990");
      c.fillStyle = "#126961";
      c.font = "bold 16px Arial";
      c.textAlign = "center";
      c.fillText("?", 27, -31);
    }
    for (let j of [-42, 35]) box(j, 8, 8, 18, wood);
    box(-47, 0, 94, 17, wood);
    box(-48, -4, 96, 16, "#ffbf78");
    r(-46, -3, 92, 2, "#ffe39c");
    r(-46, 8, 92, 3, "#d98549");
    for (let j of [-41, 20]) {
      box(j, 14, 22, 10, "#c47a4f");
      r(j + 7, 16, 7, 2, dark);
    }
    if (filter === readingRoom) {
      box(-19, -16, 38, 23, white, "#dd7296");
      for (let j = 0; j < 9; j++) {
        r(-18 + j * 2, -15 + j, 2, 1, "#dd7296");
        r(16 - j * 2, -15 + j, 2, 1, "#dd7296");
      }
      for (const x of [-2, 2]) oval(x, -8, 2, 2, "#ed436b");
      for (let j = 0; j < 4; j++) r(-3 + j, -6 + j, 7 - j * 2, 1, "#ed436b");
    } else {
      box(-19, -16, 38, 23, "#524e68");
      r(-17, -14, 34, 2, "#9694ac");
      box(-21, 5, 42, 4, "#aaa6bc");
      r(14, 1, 2, 2, people[i].Status === 0 ? "#80ffac" : "#ffcd9e");
    }
    if (i % 2) {
      plant(-34, 5, 0.55);
      books(24, 5, 4);
    } else {
      for (let j = 0; j < 3; j++)
        box(-42 + j, 3 - j * 4, 17, 5, ["#68a998", white, "#cf6362"][j]);
      box(33, -3, 7, 6, white);
      box(25, -6, 11, 12, white);
      r(27, -5, 7, 2, wood);
      r(27, 1, 7, 3, palette[people[i].color]);
    }
  });
}
