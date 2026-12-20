let loungePinned = false, pinSaving = false;
let loungeState, loungePaused = false;
const loungeReduced = matchMedia("(prefers-reduced-motion: reduce)");
function showPause() {
  const pause = $("#pauseWalk");
  if (!pause) return;
  pause.textContent = loungeReduced.matches ? "동작 줄이기 적용 중" : loungePaused ? "산책 재개" : "산책 멈추기";
  pause.disabled = loungeReduced.matches;
}
loungeReduced.addEventListener("change",showPause);
function updateGuestAction(i, action) {
  const guest = people[i];
  guest.activity = action;
  guest.pastime = loungeActions[action];
  const text = guest.name+" · "+guest.pastime;
  $("#labels").children[i].querySelector("span").textContent = text;
  $("#loungeList").children[i].querySelector(".guestActivity").textContent = text+" · "+floorName(noticeFloor(guest));
}
function openGuest(s) {
  if (isThread(s.ID)) goSession(s);
  else openNotice(s);
}
// The directory can reorder letters while the pointer is still over a guest.
// Keep the session key, never the index or the displayed project name.
function highlightGuest(key, reveal = false) {
  const box = $("#loungeList");
  if (!box || box.activeGuest === key) return;
  box.activeGuest = key;
  $("#labels .chosen")?.classList.remove("chosen");
  box.querySelector(".chosen")?.classList.remove("chosen");
  if (!key) return;
  const selector = '[data-guest="' + CSS.escape(key) + '"]';
  const tag = $("#labels").querySelector(selector);
  const row = box.querySelector(selector);
  if (!tag || !row) return;
  tag.classList.add("chosen");
  row.classList.add("chosen");
  if (reveal && !document.fullscreenElement && matchMedia("(min-width:961px)").matches)
    row.scrollIntoView({block:"nearest"});
}
function bindGuestHover(container) {
  const show = e => {
    if (!inLounge() || e.pointerType === "touch" || e.buttons || atlas.busy || modal.open) return;
    const key = e.target.closest("[data-guest]")?.dataset.guest;
    if (key) highlightGuest(key, container.id === "stage");
  };
  const clear = e => {
    if (inLounge() && !e.target.closest("[data-guest]")?.contains(e.relatedTarget))
      highlightGuest(null);
  };
  container.addEventListener("pointerover", show);
  container.addEventListener("focusin", show);
  container.addEventListener("pointerout", clear);
  container.addEventListener("focusout", clear);
}
bindGuestHover(document.querySelector("#stage"));
function drawLounge() {
  $("main section").dataset.room = "lounge";
  $("#locationInfo").innerHTML = '<div><h1>편지 라운지</h1><small>전체 프로젝트</small></div><nav aria-label="층 이동">' +
    [1,2,3,4].map(n => '<button data-floor="'+n+'" aria-pressed="'+(n===4)+'" '+(n===4?"disabled":"")+'>'+floorName(n)+'</button>').join("") + '</nav>';
  for (const k of ["auto","chat","edit","moveRoom"]) $("#"+k).disabled = true;
  $("#home").classList.add("active");
  $("#log").classList.remove("active");
  if (!$("#loungeList")) {
    panel.innerHTML = "";
    $("#controls").innerHTML = '<div class="loungeTop"><h2>기다리는 편지 <em></em></h2><button id="loungeBulk" class="readAll">모두 읽음</button></div>' +
      '<div class="loungeOptions"><label class="loungePin"><input type="checkbox" id="loungePin"> 다음에도 4층에서 시작</label>' +
      '<button id="pauseWalk"></button></div><div id="loungeList"></div>';
    $("#pauseWalk").onclick = () => { loungePaused=!loungePaused; showPause(); };
    showPause();
    $("#loungePin").onchange = async e => {
      const pin = e.target;
      pinSaving = pin.disabled = true;
      try {
        const r = await api("lounge-start",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(pin.checked)});
        if (!r.ok) throw Error();
        loungePinned = pin.checked;
      } catch {
        pin.checked = loungePinned;
        notice("시작 층을 저장하지 못했어요.");
      } finally {
        pinSaving = pin.disabled = false;
      }
    };
    $("#loungeBulk").onclick = () => confirmReadAll(people,"4층 · 전체 프로젝트",false);
    bindGuestHover($("#loungeList"));
  }
  refreshLounge();
}
function refreshLounge() {
  const box = $("#loungeList");
  const guests = failed ? [] : notices.filter(n => n.Kind === readingRoom && n.Unread && !n.OrcaOnly);
  const roster = JSON.stringify(guests.map(guestKey));
  if (loungeState?.roster !== roster) {
    loungeState = loungeLife(guests,loungeState);
    loungeState.roster = roster;
  }
  people = guests.map((n,i) => {
    const color = n.Guest?.Color ?? i%names.length;
    return {...n, color, big:!!n.Guest?.Big, name:n.Guest?.Name || names[color]};
  });
  visible = people;
  if (!pinSaving) $("#loungePin").checked = loungePinned;
  $(".loungeTop em").textContent = failed ? "–" : people.length;
  $("#loungeBulk").hidden = !people.length;
  const empty = failed ? "연결이 끊겼어요. 다시 연결되면 편지가 보여요." : "편지를 다 읽었어요. 새 편지가 오면 여기에 모여요.";
  const html = people.map((s,i) => {
    const title = noticeTitle(s);
    return '<div class="noticeRow" data-guest="'+esc(guestKey(s))+'"><button class="guestLetter" data-open="'+i+'"><span class="guestName">' +
      image(s.color,s.big) + '<b class="cut">' + esc(projectNames[s.Workspace]) + '</b><small>' + esc(updatedAt(s)) +
      '</small></span><b class="cut">'+esc(title)+'</b>'+previewMarkup(s)+
      '<small class="cut guestActivity">'+esc(s.name+" · "+floorName(noticeFloor(s)))+'</small></button>'+readButton(s,title)+'</div>';
  }).join("") || '<p class="loungeEmpty">'+empty+'</p>';
  if (box.markup !== html) {
    box.markup = html;
    box.innerHTML = html;
    paint();
  }
  const labels = $("#labels");
  const tags = people.map((s,i) => '<button data-guest="'+esc(guestKey(s))+'" data-open="'+i+'" title="'+esc(projectNames[s.Workspace]+" · "+noticeTitle(s))+'">'+
    '<b class="cut">'+esc(projectNames[s.Workspace])+'</b><span class="cut">'+esc(s.name)+'</span></button>').join("");
  if (box.tags !== tags) {
    labels.innerHTML = tags;
    box.tags = tags;
  }
  labels.dataset.crowded = people.length > 8 ? "yes" : "no";
  if (box.activeGuest) {
    const key = box.activeGuest;
    box.activeGuest = null;
    highlightGuest(loungeState.friends.has(key) ? key : null);
  }
  people.forEach((s,i) => updateGuestAction(i,loungeState.friends.get(guestKey(s)).action));
  $("#hint").hidden = false;
  if (!people.length) $("#hint").textContent = empty;
  syncSelection();
  world.sync();
}
