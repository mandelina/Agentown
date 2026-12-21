const $ = (q) => document.querySelector(q),
  modal = $("dialog"),
  panel = $("#panel"),
  local =
    location.protocol === "http:" &&
    location.hostname === "127.0.0.1" &&
    /^\/[a-f0-9]{48}\/$/.test(location.pathname);
if (!local) {
  document.body.textContent = "설치한 Agentown을 이 컴퓨터에서 실행하세요.";
  throw Error("Local app only");
}
let selectedProject = "",
  projectNames = {},
  discovered = false;
const api = (name, options = {}, workspace = selectedProject) =>
  fetch(name, {
    ...options,
    cache: "no-store",
    redirect: "error",
    credentials: "omit",
    headers: { ...options.headers, "X-Baby-Project": workspace },
  });
function connectionText() {
  if (!failed && orcaInfo.AlertsUnavailable) return "Orca 메인 탭을 확인할 수 없어 알림을 잠시 보류하고 있어요.";
  return failed
    ? "로컬 연결 끊김"
    : !selectedProject
      ? "이 컴퓨터에서만 실행 · 프로젝트 선택"
      : "로컬 전용 · 5초마다 갱신";
}
async function discover(revision) {
  const snapshot = readRevision;
  const r = await api("directory");
  checkCharacterSave(r);
  if (!r.ok) throw Error();
  const {Names: names, Dormant = {}, Slots, Counts, Working, Alerts, Approvals, Saved, Version, Orca, ConversationApp, CanFocusOrca, LoungeStart} = await r.json(),
    keys = Object.keys(names);
  if (revision !== atlas.revision || snapshot !== readRevision || atlas.busy) return;
  const wasResting=resting();
  const waking=wasResting && keys.includes(selectedProject);
  if (waking) {
    const next=await projectPrefs(selectedProject);
    if (revision!==atlas.revision || snapshot!==readRevision || atlas.busy) return;
    prefs=next;
  }
  const changed = !discovered || Orca.AlertsUnavailable !== orcaInfo.AlertsUnavailable ||
    Version !== slotVersion || JSON.stringify(projectNames) !== JSON.stringify(names)
    || JSON.stringify(dormant)!==JSON.stringify(Dormant) || Saved!==slotsSaved;
  dormant=Dormant;
  slotVersion = Version;
  projectCounts = Counts || {};
  workingSessions = Working || [];
  if (!pinSaving) loungePinned = !!LoungeStart;
  buildingAlerts = Alerts;
  rawSlots = Slots || [];
  roomSlots = rawSlots;
  if (!Saved && slotsSaved) notice("방 위치를 저장하지 못했어요. 로컬 폴더를 확인하세요.");
  slotsSaved = Saved;
  if (!discovered) {
    const target = location.hash.slice(1);
    selectedProject = keys.includes(target) || resting(target)
      ? target
      : !target && keys.length === 1 && !Object.keys(dormant).length
        ? keys[0]
        : "";
    if (world && (target === "lounge" || (!target && loungePinned))) {
      selectedProject = "";
      atlas.level = "lounge";
      atlas.floor = 4;
      world.reset();
    } else if (selectedProject && !resting()) prefs = await projectPrefs(selectedProject);
    else if (resting()) prefs=defaultPrefs();
    else if (world) atlas.level = "building";
  }
  discovered = true;
  projectNames = names;
  orcaInfo = Orca;
  $("#appPicker").hidden = !CanFocusOrca;
  conversationApp = CanFocusOrca && ConversationApp === "orca" ? "orca" : "gpt";
  updateNotices(Alerts, Approvals);
  updateOrca();
  refreshAlerts();
  if (selectedProject && !keys.includes(selectedProject) && (!resting() || !wasResting)) {
    // Cross-project notices have their own lifetime in updateNotices().
    if (modal.open && modal.querySelector("#floorPin,#growth,#autoState,#thread,#talk,#moveTo,#retireConfirm")) {
      lockConversation();
      modal.close();
    }
    sessions = [];
    loaded=false;
    prefs=defaultPrefs();
    autoState={Mode:"",Used:0};
    reflectAuto();
    if (!mapping()) {
      filter=-1; list=false; page=0; focusedID="";
    }
    if (!resting()) {
      selectedProject="";
      if (!mapping() && world) {
        atlas.level="building";
        history.replaceState(null,"","#building");
      }
    }
  }
  if (waking) {
    if ($("#retireConfirm")) modal.close();
    if (!mapping()) notice(""+names[selectedProject]+" 방을 다시 열었어요.");
  }
  if (changed || failed) render();
}

function defaultPrefs() {
  return {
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
  };
}

let loaded = false,
  prefs = defaultPrefs(),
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
    "질문 도착",
  ],
  style = [
    "#1bb688,#e3f8ef,#00855f",
    "#9374dc,#f3eaff,#7040bb",
    "#ffa62e,#fff3d9,#b56800",
    "#a4a9b6,#f1f2f6,#717684",
    "#ef6c48,#fff0e9,#bd451f",
    "#149990,#dcf8f4,#126961",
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
  if (quietRoom() && personalMode) {
    if (!cleaningRoom()) drawPersonalCleaners(loungeReduced.matches ? 0 : t * 0.23);
  } else if (quietRoom()) {
    const phase=loungeReduced.matches?0:t*0.08;
    at(240+132*Math.cos(phase),169+27*Math.sin(phase),()=>{
      oval(0,7,19,7,"#75435749");
      oval(0,2,17,11,"#418889");
      oval(0,-2,17,11,"#95efdb");
      for(const side of [-1,1]) box(side*9-3,-15,6,7,white);
      box(-11,-3,22,10,dark);
      for(const side of [-1,1]) r(side*5-1,0,2,4,"#b5fff1");
    });
  }
  people.forEach((s, i) => {
    let [x, y] = positions()[i];
    const tick = guestKey(s) === pausedCharacter ? 0 : t;
    desk(i, x, y, tick);
    for (let j = 0; j < 3; j++)
      r(
        x - 6 + 5 * j,
        y - 6 - (s.Status === 0 && j === tick % 4 ? 2 : 0),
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
let characterSaveWarning = false;
function checkCharacterSave(response) {
  if (!characterSaveWarning && response.headers.get("X-Character-Save") === "failed") {
    characterSaveWarning = true;
    notice("캐릭터 배정을 저장하지 못했어요. 앱을 다시 열면 달라질 수 있어요.");
  }
}
function sessionColor(s, index) {
  const custom = prefs.custom[s.ID];
  const valid = Number.isInteger(custom?.color) && custom.color >= 0 && custom.color < names.length;
  if (valid && (!personalMode || custom.floor != null || custom.name || custom.task)) return custom.color;
  return s.Character ?? index % names.length;
}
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
const questionRoom = 5, readingRoom = 7;
function matchesRoom(s, kind) {
  if (kind === readingRoom) return !!s.Unread;
  return kind < 0 || (s.Status === kind && (!s.Muted || kind === 0));
}
function specialRoom() {
  return inLounge() || filter === questionRoom || filter === readingRoom;
}
function away(s) {
  if (inLounge()) return false;
  return (matchesRoom(s, questionRoom) && filter !== questionRoom) ||
    (!!s.Unread && filter !== readingRoom);
}
function visit(s) {
  if (directOrca(s)) return goSession(s);
  if (inLounge()) return openGuest(s);
  if (away(s)) {
    enterProject(s.Workspace, assignedFloor(s), false, undefined,
      {ID: s.ID, Kind: s.Unread ? readingRoom : questionRoom});
    return;
  }
  openCharacter(s);
}
function openCharacter(s) {
  if (directOrca(s)) return goSession(s);
  if (s.OrcaOnly) detail(visible.findIndex((item) => item.ID === s.ID));
  else goSession(s);
}
function directOrca(s) {
  return conversationApp === "orca" && s && canOpen(s);
}
function clickCharacter(s, pause, question = false) {
  if (pause) return selectCharacter(s);
  if (directOrca(s) || question || away(s)) return visit(s);
  return selectCharacter(s);
}

// Selection survives hover and list reordering, but belongs to the current room.
let pausedCharacter = null;
function syncSelection() {
  for (const el of document.querySelectorAll("#labels .paused, .sessionRow.paused, #loungeList .paused"))
    el.classList.remove("paused");
  const index = pausedCharacter ? people.findIndex(s => guestKey(s) === pausedCharacter && !away(s)) : -1;
  const tag = $("#labels").children[index];
  if (!tag) pausedCharacter = null;
  if (people.length) {
    const action = pausedCharacter ? "한 번 더 누르면 다시 움직여요" :
      inLounge() || filter === readingRoom ? "캐릭터를 누르면 편지 확인" : "캐릭터를 누르면 작업 확인";
    const destination = people.some(s => s.OrcaOnly || !canOpen(s)) ? "이름표로 세션·상태 열기" : "이름표로 " + appName() + " 열기";
    $("#hint").textContent = !pausedCharacter && people.every(away)
      ? "빈자리 이름표를 눌러 질문이나 답변을 확인하세요" : action.replace("캐릭터",personalMode ? "캐릭터" : "번호") + " · " + destination;
    if (people.some(directOrca)) $("#hint").textContent = "클릭하면 Orca 대화 열기 · Ctrl+클릭으로 멈춤 또는 재개";
  }
  if (!tag) return;
  const row = inLounge()
    ? $("#loungeList").children[index]
    : panel.querySelector('[data-character="' + tag.dataset.open + '"]')?.closest(".sessionRow");
  tag.classList.add("paused");
  row?.classList.add("paused");
  return row;
}
async function selectCharacter(s) {
  if (!s && !pausedCharacter) return;
  if (inLounge()) highlightGuest(null);
  else if (focusedID) {
    focusedID = "";
    $("#labels .chosen")?.classList.remove("chosen");
    panel.querySelector(".focused")?.classList.remove("focused");
  }
  const key = s && guestKey(s);
  pausedCharacter = key && key !== pausedCharacter ? key : null;
  const row = syncSelection();
  if (!row) return;
  if (document.fullscreenElement) await document.exitFullscreen();
  row.scrollIntoView({block:"nearest"});
}

const statusFilters = [[-1,"전체"],[0,"작업 중"],[4,"승인 요청"],[5,"질문 있어요"],[7,"읽어주세요"]];
let projectCounts = {}, workingSessions = [];
// Keep the same controls mounted across scene changes and background refreshes.
$("#overview nav").innerHTML = statusFilters.map(([kind,label]) =>
  '<button aria-haspopup="dialog" data-filter="' + kind + '">' + (kind < 0 ? "" : dot(kind === readingRoom ? 1 : kind)) +
    label + ' <b>–</b></button>').join("");

function refreshStatusBar() {
  const totals = Object.values(projectCounts);
  for (const button of document.querySelectorAll("#overview [data-filter]")) {
    const kind = +button.dataset.filter;
    const count = kind < 1
      ? totals.reduce((sum,c) => sum + (kind < 0 ? c.Total : c.Working),0)
      : notices.filter(n=>n.Kind===kind).length;
    button.querySelector("b").textContent = failed || !discovered ? "–" : count;
    button.classList.toggle("hasNotices", !failed && kind > 0 && count > 0);
    button.disabled = !discovered || failed;
  }
  if ($("#statusProjects")) drawStatusProjects();
}

function drawStatusProjects() {
  const box = $("#statusProjects");
  if (failed) {
    box.textContent = "로컬 연결이 끊겼어요. 다시 연결되면 목록을 표시할게요.";
    return;
  }
  const working = box.dataset.kind === "0";
  const markup = roomSlots.filter(Boolean).map(id => {
    if (working) {
      const rows = workingSessions.filter(s => s.Workspace === id);
      if (!rows.length) return "";
      return '<h3>' + esc(projectNames[id]) + ' · ' + rows.length + '</h3>' + rows.map(s => {
        const direct = canOpen(s);
        const key = esc(noticeKey(s));
        const where = floorName(noticeFloor(s)) + " · " + projectNames[id];
        return '<div class="workingCard"><button class="destination workingRow" data-working="' + key + '"><b>' +
          dot(0) + ' ' + esc(noticeTitle(s)) + '</b><small>' + esc(updatedAt(s)) + ' · ' +
          (direct ? appName() + '에서 열기 ↗' : '상세 보기 ›') + '</small></button>' +
          '<button class="visitRoom" data-visit="' + key + '" title="' + esc(where) +
          '" aria-label="' + esc(noticeTitle(s) + " · " + where + " 방으로 가기") + '">' +
          '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
          '<path d="M4 21h16M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M14 12h.1"/></svg>방으로 가기</button></div>';
      }).join("");
    }
    const count = projectCounts[id]?.Total;
    return count ? '<button class="destination" data-status-project="' + esc(id) + '"><b>' +
      esc(projectNames[id]) + '</b><small>전체 ' + count + '개 · 목록 보기 ›</small></button>' : "";
  }).join("") || "<p>표시할 세션이 없어요.</p>";
  if (box.innerHTML !== markup) box.innerHTML = markup;
}

function openGlobalStatus(kind) {
  if (kind > 0) {
    boardProject = "";
    boardKind = kind;
    openBoard();
    return;
  }
  dialog(kind === 0 ? "작업 중인 세션" : "전체 세션", '<div id="statusProjects" data-kind="' + kind + '"></div><small id="statusError" role="status"></small>');
  drawStatusProjects();
}

async function openStatusList(project, status) {
  modal.close();
  // The list lives in the sidebar, outside the fullscreen map.
  if (document.fullscreenElement) {
    try { await document.exitFullscreen(); }
    catch { return notice("전체화면을 종료한 후 목록을 다시 열어 주세요."); }
  }
  await enterProject(project, 1, true, undefined, {status});
  if (list && selectedProject === project) {
    $("aside").scrollTop = 0;
    if (matchMedia("(max-width:960px)").matches) $("aside").scrollIntoView({block:"start"});
  }
}

function overview() {
  $("#locationInfo").innerHTML = "<div><h1>" + (filter === readingRoom ? "읽어주세요 · 편지방" :
    filter === questionRoom ? "질문 있어요 · 궁금이방" : orcaInfo.Enabled ? "에이전트 현황" : "Codex 세션 현황") +
    "</h1><small>" + connectionText() + '</small></div>' + loungeLink(true);
}
function render() {
  refreshBoard();
  updateOrca();
  refreshAlerts();
  const group = sessions.filter(onFloor);
  if (world) {
    drawTrail();
    $("#return").hidden = mapping();
    if (inLounge()) return drawLounge();
    if (mapping()) return drawAtlas();
  }
  if (resting()) return drawDormant();
  $("main section").dataset.room = filter === questionRoom ? "ask" : filter === readingRoom ? "mail" : "";

  overview();
  visible = group
    .map((s, i) => {
      let custom = prefs.custom[s.ID] || {},
        color = sessionColor(s, i);
      return { ...s, big: grown(s), color, name: custom.name || names[color] };
    })
    .filter(s => matchesRoom(s, filter));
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
        esc((s.Orca ? "Orca · " : "") + s.name) +
        "</span>" +
        (away(s) ? (s.Unread ? "편지방" : "궁금이방") : s.Unread ? "안 읽음" : states[s.Status]) +
        "</span></button>"
      );
    })
    .join("");
  world?.sync();
  const index = people.findIndex(s => s.ID === focusedID);
  if (index >= 0) $("#labels").children[index].classList.add("chosen");

  $("#hint").hidden = !people.length;

  $("#home").classList.toggle("active", !list);
  $("#log").classList.toggle("active", list);
  $("#controls").innerHTML =
    '<div class="roomSelectors"><select aria-label="프로젝트" id="project">' + selectFace + '<option value="" disabled ' +
    (!selectedProject ? "selected" : "") +
    ">프로젝트 선택</option>" +
    Object.keys(world ? projectNames : {...projectNames,...dormant})
      .map(
        id =>
          '<option value="' +
          esc(id) +
          '" ' +
          (id === selectedProject ? "selected" : "") +
          ">" +
          esc(roomTitle(id)) +
          "</option>",
      )
      .join("") +
    '</select><select id="roomFilter" aria-label="현재 프로젝트 상태 필터">' + selectFace +
    statusFilters.map(([kind,label]) => {
      const count = group.filter(s => matchesRoom(s, kind)).length;
      return '<option value="' + kind + '"' + (filter === kind ? ' selected' : '') + '>' +
        (kind === -1 ? (list ? "전체 층" : "현재 층") : label) + " · " + count + '</option>';
    }).join("") + "</select></div>";
  $("#project").onchange = (e) => enterProject(e.target.value, 1);
  $("#roomFilter").onchange = e => filterRoom(+e.target.value);
  for (const k of ["auto", "chat", "edit"])
    $("#" + k).disabled = !selectedProject || failed;
  $("#moveRoom").disabled = !slotsSaved || !selectedProject || failed;

  if (!sessions.some(s => !s.OrcaOnly)) $("#auto").disabled = $("#chat").disabled = true;
  if (!specialRoom()) officeTools(group);
  panel.innerHTML =
    '<div class="top"><h2>' +
    (filter === readingRoom ? "안 읽은 답변" : filter === questionRoom ? "답을 기다리는 질문" : list ? "세션 목록" : "세션별 업무") +
    " <em>" +
    (filter >= 0 ? visible.length : group.length) +
    '</em></h2><button id="reset">전체 보기</button></div>' +
    (filter === readingRoom && visible.length ? '<button class="readAll" id="roomReadAll">이 방 편지 ' +
      visible.length + '건 모두 읽음</button>' : "") +
    (specialRoom() && buildingAlerts.filter(a => a.Kind === filter).length > 1
      ? '<button class="nextAlert" data-next-alert>다음 ' + (filter === questionRoom ? '질문' : '편지') + ' 찾기 →</button>' : "") +
    ((list ? visible : people)
      .map(
        (s, i) =>
          '<div class="sessionRow' + (s.ID === focusedID ? ' focused' : '') + '"><button class="item" data-character="' +
          (list ? i : i + page * 6) +
          '">' +
          image(s.color, s.big) +
          '<div class="info"><b title="' +
          esc(workTitle(s)) +
          '">' +
          esc(workTitle(s)) +
          '</b>' + previewMarkup(s) + '<small title="' +
          esc(latest(s)) +
          '">' +
          esc(s.OrcaOnly ? s.Activity : !isThread(s.ID) ? "상세에서 확인" :
            s.Unread ? "안 읽음 · " + appName() + "에서 열기" : matchesRoom(s, questionRoom) ? appName() + "에서 답하기" : latest(s)) +
          "</small><small>" +
          esc([s.name, sourceLabel(s), floorName(assignedFloor(s))].join(" · ")) +
          "</small></div>" +
          (specialRoom() ? "" : badge(s.Status)) +
          '</button><div class="sessionActions">' + readButton(s, workTitle(s)) +
          '<button class="sessionDetail" data-detail="' +
          (list ? i : i + page * 6) +
          '" aria-label="' +
          esc(workTitle(s)) +
          ' 상세 설정" title="최근 대화 및 상세 설정">상세</button></div></div>',
      )
      .join("") ||
      "<p>" +
        (loaded && filter === readingRoom
          ? "안 읽은 답변이 없어요."
          : loaded && filter === questionRoom
          ? "궁금증이 다 풀렸어요. 기다리는 질문이 없어요."
          : loaded && filter >= 0
          ? "해당 상태의 세션이 없어요. 전체 보기를 눌러 주세요."
          : failed
            ? "로컬 연결이 끊겼어요. 앱을 다시 실행해 주세요."
            : !discovered
              ? "최근 7일의 로컬 기록을 찾고 있어요."
              : !selectedProject
                ? Object.keys(projectNames).length
                  ? "위에서 표시할 프로젝트 하나를 선택하세요."
                  : "최근 7일간의 Codex 세션이 없습니다. 같은 OS 계정에서 CODEX_HOME을 확인하세요."
                : loaded ? "이 층에는 세션이 없어요. 전체 보기에서 다른 층의 세션을 확인하세요."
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
    (loaded && !specialRoom() ? "최근 7일 기록 · 상태는 마지막 이벤트 기준 추정치입니다." : "") +
    "</p>";
  if ($("#roomReadAll")) $("#roomReadAll").onclick = () =>
    confirmReadAll(visible, projectNames[selectedProject] + " · " + floorName(atlas.floor), false);
  syncSelection();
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
function forgetChat(keepConfirmation = false) {
  if (!keepConfirmation) cancelOpening();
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
function lockConversation(preserveDraft = false, keepConfirmation = false) {
  forgetChat(keepConfirmation);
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
  if (!document.hidden) return;
  // Switching to Orca can hide this window before the HTTP response arrives.
  // Never reopen a hidden conversation, even if we regain focus first.
  if (opening) opening.dismissed = true;
  lockConversation(true, true);
});
window.addEventListener("pagehide", lockConversation);
let opening = null;
function cancelOpening() {
  opening?.abort();
  opening = null;
}
window.addEventListener("click", e => {
  // A canvas click follows the pointerup that started the same request.
  if (e.target !== $("#scene")) cancelOpening();
}, true);
document.addEventListener("change", cancelOpening, true);

const isThread = (id) =>
  /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id);
async function goSession(s) {
  if (!s || !canOpen(s)) {
    notice("이 기록은 바로 열 수 없어요. 목록에서 상세를 눌러 주세요.");
    return;
  }
  cancelOpening();
  const request = opening = new AbortController();
  // Keep the exact notification shown at click time, even if polling replaces it.
  const letter = s.Unread && !s.OrcaOnly
    ? {Workspace: s.Workspace, ID: s.ID, Unread: s.Unread} : null;
  const project = selectedProject, wasOpen = modal.open;
  const current = () => opening === request && !request.dismissed && !document.hidden &&
    selectedProject === project && modal.open === wasOpen;
  try {
    const r = await api("open-thread", {
      signal: request.signal,
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ID: s.ID }),
    }, s.Workspace);
    if (letter && r.status === 204 && r.headers.get("X-Baby-Opened") === "orca" &&
        opening === request && !request.signal.aborted) {
      const result = await saveReadReceipt(letter);
      if (current() && (result === "unavailable" || result === "error"))
        notice("Orca에서 대화를 열었지만 읽음 상태를 저장하지 못했어요.");
      return;
    }
    if (!current()) return;
    if (conversationApp === "orca" && !s.OrcaOnly && (r.status === 410 || r.status === 404)) {
      const reason = r.status === 410 ? "이 대화의 Orca 탭은 닫혀 있어요." : "이 기록에 연결된 Orca 탭이 없어요.";
      if (modal.open && $("#chatLog")?.dataset.session === s.ID) {
        $("#chatHint").textContent = reason;
      } else {
        const globalRow = [...workingSessions, ...notices].find(row =>
          row.ID === s.ID && row.Workspace === s.Workspace);
        if (globalRow) {
          openNotice(globalRow);
          const note = document.createElement("p");
          note.textContent = reason;
          $(".chatView").before(note);
        } else if (s.Workspace === selectedProject) {
          dialog("대화 기록", "<p>" + reason + "</p>" + chatMarkup());
          showChat(s);
        } else {
          notice(reason);
          return;
        }
        $("#openChat").hidden = true;
      }
      return;
    }
    if (!r.ok) throw Error();
  } catch {
    if (!current()) return;
    const message =
      conversationApp === "orca" ? "Orca에서 대화를 찾지 못했어요. 사이드바에 해당 대화를 펼치고 제목이 중복되는지 확인해 주세요." : "GPT 대화를 열 수 없어요. Codex 앱 설치와 연결 설정을 확인하세요.";
    const hint = modal.querySelector("#orcaOpenStatus") || modal.querySelector("#chatHint, .readStatus, #statusError");
    if (modal.open && hint) hint.textContent = message;
    else notice(message);
  } finally {
    if (opening === request) opening = null;
  }
}
function readButton(s, title) {
  if (!s.Unread || s.OrcaOnly) return "";
  const payload = JSON.stringify({Workspace:s.Workspace, ID:s.ID, Unread:s.Unread});
  return '<button class="readNow" data-read="' + esc(payload) + '" aria-label="' +
    esc(title) + ' 읽었어요">읽었어요</button>';
}
const savingLetters = new Set();
let readRevision = 0;
async function saveReadReceipt(s) {
  const key = JSON.stringify([s.Workspace, s.ID, s.Unread]);
  if (savingLetters.has(key)) return "skipped";
  savingLetters.add(key);
  try {
    const res = await api("mark-read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ID: s.ID, Unread: s.Unread }),
    }, s.Workspace);
    if (res.status === 409) return "skipped";
    if (res.status === 503) return "unavailable";
    if (!res.ok) throw Error();
    // Ignore snapshots already in flight before the receipt was saved.
    readRevision++;
    const same = item => item.Workspace === s.Workspace && item.ID === s.ID;
    const keep = item => !(same(item) && item.Kind === readingRoom && item.Unread === s.Unread);
    notices = notices.filter(keep);
    buildingAlerts = buildingAlerts.filter(keep);
    const current = sessions.find(same);
    if (current?.Unread === s.Unread) {
      delete current.Unread;
      delete current.Preview;
      syncAlerts();
      if (focusedID === s.ID) focusedID = "";
      const localSessions = sessions.filter(onFloor);
      if (filter === readingRoom && !localSessions.some(item => item.Unread)) {
        filter = -1;
        page = Math.max(0, Math.floor(localSessions.indexOf(current) / 6));
      }
      render();
    } else {
      refreshAlerts();
      refreshBoard();
    }
    return res.headers.get("X-Baby-Read") === "codex" ? "codex" : "local";
  } catch {
    return "error";
  } finally {
    savingLetters.delete(key);
  }
}
async function markLetterRead(s, button, hint) {
  button.disabled = true;
  const status = hint || button.closest("dialog")?.querySelector(".readStatus");
  const result = await saveReadReceipt(s);
  button.disabled = false;
  const message = {
    codex: "Codex에서도 읽음으로 표시했어요.",
    local: "Agentown에서만 읽음으로 표시했어요.",
    skipped: "세션이 바뀌었어요. 최신 답변을 확인하세요.",
    unavailable: "Codex 읽음 상태를 확인하지 못했어요. 잠시 후 다시 시도하세요.",
    error: "읽음 상태를 저장하지 못했어요. 다시 시도하세요.",
  }[result];
  if ((result === "codex" || result === "local") && hint?.isConnected && modal.open) {
    modal.close();
    notice(message);
  } else if (status?.isConnected) status.textContent = message;
  else notice(message);
}

function confirmReadAll(items, scope, returnToBoard) {
  // Freeze both membership and revision before confirmation. Polling can
  // replace these sessions while the user is deciding or the queue runs.
  const batch = items.filter(s => s.Unread && !s.OrcaOnly)
    .map(({Workspace, ID, Unread}) => ({Workspace, ID, Unread}));
  if (!batch.length || failed) return;
  dialog("편지 " + batch.length + "건을 모두 읽음으로 표시할까요?",
    '<p class="batchScope">' + esc(scope) + '</p>' +
    '<p id="batchStatus" role="status">연결된 Codex에도 반영돼요. 지금부터 새로 도착하거나 내용이 바뀐 편지는 제외해요.</p>' +
    '<div class="batchActions"><button id="cancelBatch">취소</button>' +
    '<button id="confirmBatch" class="primary">모두 읽음</button></div>');
  const cancel = $("#cancelBatch"), confirm = $("#confirmBatch"), status = $("#batchStatus");
  const back = () => returnToBoard ? openBoard() : modal.close();
  cancel.onclick = back;
  confirm.onclick = async () => {
    confirm.disabled = true;
    cancel.textContent = "중지";
    let codex = 0, local = 0, skipped = 0, errors = 0;
    for (const [i, letter] of batch.entries()) {
      if (!modal.open || !status.isConnected) break;
      status.textContent = (i+1) + " / " + batch.length + " · 읽음 처리 중";
      const result = await saveReadReceipt(letter);
      if (result === "codex") codex++;
      else if (result === "local") local++;
      else if (result === "skipped") skipped++;
      else errors++;
    }
    const done = codex + local, stopped = batch.length - done - skipped - errors;
    const message = ["읽음 " + done + "건", local && "Agentown에서만 " + local + "건",
      skipped && "변경 등으로 제외 " + skipped + "건", errors && "실패 " + errors + "건",
      stopped && "중지 " + stopped + "건"].filter(Boolean).join(" · ");
    if (modal.open && status.isConnected) back();
    const report = $("dialog[open] .readStatus");
    if (report) report.textContent = message;
    else notice(message);
  };
}
function chatMarkup() {
  return '<div class="chatView"><div class="top"><h3>최근 대화</h3><button id="reloadChat">새로고침</button></div><small id="chatHint" role="status"></small><div id="chatLog" tabindex="0" aria-label="최근 대화"></div><button id="markRead" hidden>읽었어요 · 자리로 보내기</button> <button id="openChat" hidden>' + appName() + '에서 열기 ↗</button></div>';
}
function showChat(s) {
  const log = $("#chatLog"),
    hint = $("#chatHint"),
    refresh = $("#reloadChat");
  log.dataset.session = s.ID;
  const open = $("#openChat");
  const confirm = $("#markRead");
  if (s.Unread) {
    confirm.hidden = false;
    confirm.onclick = () => markLetterRead(s, confirm, hint);
  }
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
      }, s.Workspace);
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
      esc(sourceLabel(s)) + "<br>" + esc(locationOf(s)) +
      " · " +
      (s.Updated
        ? new Date(s.Updated * 1000).toLocaleString("ko-KR")
        : "수정 시각 미상") +
      "</p>" +
      chatMarkup() +
      (s.Files?.length
        ? "<details><summary>최근 편집 파일 " +
          s.Files.length +
          "개</summary>" +
          s.Files.map((f) => esc(f.split("/").pop())).join("<br>") +
          "</details>"
        : "") +
      '<label>업무 층<select id="floorPin">' + selectFace + '<option value="0">자동 추천 · ' +
      floorName(recommendation(s)) + '</option>' +
      [1,2,3].map(n => '<option value="' + n + '">' + floorName(n) + ' 고정</option>').join("") +
      '</select></label><small>업무명과 세션 제목으로 추천해요. 층을 지정하면 직접 바꾸기 전까지 유지돼요.</small>' +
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
      '"></label><label>별명<input id="name" maxlength="14" placeholder="기본 이름 사용" value="' +
      esc(prefs.custom[s.ID]?.name || "") +
      '"></label>표시 선택<div class="pick">' +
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
            characterLabels[j] +
            "</span></button>",
        )
        .join("") +
      '</div><button class="primary" id="save">저장</button>',
  );
  $("#floorPin").value = prefs.custom[s.ID]?.floor || 0;
  if (s.OrcaOnly) {
    $("#chatLog").dataset.session = s.ID;
    $("#chatLog").parentElement.hidden = true;
    const note = document.createElement("p");
    note.textContent = "Orca 읽기 전용 · 상태만 표시합니다. 원본 대화와 요청은 Orca에서 확인하세요.";
    $(".chatView").after(note);
    if (canOpen(s)) {
      const button = document.createElement("button");
      button.textContent = "Orca에서 열기 ↗";
      button.onclick = () => goSession(s);
      const status = document.createElement("p");
      status.id = "orcaOpenStatus";
      status.setAttribute("role", "status");
      note.after(button, status);
    }
  } else showChat(s);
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
    const previous = assignedFloor(s);
    prefs.custom[s.ID] = {
      floor: +$("#floorPin").value,
      color,
      name: $("#name").value.trim(),
      task: $("#taskName").value.trim(),
    };
    const next = assignedFloor(s);
    if (previous !== next) {
      atlas.floor = next;
      page = 0;
      notice(floorName(next) + " 이동 · " + (prefs.custom[s.ID].floor ? "직접 지정" : "업무명·제목 기준"));
    }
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
// release.py also uses this 13 × 10 pattern for the macOS app icon.
const logo = $("#logo");
const logoContext = logo.getContext("2d");
logoContext.fillStyle = "#7051df";
[
  "0000001000000",
  "0000011100110",
  "0000111110110",
  "0001111111110",
  "0011111111110",
  "0111111111110",
  "1110011100111",
  "0110011100110",
  "0111111111110",
  "0011111111100",
].forEach((s, y) =>
  [...s].forEach((v, x) => {
    if (+v) logoContext.fillRect(x, y, 1, 1);
  }),
);
const favicon = document.createElement("canvas");
if (personalMode) {
  logo.classList.add("portraitLogo");
  logo.width = logo.height = 186;
  logoContext.translate(-27, -38);
  portrait(logoContext, 0, false);
  favicon.width = favicon.height = 64;
  favicon.getContext("2d").drawImage(logo, 0, 0, 64, 64);
} else {
  favicon.width = favicon.height = 16;
  favicon.getContext("2d").drawImage(logo, 1, 3);
}
$('link[rel="icon"]').href = favicon.toDataURL();
$("#edit").onclick = () => {
  dialog(
    "사무실 꾸미기",
    '<h3>세션 생성 후 성장 시점</h3><select id="growth">' + selectFace + '<option value="1">1시간</option><option value="6">6시간</option><option value="24">하루</option><option value="72">3일</option><option value="168">7일</option></select><h3>인테리어</h3><select id="theme">' + selectFace + '<option>허니 우드</option><option>민트 가든</option><option>라벤더</option></select>' +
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
      '<label><input type="checkbox" id="table"> 회의 테이블</label><label>회의 구역 위치<select id="tableX">' + selectFace + '<option value="-2">왼쪽</option><option value="0">가운데</option><option value="2">오른쪽</option></select></label><label>러그 색상 <input type="color" id="rugColor"></label><button id="apply" class="primary">적용하기</button>',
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
$("#source").onclick = $("#connect").onclick = connectionDialog;

document.onclick = (e) => {
  let b = e.target.closest("button");
  if (b?.dataset.read) return markLetterRead(JSON.parse(b.dataset.read), b);
  if (b?.dataset.global != null) return jumpAlert(+b.dataset.global);
  if (b?.hasAttribute("data-next-alert")) return jumpAlert(filter);
  if (b?.dataset.place != null) return choosePlace(+b.dataset.place);
  if (b?.dataset.level) return goLevel(b.dataset.level);
  if (b?.dataset.floor) return goLevel("floor", +b.dataset.floor);
  if (b?.dataset.chunk) return goLevel("floor", atlas.floor, atlas.office + +b.dataset.chunk);
  if (b?.dataset.open != null) visit(visible[+b.dataset.open]);
  if (b?.dataset.character != null) openCharacter(visible[+b.dataset.character]);
  if (b?.dataset.detail != null) detail(+b.dataset.detail);
  if ((b?.dataset.working || b?.dataset.visit) && !failed) {
    const s = workingSessions.find(row => noticeKey(row) === (b.dataset.working || b.dataset.visit));
    if (s && b.dataset.visit) {
      modal.close();
      return enterProject(s.Workspace, noticeFloor(s), false, undefined, s);
    }
    if (s && canOpen(s)) return goSession(s);
    if (s) return openNotice(s);
  }
  if (b?.dataset.statusProject) {
    return openStatusList(b.dataset.statusProject, +$("#statusProjects").dataset.kind);
  }
  if (b?.dataset.filter != null) return openGlobalStatus(+b.dataset.filter);
  if (b?.id === "reset") return selectedProject ? enterProject(selectedProject, atlas.floor, true) : filterRoom(-1);
  if (b?.id === "prev" || b?.id === "next") {
    page += b.id === "prev" ? -1 : 1;
    render();
  }
};
function filterRoom(v) {
  focusedID = "";
  pausedCharacter = null;
  if (list && (v === questionRoom || v === readingRoom)) {
    const target = sessions.find(s => matchesRoom(s, v));
    if (target) return enterProject(target.Workspace, assignedFloor(target), false, undefined,
      {ID: target.ID, Kind: v});
  }
  const shiftRoom = specialRoom() || v === questionRoom || v === readingRoom;
  filter = v;
  if (world && shiftRoom && !matchMedia("(prefers-reduced-motion: reduce)").matches)
    $("#stage").animate([{opacity: 0.3, transform: "scale(0.94)"}, {opacity: 1, transform: "scale(1)"}],
      {duration: 300, easing: "ease-out"});
  if (specialRoom()) list = false;
  page = 0;
  render();
}
$("#scene").onclick = (e) => {
  if (world || moved || e.button !== 0 || e.shiftKey) return;
  const b = e.target.getBoundingClientRect();
  const px = (e.clientX - b.left) * 480 / b.width, py = (e.clientY - b.top) * 336 / b.height;
  for (const [i, s] of people.entries()) {
    const [x, y] = positions()[i];
    if (filter === questionRoom && Math.hypot(px-x-27, py-y+37) <= 13) return visit(s);
    if (Math.abs(x-px) < 48 && py > y-59 && py < y+24)
      return clickCharacter(s, e.ctrlKey);
  }
  selectCharacter(null);
};
$("#log").onclick = () => {
  if (inLounge() || resting()) return openGlobalStatus(-1);
  if (mapping()) {
    if (selectedProject) enterProject(selectedProject, 1, true);
    else notice("지도에서 프로젝트 방을 먼저 선택하세요.");
    return;
  }
  list = true;
  filter = -1;
  page = 0;
  render();
};
function showBuilding() {
  if (world) return goLevel("building");
  // Without WebGL, keep the existing office fallback.
  if (atlas.floor !== 1 && selectedProject) return enterProject(selectedProject,1);
  list = false;
  filter = -1;
  render();
}
$("#home").onclick = $("#brand").onclick = showBuilding;
async function poll() {
  const revision = atlas.revision;
  try {
    if (atlas.busy) return;
    await discover(revision);
    if (atlas.busy || revision !== atlas.revision) return;
    if (!selectedProject || resting()) {
      const retry = failed;
      failed = false;
      if (retry) render();
      return;
    }
    const snapshot = readRevision;
    const response = await api("sessions");
    checkCharacterSave(response);
    if (!response.ok) throw Error();
    let data = await response.json();
    if (!Array.isArray(data)) throw Error();
    if (atlas.revision === revision && snapshot === readRevision && !atlas.busy) applySessions(data);
  } catch {
    if (atlas.revision !== revision || atlas.busy) return;
    lockConversation();
    if ($("#chatLog") || $("#backToBoard")) modal.close();
    sessions = [];
    failed = true;
    loaded = false;
    render();
  } finally {
    setTimeout(poll, 5000);
  }
}
function applySessions(data) {
  const current = $("#chatLog")?.dataset.notice ? null : $("#chatLog")?.dataset.session;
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
  if (!personalMode) {
    let assigned = false;
    for (let i = 0; i < data.length; i++) {
      const id = data[i].ID;
      if (!prefs.custom[id]) {
        prefs.custom[id] = { color: i % names.length };
        assigned = true;
      }
    }
    if (assigned) save();
  }
  let change =
    !loaded || failed || JSON.stringify(data) !== JSON.stringify(sessions);
  loaded = true;
  {
    const changes = data.filter((s) => {
      let prev = sessions.find((q) => q.ID === s.ID);
      return (
        !s.Muted && prev && prev.Status !== s.Status && (s.Status === 1 || s.Status >= 4)
      );
    });
    if (changes.length)
      notice(
        changes.map((s) => workTitle(s) + " · " + states[s.Status]).join(" / "),
      );
  }
  for (const item of data) {
    const prev = sessions.find(q => q.ID === item.ID);
    if (!item.Muted && prev && assignedFloor(prev) !== assignedFloor(item))
      notice(workTitle(item) + " · " + floorName(assignedFloor(item)) + " 이동 · 제목 변경");
  }
  if (filter === readingRoom && sessions.some(s => onFloor(s) && s.Unread) &&
      !data.some(s => onFloor(s) && s.Unread)) {
    filter = -1;
    focusedID = "";
    page = 0;
  }
  sessions = data;
  failed = false;
  syncAlerts();
  if (change) render();
}
async function start() {
  try {
    world = createWorld();
    $("#models").hidden = !personalMode;
  } catch (e) {
    console.warn(e);
    $("#hint").textContent = "3D 가속을 사용할 수 없어 2D로 표시합니다.";
    $("#return").hidden = true;
  }
  render();
  poll();

  setInterval(() => {
    if (!mapping() && visible.some((s) => grown(s) !== s.big)) render();

  }, 5000);
  let tick = 0;
  setInterval(() => {
    if (!world && !document.hidden) draw(++tick);
  }, 230);
}

$("#themePicker").onclick = async () => {
  dialog("표시 테마", '<div id="themeOptions">테마를 확인하고 있어요.</div>');
  const options = $("#themeOptions");
  let state;
  try {
    const r = await api("theme");
    if (!r.ok) throw Error();
    state = await r.json();
  } catch {
    options.textContent = "테마 상태를 확인하지 못했어요.";
    return;
  }
  if (!options.isConnected) return;
  const setup = state === "unprotected" || state === "markers", open = state === "open";
  options.innerHTML = '<h3>기본 · 번호 마커</h3><p>작업과 편지를 색상과 번호로 구분해요.</p>';
  if (state === "standard") return;
  if (setup) {
    const active = state === "unprotected";
    options.innerHTML += '<h3>개인용 캐릭터 · ' + (active ? "사용 중" : "꺼짐") + '</h3>' +
      '<p>잠금을 설정하기 전에는 앱을 시작할 때 캐릭터가 표시돼요.</p>' +
      '<button id="switchTheme">' + (active ? "번호 마커로 전환" : "캐릭터로 전환") + '</button>' +
      '<h3>비밀번호 잠금 설정 (선택)</h3><p>설정하면 앱을 다시 시작할 때 비밀번호가 필요해요.</p>';
  } else {
    options.innerHTML += open
      ? '<h3>개인용 · 사용 중</h3><p>기본 테마로 돌아가면 개인용 테마가 잠깁니다.</p>'
      : '<h3>개인용 · 잠김</h3><p>이 기기에서 직접 정한 비밀번호로 열 수 있어요.</p>';
  }
  if (!open) {
    options.innerHTML += '<label>개인용 비밀번호<input type="password" id="themePassword" maxlength="128" autocomplete="off"></label>' +
      (setup ? '<label>비밀번호 확인<input type="password" id="themeRepeat" maxlength="128" autocomplete="off"></label><p>12자 이상 입력하세요. 비밀번호 복구 기능은 없습니다.</p>' : "");
  }
  options.innerHTML += '<button class="primary" id="applyTheme">' +
    (open ? "잠그고 기본 테마로 전환" : setup ? "비밀번호 설정" : "개인용 열기") +
    '</button><p role="status"></p>';
  const submit = $("#applyTheme"), status = options.querySelector('[role="status"]');
  const toggle = $("#switchTheme");
  if (toggle) toggle.onclick = () => change(state === "unprotected" ? "lock" : "show");
  submit.onclick = () => {
    const password = $("#themePassword")?.value;
    if (!open && [...password.trim()].length < 12) {
      status.textContent = "비밀번호를 12자 이상 입력하세요.";
      return;
    }
    if (setup && password !== $("#themeRepeat").value) {
      status.textContent = "비밀번호가 일치하지 않아요.";
      return;
    }
    return change(open ? "lock" : setup ? "setup" : "unlock", password);
  };
  async function change(action, password) {
    submit.disabled = true;
    if (toggle) toggle.disabled = true;
    try {
      const r = await api("theme",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({action,password})});
      if (r.ok) return location.reload();
      status.textContent = r.status===429 ? "잠시 후 다시 시도하세요." :
        r.status===403 ? "비밀번호를 확인하세요." : "설정할 수 없어요. 테마 메뉴를 다시 열어 주세요.";
    } catch {
      status.textContent = "앱 연결을 확인하세요.";
    } finally {
      submit.disabled = false;
      if (toggle) toggle.disabled = false;
      options.querySelectorAll("input").forEach(el=>el.value="");
    }
  }
  modal.addEventListener("close",()=>options.replaceChildren(),{once:true});
};

$("#models").onclick = () => {
  dialog("캐릭터 도감",
    '<div id="modelGallery"><div class="modelOptions"><span>정면 · 옆모습</span>' +
    '<button aria-pressed="true">성장 후</button><button aria-pressed="false">아기</button></div>' +
    '<div class="models">' + names.map((name,k) =>
      '<figure style="--accent:'+palette[k]+'"><canvas aria-label="'+name+' 정면과 옆모습"></canvas>' +
      '<figcaption>'+name+'</figcaption></figure>').join("") + '</div></div>');
  const buttons = modal.querySelectorAll(".modelOptions button");
  const show = i => {
    buttons.forEach((b,j) => b.setAttribute("aria-pressed",i===j));
    world.drawModels(modal.querySelectorAll(".models canvas"),i===0);
  };
  buttons.forEach((b,i) => b.onclick = () => show(i));
  show(0);
};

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
  const issues = conflicts(group);
  const box = document.createElement("div");
  box.className = "actions";
  box.innerHTML =
    (issues.length
      ? '<button id="overlap">⚠ 편집 겹침 ' + issues.length + "</button>"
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
  return prefs.custom[id]?.name || names[sessionColor(all[i], i)];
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
  const revision = atlas.revision;
  try {
    if (!selectedProject || resting() || atlas.busy) return;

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
    const state = await r.json();
    if (revision !== atlas.revision) return;
    autoState = state;

    reflectAuto();
  } catch (e) {
    if (revision !== atlas.revision) return;
    if ($("#autoState")) $("#autoState").textContent = e.message;
    $("#auto").textContent = "자동 협업 · 상태 확인 필요";
  }
}

$("#auto").onclick = async () => {
  const all = sessions.filter(
    (s) => !s.OrcaOnly && (!prefs.project || prefs.project === s.Project),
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
    '<div id="autoState">확인 중</div><button id="off" hidden>자동 협업 중지</button><div id="setupAuto" hidden><label>인계를 보내는 세션<select id="sender">' + selectFace +
      options +
      '</select></label><label>업무를 맡을 세션<select id="receiver">' + selectFace +
      options +
      '</select></label><label>업무 선택<select id="job">' + selectFace + '<option value="local">편집 경로 비교 · AI 사용 없음</option>' +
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
    (s) => !s.OrcaOnly && (!prefs.project || prefs.project === s.Project),
  );

  const opts = all
    .map(
      (s, i) =>
        '<option value="' +
        esc(s.ID) +
        '">' +
        esc(
          prefs.custom[s.ID]?.name || names[sessionColor(s, i)],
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
      : '<label>보내는 쪽<select id="from">' + selectFace +
          opts +
          '</select></label><label>받는 쪽<select id="to">' + selectFace +
          opts +
          '</select></label><div id="thread"></div><select aria-label="메시지 종류" id="kind">' + selectFace + '<option value="">대화</option><option>인계</option><option>확인</option><option>결과</option></select><input id="ticket" maxlength="16" placeholder="요청 번호"><textarea id="body" maxlength="1950" placeholder="메시지를 입력하세요"></textarea><button class="primary" id="send">보내기</button><p>' +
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
        ![a.value, b.value].every((id) => people.some((s) => s.ID === id && !away(s)))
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

document.addEventListener("fullscreenchange", () => {
  if (document.fullscreenElement) $("section").append($("#overview"), $("#alerts"));
  else {
    $("#source").before($("#overview"));
    $("#contextBar").append($("#alerts"));
  }
});
$("#moveRoom").onclick = () => {
  const version = slotVersion, slots = rawSlots.slice();
  const options = slots.map((id, i) => {
    const title = roomTitle(id) || "빈 방";
    return '<option value="' + i + '"' + (id === selectedProject ? " selected disabled" : resting(id) ? " disabled" : "") +
      '>' + officeName(Math.floor(i / 6)) + ' · ' + (i % 6 + 1) + '번 방 · ' + esc(title) + '</option>';
  });
  dialog("프로젝트 방 위치 변경",
    '<p>' + esc(projectNames[selectedProject]) + ' 프로젝트가 이동할 방을 골라 주세요.</p>' +
    '<select aria-label="이동할 방" id="moveTo">' + selectFace + options.join("") + '</select>' +
    '<p>다른 프로젝트가 있으면 서로 자리를 바꿔요. 휴면 방은 직접 철거한 뒤에만 자리를 쓸 수 있어요.</p>' +
    '<button id="confirmRoom" class="primary" disabled>위치 변경</button>');
  const move = $("#confirmRoom"), select = $("#moveTo");
  select.onchange = () => { move.disabled = slots[+select.value] === selectedProject; };
  move.onclick = async () => {
    const slot = +select.value;
    move.disabled = select.disabled = true;
    try {
      const res = await api("move-room", {
        method:"POST", headers:{"Content-Type":"application/json"},
        body: JSON.stringify({Slot:slot, Version:version, Expected:slots[slot]}),
      });
      if (!res.ok) throw Error();
      await discover(atlas.revision);
      if (move.isConnected) modal.close();
      notice("프로젝트 방 위치를 변경했어요.");
    } catch {
      if (move.isConnected) modal.close();
      notice("방 배치를 다시 확인하고 시도해 주세요.");
    }
  };
};
