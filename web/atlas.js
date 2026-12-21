const atlas = { level: "room", floor: 1, office: 0, busy: false, revision: 0 };
const floorNames = ["", "작업실", "테스트실", "리뷰실", "읽어주세요"];
const inLounge = () => atlas.level === "lounge";
const mapping = () => atlas.level !== "room";
const officeName = i => ["새싹", "복숭아", "구름", "별빛", "딸기", "달빛"][i % 6] +
  " 사무실 " + String(i + 1).padStart(2, "0");
const floorName = n => n + "층 " + floorNames[n];
function loungeLink(floorControl = false) {
  if (!world || inLounge()) return "";
  return '<a href="#lounge" class="loungeLink"' + (floorControl ? ' data-floor="4"' : '') + '>' +
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true">' +
    '<rect x="2" y="5" width="20" height="14" rx="3"/><path d="m3 7 9 6 9-6"/></svg>' +
    floorName(4) + ' 바로가기 <span aria-hidden="true">→</span></a>';
}
document.addEventListener("click", e => {
  const link = e.target.closest("a.loungeLink");
  if (!link || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
  e.preventDefault();
  if (modal.contains(link)) modal.close();
  goLevel("floor", 4);
});
let roomSlots = [], buildingAlerts = [], focusedID = "", slotsSaved = true;
let rawSlots = [], slotVersion = "";
let dormant = {};
const resting = (id=selectedProject) => Object.hasOwn(dormant,id);
const roomTitle = id => resting(id) ? dormant[id]+" · 휴면" : projectNames[id];
const quietRoom = () => !mapping() && !list && filter===-1 && (resting() ||
  (loaded && !failed && selectedProject && !sessions.some(onFloor)));
const cleaningRoom = (id=selectedProject) => personalMode && atlas.floor===3 && (projectNames[id] || dormant[id])==="project";
function recommendation(s) {
  const title = [prefs.custom[s.ID]?.task, s.Title].join(" ");
  return recommendTitle(title);
}
function recommendTitle(title) {
  if (/리뷰|검토|\b(reviews?|reviewing)\b/i.test(title)) return 3;
  if (/테스트|시험|\b(tests?|testing|pytest|vitest|jest|qa)\b/i.test(title)) return 2;
  return 1;
}
function assignedFloor(s) {
  const pinned = prefs.custom[s.ID]?.floor;
  return [1,2,3].includes(pinned) ? pinned : recommendation(s);
}
function onFloor(s) {
  return (list && !specialRoom()) || assignedFloor(s) === atlas.floor;
}
function locationOf(s) {
  const slot = roomSlots.indexOf(s.Workspace);
  return floorName(assignedFloor(s)) + " · " + officeName(Math.floor(slot/6)) + " · " +
    (slot % 6 + 1) + "번 방 · " + s.Project;
}
function projectsInOrder() {
  return roomSlots;
}
function refreshAlerts() {
  for (const button of document.querySelectorAll("[data-global]")) {
    const kind = +button.dataset.global;
    const count = buildingAlerts.filter(a => a.Kind === kind).length;
    button.querySelector("b").textContent = failed || !discovered ? "–" : count;
    button.disabled = failed || !count;
  }
}
function syncAlerts() {
  const rest = buildingAlerts.filter(a => a.Workspace !== selectedProject);
  for (const s of sessions) {
    if (s.Status === questionRoom || s.Unread)
      rest.push({Workspace: s.Workspace, ID: s.ID, Unread:s.Unread, Kind: s.Unread ? readingRoom : questionRoom});
  }
  buildingAlerts = rest;
  refreshAlerts();
}
function jumpAlert(kind) {
  const alerts = buildingAlerts.filter(a => a.Kind === kind)
    .sort((a,b) => roomSlots.indexOf(a.Workspace) - roomSlots.indexOf(b.Workspace) ||
      a.ID.localeCompare(b.ID));
  if (!alerts.length) return;
  const at = !mapping() && filter === kind ? alerts.findIndex(a => a.ID === focusedID) : -1;
  const ref = alerts[(at + 1) % alerts.length];
  enterProject(ref.Workspace, 1, false, undefined, ref);
}
function focusSession(ref) {
  const s = sessions.find(s => s.ID === ref.ID);
  if (!s || !(ref.Kind === readingRoom ? s.Unread : s.Status === ref.Kind)) {
    notice("이미 처리된 요청이에요.");
    return;
  }
  list = false;
  atlas.floor = assignedFloor(s);
  filter = ref.Kind === 0 ? -1 : ref.Kind;
  focusedID = s.ID;
  const members = sessions.filter(item => onFloor(item) &&
    (filter < 0 || (filter === readingRoom ? item.Unread : item.Status === filter)));
  page = Math.floor(members.indexOf(s) / 6);
}
function places() {
  const ids = projectsInOrder();
  if (atlas.level === "building")
    return [1, 2, 3, 4].map(n => ({name: floorName(n), floor: n,
      note: ["", "개발·일반 업무", "테스트 관련 세션", "리뷰·검토 관련 세션","모든 프로젝트의 새 편지"][n]}));
  if (atlas.level === "floor") {
    const start = Math.floor(atlas.office / 6) * 6;
    return Array.from({length: Math.ceil(ids.length / 6)}, (_, office) => ({
      name: officeName(office), office,
      note: ids.slice(office * 6, office * 6 + 6).filter(Boolean).map(roomTitle).join(" · ") || "빈 사무실",
    })).slice(start, start + 6);
  }
  return ids.slice(atlas.office * 6, atlas.office * 6 + 6).filter(Boolean).map(id => ({
    id, slot: ids.indexOf(id) % 6, name: roomTitle(id), sleeping:resting(id),
    note: (ids.indexOf(id) % 6 + 1) + "번 방 · " + (id === selectedProject ? "현재 프로젝트 · " : "") + floorName(atlas.floor) +
      (ids.some(other => other !== id && roomTitle(other) === roomTitle(id)) ? " · " + id.slice(0,6) : ""),
  }));
}
function drawTrail() {
  const ids = projectsInOrder();
  if (!mapping()) atlas.office = Math.max(0, Math.floor(ids.indexOf(selectedProject) / 6));
  atlas.office = Math.min(atlas.office, Math.max(0, Math.floor((ids.length - 1) / 6)));
  const parts = inLounge() ? [["building","3D 지도"],["lounge",floorName(4)]] : [["building", "3D 지도"], ["floor", floorName(atlas.floor)],
    ["office", officeName(atlas.office)], ["room", roomTitle(selectedProject) || "방"]];
  const depth = parts.findIndex(([l]) => atlas.level === l);
  $("#trail").innerHTML = parts.slice(0, depth + 1).map(([l, name]) =>
    '<button data-level="' + l + '"' + (l === atlas.level ? ' disabled aria-current="location"' : "") +
    ' title="' + esc(name) + '">' + esc(name) + "</button>").join('<span>›</span>') + loungeLink();
}
function drawAtlas() {
  const entries = places(), building = atlas.level === "building", floor = atlas.level === "floor";
  const title = building ? "전체 건물" : floor ? floorName(atlas.floor) : officeName(atlas.office);
  const kind = building ? "층" : floor ? "사무실" : "프로젝트 방";
  $("main section").dataset.room = "map";
  $("#locationInfo").innerHTML = "<div><h1>" + title + "</h1><small>" +
    (failed ? "로컬 연결 끊김" : "프로젝트 " + Object.keys(projectNames).length + "개 · " + kind + " 선택") +
    '</small></div><nav aria-label="층 이동">' + [1,2,3,4].map(n =>
      '<button data-floor="' + n + '" aria-pressed="' + (!building && n === atlas.floor) + '">' +
      floorName(n) + "</button>").join("") + "</nav>";
  if (!$("#controls .noticeBoard")) $("#controls").innerHTML = boardMarkup();
  for (const k of ["auto", "chat", "edit", "moveRoom"]) $("#" + k).disabled = true;
  $("#home").classList.add("active");
  $("#log").classList.remove("active");
  $("#hint").hidden = false;
  $("#hint").textContent = "휠로 확대·축소 · " + kind + " 클릭으로 이동";
  $("#labels").innerHTML = entries.map((item, i) =>
    '<button data-place="' + i + '" class="'+(item.sleeping?"sleeping":"")+'" title="' + esc(item.name) + '"><b class="cut">' +
    esc(item.name) + '</b><span class="mapNotices" hidden></span></button>').join("");
  const shortcuts = building ? '<h2>프로젝트 바로가기</h2><div class="projectShortcuts">' +
    roomSlots.filter(Boolean).map(id => '<button data-room-id="' + esc(id) + '" class="'+(resting(id)?"sleeping":"")+'">' +
      esc(roomTitle(id)) + '</button>').join("") + '</div>' : "";
  panel.innerHTML = shortcuts + "<h2>" + kind + " 선택</h2>" + entries.map((item, i) =>
    '<button class="destination" data-place="' + i + '"><b>' + esc(item.name) +
    "</b><small>" + esc(item.note) + "</small></button>").join("") +
    (!entries.length ? "<p>표시할 프로젝트가 없어요.</p>" : "") +
    (floor && roomSlots.length > 36 ?
      '<div class="top"><button data-chunk="-6" ' + (atlas.office < 6 ? "disabled" : "") +
      '>이전</button><button data-chunk="6" ' +
      ((Math.floor(atlas.office/6) + 1) * 36 >= roomSlots.length ? "disabled" : "") +
      '>다음</button></div>' : "") +
    "<p>새 프로젝트는 빈 방부터 채워요. 세션 상세에서 업무 층을 고정할 수 있어요.</p>";
  world.sync();
  refreshBoard();
}
function choosePlace(index) {
  const item = places()[index];
  if (!item || !mapping()) return;
  if (item.floor) goLevel("floor", item.floor, atlas.office, index);
  else if (item.id) enterProject(item.id, atlas.floor, false, index);
  else goLevel("office", atlas.floor, item.office, index);
}
async function projectData(id, endpoint) {
  const res = await fetch(endpoint, {cache: "no-store", redirect: "error", credentials: "omit",
    headers: {"X-Baby-Project": id}});
  if (!res.ok) throw Error();
  checkCharacterSave(res);
  return res.json();
}
async function projectPrefs(id) {
  const obj = await projectData(id, "prefs"), next = defaultPrefs();
  for (const key of Object.keys(next))
    if (key !== "project" && typeof obj[key] === typeof next[key] && obj[key] !== null)
      next[key] = obj[key];
  return next;
}
async function travel(level, prepare, target) {
  if (atlas.busy || modal.open) return;
  hidePlaceBubble();
  atlas.busy = true;
  atlas.revision++;
  const levels = ["building", "floor", "office", "room", "lounge"];
  const inward = levels.indexOf(level) >= levels.indexOf(atlas.level);
  const stage = $("#stage");
  const animate = world && !matchMedia("(prefers-reduced-motion: reduce)").matches;
  const shell = [$("main"), $("header"), $("#overview")];
  shell.forEach(el => el.inert = true);
  try {
    const commit = await prepare();
    if (!commit) return;
    if (animate) await world.glide(inward, true, target);
    const fromLounge = inLounge();
    atlas.level = level;
    pausedCharacter = null;
    focusedID = "";
    filter = -1;
    page = 0;
    list = false;
    commit();
    if (level === "building" || inLounge() || fromLounge)
      history.replaceState(null, "", location.pathname + (inLounge() ? "#lounge" : level === "room" ? "#" + selectedProject : "#building"));
    world?.reset();
    render();
    if (animate) await world.glide(inward, false);
  } catch {
    notice("이동하지 못했어요. 프로젝트와 로컬 연결을 확인하세요.");
    render();
  } finally {
    stage.style.opacity = "";
    shell.forEach(el => el.inert = false);
    atlas.busy = false;
  }
}
function goLevel(level, floor = atlas.floor, office = atlas.office, target) {
  if (!world || !discovered) return;
  if (level === "floor" && floor === 4) level = "lounge";
  if (level === "building" && floor === 4) floor = 1;
  travel(level, () => () => {
    atlas.floor = floor;
    atlas.office = office;
  }, target);
}
function enterProject(id, floor, showList = false, target, ref) {
  if (!Object.hasOwn(projectNames, id) && !resting(id)) return;
  return travel("room", async () => {
    const change = id !== selectedProject;
    const visiting = ref?.Kind === 0;
    let next, data;
    if (change || visiting) {
      [next, data] = resting(id) ? [defaultPrefs(),[]] :
        await Promise.all([change ? projectPrefs(id) : prefs, projectData(id, "sessions")]);
      if (!Array.isArray(data)) throw Error();
      if (visiting && !data.some(s => s.ID === ref.ID && s.Status === 0)) {
        notice("이 세션은 작업을 마쳤거나 자리를 옮겼어요.");
        return;
      }
      if (change && selectedProject && !resting()) {
        const r = await api("automation", {
          method: "POST", headers: {"Content-Type": "application/json"},
          body: JSON.stringify({Mode: "off"}),
        });
        if (!r.ok) throw Error();
      }
    }
    return () => {
      atlas.floor = floor;
      list = showList && !resting(id);
      if (showList && ref?.status != null) filter = ref.status;
      if (change || location.hash !== "#"+id) history.replaceState(null, "", "#" + id);
      if (change) {
        selectedProject = id;
        sessions = [];
        prefs = next;
        loaded = false;
        autoState = {Mode: "", Used: 0};
        reflectAuto();
      }
      if (data) applySessions(data);
      if (ref?.ID) focusSession(ref);
      if (visiting && matchMedia("(max-width:960px)").matches && !document.fullscreenElement)
        window.scrollTo(0,0);
    };
  }, target);
}

function drawDormant() {
  const id=selectedProject, slot=roomSlots.indexOf(id);
  people=visible=[];
  $("#labels").replaceChildren();
  $("#return").hidden=true;
  $("main section").dataset.room="sleep";
  $("#home").classList.add("active");
  $("#log").classList.remove("active");
  for(const k of ["auto","chat","edit","moveRoom"]) $("#"+k).disabled=true;
  $("#locationInfo").innerHTML='<div><h1>휴면 중</h1><small>'+esc(officeName(Math.floor(slot/6)))+' · '+(slot%6+1)+'번 방</small></div>'+loungeLink(true);
  $("#controls").innerHTML='<div class="sleepCard"><small>휴면 중  ·  Zzz</small><h2>'+esc(dormant[id])+'</h2>'+
    '<p>'+(cleaningRoom() ? '담당 캐릭터가 밀대로 리뷰실을 청소해요.' : personalMode ? cleanerStory : '고양이가 낮잠을 자는 동안 청소 로봇이 방을 돌봐요.')+'</p>'+
    '<p>최근 7일의 최신 기록 100개 안에 이 프로젝트의 세션이 없어요. 세션이 다시 보이면 이 자리에서 방이 열려요.</p>'+
    (world ? '<button data-level="building">건물로 돌아가기</button>' :
      '<select id="project" aria-label="프로젝트">' + selectFace + roomSlots.filter(Boolean).map(key=>
        '<option value="'+esc(key)+'" '+(key===id?"selected":"")+'>'+esc(roomTitle(key))+'</option>').join("")+'</select>')+'</div>';
  if (!world) {
    $("#locationInfo").innerHTML="<h1>휴면 중</h1>";
    $("#project").onchange=e=>enterProject(e.target.value,1);
    c=bg.getContext("2d");
    room();
    draw(0);
  }
  panel.innerHTML='<button id="retireRoom">휴면 방 철거</button><p>지도에서 자리만 비워요. 프로젝트 파일과 세션, 방 설정은 그대로 남아요.</p>';
  $("#retireRoom").disabled=failed || !slotsSaved || slot<0;
  $("#retireRoom").onclick=()=>confirmRetirement(id,slot,slotVersion);
  $("#hint").hidden=false;
  $("#hint").textContent=failed ? "로컬 연결이 끊겼어요" : cleaningRoom() ? "리뷰실 청소 중" : personalMode ? cleanerHint : "쉿, 고양이가 자고 있어요";
  world?.sync();
}
function confirmRetirement(id,slot,version) {
  dialog("이 방을 철거할까요?",'<h3>'+esc(dormant[id])+'</h3><p>'+esc(officeName(Math.floor(slot/6)))+
    ' · '+(slot%6+1)+'번 방을 모든 업무 층에서 비워요. 다음 프로젝트가 이 자리를 쓸 수 있어요.</p>'+
    '<p>파일과 대화 기록, 꾸미기 설정은 유지돼요. 나중에 세션이 생기면 빈자리에 새 방을 만들어요.</p>'+
    '<div class="batchActions"><button id="keepRoom">그대로 두기</button><button id="retireConfirm">방 철거하기</button></div>');
  $("#keepRoom").onclick=()=>modal.close();
  const confirm=$("#retireConfirm");
  confirm.onclick=async()=>{
    confirm.disabled=true;
    let removed=false;
    try {
      const res=await api("retire-room",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({Slot:slot,Version:version,Expected:id})},id);
      removed=res.ok;
      readRevision++;
      if (confirm.isConnected) modal.close();
      await discover(atlas.revision);
      if (removed) notice("방을 철거했어요. 파일과 대화는 그대로 있어요.");
      else notice(res.status===409 ? "세션이나 방 배치가 바뀌어 철거하지 않았어요." : "방을 철거할 수 없어요.");
    } catch {
      if (confirm.isConnected) modal.close();
      notice(removed ? "방은 철거됐어요. 지도를 다시 불러오는 중이에요." : "연결을 확인하고 방 상태를 다시 확인해 주세요.");
    }
  };
}
