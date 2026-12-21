// Windows integration: the installed Codex app-server, a disposable home and
// synthetic thread metadata. No account credentials or model calls required.
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const fs=require("node:fs"),cp=require("node:child_process"),os=require("node:os");
const path=require("node:path"),readline=require("node:readline");
const {randomUUID}=require("node:crypto"),{DatabaseSync}=require("node:sqlite");
const home=fs.mkdtempSync(path.join(os.tmpdir(),"babyoffice-sync-"));
fs.mkdirSync(path.join(home,"sessions"));
const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith("CODEX")&&!k.startsWith("OPENAI")));
env.CODEX_HOME=home;
const cli=process.env.CODEX_APP_RUNTIME_CLI_PATH||"codex.exe";
async function codex(params) {
 const server=cp.spawn(cli,["app-server","--stdio"],{env,cwd:home,windowsHide:true,stdio:["pipe","pipe","ignore"]});
 const lines=readline.createInterface({input:server.stdout});
 const timer=setTimeout(()=>server.kill(),12000);
 const send=(id,method,params)=>server.stdin.write(JSON.stringify({id,method,params})+"\n");
 try{
  send(1,"initialize",{clientInfo:{name:"babyoffice_test",version:"1.0"},capabilities:{experimentalApi:true}});
  for await (const line of lines) {
   const msg=JSON.parse(line);
   if(msg.id===1){
    assert(msg.result);
    send(undefined,"initialized",{});
    if(!params)return;
    send(2,"thread/readState/update",params);
   } else if(msg.id===2)return msg;
  }
  throw Error("no response from installed Codex");
 }finally{
  // Wait for the server to release the WAL before opening a new connection.
  if(server.exitCode===null && server.signalCode===null) {
   const closed=new Promise(resolve=>server.once("close",resolve));
   server.stdin.end();
   const stop=setTimeout(()=>server.kill(),1000);
   await closed;
   clearTimeout(stop);
  }
  clearTimeout(timer);
  lines.close();
 }
}
(async()=>{
 await codex();
 const db=new DatabaseSync(path.join(home,"state_5.sqlite"),{timeout:2000});
 const row=id=>db.prepare("SELECT * FROM thread_read_receipts WHERE thread_id=?").get(id);
 const make=(title)=>{
  const id=randomUUID(),turn=randomUUID(),rev=randomUUID();
  const file=path.join(home,"sessions",id+".jsonl");
  const timestamp=new Date().toISOString();
  fs.writeFileSync(file,[{timestamp,type:"session_meta",payload:{id,session_id:id,timestamp,cwd:home,
    title,originator:"Codex Desktop",source:"vscode",cli_version:"0.177.4",model_provider:"openai"}},
   {timestamp,type:"event_msg",payload:{type:"task_complete",turn_id:turn,last_agent_message:"Done"}}].map(r=>JSON.stringify(r)).join("\n")+"\n");
  const now=Math.floor(Date.now()/1000);
  db.prepare("INSERT INTO threads(id,rollout_path,created_at,updated_at,source,model_provider,cwd,title,sandbox_policy,approval_mode,originator) VALUES(?,?,?,?,?,?,?,?,?,?,?)")
   .run(id,file,now,now,"vscode","openai",home,title,'"read-only"',"never","Codex Desktop");
  db.prepare("INSERT INTO thread_read_receipts(thread_id,first_unread_turn,revision,last_published_turn) VALUES(?,?,?,?)").run(id,turn,rev,turn);
  return id;
 };
 const a=make("First"),b=make("Second"),initial=row(a),untouched=row(b);
 const host=cp.spawn(process.argv[2],[],{env:{...env,CODEX_APP_RUNTIME_CLI_PATH:cli,LOCALAPPDATA:home,XDG_CONFIG_HOME:home},windowsHide:true});
 let browser;
 try{
  const url=await new Promise((resolve,reject)=>{host.stdout.once("data",b=>resolve(b.toString().trim()));host.once("exit",()=>reject(Error("host failed")))});
  browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:["--enable-unsafe-swiftshader"]});
  const page=await browser.newPage(),errors=[];
  page.on("pageerror",err=>errors.push(err.message));
  page.setDefaultTimeout(18000);
  const check=ids=>page.waitForFunction(ids=>loaded && notices.length===ids.length &&
    sessions.filter(s=>s.Unread).length===ids.length && notices.every(n=>ids.includes(n.ID)),ids);
  await page.goto(url);
  await check([a,b]);
  const first=page.locator(".sessionRow").filter({hasText:"First"}).locator(".readNow");
  const clicked=page.waitForResponse("**/mark-read");
  await first.click();
  const result=await clicked;
  assert.equal(result.status(),204);
  assert.equal(result.headers()["x-baby-read"],"codex");
  await check([b]);
  assert.equal(row(a).first_unread_turn,null);
  assert.notEqual(row(a).revision,initial.revision);
  assert.deepEqual(row(b),untouched);
  db.exec("PRAGMA journal_mode=DELETE; BEGIN EXCLUSIVE");
  try {
   await page.reload();
   await check([b]);
  } finally { db.exec("ROLLBACK; PRAGMA journal_mode=WAL") }
  await page.reload();
  await check([b]);
  const external=async(id,type,expectedRevision=row(id).revision)=>codex({threadId:id,expectedRevision,operation:{type}});
  assert.equal((await external(b,"read")).result.readState.firstUnread,null);
  await check([]);
  const stale=await external(a,"read",initial.revision);
  assert.equal(stale.error.data.reason,"readStateConflict");
  assert((await external(a,"unread")).result.readState.firstUnread);
  await check([a]);
  await page.route("**/mark-read",async route=>{
   await external(a,"read");
   await external(a,"unread");
   await route.continue();
  },{times:1});
  const conflict=page.waitForResponse("**/mark-read");
  await first.click();
  assert.equal((await conflict).status(),409);
  // Codex stores an explicit unread marker (threadStart) as an empty string.
  assert.notEqual(row(a).first_unread_turn,null);
  await page.reload();
  await check([a]);
  await external(b,"unread");
  await check([a,b]);
  await page.click('#overview [data-filter="7"]');
  await page.click("dialog .readAll");
  await page.click("#confirmBatch");
  await page.waitForSelector("dialog .readStatus:not(:empty)");
  assert.match(await page.innerText("dialog .readStatus"),/읽음 2건/);
  await check([]);
  for (const id of [a,b]) assert.equal(row(id).first_unread_turn,null);
  // Simulate only the window switch. Use real HTTP and Codex receipts in the
  // disposable home. No desktop tab is ever invoked by this test.
  await external(a,"unread");
  await external(b,"unread");
  await page.reload();
  await check([a,b]);
  const other=row(b);
  const opened={status:204,headers:{"X-Baby-Opened":"orca"}};
  let response={status:503},writes=0;
  page.on("request",req=>{if(req.url().endsWith("/mark-read")) writes++});
  await page.route("**/open-thread",route=>route.fulfill(response));
  const open=()=>page.evaluate(async id=>{
    conversationApp="orca";
    await goSession(sessions.find(s=>s.ID===id));
  },a);
  await open();
  response={status:204}; // GPT launch or unconfirmed response
  await open();
  assert.equal(writes,0);
  response=opened;
  await page.route("**/open-thread",async route=>{
    await external(a,"read");
    await external(a,"unread");
    await route.fulfill(opened);
  },{times:1});
  const obsolete=page.waitForResponse("**/mark-read");
  await open();
  assert.equal((await obsolete).status(),409);
  assert.notEqual(row(a).first_unread_turn,null);
  await page.reload();
  await check([a,b]);
  const confirmed=page.waitForResponse("**/mark-read");
  await page.evaluate(()=>{conversationApp="orca"});
  await page.locator(".sessionRow").filter({hasText:"First"}).locator(".item").click();
  assert.equal((await confirmed).status(),204);
  await check([b]);
  assert.equal(row(a).first_unread_turn,null);
  assert.deepEqual(row(b),other);
  await open();
  assert.equal(writes,2);
  await page.reload();
  await check([b]);
  // Hide the simulated document before a delayed response. Restoring visibility
  // must not let a failed request expose history. The server decides the app.
  await page.evaluate(async id=>{
    const original=window.fetch;
    let release,hidden=false;
    Object.defineProperty(document,"hidden",{configurable:true,get:()=>hidden});
    window.fetch=(url,opts)=>url==="open-thread"
      ? new Promise(resolve=>{release=resolve}) : original(url,opts);
    try {
      const session=sessions.find(s=>s.ID===id);
      conversationApp="orca";
      const failed=goSession(session);
      hidden=true;
      document.dispatchEvent(new Event("visibilitychange"));
      hidden=false;
      document.dispatchEvent(new Event("visibilitychange"));
      release(new Response(null,{status:410}));
      await failed;
      if (modal.open || document.querySelector("#chatLog")) throw Error("hidden history reopened");
      conversationApp="gpt";
      const pending=goSession(session);
      hidden=true;
      document.dispatchEvent(new Event("visibilitychange"));
      release(new Response(null,{status:204,headers:{"X-Baby-Opened":"orca"}}));
      await pending;
    } finally {
      delete document.hidden;
      window.fetch=original;
    }
  },b);
  assert.equal(writes,3);
  assert.equal(row(b).first_unread_turn,null);
  await check([]);
  console.log("PASS hidden window, late failure, stale GPT preference and confirmed Orca activation");
  console.log("PASS Orca auto-read, failed switch, unconfirmed launch, stale revision, repeat, isolated session");
  assert.deepEqual(errors,[]);
  console.log("PASS installed Codex API, browser click, DB revision, independent session, reload, external read/unread and stale action");
 } finally{await browser?.close();host.kill();db.close()}
})();
