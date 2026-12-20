const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  cp = require("node:child_process"),
  os = require("node:os"),
  path = require("node:path");
const root = fs.mkdtempSync(path.join(os.tmpdir(), "bo-lounge-"));
fs.mkdirSync(path.join(root, "sessions"));
function add(id, project, title, type) {
  const rows = [
    {type:"session_meta", payload:{id, cwd:"/"+project, title}},
    {type:"event_msg", payload:{type:"agent_message",message:id==="m1" ?
      "문서 작성을 마쳤어요.\n변경 사항을 확인해 주세요.\nanswer m1" : "answer "+id}},
    {type:"event_msg", payload:{type,questions:[{question:"어떤 색으로 할까요? API_KEY=EXAMPLE_SECRET"}]}},
  ];
  fs.writeFileSync(path.join(root,"sessions",id+".jsonl"),rows.map(r=>JSON.stringify(r)).join("\n"));
}
const thread="01952101-2222-7333-8444-555555555555";
add("q1","Demo","다음 작업","request_user_input");
add("m1","Web","문서 작성","task_complete");
add("test","Demo","테스트 완료","task_complete");
add(thread,"BabyOffice","코드 리뷰","task_complete");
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
    await page.route("**/open-thread",r=>{opened.push(r.request().postDataJSON().ID);return r.fulfill({status:204})});
    const url=data.toString().trim();
    await page.goto(url);
    await page.waitForFunction(()=>discovered && !failed && !atlas.busy);
    assert.equal(await page.title(), "Agentown");
    assert.equal(await page.locator("#primaryBar strong").innerText(), "Agentown");
    assert.match(await page.locator('link[rel="icon"]').getAttribute("href"), /^data:image\/png;base64,/);
    await page.setViewportSize({width:1350,height:850});
    const floor=page.locator('#labels [data-place="3"]');
    await floor.hover();
    await page.waitForSelector("#placeBubble .readNow");
    assert.equal(await page.locator("#placeBubble .readNow").count(),3);
    await page.screenshot({path:"build/lounge-tower.png"});
    await floor.click();
    const ready=n=>page.waitForFunction(n=>inLounge()&&!atlas.busy&&people.length===n&&document.querySelectorAll("#loungeList .noticeRow").length===n,n);
    await ready(3);
    const cast=()=>page.evaluate(()=>people.map((s,i)=>({
      key:guestKey(s), color:s.color, name:s.name, expected:names[s.color],
      portrait:+document.querySelectorAll("#loungeList canvas")[i].dataset.baby,
      tag:document.querySelectorAll("#labels button span")[i].textContent
    })));
    const personal=await page.evaluate(()=>personalMode);
    const initial=await cast();
    assert.equal(new Set(initial.map(s=>s.color)).size,personal ? 3 : 1);
    for(const s of initial) {
      assert.equal(s.color,s.portrait);
      assert.equal(s.name,s.expected);
      assert(s.tag.startsWith(s.name+" · "));
    }
    await page.evaluate(()=>refreshLounge());
    assert.deepEqual(await cast(),initial);
    await page.waitForTimeout(400);
    await page.screenshot({path:"build/lounge.png"});
    assert.equal(await page.locator("#labels [data-open]").count(),3);
    const letters=page.locator("#loungeList .noticeRow");
    const coords=()=>page.evaluate(()=>Array.from(loungeState.friends.values(),a=>[a.x,a.z]));
    await page.mouse.move(0,0);
    const start=await coords();
    await page.waitForFunction(()=>people.some(s=>s.activity===7));
    await page.waitForTimeout(400);
    await page.screenshot({path:"build/lounge-walk.png"});
    assert.notDeepEqual(await coords(),start);
    await page.click("#pauseWalk");
    const still=await coords();
    await page.waitForTimeout(550);
    assert.deepEqual(await coords(),still);
    await page.click("#pauseWalk");
    await page.emulateMedia({reducedMotion:"reduce"});
    await page.waitForFunction(()=>document.querySelector("#pauseWalk").disabled);
    const reduced=await coords();
    await page.waitForTimeout(400);
    assert.deepEqual(await coords(),reduced);
    const webTag = page.locator('#labels button').filter({hasText:"Web"});
    await webTag.hover();
    assert.equal(await page.locator('#loungeList .chosen .guestLetter > b').innerText(), "문서 작성");
    await page.mouse.move(0,0);
    assert.equal(await page.locator('#loungeList .chosen').count(), 0);
    const sessionTag = page.locator("#labels button").filter({hasText:"BabyOffice"});
    const body = await sessionTag.boundingBox();
    await page.mouse.click(body.x + body.width/2, body.y + body.height + 40);
    await page.mouse.move(0,0);
    assert.equal(await page.locator("#loungeList .paused").getAttribute("data-guest"),await sessionTag.getAttribute("data-guest"));
    assert.deepEqual(opened,[]);
    await page.emulateMedia({reducedMotion:"no-preference"});
    await letters.filter({hasText:"문서 작성"}).locator(".answerPreview").hover();
    await page.waitForSelector("#replyBubble");
    assert(!requests.includes("mark-read"));
    await sessionTag.click();
    await page.waitForTimeout(400);
    assert.deepEqual(opened,[thread]);
    await page.check("#loungePin");
    await page.waitForFunction(()=>loungePinned&&!pinSaving);
    await page.goto(url+"#building");
    await page.reload();
    await page.waitForFunction(()=>atlas.level==="building"&&discovered);
    await page.click('[data-floor="4"]');
    await ready(3);
    const beforeRead=new Map((await cast()).map(s=>[s.key,s.color]));
    await letters.filter({hasText:"문서 작성"}).locator(".readNow").click();
    await ready(2);
    for(const s of await cast()) assert.equal(s.color,beforeRead.get(s.key));
    await page.mouse.move(0,0);
    await page.waitForFunction(()=>people.some(s=>s.activity===3));
    assert.deepEqual(await page.evaluate(()=>people.map(s=>s.activity).sort()),[3,4]);
    await page.waitForTimeout(400);
    await page.screenshot({path:"build/lounge-pair.png"});
    // A fresh two-guest room starts with catch, then a greeting and a walk.
    const reads=requests.filter(r=>r==="mark-read").length;
    await page.reload();
    await ready(2);
    await page.mouse.move(0,0);
    await page.waitForFunction(()=>people.every(s=>s.activity===8));
    await page.waitForTimeout(950);
    await page.screenshot({path:"build/lounge-hello.png"});
    await page.waitForFunction(()=>people.some(s=>s.activity===10));
    await page.click("#pauseWalk");
    assert.deepEqual(await page.evaluate(()=>people.map(s=>s.activity).sort((a,b)=>a-b)),[9,10]);
    for (const label of ["앞장서는 중","졸졸 따라가요"]) {
      assert.equal(await page.locator("#labels button").filter({hasText:label}).count(),1);
      assert.equal(await letters.filter({hasText:label}).count(),1);
    }
    const pair=await coords();
    await page.waitForTimeout(350);
    assert.deepEqual(await coords(),pair);
    await page.click("#pauseWalk");
    await page.waitForFunction(prev=>[...loungeState.friends.values()].every((a,i)=>a.x!==prev[i][0]),pair);
    await page.screenshot({path:"build/lounge-follow.png"});
    assert.equal(requests.filter(r=>r==="mark-read").length,reads);
    await page.click("#loungeBulk");
    await page.click("#confirmBatch");
    await ready(0);
    await page.waitForSelector("dialog",{state:"hidden"});
    await page.screenshot({path:"build/lounge-empty.png"});
    await page.goto(url);
    await page.reload();
    await ready(0);
    assert(await page.isChecked("#loungePin"));
    for(let i=0;i<9;i++)add("new"+i,"Demo","새 소식 "+i,"task_complete");
    await ready(9);
    if(personal) assert.equal(new Set((await cast()).map(s=>s.color)).size,8);
    // All nine letters have the same project name. Hit the mesh, not its tag.
    await page.click("#pauseWalk");
    const readCount = requests.filter(r=>r==="mark-read").length;
    for (const i of [1, 4]) {
      const tag = page.locator("#labels button").nth(i);
      const title = await tag.getAttribute("title");
      const bounds = await tag.boundingBox();
      await page.mouse.move(bounds.x + bounds.width/2, bounds.y + bounds.height + 40);
      const chosen = page.locator("#loungeList .noticeRow.chosen");
      await chosen.waitFor();
      assert.equal(await chosen.count(), 1);
      assert.equal("Demo · " + await chosen.locator(".guestLetter > b").innerText(), title);
      assert.equal(await tag.evaluate(el=>el.classList.contains("chosen")), true);
      if (i === 1) {
        await page.screenshot({path:"build/lounge-hover.png"});
        await page.mouse.click(bounds.x + bounds.width/2, bounds.y + bounds.height + 40);
      }
      await page.mouse.move(0,0);
      assert.equal(await chosen.count(), 0);
      assert.equal(await page.locator("#loungeList .paused").getAttribute("data-guest"),await letters.nth(1).getAttribute("data-guest"));
    }
    await page.click("#pauseWalk");
    assert.equal(requests.filter(r=>r==="mark-read").length, readCount);
    await letters.nth(4).hover();
    assert.equal(await page.locator("#labels .chosen").getAttribute("data-open"),"4");
    const positions=await coords();
    await page.waitForTimeout(3000);
    assert.deepEqual((await coords())[4],positions[4]);
    assert.deepEqual((await coords())[1],positions[1]);
    assert.notDeepEqual(await coords(),positions);
    await page.mouse.move(0,0);
    const selected = await page.locator("#labels .paused").boundingBox();
    await page.mouse.click(selected.x + selected.width/2, selected.y + selected.height + 40);
    assert.equal(await page.locator("#loungeList .paused").count(),0);
    assert.equal(await page.locator("#loungeList .noticeRow").count(),9);
    for (const width of [1100,961,390,320,1350]) {
      await page.setViewportSize({width,height:850});
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
    }
    // Resizing clears the WebGL buffer until the next throttled render.
    await page.waitForTimeout(250);
    await page.screenshot({path:"build/lounge-many.png"});
    await page.uncheck("#loungePin");
    await page.waitForFunction(()=>!loungePinned&&!pinSaving);
    await page.click('[data-floor="2"]');
    await page.waitForFunction(()=>!atlas.busy&&atlas.level==="floor"&&atlas.floor===2);
    await page.click('#trail [data-level="building"]');
    await page.waitForFunction(()=>!atlas.busy&&atlas.level==="building");
    await page.locator(".projectShortcuts button").filter({hasText:"Web"}).click();
    await page.waitForFunction(()=>!atlas.busy&&atlas.level==="room");
    await page.setViewportSize({width:390,height:800});
    await page.click('#locationInfo [data-floor="4"]');
    await ready(9);
    await page.click('[data-floor="1"]');
    await page.waitForFunction(()=>!atlas.busy&&atlas.level==="floor");
    await page.click('#overview [data-filter="7"]');
    await page.click('dialog a[href="#lounge"]');
    await ready(9);
    assert.equal(await page.locator("dialog[open]").count(),0);
    await page.click('[data-floor="2"]');
    await page.waitForFunction(()=>!atlas.busy&&atlas.level==="floor");
    await page.click("#full");
    await page.click('#trail a[href="#lounge"]');
    await ready(9);
    assert(await page.evaluate(()=>!!document.fullscreenElement));
    assert.deepEqual(errors,[]);
    console.log("PASS shared lounge, tower, across floors, preview, link, pin, read, empty, new mail, return");
  } finally {await browser?.close();host.kill()}
});
