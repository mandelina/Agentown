const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  cp = require("node:child_process"),
  os = require("node:os"),
  path = require("node:path");
const root = fs.mkdtempSync(path.join(os.tmpdir(), "bo-directory-"));
fs.mkdirSync(path.join(root, "sessions"));
function add(id, project, title, type) {
  const rows = [
    {type:"session_meta", payload:{id, cwd:"/"+project, title}},
    {type:"event_msg", payload:{type:"agent_message",message:"answer"}},
    {type:"event_msg", payload:{type}},
  ];
  fs.writeFileSync(path.join(root,"sessions",id+".jsonl"),rows.map(r=>JSON.stringify(r)).join("\n"));
}
add("q1","Demo","코드 리뷰","request_user_input");
add("q2","Web","로그인 테스트","request_user_input");
add("m1","Web","문서 작성","task_complete");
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
    await page.goto(data.toString().trim());
    const ask=page.locator('[data-global="5"]'), mail=page.locator('[data-global="7"]');
    const ready=()=>page.waitForFunction(()=>discovered && !atlas.busy && !failed);
    async function focus(id,n){
      await page.waitForFunction(([id,n])=>!atlas.busy && focusedID===id && atlas.floor===n,[id,n]);
      assert.equal(await page.locator("#labels .chosen").count(),1);
    }
    await ready();
    assert.equal(await ask.locator("b").innerText(),"2");
    assert.equal(await mail.locator("b").innerText(),"1");
    const before=await page.evaluate(()=>roomSlots);
    await ask.click();
    await focus("q1",3);
    if(process.env.MAP_SHOTS) await page.screenshot({path:"build/alerts.png"});
    await page.click(".sessionDetail");
    await page.selectOption("#floorPin","1");
    await page.click("#save");
    await page.waitForFunction(()=>atlas.floor===1);
    await page.click(".nextAlert");
    await focus("q2",2);
    await mail.click();
    await focus("m1",1);
    await page.click(".sessionDetail");
    await page.click("#markRead");
    await page.waitForFunction(()=>filter===-1);
    assert.equal(await mail.locator("b").innerText(),"0");
    add("other","AAA","일반 업무","user_message");
    await page.reload();
    await ready();
    assert.deepEqual(await page.evaluate(()=>roomSlots.slice(0,2)),before);
    await ask.click();
    await focus("q1",1);
    await page.click("#reset");
    await page.waitForFunction(()=>filter===-1 && !atlas.busy);
    await page.click("#labels button");
    await focus("q1",1);
    await page.click("#full");
    await page.waitForSelector("section #alerts");
    await page.click("#full");
    await page.waitForSelector("header #alerts");
    await page.click("#extras summary");
    await page.click("#moveRoom");
    await page.selectOption("#moveTo","1");
    await page.click("#confirmRoom");
    await page.waitForFunction(()=>roomSlots[1]===selectedProject);
    await page.selectOption("#project",before[1]);
    await page.waitForFunction(()=>!atlas.busy && sessions.some(s=>s.ID==="q2"));
    await page.click("#log");
    await page.selectOption("#roomFilter","5");
    await focus("q2",2);
    assert.deepEqual(errors,[]);
    console.log("PASS: global alerts, pin, slots, follow, read count, fullscreen, swap, list jump");
  } finally {await browser?.close();host.kill()}
});
