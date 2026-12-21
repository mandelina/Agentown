// Opt-in live Windows test. Switches existing Orca tabs without sending input.
// Use a personal QA host built with the launch overlay from qa/build-host.cjs.
const {chromium} = require("playwright");
const {spawn,execFileSync} = require("node:child_process");
const {DatabaseSync} = require("node:sqlite");
const path = require("node:path");
const assert = require("node:assert/strict");
const {once} = require("node:events");
const {CODEX_THREAD_ID: current, BABY_TEST_OTHER_THREAD: other} = process.env;
assert(process.env.BABY_TEST_MAPPING === "yes" && current && other && other !== current);
assert(process.argv[2], "Pass the personal QA host executable");

// Observe the selected tab independently of the server's sidebar check.
function verifySelected(thread) {
  const db = new DatabaseSync(path.join(process.env.ORCA_USER_DATA_PATH,"agent-session-domain.db"),{readOnly:true});
  let expected;
  try {
    expected = db.prepare("SELECT session_id FROM agent_session_records JOIN agent_session_tabs USING(session_id) WHERE json_extract(record_json,'$.providerHandleChain[#-1].handle.threadId')=?").all(thread);
  } finally {db.close()}
  assert.equal(expected.length,1);
  const options={encoding:"utf8",windowsHide:true,timeout:10000,maxBuffer:16*1024*1024};
  const state=JSON.parse(execFileSync(process.env.ORCA_CLI_COMMAND,["worktree","ps","--limit","500","--environment","local","--json"],options));
  const active=state.result.worktrees.filter(w=>w.isActive && w.hostId==="local");
  assert.equal(active.length,1);
  const script=`
    [Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
    Add-Type -AssemblyName UIAutomationClient
    $a=[Windows.Automation.AutomationElement]
    $win=$a::FromHandle((Get-Process Orca | Where-Object MainWindowTitle -eq Orca).MainWindowHandle)
    $buttons=[Windows.Automation.PropertyCondition]::new($a::ControlTypeProperty,[Windows.Automation.ControlType]::Button)
    $win.FindAll([Windows.Automation.TreeScope]::Descendants,$buttons) | Where-Object {
      $_.Current.ClassName -match ' bg-pill-active-bg ' -and !$_.Current.IsOffscreen
    } | ForEach-Object { $_.Current.Name }
  `;
  const titles=execFileSync("powershell.exe",["-NoProfile","-NonInteractive","-Command",script],options).trim().split(/\r?\n/);
  const found=active[0].agents.filter(a=>[a.conversationName,a.displayName].some(name=>
    name && titles.some(t=>t.endsWith(name+" 탭 닫기 "+name) || t.endsWith(name+" Close tab "+name))));
  assert(found.length===1 && found[0].orcaSessionId===expected[0].session_id,"Unexpected active Orca session");
}

async function run() {
  const host = spawn(process.argv[2], [], {windowsHide:true});
  let browser;
  try {
    const [data] = await once(host.stdout, "data", {signal:AbortSignal.timeout(15000)});
    browser = await chromium.launch({executablePath:process.env.CHROMIUM,args:["--enable-unsafe-swiftshader"]});
    const tab = await browser.newPage({viewport:{width:1360,height:900},reducedMotion:"reduce"});
    tab.setDefaultTimeout(16000);
    const errors = [];
    tab.on("pageerror", e => errors.push(e.message));
    await tab.goto(data.toString().trim());
    await tab.waitForFunction(() => discovered && !atlas.busy);
    assert(await tab.evaluate(() => personalMode && conversationApp === "orca"));
    const timings=[];
    const rounds=Number(process.env.BABY_TEST_ROUNDS || 1);
    assert(Number.isInteger(rounds) && rounds >= 1 && rounds <= 10);
    const cycle=[[other,"list"],[current,"tag"],[other,"tag"],[current,"body"]];
    for (const [id,mode] of Array(rounds).fill(cycle).flat()) {
      const index = await tab.evaluate(async ({id,mode}) => {
        for (const key of Object.keys(projectNames)) {
          if (resting(key)) continue;
          const data = await projectData(key, "sessions");
          if (!data.some(s=>s.ID === id)) continue;
          await enterProject(key,1,true);
          const item = sessions.find(s=>s.ID === id);
          if (!item) return -1;
          if (mode !== "list") await enterProject(key, assignedFloor(item),false);
          const i = visible.findIndex(s=>s.ID === id);
          if (mode !== "list" && i >= 6) { page=Math.floor(i/6); render(); }
          return i;
        }
        return -1;
      },{id,mode});
      assert(index >= 0, "Session not found in current office");
      const selector = mode === "list" ? '[data-character="'+index+'"]' : '#labels [data-open="'+index+'"]';
      await tab.locator(selector).waitFor();
      await tab.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
      let point;
      if (mode === "body") {
        point = await tab.evaluate(i=>{
          const r=document.querySelector("#scene").getBoundingClientRect();
          // Stay clear of silhouette edges and floating labels between frames.
          const hits=(x,y)=>document.elementFromPoint(x,y)?.id==="scene" &&
            world.hitPlace({clientX:x,clientY:y})===i%6;
          for(let y=Math.ceil(r.top)+10;y<r.bottom;y+=8) for(let x=Math.ceil(r.left)+10;x<r.right;x+=8)
            if(hits(x,y) && hits(x-7,y) && hits(x+7,y) && hits(x,y-7) && hits(x,y+7)) return [x,y];
        },index);
        assert(point, "No character on canvas");
      }
      await tab.evaluate(()=>{
        window.addEventListener("pointerdown",()=>{window.clickStarted=performance.now()},{once:true,capture:true});
      });
      const start = Date.now();
      const [response] = await Promise.all([
        tab.waitForResponse(r=>r.url().endsWith("/open-thread")),
        point ? tab.mouse.click(...point) : tab.locator(selector).click()
      ]);
      assert(response.request().postDataJSON().ID === id,"Wrong thread requested");
      assert.equal(response.status(),204);
      const elapsed=await tab.evaluate(()=>Math.round(performance.now()-window.clickStarted));
      const actionTime=Date.now()-start;
      verifySelected(id);
      timings.push(elapsed);
      console.log("PASS", mode, elapsed, "ms from pointerdown,",actionTime,"ms including Playwright readiness, selected ID verified");
    }
    assert.deepEqual(errors,[]);
    assert(timings.every(t=>Number.isFinite(t) && t>0 && t<1000),"Click-to-confirm exceeded the one-second target");
  } finally {
    host.kill();
    await browser?.close();
  }
}
run().catch(e=>{console.error(e);process.exitCode=1});
