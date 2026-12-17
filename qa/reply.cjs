const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  cp = require("node:child_process"),
  os = require("node:os"),
  path = require("node:path");
const root = fs.mkdtempSync(path.join(os.tmpdir(), "bo-read-"));
fs.mkdirSync(path.join(root, "sessions"));
const file = path.join(root, "sessions", "test.jsonl");
const id = "01952101-2222-7333-8444-555555555555";
fs.writeFileSync(file, JSON.stringify({
  type: "session_meta", payload: { id, cwd: "/project" }
}));
function event(type, message) {
  fs.appendFileSync(file, "\n" + JSON.stringify({ type: "event_msg", payload: { type, message } }));
}
event("agent_message", "지도 작업을 완료했어요.\n바뀐 내용을 확인해 주세요.\n3. 질문방\n4. 편지방\n5. 리뷰층\n6. 테스트층\nAPI_KEY=EXAMPLE_SECRET\n마지막 줄 <img>");
event("task_complete");
const active="01952101-2222-7333-8444-111111111111";
function work(id,project) {
  const pathName=path.join(root,"sessions",id+".jsonl");
  fs.writeFileSync(pathName,[{type:"session_meta",payload:{id,cwd:"/"+project,title:project+" 작업"}},
    {type:"event_msg",timestamp:new Date().toISOString(),payload:{type:"task_started"}}].map(r=>JSON.stringify(r)).join("\n"));
  const old = new Date(Date.now()-7200000);
  fs.utimesSync(pathName,old,old);
}
work(active,"Demo");
work("second","Web");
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
    const page = await browser.newPage(), errors = [];
    page.on("pageerror", e => errors.push(e.message));
    page.setDefaultTimeout(15000);
    const calls = [];
    await page.route("**/open-thread", route => {
      calls.push([route.request().postDataJSON().ID,route.request().headers()["x-baby-project"]]);
      return route.fulfill({status:204});
    });
    page.on("request", req => {
      if (/\/(conversation|mark-read)$/.test(req.url())) calls.push("read");
    });
    await page.goto(data.toString().trim());
    await page.waitForFunction(()=>discovered && !failed && !atlas.busy);
    const [workspace,demoProject]=await page.evaluate(()=>[notices[0].Workspace,workingSessions.find(s=>projectNames[s.Workspace]==="Demo").Workspace]);
    const nav=k=>page.locator('#overview [data-filter="'+k+'"]');
    assert.equal(await nav(0).locator("b").innerText(),"2");
    await nav(0).click();
    assert.equal(await page.locator(".workingRow").count(),2);
    await page.screenshot({path:"build/working.png"});
    await page.locator(".workingRow").filter({hasText:"Demo 작업"}).click();
    await page.waitForFunction(()=>opening!==null);
    await page.click("#close");
    await page.locator('#labels [data-place="0"]').hover();
    const popup=page.locator("#replyBubble");
    await page.locator("#placeBubble .answerPreview").hover();
    await popup.waitFor();
    await popup.hover();
    await page.waitForTimeout(320);
    assert(await popup.isVisible());
    await page.keyboard.press("Escape");
    await nav(7).click();
    const anchor=page.locator("dialog .answerPreview");
    await anchor.hover();
    await popup.waitFor();
    await page.screenshot({path:"build/reply.png"});
    assert.match(await popup.innerText(),/마지막 줄 <img>/);
    assert.doesNotMatch(await popup.innerText(),/EXAMPLE_SECRET/);
    const content=popup.locator("span");
    assert(await content.evaluate(el=>el.clientHeight===110 && el.scrollHeight>110));
    await content.hover();
    await page.mouse.wheel(0,200);
    await page.waitForFunction(()=>document.querySelector("#replyBubble span")?.scrollTop>0);
    assert.deepEqual(calls,[[active,demoProject]]);
    assert.equal(await nav(7).locator("b").innerText(),"1");
    await anchor.click();
    await page.mouse.move(0,0);
    await page.waitForTimeout(700);
    await anchor.hover();
    await popup.click();
    await page.waitForTimeout(200);
    assert.deepEqual(calls,[[active,demoProject],[id,workspace],[id,workspace]]);
    assert.equal(await nav(7).locator("b").innerText(),"1");
    assert.equal(await page.evaluate(async()=> (await api("reply-preview",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({ID:notices[0].ID,Unread:"obsolete"})},notices[0].Workspace)).status),409);
    assert.deepEqual(errors,[]);
    console.log("PASS stale file times, working list, five-line map and GNB reply, scroll, masking, no reads, direct links");
  } finally {await browser?.close();host.kill()}
});
