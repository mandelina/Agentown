const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  cp = require("node:child_process"),
  os = require("node:os"),
  path = require("node:path");
const root = fs.mkdtempSync(path.join(os.tmpdir(), "bo-gnb-"));
fs.mkdirSync(path.join(root, "sessions"));
function add(id, project, title, type) {
  const rows = [
    {type:"session_meta", payload:{id, cwd:"/"+project, title}},
    {type:"event_msg", payload:{type:"agent_message",message:"answer "+id}},
    {type:"event_msg", payload:{type,questions:[{question:"어떤 색으로 할까요? API_KEY=EXAMPLE_SECRET"}]}},
  ];
  fs.writeFileSync(path.join(root,"sessions",id+".jsonl"),rows.map(r=>JSON.stringify(r)).join("\n"));
}
add("q1","Demo","코드 리뷰","request_user_input");
add("q2","Web","로그인 테스트","request_user_input");
add("m1","Web","문서 작성","task_complete");
add("a1","Demo","앱 빌드","exec_approval_request");
add("active","Web","홈 화면 작업","user_message");
for (let i=0;i<6;i++) add("more"+i,"Web","테스트 작업 "+i,"user_message");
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
    await page.goto(data.toString().trim());
    await page.waitForFunction(()=>discovered && !failed && !atlas.busy);
    const nav=page.locator("#overview");
    const status=k=>nav.locator('[data-filter="'+k+'"]');
    const counts=()=>nav.locator("button b").allTextContents();
    assert.deepEqual(await counts(),["11","7","1","2","1"]);
    await page.screenshot({path:"build/gnb.png"});
    for(const k of [4,5,7]){
      await status(k).click();
      assert.equal(await page.locator("dialog .noticeItem").count(),k===5?2:1);
      assert.equal(await page.locator('dialog .noticeItem[data-kind="'+k+'"]').count(),k===5?2:1);
      await page.click("#close");
    }
    await status(-1).click();
    assert.equal(await page.locator("#statusProjects button").count(),2);
    await page.click("#close");
    await page.click('[data-floor="1"]');
    await page.waitForFunction(()=>!atlas.busy && atlas.level==="floor");
    assert.deepEqual(await counts(),["11","7","1","2","1"]);
    await page.click('#labels [data-place="0"]');
    await page.waitForFunction(()=>!atlas.busy && atlas.level==="office");
    await page.click("#full");
    await page.waitForSelector("section #overview");
    await status(0).click();
    assert.equal(await page.locator("#statusProjects .workingRow").count(),7);
    assert.equal(await page.locator("#statusProjects .visitRoom").count(),7);
    assert.match(await page.innerText("#statusProjects"),/홈 화면 작업/);
    await page.locator(".workingRow").last().click();
    await page.waitForSelector("dialog #chatLog");
    await page.click("#close");
    await status(-1).click();
    await page.locator("#statusProjects button").filter({hasText:"Web"}).click();
    await page.waitForFunction(()=>!atlas.busy && list && visible.length===9);
    assert.deepEqual(await counts(),["11","7","1","2","1"]);
    await page.waitForSelector("header #overview");
    assert(await page.evaluate(()=>!document.fullscreenElement));
    await page.locator(".sessionDetail").nth(6).click();
    await page.waitForSelector("dialog #chatLog");
    await page.click("#close");
    await page.selectOption("#roomFilter","7");
    await page.waitForFunction(()=>!atlas.busy && filter===7);
    assert.deepEqual(await counts(),["11","7","1","2","1"]);
    assert.equal(await nav.locator("#statusScope").innerText(),"전체 프로젝트");
    await page.waitForTimeout(350);
    await page.screenshot({path:"build/gnb-mail.png"});
    await page.click(".sessionRow .readNow");
    await page.waitForFunction(()=>filter===-1);
    assert.equal(await status(7).locator("b").innerText(),"0");
    // A new letter and a question in Demo must be reachable from Web without travel.
    const room=()=>page.evaluate(()=>[selectedProject,atlas.floor,atlas.level,filter,list]);
    const before=await room();
    add("q3","Demo","새 질문","request_user_input");
    add("m2","Demo","새 편지 도착","task_complete");
    await page.waitForFunction(()=>document.querySelector('#overview [data-filter="7"] b').textContent==="1");
    assert.deepEqual(await counts(),["13","7","1","3","1"]);
    await page.locator("#toast").waitFor({state:"hidden"});
    await page.screenshot({path:"build/global-room.png"});
    await status(5).click();
    await page.locator("dialog .noticeItem").filter({hasText:"새 질문"}).click();
    await page.waitForSelector("#chatLog article");
    assert.match(await page.innerText("#chatLog"),/answer q3/);
    await page.click("#close");
    await status(7).click();
    await page.click("dialog .readNow");
    await page.waitForFunction(()=>document.querySelector('#overview [data-filter="7"] b').textContent==="0");
    await page.click("#close");
    assert.deepEqual(await room(),before);
    assert.deepEqual(await counts(),["13","7","1","3","0"]);
    await status(4).click();
    assert.match(await page.innerText("dialog .noticeItem"),/Demo/);
    await page.click("#close");
    await status(-1).click();
    assert.equal(await page.locator("#statusProjects button").count(),2);
    await page.click("#close");
    await page.click('#trail [data-level="building"]');
    await page.waitForFunction(()=>!atlas.busy && atlas.level==="building");
    for (const width of [1201,1101,961,800,681,541,390,320]){
      await page.setViewportSize({width,height:720});
      const metrics=await page.evaluate(()=>{
        const buttons=[...document.querySelectorAll("#overview button")];
        const rects=buttons.map(b=>b.getBoundingClientRect());
        return [document.documentElement.scrollWidth,rects.every(r=>r.left>=0 && r.right<=innerWidth && document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest("[data-filter]"))];
      });
      assert.deepEqual(metrics,[width,true],"width "+width+" "+metrics);
      if(width===390) await page.screenshot({path:"build/gnb-mobile.png"});
    }
    const top=(await nav.boundingBox()).y;
    await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
    assert(await page.evaluate(()=>scrollY>0));
    assert.equal((await nav.boundingBox()).y,top);
    await status(5).click();
    await page.waitForSelector("dialog .noticeItem");
    assert.deepEqual(errors,[]);
    console.log("PASS fixed status nav, map totals, filters, fullscreen, room/list, read, scroll and responsive widths");
  } finally {await browser?.close();host.kill()}
});
