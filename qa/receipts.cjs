// Synthetic Windows Codex data only. Keep the writer open to exercise WAL reads.
const { DatabaseSync } = require("node:sqlite");
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs"), cp = require("node:child_process");
const path = require("node:path"), os = require("node:os");
const { randomUUID } = require("node:crypto");
const home = fs.mkdtempSync(path.join(os.tmpdir(), "bo-receipts-"));
fs.mkdirSync(path.join(home, "sessions"));
const db = new DatabaseSync(path.join(home, "state_5.sqlite"));
db.exec(`PRAGMA journal_mode=WAL;
 CREATE TABLE threads(id TEXT PRIMARY KEY,archived INTEGER,originator TEXT);
 CREATE TABLE thread_read_receipts(thread_id TEXT PRIMARY KEY,first_unread_turn TEXT,last_published_turn TEXT,revision TEXT);`);
const publish = db.prepare("INSERT OR REPLACE INTO thread_read_receipts VALUES(?,?,?,NULL)");
function session(title, origin="Codex Desktop", archived=0) {
  const id=randomUUID(), turn=randomUUID();
  const file=path.join(home,"sessions",id+".jsonl");
  fs.writeFileSync(file, JSON.stringify({type:"session_meta",payload:{id,cwd:"/Demo",title,originator:origin}}));
  const finish=t=>fs.appendFileSync(file,"\n"+JSON.stringify({type:"event_msg",payload:{type:"task_complete",turn_id:t}}));
  finish(turn);
  db.prepare("INSERT INTO threads VALUES(?,?,?)").run(id,archived,origin);
  return {id,turn,finish};
}
const a=session("Already read"), b=session("Orca","orca_desktop"), c=session("Archived","Codex Desktop",1);
const d=session("No notification","codex_work_desktop"), e=session("CLI","cli");
publish.run(a.id,null,a.turn);
publish.run(b.id,b.turn,b.turn);
publish.run(c.id,c.turn,c.turn);
const host=cp.spawn(process.argv[2],[],{windowsHide:true,env:{...process.env,CODEX_HOME:home,LOCALAPPDATA:home,XDG_CONFIG_HOME:home,ORCA_USER_DATA_PATH:home}});
host.stdout.once("data",async data=>{
 let browser;
 try {
  browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:["--enable-unsafe-swiftshader"]});
  const page=await browser.newPage(), errors=[];
  page.on("pageerror",err=>errors.push(err.message));
  page.setDefaultTimeout(16000);
  await page.goto(data.toString().trim());
  const check=async ids=>page.waitForFunction(ids=>{
    const same=rows=>rows.length===ids.length && rows.every(n=>ids.includes(n.ID));
    return loaded && same(sessions.filter(s=>s.Unread)) && same(notices.filter(n=>n.Kind===7)) &&
      document.querySelector('[data-global="7"] b').textContent===String(ids.length);
  },ids);
  await check([b.id,e.id]);
  await page.locator(".sessionRow").filter({hasText:"CLI"}).locator(".readNow").click();
  await check([b.id]);
  await page.selectOption("#roomFilter","7");
  publish.run(b.id,null,b.turn);
  await check([]);
  assert.equal(await page.evaluate(()=>filter),-1);
  const next=randomUUID();
  a.finish(next);
  await page.reload();
  await check([]);
  publish.run(a.id,next,next);
  await check([a.id]);
  const version=()=>db.prepare("PRAGMA data_version").get().data_version;
  const changes=version();
  await page.click(".sessionRow .readNow");
  await check([]);
  await page.reload();
  await check([]);
  assert.equal(db.prepare("SELECT first_unread_turn AS turn FROM thread_read_receipts WHERE thread_id=?").get(a.id).turn,next);
  assert.equal(version(),changes);
  db.exec("PRAGMA journal_mode=DELETE; BEGIN EXCLUSIVE");
  try {
    await page.reload();
    await check([]);
  } finally { db.exec("ROLLBACK") }
  publish.run(b.id,b.turn,b.turn);
  await check([b.id]);
  publish.run(b.id,null,b.turn);
  const last=randomUUID();
  a.finish(last);
  publish.run(a.id,next,last);
  await check([a.id]);
  const main=randomUUID(),worker=randomUUID();
  const domain=new DatabaseSync(path.join(home,"agent-session-domain.db"));
  const orch=new DatabaseSync(path.join(home,"orchestration.db"));
  domain.exec("CREATE TABLE agent_session_records(session_id TEXT,record_json TEXT);CREATE TABLE agent_session_tabs(session_id TEXT,tab_id TEXT)");
  orch.exec("CREATE TABLE dispatch_contexts(assignee_orca_session_id TEXT); CREATE TABLE worker_terminal_resources(pane_key TEXT)");
  const open=id=>domain.prepare("INSERT INTO agent_session_tabs VALUES(?,?)").run(id,"structured-agent-session-"+id);
  for(const [id,threadId] of [[main,b.id],[worker,a.id]]) {
    domain.prepare("INSERT INTO agent_session_records VALUES(?,?)").run(id,JSON.stringify({
      provider:"codex",location:{executionHostId:"local"},providerHandleChain:[{handle:{threadId}}]}));
    open(id);
  }
  orch.prepare("INSERT INTO dispatch_contexts VALUES(?)").run(worker);
  publish.run(b.id,b.turn,b.turn);
  const switchApp=async app=>{
    assert.equal(await page.evaluate(async app=>(await api("conversation-app",{
      method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(app)
    })).status,app),204);
    await page.reload();
    await page.waitForFunction(app=>loaded && conversationApp===app,app);
  };
  await switchApp("orca");
  await check([b.id]);
  assert.equal(await page.evaluate(()=>sessions.length),5);
  const letter=await page.evaluate(()=>notices.find(n=>n.Kind===7));
  await page.click('#overview [data-filter="7"]');
  await page.click("dialog .readAll");
  domain.prepare("DELETE FROM agent_session_tabs WHERE session_id=?").run(main);
  const stale=page.waitForResponse("**/mark-read");
  await page.click("#confirmBatch");
  assert.equal((await stale).status(),409);
  await page.click("#close");
  await check([]);
  const orphan=randomUUID();
  open(orphan);
  await page.waitForFunction(()=>orcaInfo.AlertsUnavailable && document.querySelector("#source").textContent.includes("알림 보류"));
  assert.equal(await page.evaluate(async s=>(await api("mark-read",{
    method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({ID:s.ID,Unread:s.Unread})
  },s.Workspace)).status,letter),503);
  domain.prepare("DELETE FROM agent_session_tabs WHERE session_id=?").run(orphan);
  await page.waitForFunction(()=>!orcaInfo.AlertsUnavailable && !document.querySelector("#locationInfo").textContent.includes("보류"));
  await check([]);
  orch.prepare("INSERT INTO worker_terminal_resources VALUES(?)").run("structured-agent-session-"+worker+":pane");
  orch.exec("DELETE FROM dispatch_contexts");
  open(main);
  await check([b.id]);
  await switchApp("gpt");
  await check([a.id,b.id]);
  domain.close();orch.close();
  console.log("PASS Orca worker exclusions, close/reopen, GPT restore without modifying receipts");
  assert.deepEqual(errors,[]);
  console.log("PASS SQLite WAL, Codex read sync, archived, unpublished, CLI fallback, Orca, new turns and local receipt");
 } finally {await browser?.close();host.kill();db.close()}
});
