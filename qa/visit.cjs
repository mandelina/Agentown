const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  cp = require("node:child_process"),
  os = require("node:os"),
  path = require("node:path");
const root = fs.mkdtempSync(path.join(os.tmpdir(), "bo-visit-"));
fs.mkdirSync(path.join(root, "sessions"));
function add(id, project, title, type) {
  const rows = [
    {type:"session_meta", payload:{id, cwd:"/"+project, title}},
    {type:"event_msg", payload:{type:"agent_message",message:"answer "+id}},
    {type:"event_msg", payload:{type,questions:[{question:"어떤 색으로 할까요? API_KEY=EXAMPLE_SECRET"}]}},
  ];
  fs.writeFileSync(path.join(root,"sessions",id+".jsonl"),rows.map(r=>JSON.stringify(r)).join("\n"));
}
const target="01952101-2222-7333-8444-555555555555";
add("letter","Web","문서 작성","task_complete");
add("dev","BabyOffice","3D 장면 조명 조정","task_started");
add(target,"Demo","갤러리 카드 색상 변경","task_started");
const old=new Date(Date.now()-60000);
fs.utimesSync(path.join(root,"sessions",target+".jsonl"),old,old);
for(let i=0;i<7;i++) add("other"+i,"Demo","테스트 결과 "+i,"task_complete");
const host = cp.spawn(process.argv[2] || "./office-auto", [], {
  env: { ...process.env, CODEX_HOME: root, LOCALAPPDATA: root, XDG_CONFIG_HOME: root },
});
host.stdout.once("data", async (data) => {
  let browser;
  try {
    browser = await chromium.launch({
      executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
      args: ["--enable-unsafe-swiftshader"],
    });
    const page = await browser.newPage(), errors=[];
    page.on("pageerror", e=>{errors.push(e.message);console.error(e.message)});
    page.setDefaultTimeout(12000);
    const requests=[];
    page.on("request", r=>requests.push(r.url().split("/").pop()));
    const opened=[];
    await page.route("**/open-thread",route=>{
      opened.push(route.request().postDataJSON().ID);
      return route.fulfill({status:204});
    });
    const url=data.toString().trim();
    await page.goto(url+"#lounge");
    await page.waitForFunction(()=>discovered && inLounge() && !failed);
    const id=await page.evaluate(()=>workingSessions.find(s=>projectNames[s.Workspace]==="Demo").Workspace);
    await page.evaluate(async ({id,target})=>{
      const r=await api("prefs",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({custom:{[target]:{floor:2,color:2}}})},id);
      if(!r.ok) throw Error("save");
    },{id,target});
    await page.reload();
    await page.waitForFunction(()=>discovered && inLounge() && !failed);
    const working=page.locator('#overview [data-filter="0"]');
    const card=name=>page.locator(".workingCard").filter({hasText:name});
    const visit=name=>card(name).locator(".visitRoom").click();
    async function verify(session,floor,num){
      await page.waitForFunction(([session,floor,num])=>atlas.level==="room" && !atlas.busy &&
        !modal.open && focusedID===session && atlas.floor===floor && page===num && !list &&
        filter===-1 && people.some(s=>s.ID===session),[session,floor,num]);
      assert.equal(await page.locator("#labels .chosen").count(),1);
      assert.equal(await page.locator(".sessionRow.focused").count(),1);
    }
    await working.click();
    await page.screenshot({path:"build/visit.png"});
    assert.match(await card("갤러리").locator(".visitRoom").getAttribute("title"),/2층 테스트실/);
    await visit("갤러리");
    await verify(target,2,1);
    await page.screenshot({path:"build/visit-room.png"});
    assert.match(await page.innerText("#labels .chosen"),/갤러리/);
    assert.match(await page.innerText("#trail"),/Demo/);
    assert.deepEqual(opened,[]);
    assert(!requests.some(x=>["conversation","mark-read"].includes(x)));
    await page.click("#prev");
    await working.click();
    await visit("갤러리");
    await verify(target,2,1);
    await page.click("#full");
    await page.waitForSelector("section #overview");
    await working.click();
    await visit("3D");
    await verify("dev",1,0);
    assert(await page.evaluate(()=>!!document.fullscreenElement));
    await page.click("#full");
    await page.waitForSelector("header #overview");
    await page.setViewportSize({width:360,height:760});
    await working.click();
    assert(await page.locator("dialog").evaluate(el=>el.scrollWidth<=el.clientWidth));
    await page.screenshot({path:"build/visit-mobile.png"});
    await card("갤러리").locator(".workingRow").click();
    await page.waitForTimeout(350);
    assert.deepEqual(opened,[target]);
    add(target,"Demo","갤러리 카드 색상 변경","task_complete");
    await visit("갤러리");
    await page.waitForFunction(()=>!atlas.busy && document.querySelector("#toast")?.textContent.includes("자리를 옮겼어요"));
    assert.equal(await page.evaluate(()=>focusedID),"dev");
    assert(!requests.includes("mark-read"));
    assert.deepEqual(errors,[]);
    console.log("PASS room jump from lounge, pinned floor and page 2, same workspace, fullscreen, mobile, Codex click, stale activity, no reads");
  } finally {await browser?.close();host.kill()}
});
