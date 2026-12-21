// Windows test host with the launch-only overlay, plus the compiled testdata CLI.
const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  cp = require("node:child_process"),
  os = require("node:os"),
  path = require("node:path");
const root = fs.mkdtempSync(path.join(os.tmpdir(), "bo-orca-"));
fs.mkdirSync(path.join(root,"sessions"));
const bin=path.join(root,"Programs","orca","resources","bin");
fs.mkdirSync(bin,{recursive:true});
fs.copyFileSync(process.argv[3],path.join(bin,"orca.exe"));
const lines=[
  {type:"session_meta",payload:{id:"existing",cwd:root,title:"Existing",creator_account_id:"PRIVATE_ACCOUNT",originator:"orca_desktop"}},
  {type:"event_msg",payload:{type:"user_message",message:"hello"}},
];
fs.writeFileSync(path.join(root,"sessions","one.jsonl"),lines.map(l=>JSON.stringify(l)).join("\n"));
const {DatabaseSync}=require("node:sqlite");
const domain=new DatabaseSync(path.join(root,"agent-session-domain.db"));
domain.exec(`CREATE TABLE agent_session_records(session_id TEXT,record_json TEXT);
 CREATE TABLE agent_session_tabs(session_id TEXT,tab_id TEXT);
 INSERT INTO agent_session_records VALUES('orca-2','{"provider":"gemini","location":{"executionHostId":"local"}}');
 INSERT INTO agent_session_tabs VALUES('orca-2','structured-agent-session-orca-2');`);
domain.close();
const workers=new DatabaseSync(path.join(root,"orchestration.db"));
workers.exec("CREATE TABLE dispatch_contexts(assignee_orca_session_id TEXT); CREATE TABLE worker_terminal_resources(pane_key TEXT)");
workers.close();
const host=cp.spawn(process.argv[2],[],{windowsHide:true,env:{...process.env,CODEX_HOME:root,LOCALAPPDATA:root,ORCA_USER_DATA_PATH:root}});
host.stdout.once("data",async data=>{
 let browser;
 try {
  browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:["--enable-unsafe-swiftshader"]});
  const page=await browser.newPage(),errors=[],calls=[];
  page.setDefaultTimeout(16000);
  page.on("pageerror",e=>errors.push(e.message));
  page.on("request",req=>{if(/\/(conversation|messages|open-thread)$/.test(req.url())) calls.push(req.url())});
  page.on("response",async r=>{
   if(/\/(directory|sessions)$/.test(r.url())){
    const text=await r.text().catch(()=>"");
    if(text.includes("PRIVATE_"))errors.push("private data");
   }
  });
  await page.goto(data.toString().trim());
  await page.waitForFunction(()=>sessions.length===1);
  await page.click("#source");
  assert.equal(await page.inputValue("#conversationApp"),"gpt");
  await page.click("#conversationApp");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  assert.equal(await page.inputValue("#conversationApp"),"orca");
  await page.click("#conversationApp");
  await page.keyboard.press("Escape");
  assert.equal(await page.locator("dialog").isVisible(),true);
  await page.click("#toggleOrca");
  await page.waitForFunction(()=>orcaInfo.Online && sessions.length===2);
  assert.deepEqual(await page.evaluate(()=>[orcaInfo.Linked,orcaInfo.Added,orcaInfo.Unresolved]),[1,1,1]);
  await page.click("#source");
  assert.equal(await page.inputValue("#conversationApp"),"orca");
  await page.selectOption("#conversationApp","gpt");
  await Promise.all([page.waitForEvent("load"),page.click("#saveApp")]);
  await page.waitForFunction(()=>orcaInfo.Online && conversationApp==="gpt");
  await page.click("#extras summary");
  await page.click("#appPicker");
  assert.equal(await page.inputValue("#conversationApp"),"gpt");
  await page.selectOption("#conversationApp","orca");
  await Promise.all([page.waitForEvent("load"),page.click("#saveApp")]);
  await page.waitForFunction(()=>orcaInfo.Online && conversationApp==="orca");
  await page.click("#source");
  await page.locator("#orcaRooms button").waitFor();
  if(process.env.ORCA_SHOTS)await page.screenshot({path:"build/orca-demo.png"});
  await page.click("#close");
  await page.click("#log");
  await page.selectOption("#roomFilter","5");
  await page.waitForFunction(()=>!atlas.busy && filter===5);
  assert.deepEqual(calls,[]);
  await page.route("**/open-thread",route=>route.fulfill({status:204}));
  const target=await page.evaluate(()=>people[0].ID);
  for(const selector of [".item","#labels [data-open]"]) {
    const [response]=await Promise.all([page.waitForResponse(r=>r.url().endsWith("/open-thread")),page.click(selector)]);
    assert.equal(response.request().postDataJSON().ID,target);
    assert.equal(response.status(),204);
    assert.equal(await page.locator("dialog[open]").count(),0);
    assert.equal(calls.length,1);
    calls.pop();
  }
  await page.click(".sessionDetail");
  assert.match(await page.innerText("dialog"),/Orca 읽기 전용/);
  assert.deepEqual(calls,[]);
  await page.route("**/open-thread",route=>route.fulfill({status:503}));
  await page.getByRole("button",{name:"Orca에서 열기 ↗"}).click();
  await page.locator("#orcaOpenStatus").filter({hasText:"Orca에서 대화를 찾지 못했어요"}).waitFor({state:"visible"});
  assert.equal(calls.length,1);
  assert.match(calls.pop(),/open-thread$/);
  await page.click("#close");
  assert.deepEqual(calls,[]);
  await page.click("#extras summary");
  await page.click("#chat");
  assert.match(await page.innerText("dialog"),/두 개 이상의 세션/);
  assert.equal(await page.locator("#from option").count(),0);
  await page.click("#close");
  await page.click("#source");
  const second=await browser.newPage();
  await second.goto(data.toString().trim());
  await second.waitForFunction(()=>orcaInfo.Enabled);
  await second.click("#boardButton");
  await second.route("**/open-thread",route=>route.fulfill({status:204}));
  const [opened]=await Promise.all([second.waitForResponse(r=>r.url().endsWith("/open-thread")),second.click("dialog .noticeItem")]);
  assert.equal(opened.request().postDataJSON().ID,target);
  assert.equal(await second.locator("#chatLog").count(),0);
  await second.click("#close");
  const third=await browser.newPage();
  await third.goto(data.toString().trim());
  await third.waitForFunction(()=>orcaInfo.Enabled);
  await third.click("#source");
  await third.click("#toggleOrca");
  await second.waitForFunction(()=>!orcaInfo.Enabled && !modal.open);
  await page.waitForFunction(()=>!orcaInfo.Enabled && sessions.length===1);
  assert.equal(await page.locator("#toggleOrca").innerText(),"읽기 전용 연결");
  assert.equal(await page.locator("#toggleOrca").getAttribute("data-action"),"on");
  await page.click("#close");
  await page.bringToFront();
  await page.waitForFunction(()=>!document.hidden && !modal.open && !modal.childElementCount);
  await page.route("**/open-thread",route=>route.fulfill({status:410}));
  await page.evaluate(()=>goSession({ID:"019521ab-117c-7db5-8511-8c2fae12db53",Workspace:selectedProject}));
  await page.getByText("이 대화의 Orca 탭은 닫혀 있어요.").waitFor({state:"visible"});
  assert.equal(await page.locator("#openChat").isVisible(),false);
  await page.click("#close");
  await page.waitForFunction(()=>!modal.open && !modal.childElementCount);
  await page.evaluate(async () => {
    const original = window.fetch, pending = [];
    window.fetch = (url,opts) => new Promise(resolve => pending.push({resolve,signal:opts.signal}));
    try {
      const first=goSession({ID:"019521ab-117c-7db5-8511-8c2fae12db53",Workspace:selectedProject});
      const last=goSession({ID:"019521ab-117c-7db5-8511-8c2fae12db54",Workspace:selectedProject});
      if (!pending[0].signal.aborted || pending[1].signal.aborted) throw Error("click cancellation failed");
      pending[1].resolve(new Response(null,{status:204}));
      await last;
      pending[0].resolve(new Response(null,{status:410}));
      await first;
      if (modal.open) throw Error("stale session reopened");
    } finally { window.fetch=original; }
  });
  await page.evaluate(async () => {
    const original = window.fetch;
    let release;
    window.fetch = () => new Promise(resolve => { release=resolve; });
    try {
      dialog("old", "");
      const pending=goSession({ID:"019521ab-117c-7db5-8511-8c2fae12db53",Workspace:selectedProject});
      dialog("new", "");
      release(new Response(null,{status:410}));
      await pending;
      if (modal.querySelector("h2").textContent!=="new" || document.querySelector("#chatLog")) throw Error("stale response");
    } finally { window.fetch=original; }
  });
  await page.click("#close");
  await page.waitForFunction(()=>!modal.open && !modal.childElementCount);
  await page.evaluate(async () => {
    const other={ID:"019521ab-117c-7db5-8511-8c2fae12db53",Workspace:"a".repeat(24),Kind:0,Updated:Date.now()/1000};
    workingSessions.push(other);
    await goSession(other);
    applySessions(sessions);
    if (!modal.open || !document.querySelector("#chatLog")?.dataset.notice) throw Error("cross-project fallback closed");
  });
  assert.deepEqual(errors,[]);
  console.log("PASS: read-only opt-in, Codex de-dup, Gemini, source badge, inbox, privacy, disconnect");
 } finally {await browser?.close();host.kill()}
});
