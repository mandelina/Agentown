const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  cp = require("node:child_process"),
  os = require("node:os"),
  path = require("node:path");
const root = fs.mkdtempSync(path.join(os.tmpdir(), "bo-bulk-"));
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
add("m2","Demo","문서 작성","task_complete");
add("m3","Demo","검토 완료","task_complete");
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
    const bulk=page.locator("dialog .readAll");
    await page.click('#overview [data-filter="7"]');
    await page.screenshot({path:"build/bulk.png"});
    assert.match(await bulk.innerText(),/3건/);
    await bulk.click();
    await page.click("#cancelBatch");
    assert.equal(requests.filter(x=>x==="mark-read").length,0);
    // Stop while the first request is still in flight. No second request
    // should be queued, and a failed first request must not clear a letter.
    let release;
    const paused = new Promise(resolve => {release=resolve});
    await page.route("**/mark-read",async route=>{
      await paused;
      await route.fulfill({status:503});
    });
    await bulk.click();
    const started=page.waitForRequest("**/mark-read");
    await page.click("#confirmBatch");
    await started;
    await page.click("#cancelBatch");
    release();
    await page.waitForSelector("dialog .readStatus:not(:empty)");
    assert.match(await page.innerText("dialog .readStatus"),/실패 1건.*중지 2건/);
    assert.equal(requests.filter(x=>x==="mark-read").length,1);
    await page.unroute("**/mark-read");
    await page.selectOption("dialog .noticeBoard select",{label:"Demo"});
    assert.match(await bulk.innerText(),/2건/);
    await bulk.click();
    assert.equal(await page.innerText(".batchScope"),"Demo");
    add("m4","Demo","나중에 도착","task_complete");
    fs.appendFileSync(path.join(root,"sessions","m3.jsonl"),"\n"+JSON.stringify({type:"event_msg",payload:{type:"task_complete",message:"new"}}));
    await page.waitForFunction(()=>notices.some(n=>n.ID==="m4"));
    await page.click("#confirmBatch");
    await page.waitForSelector("dialog .readStatus:not(:empty)");
    assert.match(await page.innerText("dialog .readStatus"),/읽음 1건.*제외 1건/);
    const ids=()=>page.evaluate(()=>notices.map(n=>n.ID).sort());
    assert.deepEqual(await ids(),["a1","m1","m3","m4","q1","q2"]);
    await page.selectOption("dialog .noticeBoard select","");
    await page.route("**/mark-read",r=>r.request().postDataJSON().ID==="m1"?r.fulfill({status:503}):r.continue());
    await bulk.click();
    await page.click("#confirmBatch");
    await page.waitForSelector("dialog .readStatus:not(:empty)");
    assert.match(await page.innerText("dialog .readStatus"),/읽음 2건.*실패 1건/);
    assert.deepEqual(await ids(),["a1","m1","q1","q2"]);
    await page.unroute("**/mark-read");
    await page.click("#close");
    await page.click('[data-global="7"]');
    await page.waitForFunction(()=>!atlas.busy && filter===7);
    await page.click("#roomReadAll");
    await page.click("#confirmBatch");
    await page.waitForFunction(()=>!modal.open && filter===-1);
    assert.deepEqual(await ids(),["a1","q1","q2"]);
    assert(!requests.includes("conversation") && !requests.includes("open-thread"));
    assert.deepEqual(errors,[]);
    console.log("PASS cancel, filtered and global bulk read, stale and new mail, failure, room read, non-mail unaffected");
  } finally {await browser?.close();host.kill()}
});
