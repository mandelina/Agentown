const $ = (q) => document.querySelector(q),
  modal = $("dialog"),
  panel = $("#panel"),
  local =
    location.protocol === "http:" &&
    location.hostname === "127.0.0.1" &&
    /^\/[a-f0-9]{48}\/$/.test(location.pathname);
if (!local) {
  document.body.textContent = "설치한 Baby Office를 이 컴퓨터에서 실행하세요.";
  throw Error("Local app only");
}
let selectedProject = "",
  projectNames = {},
  discovered = false;
const api = (name, options = {}) =>
  fetch(name, {
    ...options,
    cache: "no-store",
    redirect: "error",
    credentials: "omit",
    headers: { ...options.headers, "X-Baby-Project": selectedProject },
  });
function connectionText() {
  return failed
    ? "로컬 연결 끊김"
    : !selectedProject
      ? "이 컴퓨터에서만 실행 · 프로젝트 선택"
      : "로컬 전용 · 5초마다 갱신";
}
async function discover() {
  const r = await api("projects");
  if (!r.ok) throw Error();
  const names = await r.json(),
    keys = Object.keys(names);
  const changed =
    !discovered || JSON.stringify(projectNames) !== JSON.stringify(names);
  if (!discovered) {
    const target = location.hash.slice(1);
    selectedProject = keys.includes(target)
      ? target
      : !target && keys.length === 1
        ? keys[0]
        : "";
    if (selectedProject) {
      const res = await api("prefs");
      if (res.ok) {
        const obj = await res.json();
        for (const key of Object.keys(prefs))
          if (
            key !== "project" &&
            typeof obj[key] === typeof prefs[key] &&
            obj[key] !== null
          )
            prefs[key] = obj[key];
      }
    }
  }
  discovered = true;
  projectNames = names;
  if (selectedProject && !keys.includes(selectedProject)) {
    location.replace(location.pathname);
    location.reload();
    return;
  }
  if (changed || failed) render();
}

let loaded = false,
  prefs = {
    growth: 24,
    table: true,
    tableX: 0,
    rugColor: "#77aaa4",
    theme: 0,
    cat: true,
    rug: true,
    plants: true,
    custom: {},
    project: "",
  },
  sessions = [],
  people = [],
  page = 0,
  list = false,
  filter = -1,
  failed = false,
  scale = 1,
  dx = 0,
  dy = 0,
  drag = null,
  moved = false;

const states = [
    "작업 중",
    "응답 종료",
    "중단",
    "상태 미상",
    "승인 요청",
    "입력 요청",
  ],
  style = [
    "#1bb688,#e3f8ef,#00855f",
    "#9374dc,#f3eaff,#7040bb",
    "#ffa62e,#fff3d9,#b56800",
    "#a4a9b6,#f1f2f6,#717684",
    "#ef6c48,#fff0e9,#bd451f",
    "#d99122,#fff1d2,#895412",
  ];
const esc = (v) =>
  String(v)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
function css(k) {
  let [color, bg, ink] = style[k].split(",");
  return 'style="--color:' + color + ";--bg:" + bg + ";--ink:" + ink + '"';
}
const dot = (k) => "<i " + css(k) + "></i>",
  badge = (k) => '<span class="badge" ' + css(k) + ">" + states[k] + "</span>";
let bg = document.createElement("canvas");
bg.width = 480;
bg.height = 336;
function positions() {
  return people.length <= 4
    ? [
        [144, 173],
        [336, 173],
        [144, 276],
        [336, 276],
      ]
    : [
        [89, 173],
        [240, 173],
        [391, 173],
        [118, 276],
        [240, 276],
        [362, 276],
      ];
}
function draw(t) {
  c = $("#scene").getContext("2d");
  c.setTransform(4, 0, 0, 4, 0, 0);
  c.imageSmoothingEnabled = false;
  c.drawImage(bg, 0, 0);
  people.forEach((s, i) => {
    let [x, y] = positions()[i];
    desk(i, x, y, t);
    for (let j = 0; j < 3; j++)
      r(
        x - 6 + 5 * j,
        y - 6 - (s.Status === 0 && j === t % 4 ? 2 : 0),
        3,
        3,
        s.Status === 0 ? "#bcffe8" : "#dcd6f4",
      );
  });
}
let world;
const grown = (s) =>
  !!s.Created && Date.now() / 1000 - s.Created >= prefs.growth * 3600;
function image(k, big = false) {
  return (
    '<canvas data-baby="' +
    k +
    '" data-big="' +
    big +
    '" width="240" height="240" style="background:' +
    palette[k] +
    '40"></canvas>'
  );
}
function paint() {
  document
    .querySelectorAll("[data-baby]")
    .forEach((el) =>
      portrait(
        el.getContext("2d"),
        +el.dataset.baby,
        el.dataset.big === "true",
      ),
    );
}
let visible = [];
function workTitle(s) {
  const alias = prefs.custom[s.ID]?.task;
  if (alias) return alias;
  if (s.Title) return s.Title;
  const file = shortFile(s);
  const number = sessions.findIndex((row) => row.ID === s.ID) + 1;
  return file ? file + " 편집 기록" : s.Project + " · 세션 " + (number || "");
}
function shortFile(s) {
  return s.Files?.[0]?.split(/[\\/]/).pop() || "";
}
function latest(s) {
  const file = shortFile(s);
  const edit = file
    ? " · " +
      file +
      (s.Files.length > 1 ? " 외 " + (s.Files.length - 1) + "개" : "")
    : "";
  return s.Activity + edit;
}
function updatedAt(s) {
  if (!s.Updated) return "";
  const mins = Math.max(0, Math.floor((Date.now() / 1000 - s.Updated) / 60));
  return mins < 1
    ? "방금"
    : mins < 60
      ? mins + "분 전"
      : mins < 1440
        ? Math.floor(mins / 60) + "시간 전"
        : Math.floor(mins / 1440) + "일 전";
}
function overview(group) {
  const waiting = group.filter((s) => s.Status >= 4).length;
  const active = group.filter((s) => s.Status === 0).length;
  $("#overview").innerHTML =
    "<div><h1>Codex 세션 현황</h1><small>" +
    connectionText() +
    '</small></div><nav aria-label="업무 상태 필터">' +
    [
      [-1, "전체", group.length],
      [0, "작업 중", active],
      [6, "확인 필요", waiting],
    ]
      .map(
        ([id, label, n]) =>
          '<button data-filter="' +
          id +
          '" aria-pressed="' +
          (filter === id) +
          '">' +
          (id < 0 ? "" : dot(id === 6 ? 4 : id)) +
          label +
          " <b>" +
          n +
          "</b></button>",
      )
      .join("") +
    "</nav>";
}
function render() {
  const group = sessions;

  overview(group);
  visible = group
    .map((s, i) => {
      let custom = prefs.custom[s.ID] || {},
        color = custom.color ?? i % 8;
      return { ...s, big: grown(s), color, name: custom.name || names[color] };
    })
    .filter((s) =>
      filter === 6 ? s.Status >= 4 : filter < 0 || s.Status === filter,
    );
  const pages = Math.max(1, Math.ceil(visible.length / 6));
  page = Math.min(page, pages - 1);
  people = visible.slice(page * 6, page * 6 + 6);
  c = bg.getContext("2d");
  if (!world) {
    room();
    draw(3);
  }
  $("#labels").innerHTML = people
    .map((s, i) => {
      let [x, y] = positions()[i];
      return (
        '<button data-open="' +
        (page * 6 + i) +
        '" style="left:' +
        x / 4.8 +
        "%;top:" +
        (y - 61) / 3.36 +
        '%">' +
        '<b class="cut" title="' +
        esc(workTitle(s)) +
        '">' +
        esc(workTitle(s)) +
        '</b><span class="who" ' +
        css(s.Status) +
        ">" +
        dot(s.Status) +
        '<span class="cut">' +
        esc(s.name) +
        "</span>" +
        states[s.Status] +
        "</span></button>"
      );
    })
    .join("");
  world?.sync();
  $("#source").lastChild.textContent = failed ? " 연결 끊김" : " 로컬 전용";

  $("#hint").hidden = !people.length;

  $("#home").classList.toggle("active", !list);
  $("#log").classList.toggle("active", list);
  $("#controls").innerHTML =
    '<select aria-label="프로젝트" id="project"><option value="" disabled ' +
    (!selectedProject ? "selected" : "") +
    ">프로젝트 선택</option>" +
    Object.entries(projectNames)
      .map(
        ([id, name]) =>
          '<option value="' +
          esc(id) +
          '" ' +
          (id === selectedProject ? "selected" : "") +
          ">" +
          esc(name) +
          "</option>",
      )
      .join("") +
    "</select>";
  $("#project").onchange = async (e) => {
    const id = e.target.value;
    if (selectedProject) {
      try {
        const r = await api("automation", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ Mode: "off" }),
        });
        if (!r.ok) throw Error();
      } catch {
        notice("자동 협업 상태를 확인하세요.");
        render();
        return;
      }
    }
    history.replaceState(null, "", "#" + id);
    location.reload();
  };
  for (const k of ["auto", "chat", "edit"])
    $("#" + k).disabled = !selectedProject || failed;

  officeTools(group);
  panel.innerHTML =
    '<div class="top"><h2>' +
    (list ? "세션 목록" : "세션별 업무") +
    " <em>" +
    group.length +
    '</em></h2><button id="reset">전체 보기</button></div><div class="row">' +
    states
      .map((s, k) => {
        let n = group.filter((i) => i.Status === k).length;
        return n
          ? '<button class="' +
              (filter === k ? "picked" : "") +
              '" data-filter="' +
              k +
              '">' +
              dot(k) +
              s +
              " " +
              n +
              "</button>"
          : "";
      })
      .join("") +
    "</div>" +
    ((list ? visible : people)
      .map(
        (s, i) =>
          '<div class="sessionRow"><button class="item" data-open="' +
          (list ? i : i + page * 6) +
          '">' +
          image(s.color, s.big) +
          '<div class="info"><b title="' +
          esc(workTitle(s)) +
          '">' +
          esc(workTitle(s)) +
          '</b><small title="' +
          esc(latest(s)) +
          '">' +
          esc(latest(s)) +
          "</small><small>" +
          esc([s.name, s.Project, updatedAt(s)].filter(Boolean).join(" · ")) +
          "</small></div>" +
          badge(s.Status) +
          '</button><button class="sessionDetail" data-detail="' +
          (list ? i : i + page * 6) +
          '" aria-label="' +
          esc(workTitle(s)) +
          ' 상세 설정" title="최근 대화 및 상세 설정">상세</button></div>',
      )
      .join("") ||
      "<p>" +
        (filter >= 0
          ? "해당 상태의 세션이 없어요. 전체 보기를 눌러 주세요."
          : failed
            ? "로컬 연결이 끊겼어요. 앱을 다시 실행해 주세요."
            : !discovered
              ? "최근 7일의 로컬 기록을 찾고 있어요."
              : !selectedProject
                ? Object.keys(projectNames).length
                  ? "위에서 표시할 프로젝트 하나를 선택하세요."
                  : "최근 7일간의 Codex 세션이 없습니다. 같은 OS 계정에서 CODEX_HOME을 확인하세요."
                : "선택한 프로젝트에서 세션을 확인하고 있어요.") +
        "</p>") +
    (!list && pages > 1
      ? '<div class="top"><button id="prev" ' +
        (!page ? "disabled" : "") +
        ">이전</button>" +
        (page + 1) +
        " / " +
        pages +
        '<button id="next" ' +
        (page + 1 === pages ? "disabled" : "") +
        ">다음</button></div>"
      : "") +
    "<p>" +
    (loaded ? "최근 7일 기록 · 상태는 마지막 이벤트 기준 추정치입니다." : "") +
    "</p>";
  paint();
}
function dialog(title, html) {
  forgetChat();
  modal.innerHTML =
    '<div class="top"><h2>' +
    title +
    '</h2><button id="close" aria-label="닫기">✕</button></div>' +
    html;
  $("#close").onclick = () => modal.close();
  modal.showModal();
  modal.scrollTop = 0;
}
async function save() {
  try {
    if (local) {
      let r = await api("prefs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(prefs),
      });
      if (!r.ok) throw Error();
    }
  } catch {
    alert("설정을 저장하지 못했습니다.");
  }
}
function finish() {
  save();
  modal.close();
  render();
}
let activeChat;
function forgetChat() {
  activeChat?.abort();
  activeChat = null;
  $("#chatLog")?.replaceChildren();
}
modal.addEventListener("close", () => {
  if (!modal.open) {
    forgetChat();
    modal.replaceChildren();
  }
});
function lockConversation(preserveDraft = false) {
  forgetChat();
  const hint = $("#chatHint");
  if (hint)
    hint.textContent = "대화를 숨겼어요. 새로고침으로 다시 볼 수 있습니다.";
  if ($("#thread")) {
    if (
      preserveDraft === true &&
      !$("#body").disabled &&
      ($("#body").value || $("#resumeDraft"))
    ) {
      $("#thread").dispatchEvent(new Event("pauseMail"));
      return;
    }
    modal.close();
    modal.replaceChildren();
  }
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) lockConversation(true);
});
window.addEventListener("pagehide", lockConversation);
let opening = null;
const isThread = (id) =>
  /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id);
async function goSession(s) {
  if (!s || !isThread(s.ID)) {
    notice("이 기록은 바로 열 수 없어요. 목록에서 상세를 눌러 주세요.");
    return;
  }
  if (opening === s.ID) return;
  opening = s.ID;
  try {
    const r = await api("open-thread", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ID: s.ID }),
    });
    if (!r.ok) throw Error();
  } catch {
    const message =
      "세션을 열 수 없어요. Codex 앱 설치와 연결 설정을 확인하세요.";
    if (modal.open && $("#chatHint")) $("#chatHint").textContent = message;
    else notice(message);
  } finally {
    setTimeout(() => {
      if (opening === s.ID) opening = null;
    }, 500);
  }
}
function showChat(s) {
  const log = $("#chatLog"),
    hint = $("#chatHint"),
    refresh = $("#reloadChat");
  log.dataset.session = s.ID;
  const open = $("#openChat");
  if (isThread(s.ID)) {
    open.onclick = () => goSession(s);
    open.hidden = false;
  }
  async function read() {
    activeChat?.abort();
    const controller = new AbortController();
    activeChat = controller;
    refresh.disabled = true;
    hint.textContent = "이 기기의 대화 기록을 읽는 중…";
    try {
      const res = await api("conversation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ID: s.ID }),
        signal: controller.signal,
      });
      if (!res.ok) throw Error();
      const { Lines, Limited } = await res.json();
      if (!modal.open || !log.isConnected || activeChat !== controller) return;
      log.replaceChildren();
      for (const line of Lines) {
        const row = document.createElement("article"),
          label = document.createElement("div"),
          body = document.createElement("div");
        const mine = line.Role === "user",
          t = new Date(line.At);
        row.className = mine ? "mine" : "agent";
        label.textContent =
          (mine ? "나" : "Codex") +
          (isNaN(t)
            ? ""
            : "  ·  " +
              t.toLocaleString("ko-KR", {
                month: "numeric",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              }));
        body.textContent = line.Text;
        row.append(label, body);
        log.append(row);
      }
      hint.textContent = Lines.length
        ? "최근 " +
          Lines.length +
          "개 · 읽기 전용 · 일부 인증정보 자동 가림" +
          (Limited ? " · 일부 생략" : "")
        : "표시할 대화 기록이 없어요. 앱에서 원본을 확인하세요.";
      log.scrollTop = log.scrollHeight;
    } catch {
      if (!controller.signal.aborted) {
        log.replaceChildren();
        hint.textContent = "기록을 읽지 못했어요. 세션을 다시 확인하세요.";
      }
    } finally {
      refresh.disabled = false;
    }
  }
  refresh.onclick = read;
  read();
}

function detail(i) {
  const s = visible[i];

  let color = s.color;
  dialog(
    "세션 상세",
    "<h3>" +
      esc(workTitle(s)) +
      "</h3>" +
      (s.Title && workTitle(s) !== s.Title
        ? "<small>원래 세션 · " + esc(s.Title) + "</small>"
        : "") +
      badge(s.Status) +
      " " +
      esc(s.Activity) +
      "<p>" +
      esc(s.Project) +
      " · " +
      (s.Updated
        ? new Date(s.Updated * 1000).toLocaleString("ko-KR")
        : "수정 시각 미상") +
      "</p>" +
      '<div class="chatView"><div class="top"><h3>최근 대화</h3><button id="reloadChat">새로고침</button></div><small id="chatHint" role="status"></small><div id="chatLog" tabindex="0" aria-label="최근 대화"></div><button id="openChat" hidden>Codex 앱에서 열기 ↗</button></div>' +
      (s.Files?.length
        ? "<details><summary>최근 편집 파일 " +
          s.Files.length +
          "개</summary>" +
          s.Files.map((f) => esc(f.split("/").pop())).join("<br>") +
          "</details>"
        : "") +
      '<div class="growth">' +
      image(s.color, false) +
      " → " +
      image(s.color, true) +
      "<span>" +
      (s.big ? "성장 완료" : "베이비") +
      "<small>" +
      (s.Created
        ? Math.floor((Date.now() / 1000 - s.Created) / 3600) + "시간 경과"
        : "생성 시각 미상") +
      '</small></span></div><label>업무명 · 이 기기에서만 표시<input id="taskName" maxlength="60" placeholder="비워 두면 자동 표시" value="' +
      esc(prefs.custom[s.ID]?.task || "") +
      '"></label><label>별명<input id="name" maxlength="14" placeholder="기본 캐릭터 이름 사용" value="' +
      esc(prefs.custom[s.ID]?.name || "") +
      '"></label>캐릭터 선택<div class="pick">' +
      names
        .map(
          (n, j) =>
            '<button class="' +
            (j === color ? "selected" : "") +
            '" data-color="' +
            j +
            '">' +
            image(j, s.big) +
            n +
            "<span>" +
            [
              "치이카와",
              "가르마",
              "토끼",
              "하늘다람쥐",
              "해달",
              "밤만쥬",
              "시사",
              "헌책방",
            ][j] +
            "</span></button>",
        )
        .join("") +
      '</div><button class="primary" id="save">저장</button>',
  );
  showChat(s);
  paint();
  modal.querySelectorAll("[data-color]").forEach(
    (b) =>
      (b.onclick = () => {
        modal.querySelector(".selected").classList.remove("selected");
        b.classList.add("selected");
        color = +b.dataset.color;
      }),
  );
  $("#save").onclick = () => {
    prefs.custom[s.ID] = {
      color,
      name: $("#name").value.trim(),
      task: $("#taskName").value.trim(),
    };
    finish();
  };
}
function zoom(v) {
  scale = Math.max(0.8, Math.min(2, v));
  let el = $("#stage"),
    clamp = (a, n) =>
      Math.sign(a) * Math.min(Math.abs(a), (n * Math.max(0, scale - 1)) / 2);
  dx = clamp(dx, el.offsetWidth);
  dy = clamp(dy, el.offsetHeight);
  el.style.transform =
    "translate(" + dx + "px," + dy + "px) scale(" + scale + ")";
  $("#zoom").textContent = Math.round(100 * scale) + "%";
}
$("#plus").onclick = () => zoom(scale + 0.2);
$("#minus").onclick = () => zoom(scale - 0.2);
$("#zoom").onclick = () => zoom(1);
$("#full").onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : $("section").requestFullscreen();
$("#stage").onpointerdown = (e) => {
  if (world) return;
  moved = false;
  drag = [e.clientX - dx, e.clientY - dy];
};
window.onpointermove = (e) => {
  if (
    drag &&
    Math.hypot(e.clientX - drag[0] - dx, e.clientY - drag[1] - dy) > 4
  )
    moved = true;
  if (drag && scale > 1 && moved) {
    moved = true;
    dx = e.clientX - drag[0];
    dy = e.clientY - drag[1];
    zoom(scale);
  }
};
window.onpointerup = () => (drag = null);
c = $("#logo").getContext("2d");
[
  "0010000000100",
  "0001000001000",
  "0011111111100",
  "0111111111110",
  "1110011100111",
  "1110011100111",
  "1111111111111",
  "1011111111101",
  "1001000001001",
  "0011000001100",
].forEach((s, y) =>
  [...s].forEach((v, x) => {
    if (+v) r(x, y, 1, 1, "#7051df");
  }),
);
$("#edit").onclick = () => {
  dialog(
    "사무실 꾸미기",
    '<h3>세션 생성 후 성장 시점</h3><select id="growth"><option value="1">1시간</option><option value="6">6시간</option><option value="24">하루</option><option value="72">3일</option><option value="168">7일</option></select><h3>인테리어</h3><select id="theme"><option>허니 우드</option><option>민트 가든</option><option>라벤더</option></select>' +
      ["plants", "rug", "cat"]
        .map(
          (k, j) =>
            '<label><input type="checkbox" id="' +
            k +
            '" ' +
            (prefs[k] ? "checked" : "") +
            "> " +
            ["화분", "러그", "고양이"][j] +
            "</label>",
        )
        .join("") +
      '<label><input type="checkbox" id="table"> 회의 테이블</label><label>회의 구역 위치<select id="tableX"><option value="-2">왼쪽</option><option value="0">가운데</option><option value="2">오른쪽</option></select></label><label>러그 색상 <input type="color" id="rugColor"></label><button id="apply" class="primary">적용하기</button>',
  );
  $("#table").checked = prefs.table;
  $("#tableX").value = prefs.tableX;
  $("#rugColor").value = prefs.rugColor;
  $("#growth").value = prefs.growth;
  $("#theme").selectedIndex = prefs.theme;
  $("#apply").onclick = () => {
    prefs.table = $("#table").checked;
    prefs.tableX = +$("#tableX").value;
    prefs.rugColor = $("#rugColor").value;
    prefs.growth = +$("#growth").value;
    prefs.theme = $("#theme").selectedIndex;
    for (let k of ["plants", "rug", "cat"]) prefs[k] = $("#" + k).checked;
    finish();
  };
};
$("#source").onclick = $("#connect").onclick = () => {
  dialog(
    "로컬 세션 연결",
    "<p>이 기기의 CODEX_HOME 또는 .codex에서 최근 7일간 수정된 세션을 최대 100개 찾습니다. 다른 기기와 연결하거나 AI를 호출하지 않습니다.</p><p>캐릭터와 이름표, 목록의 업무명을 누르면 Codex에서 바로 열립니다. 최근 대화와 설정은 목록의 상세 버튼에서 확인하세요. 업무명을 직접 지정할 수 있습니다. 계정 구분은 OS 사용자나 CODEX_HOME을 분리해야 합니다.</p><p>프로젝트를 바꾸면 자동 협업을 중지합니다. 상태는 기록을 기준으로 추정하며 10분간 변화가 없으면 상태 미상으로 표시합니다.</p>",
  );
};

document.onclick = (e) => {
  let b = e.target.closest("button");
  if (b?.dataset.open != null) goSession(visible[+b.dataset.open]);
  if (b?.dataset.detail != null) detail(+b.dataset.detail);
  if (b?.dataset.filter != null || b?.id === "reset") {
    let v = +(b.dataset.filter ?? -1);
    filter = filter === v ? -1 : v;
    page = 0;
    render();
  }
  if (b?.id === "prev" || b?.id === "next") {
    page += b.id === "prev" ? -1 : 1;
    render();
  }
};
$("#scene").onclick = (e) => {
  if (world || moved || e.button !== 0 || e.shiftKey) return;
  let b = e.target.getBoundingClientRect();
  people.forEach((s, i) => {
    let [x, y] = positions()[i];
    if (
      Math.abs(x - ((e.clientX - b.left) * 480) / b.width) < 48 &&
      Math.abs(y - 14 - ((e.clientY - b.top) * 336) / b.height) < 38
    )
      goSession(s);
  });
};
$("#log").onclick = () => {
  list = true;
  render();
};
$("#home").onclick = () => {
  list = false;
  filter = -1;
  render();
};
async function poll() {
  try {
    await discover();
    if (!selectedProject) {
      failed = false;
      render();
      return;
    }
    const response = await api("sessions");
    if (!response.ok) throw Error();
    let data = await response.json();
    if (!Array.isArray(data)) throw Error();
    applySessions(data);
  } catch {
    lockConversation();
    if ($("#chatLog")) modal.close();
    sessions = [];
    failed = true;
    loaded = false;
    render();
  } finally {
    setTimeout(poll, 5000);
  }
}
function applySessions(data) {
  const current = $("#chatLog")?.dataset.session;
  if (
    (current && !data.some((s) => s.ID === current)) ||
    ($("#thread") &&
      [$("#from").value, $("#to").value].some(
        (id) => !data.some((s) => s.ID === id),
      ))
  ) {
    lockConversation();
    modal.close();
  }
  const existing = new Map(sessions.map((s, i) => [s.ID, i]));
  data.sort(
    (a, b) => (existing.get(a.ID) ?? 999) - (existing.get(b.ID) ?? 999),
  );
  let assigned = false;
  for (let i = 0; i < data.length; i++) {
    let id = data[i].ID;
    if (!prefs.custom[id]) {
      prefs.custom[id] = { color: i % 8 };
      assigned = true;
    }
  }
  if (assigned) save();
  let change =
    !loaded || failed || JSON.stringify(data) !== JSON.stringify(sessions);
  loaded = true;
  {
    const changes = data.filter((s) => {
      let prev = sessions.find((q) => q.ID === s.ID);
      return (
        prev && prev.Status !== s.Status && (s.Status === 1 || s.Status >= 4)
      );
    });
    if (changes.length)
      notice(
        changes.map((s) => workTitle(s) + " · " + states[s.Status]).join(" / "),
      );
  }
  sessions = data;
  failed = false;
  if (change) render();
}
async function start() {
  try {
    world = createWorld();
  } catch (e) {
    console.warn(e);
    $("#hint").textContent = "3D 가속을 사용할 수 없어 2D로 표시합니다.";
    $("#return").hidden = true;
  }
  render();
  poll();

  setInterval(() => {
    if (visible.some((s) => grown(s) !== s.big)) render();
    document.querySelectorAll(".item[data-open]").forEach((el) => {
      const s = visible[+el.dataset.open];
      if (s?.Updated)
        el.querySelector(".info small:last-child").textContent = [
          s.name,
          s.Project,
          updatedAt(s),
        ]
          .filter(Boolean)
          .join(" · ");
    });
  }, 5000);
  let tick = 0;
  setInterval(() => {
    if (!world && !document.hidden) draw(++tick);
  }, 230);
}

function conflicts(group) {
  const map = new Map();
  for (const s of group.filter((s) => [0, 4, 5].includes(s.Status))) {
    for (const file of s.Files || []) {
      let key = JSON.stringify([s.Workspace, file]);
      if (!map.has(key)) map.set(key, { file, owners: [] });
      map.get(key).owners.push(s);
    }
  }
  return [...map.values()].filter((x) => x.owners.length > 1);
}
function officeTools(group) {
  const issues = conflicts(group),
    pending = group.filter((s) => s.Status >= 4);
  const box = document.createElement("div");
  box.className = "actions";
  box.innerHTML =
    (issues.length
      ? '<button id="overlap">⚠ 편집 겹침 ' + issues.length + "</button>"
      : "") +
    (pending.length
      ? '<button id="waiting">요청 내역 ' + pending.length + "</button>"
      : "");

  $("#controls").append(box);
  if ($("#overlap"))
    $("#overlap").onclick = () =>
      dialog(
        "편집 범위 겹침",
        issues
          .map(
            (o) =>
              "<h3>" +
              esc(o.file.split("/").pop()) +
              "</h3>" +
              o.owners.map((s) => esc(workTitle(s))).join(" · "),
          )
          .join("") +
          '<p>같은 작업 폴더에서 두 세션의 편집 기록이 겹칩니다. 실제 충돌 여부는 변경 내용을 확인하세요.</p><button class="primary" id="talk">인계 대화 열기</button>',
      );
  if ($("#waiting"))
    $("#waiting").onclick = () =>
      dialog(
        "확인 필요",
        pending
          .map((s) => "<h3>" + esc(workTitle(s)) + "</h3>" + esc(s.Activity))
          .join("") +
          "<p>" +
          "요청 기록입니다. 실제 승인 및 답변은 해당 Codex 세션에서 진행하세요." +
          "</p>",
      );
}
function notice(text) {
  const el =
    $("#toast") || document.body.appendChild(document.createElement("div"));
  el.id = "toast";
  el.textContent = text;
  el.hidden = false;
  clearTimeout(notice.timer);
  notice.timer = setTimeout(() => (el.hidden = true), 4800);
}
let autoState = { Mode: "", Used: 0 };

function sessionName(id) {
  const all = sessions;
  const i = all.findIndex((s) => s.ID === id);
  if (i < 0) return "이전 세션";
  return prefs.custom[id]?.name || names[prefs.custom[id]?.color ?? i % 8];
}
function reflectAuto() {
  const s = autoState,
    on = !!s.Mode;
  $("#auto").textContent = on
    ? "자동 협업 중 · " + s.Used + "/3"
    : "자동 협업 설정";
  $("#auto").classList.toggle("activeAuto", on);
  if (!$("#autoState")) return;
  $("#autoState").textContent =
    (on
      ? sessionName(s.From) +
        " → " +
        sessionName(s.To) +
        " · " +
        "편집 비교" +
        " · " +
        s.Used +
        "/3 · "
      : "") + (s.Status || "꺼짐");
  $("#off").hidden = !on;
  $("#setupAuto").hidden = on || !!s.Running;
}
async function syncAuto(action) {
  try {
    if (!selectedProject) return;

    const r = await api(
      "automation",
      action
        ? {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(action),
          }
        : {},
    );
    if (!r.ok) throw Error(await r.text());
    autoState = await r.json();

    reflectAuto();
  } catch (e) {
    if ($("#autoState")) $("#autoState").textContent = e.message;
    $("#auto").textContent = "자동 협업 · 상태 확인 필요";
  }
}

$("#auto").onclick = async () => {
  const all = sessions.filter(
    (s) => !prefs.project || prefs.project === s.Project,
  );

  const options = all
    .map(
      (s) =>
        '<option value="' +
        esc(s.ID) +
        '">' +
        esc(sessionName(s.ID) + " · " + workTitle(s)) +
        "</option>",
    )
    .join("");
  dialog(
    "자동 협업",
    '<div id="autoState">확인 중</div><button id="off" hidden>자동 협업 중지</button><div id="setupAuto" hidden><label>인계를 보내는 세션<select id="sender">' +
      options +
      '</select></label><label>업무를 맡을 세션<select id="receiver">' +
      options +
      '</select></label><label>업무 선택<select id="job"><option value="local">편집 경로 비교 · AI 사용 없음</option>' +
      '</select></label><p id="jobHelp"></p><button class="primary" id="on">선택한 방향으로 시작</button></div><p>한 방향으로 30분 동안 최대 3건을 처리합니다. 새 인계만 받으며 같은 요청 번호는 한 번만 처리합니다. 일반 대화와 답장은 실행하지 않습니다.</p><button class="primary" id="goMail">세션 대화 열기</button>',
  );
  const a = $("#sender"),
    b = $("#receiver"),
    job = $("#job");
  if (all.length > 1) b.selectedIndex = 1;
  function check() {
    const valid = a.value && a.value !== b.value;
    $("#on").disabled = !valid;
    $("#jobHelp").textContent = !valid
      ? "같은 작업 폴더의 서로 다른 두 세션을 선택하세요."
      : "두 세션의 편집 경로만 비교합니다. 메시지 본문은 실행하지 않습니다.";
  }
  check();
  a.onchange = b.onchange = job.onchange = check;
  $("#on").onclick = async () => {
    const action = { Mode: job.value, From: a.value, To: b.value };

    $("#on").disabled = true;
    await syncAuto(action);
    if (a.isConnected) check();
  };
  $("#off").onclick = () => syncAuto({ Mode: "off" });
  $("#goMail").onclick = () => {
    modal.close();
    $("#chat").click();
  };
  await syncAuto();
};

start();
if (local) {
  syncAuto();
  setInterval(() => syncAuto(), 3000);
}

$("#chat").onclick = () => {
  const all = sessions.filter(
    (s) => !prefs.project || prefs.project === s.Project,
  );

  const opts = all
    .map(
      (s, i) =>
        '<option value="' +
        esc(s.ID) +
        '">' +
        esc(
          prefs.custom[s.ID]?.name || names[prefs.custom[s.ID]?.color ?? i % 8],
        ) +
        " · " +
        esc(workTitle(s)) +
        "</option>",
    )
    .join("");
  dialog(
    "세션 대화",
    all.length < 2
      ? "<p>두 개 이상의 세션이 필요합니다.</p>"
      : '<label>보내는 쪽<select id="from">' +
          opts +
          '</select></label><label>받는 쪽<select id="to">' +
          opts +
          '</select></label><div id="thread"></div><select aria-label="메시지 종류" id="kind"><option value="">대화</option><option>인계</option><option>확인</option><option>결과</option></select><input id="ticket" maxlength="16" placeholder="요청 번호"><textarea id="body" maxlength="1950" placeholder="메시지를 입력하세요"></textarea><button class="primary" id="send">보내기</button><p>' +
          "자동 협업을 켠 방향의 새 인계만 자동 처리합니다. 그 외 대화는 로컬 메시지함에서 확인합니다." +
          "</p>",
  );
  if (all.length < 2) return;
  const a = $("#from"),
    b = $("#to"),
    thread = $("#thread"),
    send = $("#send");
  b.selectedIndex = 1;
  if (
    autoState.Mode &&
    all.some((s) => s.ID === autoState.From) &&
    all.some((s) => s.ID === autoState.To)
  ) {
    a.value = autoState.From;
    b.value = autoState.To;
    $("#kind").value = "인계";
    $("#body").placeholder = "인계할 내용을 입력하세요";

    let info = document.createElement("p");
    info.textContent =
      "자동 협업 · " +
      sessionName(a.value) +
      " → " +
      sessionName(b.value) +
      " · " +
      "편집 경로만 비교";
    thread.before(info);
  }
  const swap = document.createElement("button");
  swap.textContent = "보내는 쪽과 받는 쪽 바꾸기";
  thread.before(swap);
  swap.onclick = () => {
    let v = a.value;
    a.value = b.value;
    b.value = v;
    thread.replaceChildren();
    refresh();
  };
  if (world) {
    const meet = document.createElement("button");
    meet.textContent = "회의 구역에 모이기";
    thread.before(meet);
    meet.onclick = () => {
      if (
        a.value === b.value ||
        ![a.value, b.value].every((id) => people.some((s) => s.ID === id))
      ) {
        notice("현재 방에 보이는 두 세션을 선택하세요");
        return;
      }
      modal.close();
      world.meet([a.value, b.value]);
    };
  }

  let generation = 0,
    sending = false;
  let paused = false;
  thread.addEventListener("pauseMail", () => {
    if (paused) return;
    paused = true;
    generation++;
    thread.replaceChildren();
    const draft = $("#body"),
      ticket = $("#ticket");
    const privateText = draft.value,
      privateTicket = ticket.value;
    draft.value = ticket.value = "";
    const form = [...modal.children].filter(
      (el) => !el.classList.contains("top") && !el.hidden,
    );
    form.forEach((el) => (el.hidden = true));
    const resume = document.createElement("button");
    resume.id = "resumeDraft";
    resume.textContent = "작성 중인 메시지 다시 보기";
    resume.onclick = () => {
      paused = false;
      resume.remove();
      form.forEach((el) => (el.hidden = false));
      draft.value = privateText;
      ticket.value = privateTicket;
      refresh();
    };
    modal.append(resume);
  });
  async function refresh(msg) {
    if (paused || sending || !modal.open || !thread.isConnected) return;
    const from = a.value,
      to = b.value,
      turn = ++generation;
    const current = () =>
      turn === generation &&
      modal.open &&
      thread.isConnected &&
      from === a.value &&
      to === b.value;
    if (from === to) {
      thread.textContent = "서로 다른 세션을 선택하세요.";
      send.disabled = true;
      return;
    }
    if (msg) {
      sending = true;
      send.disabled = true;
      a.disabled =
        b.disabled =
        swap.disabled =
        $("#body").disabled =
        $("#ticket").disabled =
          true;
    }
    try {
      const r = await api("messages", {
        method: msg ? "POST" : "GET",
        headers: {
          "X-Baby-From": from,
          "X-Baby-To": to,
          ...(msg ? { "Content-Type": "application/json" } : {}),
        },
        body: msg ? JSON.stringify(msg) : undefined,
      });
      if (!r.ok) throw Error();
      const data = await r.json();
      if (!current()) return;
      let html =
        data
          .filter(
            (m) =>
              (m.From === a.value && m.To === b.value) ||
              (m.From === b.value && m.To === a.value),
          )
          .map(
            (m) =>
              '<div class="msg"><small>' +
              esc(
                (m.From === a.value ? a : b).selectedOptions[0].text.split(
                  " · ",
                )[0],
              ) +
              " · " +
              (m.Auto ? "자동 협업" : m.Manual ? "사용자 작성" : "세션 도구") +
              " · " +
              new Date(m.Time).toLocaleTimeString("ko-KR") +
              "</small>" +
              esc(m.Text) +
              "</div>",
          )
          .join("") || "<p>아직 대화가 없습니다.</p>";
      if (a.value === b.value) html = "<p>서로 다른 세션을 선택하세요.</p>";
      if (thread.innerHTML !== html) {
        thread.innerHTML = html;
        thread.scrollTop = thread.scrollHeight;
      }
      if (msg && thread.isConnected) {
        $("#body").value = "";
        if (msg.Text.startsWith("[인계 #")) $("#ticket").value = "";
      }
    } catch {
      if (current()) thread.textContent = "메시지를 처리하지 못했습니다.";
    } finally {
      if (msg) {
        sending = false;
        if (thread.isConnected)
          a.disabled =
            b.disabled =
            swap.disabled =
            $("#body").disabled =
            $("#ticket").disabled =
              false;
      }
      if (current()) send.disabled = a.value === b.value;
    }
  }
  send.onclick = () => {
    let Text = $("#body").value.trim();
    if (Text) {
      const kind = $("#kind").value,
        ticket = $("#ticket");
      if (kind) {
        if (!ticket.value.trim() && kind === "인계")
          ticket.value = Date.now().toString(36);
        if (!ticket.value.trim()) {
          ticket.focus();
          ticket.placeholder = "인계받은 번호를 입력하세요";
          return;
        }
        if (!/^[a-zA-Z0-9_-]{1,16}$/.test(ticket.value.trim())) {
          ticket.setCustomValidity("영문, 숫자, 밑줄, 하이픈만 입력하세요.");
          ticket.reportValidity();
          ticket.oninput = () => ticket.setCustomValidity("");
          return;
        }
        Text = "[" + kind + " #" + ticket.value.trim() + "] " + Text;
      }
      send.disabled = true;
      refresh({ From: a.value, To: b.value, Text });
    }
  };
  a.onchange = b.onchange = () => {
    thread.replaceChildren();
    refresh();
  };
  refresh();
  const timer = setInterval(() => {
    if (!thread.isConnected || !modal.open) {
      clearInterval(timer);
      return;
    }
    refresh();
  }, 1800);
};

document.addEventListener("click", (e) => {
  if (e.target.id === "talk") {
    modal.close();
    $("#chat").click();
  }
});
