const selectFace = typeof HTMLSelectedContentElement === "undefined" ? "" :
  '<button type="button"><selectedcontent></selectedcontent></button>';
let orcaInfo = { Enabled: false };

function sourceLabel(s) {
  const provider = s.Provider === "codex" ? "GPT" : s.Provider === "gemini" ? "Gemini" : s.Provider || "GPT";
  const account = s.Profile ? " · " + s.Profile.slice(0, 6).toUpperCase() : "";
  return (s.Orca ? "Orca · " : "") + provider + account;
}
function orcaState() {
  if (failed) return "연결 끊김";
  if (orcaInfo.AlertsUnavailable) return "Orca 알림 보류";
  if (!orcaInfo.Enabled) return "로컬 전용";
  if (!orcaInfo.Updated) return "Orca 확인 중";
  return orcaInfo.Online ? "Orca 읽기 전용" : "Orca 오프라인";
}
function updateOrca() {
  $("#source").lastChild.textContent = " " + orcaState();
  $("#source").dataset.online = String(!!orcaInfo.Online && !failed);
  if (!$("#orcaSummary")) return;
  const o = orcaInfo;
  const toggle = $("#toggleOrca");
  toggle.textContent = o.Enabled ? "연동 끄기" : "읽기 전용 연결";
  toggle.dataset.action = o.Enabled ? "off" : "on";
  $("#orcaSummary").textContent = !o.Enabled
    ? "연동이 꺼져 있어요. 로컬 Codex 기록만 표시합니다."
    : !o.Updated ? "Orca 상태를 확인하고 있어요."
    : !o.Online ? "Orca를 찾지 못했어요. 로컬 Codex 기록은 그대로 표시하며 자동으로 다시 확인합니다."
    : "Orca 에이전트 " + o.Agents + "개 중 새 캐릭터 " + o.Added +
      "개 · 중복 가능성으로 보류 " + o.Unresolved + "개" +
      (o.Waiting ? " (확인 대기 " + o.Waiting + "개)" : "") +
      ". 기존 Codex 기록 중 Orca에서 시작한 세션은 " + o.Linked + "개예요." +
      (o.Partial ? " 일부 항목을 가져오지 못했어요." : "");
  if (o.AlertsUnavailable) $("#orcaSummary").textContent +=
    " 열린 메인 대화를 확인할 수 없어 알림을 보류했어요. 5초마다 다시 확인해요.";
  const rooms = $("#orcaRooms");
  const content = Object.entries(o.Rooms || {}).map(([id, c]) => {
    const known = Object.hasOwn(projectNames, id);
    return '<button class="destination" ' + (known ? 'data-orca-project="' + esc(id) + '"' : 'disabled') + '><b>' +
      (known ? esc(projectNames[id]) : "여러 프로젝트와 경로가 겹쳐요") + '</b><small>작업 중 ' + c.Working + ' · 확인 대기 ' +
      c.Waiting + ' · 종료 ' + c.Done + (c.Unknown ? ' · 미상 ' + c.Unknown : '') + '</small></button>';
  }).join("");
  if (rooms.innerHTML !== content) rooms.innerHTML = content;
}
function connectionDialog() {
  dialog("세션 연결",
    ($("#appPicker").hidden ? "" : appPickerMarkup()) +
    '<div class="orcaBox"><div class="top"><h3>Orca · 읽기 전용</h3><button id="toggleOrca" class="primary"></button></div>' +
    '<p id="orcaSummary" role="status"></p><div id="orcaRooms"></div></div>' +
    '<p>로컬 Orca의 에이전트와 작업 폴더를 약 15초마다 확인해요. 최근 7일 내 종료한 에이전트와 진행 중인 에이전트가 대상이에요. 메시지를 보내거나 계정을 전환하지 않아요.</p>' +
    '<p>같은 폴더나 상위·하위 폴더에 Codex 기록이 있으면 Orca의 Codex 에이전트는 위 현황에만 집계해요. 제목이나 시각으로 추측해 다른 대화에 연결하지 않아요.</p>' +
    '<p>Orca 전용 캐릭터는 상태만 보여요. 확인 대기는 질문이나 승인 요청일 수 있어요. 답변과 승인은 Orca에서 진행하세요.</p>' +
    '<details><summary>로컬 Codex 기록과 계정 구분</summary><p>최근 7일에 수정된 로그 최대 100개를 확인합니다. GPT 옆 코드는 로컬 로그의 계정 식별자를 변환한 값이에요. 계정 정보가 없으면 코드를 표시하지 않아요.</p>' +
    '<p>Windows에서 Codex 읽음 기록이 있는 편지는 양쪽 앱에 읽음 상태를 반영해요. 기록이 없는 편지는 Agentown에서만 처리해요. 프로젝트를 바꾸면 자동 협업이 중지됩니다.</p></details>');
  const toggle = $("#toggleOrca");
  if ($("#conversationApp")) bindAppPicker();
  toggle.onclick = async () => {
    const enabled = toggle.dataset.action === "on";
    toggle.disabled = true;
    try {
      const r = await api("orca", {
        method:"POST", headers:{"Content-Type":"application/json"},
        body:JSON.stringify({Enabled: enabled}),
      });
      if (!r.ok) throw Error();
      location.reload();
    } catch {
      toggle.disabled = false;
      $("#orcaSummary").textContent = "연결 설정을 저장하지 못했어요.";
    }
  };
  $("#orcaRooms").onclick = e => {
    const id = e.target.closest("button")?.dataset.orcaProject;
    if (!id) return;
    modal.close();
    enterProject(id,1,true);
  };
  updateOrca();
}

let conversationApp = "gpt";
function appName() { return conversationApp === "orca" ? "Orca" : "GPT"; }
function canOpen(s) {
  return s.OrcaOnly ? conversationApp === "orca" : isThread(s.ID);
}
function appPickerMarkup() {
  return '<label>대화 열기 앱<select id="conversationApp">' + selectFace + '<option value="orca">Orca</option><option value="gpt">GPT</option></select></label>' +
    '<p>Orca에서는 열려 있는 메인 대화만 알림을 받아요. 워커와 닫힌 대화는 알림에서 제외돼요. GPT를 선택하면 이름표로 Codex 앱을 열어요.</p>' +
    '<button class="primary" id="saveApp">저장</button><p role="status" id="appResult"></p>';
}
function bindAppPicker() {
  const select = $("#conversationApp"), save = $("#saveApp");
  select.value = conversationApp;
  save.onclick = async () => {
    save.disabled = select.disabled = true;
    try {
      const r = await api("conversation-app", {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(select.value)});
      if (!r.ok) throw Error();
      location.reload();
    } catch {
      save.disabled = select.disabled = false;
      $("#appResult").textContent = "설정을 저장하지 못했어요. 다시 시도해 주세요.";
    }
  };
}
document.querySelector("#appPicker").onclick = () => {
  dialog("대화 열기 앱", appPickerMarkup());
  bindAppPicker();
};
