// Restart the real local server with the same temporary application data,
// a fresh browser context and a different origin each time.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const fs = require("node:fs"), path = require("node:path");
const root = fs.mkdtempSync(path.join(require("node:os").tmpdir(),"agentown-restart-"));
const logs = path.join(root,"sessions");
fs.mkdirSync(logs);
function session(id, title, done=false) {
  fs.writeFileSync(path.join(logs, id+".jsonl"), [
    {type:"session_meta",payload:{id,cwd:"/Garden",title}},
    {type:"event_msg",payload:{type:"user_message",message:"새 작업"}},
    ...(done ? [{type:"event_msg",payload:{type:"task_complete",last_agent_message:"완료"}}] : [])
  ].map(row=>JSON.stringify(row)).join("\n"));
}
const env={...process.env,HOME:root,CODEX_HOME:root,XDG_CONFIG_HOME:root,LOCALAPPDATA:root};
async function run(browser, step) {
  const host=spawn(process.argv[2] || "./build/personal-qa",[],{env});
  const exited=once(host,"exit");
  const context=await browser.newContext({reducedMotion:"reduce",viewport:{width:1400,height:900}});
  try {
    const url=await Promise.race([once(host.stdout,"data").then(([s])=>s.toString().trim()),
      exited.then(()=>{throw Error("server exited before startup")})]);
    const tab=await context.newPage(), errors=[];
    tab.on("pageerror",e=>errors.push(e.message));
    tab.setDefaultTimeout(12000);
    await tab.goto(url+"#lounge");
    await tab.waitForFunction(()=>world && personalMode && inLounge() && discovered && !failed && people.length);
    const mail=await tab.evaluate(()=>Object.fromEntries(people.map(s=>[s.ID,s.color])));
    const office={};
    for (const floor of [1,2,3]) {
      await tab.evaluate(f=>enterProject(roomSlots[0],f),floor);
      await tab.waitForFunction(f=>!atlas.busy && atlas.floor===f && !mapping() && people.length,floor);
      const group=await tab.evaluate(()=>Object.fromEntries(people.map(s=>[s.ID,s.color])));
      assert.equal(new Set(Object.values(group)).size,Object.keys(group).length);
      Object.assign(office,group);
    }
    for (const [id,color] of Object.entries(mail)) assert.equal(office[id],color);
    assert.deepEqual(errors,[]);
    console.log("run",step,JSON.stringify({office,mail}));
    return {office,mail};
  } finally {
    await context.close();
    host.kill();
    await exited;
  }
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM || "/usr/bin/chromium",
    args:["--enable-unsafe-swiftshader"]});
  try {
    for(const [i,name] of ["정원","테스트","리뷰"].entries()){
      session("desk"+i,name+" 작업");
      session("letter"+i,name+" 편지",true);
    }
    const first=await run(browser,1);
    assert.equal(Object.keys(first.office).length,6);
    assert.equal(Object.keys(first.mail).length,3);
    assert.equal(new Set(Object.values(first.office)).size,6);
    assert.deepEqual(await run(browser,2),first);
    session("added","정원 추가");
    session("new-mail","리뷰 추가",true);
    const added=await run(browser,3);
    assert.equal(new Set(Object.values(added.office)).size,8);
    for (const [id,color] of Object.entries(first.office)) assert.equal(added.office[id],color);
    session("desk0","테스트로 이동",true);
    const moved=await run(browser,4);
    assert.equal(moved.mail.desk0,first.office.desk0);
    assert.deepEqual(moved.office,added.office);
    console.log("PASS restarts, new sessions only, floor changes and returning letters");
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
