let notices = [], boardKind = 0, boardProject = "";
function noticeKind(n) {
  return n.Kind === 0 ? "작업 중" : n.Kind === 4 ? "승인 요청" : n.Kind === 7 ? "새 편지" : n.OrcaOnly ? "Orca 대기" : "질문";
}
function noticeFloor(n) {
  return [1,2,3].includes(n.Floor) ? n.Floor : recommendTitle(n.Task + " " + n.Title);
}
function noticeKey(n) {
  return n.Workspace + "/" + n.ID + "/" + n.Kind;
}
function noticeTitle(n) {
  return n.Task || n.Title || (n.OrcaOnly ? "Orca 세션" : "제목 없는 세션");
}
function previewMarkup(item) {
  if (!item.Unread || !item.Preview || item.OrcaOnly) return "";
  const {ID, Workspace, Unread} = item;
  return '<span class="answerPreview" data-reply="' + esc(JSON.stringify({ID,Workspace,Unread})) + '">' + esc(item.Preview) + '</span>';
}
function updateNotices(alerts, approvals) {
  notices = [...alerts, ...(approvals || [])].sort((a,b) =>
    Number(a.Kind === 7) - Number(b.Kind === 7) || b.Updated - a.Updated || noticeKey(a).localeCompare(noticeKey(b)));
  const active = $("#backToBoard")?.currentNotice;
  if (modal.open && active && !(active.Kind === 0 ? workingSessions : notices).some(n => noticeKey(n) === noticeKey(active) &&
      n.Question === active.Question && n.Unread === active.Unread &&
      n.Request === active.Request && n.OrcaOnly === active.OrcaOnly)) {
    lockConversation();
    modal.close();
    notice("알림이 바뀌었어요. 알림판에서 최신 내용을 확인하세요.");
  }
  if (!projectNames[boardProject]) boardProject = "";
  refreshBoard();
}
function boardMarkup() {
  return '<div class="noticeBoard"><div class="top"><h2>전체 알림 <em></em></h2>' +
    '<select aria-label="알림 프로젝트"></select></div><div class="noticeTabs"></div>' +
    loungeLink() + '<button class="readAll" hidden></button>' +
    '<div class="orcaPending"></div><div class="readStatus" role="status"></div><div class="noticeList"></div></div>';
}
function drawBoard(board) {
  const select = board.querySelector("select");
  const options = selectFace + '<option value="">모든 프로젝트</option>' + roomSlots.filter(id=>id && !resting(id)).map(id =>
    '<option value="' + esc(id) + '">' + esc(projectNames[id]) + '</option>').join("");
  if (select.renderedOptions !== options) {
    select.innerHTML = options;
    select.renderedOptions = options;
  }
  select.value = boardProject;
  select.onchange = () => {
    boardProject = select.value;
    board.querySelector(".noticeList").scrollTop = 0;
    refreshBoard();
  };
  const items = notices.filter(n => !boardProject || n.Workspace === boardProject);
  const letters = items.filter(n => n.Kind === readingRoom && n.Unread && !n.OrcaOnly);
  const bulk = board.querySelector(".readAll");
  bulk.hidden = failed || !letters.length || (boardKind !== 0 && boardKind !== readingRoom);
  bulk.textContent = "편지 " + letters.length + "건 모두 읽음";
  bulk.onclick = () => confirmReadAll(letters, projectNames[boardProject] || "전체 프로젝트", !!board.closest("dialog"));
  const pending = board.querySelector(".orcaPending");
  pending.textContent = failed || !orcaInfo.Waiting || (boardKind && boardKind !== 5) ? "" :
    Object.entries(orcaInfo.Rooms || {}).flatMap(([id,room]) => {
      const count = room.Waiting - notices.filter(n => n.Workspace === id && n.OrcaOnly && n.Kind === 5).length;
      return count > 0 && (!boardProject || boardProject === id) ?
        [(projectNames[id] || "프로젝트 미확인") + " · Orca 대기 " + count + "건 (중복 가능, 집계 제외)"] : [];
    }).join("\n");
  board.querySelector("em").textContent = failed ? "–" : notices.length;
  const tabs = board.querySelector(".noticeTabs");
  const tabHTML = [[0,"전체"],[5,"질문"],[4,"승인"],[7,"편지"]].map(([k,label]) =>
    '<button data-board-kind="' + k + '" aria-pressed="' + (boardKind === k) + '">' +
    label + " " + (failed ? "–" : items.filter(n => !k || k === n.Kind).length) + "</button>").join("");
  if (tabs.innerHTML !== tabHTML) tabs.innerHTML = tabHTML;
  const list = board.querySelector(".noticeList");
  const html = failed ? "<p>연결이 끊겨 알림을 확인할 수 없어요.</p>" :
    items.filter(n => !boardKind || n.Kind === boardKind).map(n => {
      const title = noticeTitle(n);
      const where = floorName(noticeFloor(n)) + " · " + officeName(Math.floor(roomSlots.indexOf(n.Workspace)/6)) + " · " + (roomSlots.indexOf(n.Workspace) % 6 + 1) + "번 방";
      return '<div class="noticeRow"><button class="noticeItem" data-notice="' + esc(noticeKey(n)) + '" data-kind="' + n.Kind +
        '"><span class="noticeHead"><span class="noticeType">' + noticeKind(n) + '</span><b>' +
        esc(projectNames[n.Workspace]) + '</b><small>' + esc(updatedAt(n)) +
        '</small></span><span class="noticeTitle">' + esc(title) + '</span>' +
        previewMarkup(n) +
        (n.Question ? '<span class="noticeQuestion">' + esc(n.Question) + '</span>' : "") +
        '<small>' + where + (n.Profile || n.OrcaOnly ? " · " + esc(sourceLabel(n)) : "") +
        (n.OrcaOnly ? " · Orca에서 확인" : n.Kind === 7 ? " · 답변 보기" : " · 요청 보기") +
        ' ›</small></button>' + readButton(n,title) + '</div>';
    }).join("") || "<p>표시할 알림이 없어요.</p>";
  if (list.lastMarkup !== html) {
    list.innerHTML = html;
    list.lastMarkup = html;
  }
}
function placeNotices(entry) {
  if (entry.floor === 4) return notices.filter(n => n.Kind === readingRoom);
  return notices.filter(n => noticeFloor(n) === (entry.floor || atlas.floor) &&
    (entry.floor || (entry.id ? n.Workspace === entry.id :
      Math.floor(roomSlots.indexOf(n.Workspace) / 6) === entry.office)));
}
function refreshBoard() {
  refreshStatusBar();
  for (const board of document.querySelectorAll(".noticeBoard")) drawBoard(board);
  if (inLounge()) {
    hidePlaceBubble();
    if ($("#loungeList")) refreshLounge();
    return;
  }
  if (failed || !mapping()) hidePlaceBubble();
  else if (!placeBubble.hidden) drawPlaceBubble();
  if (!mapping() || !$("#labels [data-place]")) return;
  const entries = places();
  for (const button of document.querySelectorAll("#labels [data-place]")) {
    const entry = entries[+button.dataset.place];
    if (!entry) continue;
    const rows = placeNotices(entry);
    const badge = button.querySelector(".mapNotices");
    if (badge) {
      const projects = [...new Set(rows.map(n => projectNames[n.Workspace]))];
      const counts = [[5,"질문"],[4,"승인"],[7,"편지"]].map(([kind,label]) => {
        const total = rows.filter(n=>n.Kind===kind).length;
        return total ? '<span data-kind="' + kind + '">' + label + " " + total + '</span>' : "";
      }).join("");
      badge.hidden = failed || !rows.length;
      badge.innerHTML = (!entry.id && projects.length ? '<small class="cut">' +
        esc(projects[0]) + (projects.length > 1 ? " 외 " + (projects.length-1) : "") + "</small>" : "") + counts;
      button.removeAttribute("title");
    }
  }
}
function openNotice(n) {
  hidePlaceBubble();
  const key = noticeKey(n);
  dialog(esc(projectNames[n.Workspace]) + " · " + noticeKind(n),
    "<h3>" + esc(noticeTitle(n)) + "</h3><small>" + floorName(noticeFloor(n)) + " · " +
    officeName(Math.floor(roomSlots.indexOf(n.Workspace)/6)) + " · " + esc(updatedAt(n)) +
    "</small>" + (n.Question ? "<p>" + esc(n.Question) + "</p>" : "") +
    (n.OrcaOnly ? "<p>Orca에서 요청을 확인하세요. 읽기 전용 연결이라 대화 내용은 표시되지 않아요.</p>" : chatMarkup()) +
    '<button id="backToBoard">' + (n.Kind === 0 ? "작업 중 목록 보기" : "전체 알림 보기") + '</button>');
  $("#backToBoard").currentNotice = n;
  $("#backToBoard").onclick = n.Kind === 0 ? () => openGlobalStatus(0) : openBoard;
  if (!n.OrcaOnly) {
    $("#chatLog").dataset.notice = key;
    showChat(n);
  }
}
function openBoard() {
  dialog("건물 알림판", boardMarkup());
  refreshBoard();
}
document.addEventListener("click", e => {
  const button = e.target.closest("button");
  if (!button) return;
  if (button.id === "boardButton") openBoard();
  if (button.dataset.boardKind != null) {
    boardKind = +button.dataset.boardKind;
    button.closest(".noticeBoard").querySelector(".noticeList").scrollTop = 0;
    refreshBoard();
  }
  if (button.dataset.notice && !failed) {
    const n = notices.find(n => noticeKey(n) === button.dataset.notice);
    if (n) directOrca(n) ? goSession(n) : openNotice(n);
  }
  if (button.dataset.roomId) enterProject(button.dataset.roomId,1,true);
});

// Keep the bubble outside #stage so scrolling its list never zooms the map.
const mapSection = document.querySelector("main section");
const placeBubble = document.createElement("div");
placeBubble.id = "placeBubble";
placeBubble.hidden = true;
placeBubble.setAttribute("role", "region");
placeBubble.setAttribute("aria-label", "이 공간의 알림");
mapSection.append(placeBubble);
let bubbleIndex, pendingPlace, bubbleTimer, bubbleAnchor, bubbleHTML;
function hidePlaceBubble() {
  clearTimeout(bubbleTimer);
  bubbleIndex = pendingPlace = bubbleHTML = undefined;
  placeBubble.hidden = true;
  placeBubble.replaceChildren();
}
function drawPlaceBubble() {
  const entry = places()[bubbleIndex];
  if (!entry || failed || atlas.busy || modal.open || !mapping()) return hidePlaceBubble();
  const rows = placeNotices(entry), groups = new Map();
  for (const row of rows) {
    if (!groups.has(row.Workspace)) groups.set(row.Workspace, []);
    groups.get(row.Workspace).push(row);
  }
  const html = '<div class="bubbleTop"><i aria-hidden="true"></i><strong>' + esc(entry.name) +
    '</strong><span>' + rows.length + '건</span></div><div class="bubbleBody">' +
    ([...groups].map(([id, items]) =>
      '<h3>' + esc(projectNames[id]) + '</h3>' + items.map(n =>
        '<div class="bubbleRow"><button data-notice="' + esc(noticeKey(n)) + '" data-kind="' + n.Kind + '">' +
        '<span class="noticeType">' + noticeKind(n) + '</span><span>' + esc(noticeTitle(n)) +
        (n.Question ? '<small>' + esc(n.Question) + '</small>' : '') + previewMarkup(n) + '</span></button>' +
        readButton(n, noticeTitle(n)) + '</div>'
      ).join("")).join("") || '<p>도착한 알림이 없어요. 모두 조용해요!</p>') + '</div>';
  if (html !== bubbleHTML) {
    placeBubble.innerHTML = html;
    bubbleHTML = html;
  }
  const {x,y} = bubbleAnchor, w = mapSection.clientWidth, h = mapSection.clientHeight;
  const label = mapSection.querySelector('[data-place="' + bubbleIndex + '"]');
  if (!label) return hidePlaceBubble();
  const box = label.getBoundingClientRect(), origin = mapSection.getBoundingClientRect().left;
  const leftEdge = Math.min(x, box.left-origin), rightEdge = Math.max(x, box.right-origin);
  const right = w-rightEdge >= leftEdge;
  const edge = right ? rightEdge : leftEdge;
  placeBubble.hidden = false;
  placeBubble.dataset.side = right ? "right" : "left";
  placeBubble.style.width = Math.min(318, Math.max(leftEdge,w-rightEdge)-26) + "px";
  const top = Math.max(12, Math.min(y-56, h-placeBubble.offsetHeight-12));
  placeBubble.style.top = top + "px";
  placeBubble.style.left = (right ? edge+16 : edge-16-placeBubble.offsetWidth) + "px";
  placeBubble.style.setProperty("--tip", Math.max(22, Math.min(y-top,placeBubble.offsetHeight-22)) + "px");
}
function previewPlace(index, x, y) {
  if (index === pendingPlace) return;
  clearTimeout(bubbleTimer);
  pendingPlace = index;
  if (index === bubbleIndex) return;
  bubbleTimer = setTimeout(() => {
    if (index == null) return hidePlaceBubble();
    bubbleIndex = index;
    const rect = mapSection.getBoundingClientRect();
    bubbleAnchor = {x:x-rect.left,y:y-rect.top};
    drawPlaceBubble();
  }, 160);
}
mapSection.addEventListener("pointermove", e => {
  if (e.pointerType === "touch" || e.buttons || !mapping() || inLounge() || atlas.busy || failed || modal.open) return;
  if (placeBubble.contains(e.target)) {
    clearTimeout(bubbleTimer);
    pendingPlace = bubbleIndex;
    return;
  }
  const label = e.target.closest("[data-place]");
  previewPlace(label ? +label.dataset.place : e.target.id === "scene" ? world.hitPlace(e) : undefined,
    e.clientX, e.clientY);
});
mapSection.addEventListener("pointerleave", hidePlaceBubble);
mapSection.addEventListener("focusin", e => {
  if (e.target.matches("#labels [data-place]:focus-visible")) {
    const rect = e.target.getBoundingClientRect();
    previewPlace(+e.target.dataset.place, rect.left+rect.width/2, rect.top+rect.height/2);
  }
});
document.addEventListener("focusin", e => {
  if (!placeBubble.contains(e.target) && !e.target.closest("#labels [data-place]")) hidePlaceBubble();
});
document.addEventListener("pointerdown", e => {
  if (!placeBubble.contains(e.target)) hidePlaceBubble();
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape") hidePlaceBubble();
});
mapSection.querySelector("#stage").addEventListener("wheel", hidePlaceBubble);
window.addEventListener("resize", hidePlaceBubble);
window.addEventListener("blur", hidePlaceBubble);

let replyHover, replyTimer;
function hideReply() {
  clearTimeout(replyTimer);
  replyHover?.controller.abort();
  replyHover?.bubble.remove();
  replyHover = null;
}
async function expandReply(anchor) {
  const ref = JSON.parse(anchor.dataset.reply);
  const bubble = document.createElement("button");
  bubble.id = "replyBubble";
  bubble.type = "button";
  bubble.popover = "manual";
  const controller = new AbortController();
  replyHover = {anchor, bubble, controller};
  try {
    const response = await api("reply-preview", {
      method:"POST", signal:controller.signal, headers:{"Content-Type":"application/json"},
      body:JSON.stringify({ID:ref.ID, Unread:ref.Unread})
    },ref.Workspace);
    if (!response.ok) throw Error();
    const {Text} = await response.json();
    if (controller.signal.aborted || !anchor.getClientRects().length || failed) return;
    bubble.innerHTML = "<strong></strong><span></span>";
    bubble.firstChild.textContent = isThread(ref.ID) ? "답장 왔어요  ·  " + appName() + "에서 열기 ↗" : "답장 왔어요";
    bubble.lastChild.textContent = Text;
    bubble.onclick = e => {
      e.stopPropagation();
      hideReply();
      anchor.click();
    };
    (anchor.closest("#placeBubble, dialog") || document.fullscreenElement || document.body).append(bubble);
    bubble.showPopover();
    const r = anchor.getBoundingClientRect();
    const x = r.left + r.width/2, left = Math.max(8,Math.min(x-bubble.offsetWidth/2,innerWidth-bubble.offsetWidth-8));
    const above = r.bottom + bubble.offsetHeight + 16 > innerHeight && r.top > innerHeight-r.bottom;
    bubble.classList.toggle("above", above);
    bubble.style.left = left+"px";
    bubble.style.top = Math.max(6,above ? r.top-bubble.offsetHeight-9 : r.bottom+9)+"px";
    bubble.style.setProperty("--tail",Math.max(18,Math.min(x-left,bubble.offsetWidth-18))+"px");
  } catch {
    if (!controller.signal.aborted) hideReply();
  }
}
document.addEventListener("pointerover", e => {
  if (e.pointerType === "touch") return;
  const anchor = e.target.closest(".answerPreview");
  if (replyHover && (anchor === replyHover.anchor || replyHover.bubble.contains(e.target))) {
    clearTimeout(replyTimer);
  } else if (anchor) {
    hideReply();
    expandReply(anchor);
  }
});
document.addEventListener("pointerout", e => {
  if (replyHover && (replyHover.anchor.contains(e.target) || replyHover.bubble.contains(e.target))) {
    clearTimeout(replyTimer);
    replyTimer = setTimeout(hideReply, 220);
  }
});
document.addEventListener("click", e => {
  const anchor = e.target.closest(".answerPreview");
  if (!anchor) return;
  const ref = JSON.parse(anchor.dataset.reply);
  hideReply();
  if (!isThread(ref.ID)) return;
  e.stopImmediatePropagation();
  e.preventDefault();
  goSession(ref);
}, true);
document.addEventListener("scroll", e => {
  if (replyHover && !replyHover.bubble.contains(e.target)) hideReply();
}, true);
document.addEventListener("keydown", e => { if (e.key === "Escape") hideReply(); });
document.addEventListener("close", hideReply, true);
document.addEventListener("visibilitychange", hideReply);
window.addEventListener("resize", hideReply);
window.addEventListener("blur", hideReply);
new MutationObserver(() => {
  if (replyHover && !replyHover.anchor.isConnected) hideReply();
}).observe(document.body,{childList:true,subtree:true});
