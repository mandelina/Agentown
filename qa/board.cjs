const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  cp = require("node:child_process"),
  os = require("node:os"),
  path = require("node:path");
const root = fs.mkdtempSync(path.join(os.tmpdir(), "bo-board-"));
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
add("q1","Demo","코드 리뷰","request_user_input");
add("q2","Web","로그인 테스트","request_user_input");
add("m1","Web","문서 작성","task_complete");
add("a1","Demo","앱 빌드","exec_approval_request");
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
    const board=page.locator("#controls .noticeBoard");
    await page.waitForTimeout(700);
    await page.screenshot({path:"build/outside.png"});
    const label = i => page.locator('#labels [data-place="' + i + '"]');
    const bubble = page.locator("#placeBubble");
    await label(0).hover();
    await bubble.waitFor();
    await page.waitForTimeout(300);
    await page.screenshot({path:"build/hover.png"});
    assert.deepEqual((await bubble.locator("h3").allTextContents()).sort(),["Demo","Web"]);
    assert.match(await bubble.innerText(),/앱 빌드/);
    assert.match(await bubble.innerText(),/문서 작성/);
    assert.match(await bubble.locator(".answerPreview").innerText(),/문서 작성을 마쳤어요/);
    assert.doesNotMatch(await bubble.innerText(),/로그인 테스트|answer/);
    await bubble.hover();
    await page.mouse.wheel(0,120);
    await page.waitForTimeout(260);
    assert.equal(await page.innerText("#zoom"),"100%");
    await page.keyboard.press("Escape");
    await bubble.waitFor({state:"hidden"});
    const box=await label(1).boundingBox();
    await page.mouse.move(box.x+box.width/2+110,box.y+box.height-22);
    await bubble.getByText("로그인 테스트",{exact:false}).waitFor();
    assert.doesNotMatch(await bubble.innerText(),/EXAMPLE_SECRET|Demo/);
    await label(1).click();
    await page.waitForFunction(()=>atlas.level==="floor" && !atlas.busy);
    await label(0).hover();
    await bubble.getByText("새싹 사무실 01").waitFor();
    assert.match(await bubble.innerText(),/어떤 색으로/);
    assert(!requests.includes("conversation"));
    await bubble.locator("button").click();
    await page.waitForSelector("#chatLog article");
    assert.match(await page.innerText("#chatLog"),/answer q2/);
    await page.click("#close");
    await page.click('#trail [data-level="building"]');
    await page.waitForFunction(()=>atlas.level==="building" && !atlas.busy);
    assert.equal(await board.locator(".noticeItem").count(),4);
    assert.match(await board.innerText(),/어떤 색으로 할까요/);
    assert.doesNotMatch(await board.innerText(),/answer|EXAMPLE_SECRET/);
    assert.equal(await board.locator(".answerPreview").count(),1);
    assert.match(await board.locator(".answerPreview").innerText(),/변경 사항을 확인해 주세요/);
    assert.match(await page.locator("#labels").innerText(),/Demo/);
    assert.match(await page.locator("#labels").innerText(),/Web/);
    assert.equal(requests.filter(x=>x==="conversation").length,1);
    await board.locator("select").selectOption({label:"Demo"});
    assert.equal(await board.locator(".noticeItem").count(),2);
    await board.locator('[data-board-kind="4"]').click();
    assert.match(await board.innerText(),/앱 빌드/);
    await board.locator("select").selectOption("");
    await board.locator('[data-board-kind="7"]').click();
    await page.screenshot({path:"build/preview.png"});
    assert(await board.locator(".answerPreview").evaluate(el=>el.clientHeight<=2*parseFloat(getComputedStyle(el).lineHeight)+1));
    assert(!requests.includes("mark-read"));
    await board.locator(".noticeItem").click();
    await page.waitForSelector("#chatLog article");
    assert.match(await page.locator("#chatLog").innerText(),/answer m1/);
    await page.click("#markRead");
    await page.waitForFunction(()=>!modal.open && !notices.some(n=>n.Kind===7));
    add("m2","Web","두 번째 편지","task_complete");
    add("m3","Demo","세 번째 편지","task_complete");
    add("m4","Demo","네 번째 편지","task_complete");
    await page.waitForFunction(()=>notices.filter(n=>n.Kind===7).length===3);
    const conversations = requests.filter(x=>x==="conversation").length;
    await page.screenshot({path:"build/quick-board.png"});
    await board.locator(".noticeRow").filter({hasText:"두 번째 편지"}).locator(".readNow").click();
    await page.waitForFunction(()=>!notices.some(n=>n.ID==="m2"));
    await label(0).hover();
    await bubble.locator(".bubbleRow").filter({hasText:"세 번째 편지"}).locator(".readNow").click();
    await page.waitForFunction(()=>!notices.some(n=>n.ID==="m3"));
    await page.click("#boardButton");
    await page.click("dialog .readNow");
    await page.waitForFunction(()=>modal.open && !notices.some(n=>n.Kind===7));
    await page.click("#close");
    assert.equal(requests.filter(x=>x==="conversation").length,conversations);
    assert(await page.evaluate(()=>atlas.level==="building" && !selectedProject));
    assert(!requests.includes("automation"));
    await page.locator("[data-room-id]").filter({hasText:"Demo"}).click();
    await page.waitForFunction(()=>!atlas.busy && projectNames[selectedProject]==="Demo");
    await page.click("#boardButton");
    await page.click('dialog [data-board-kind="5"]');
    await page.locator("dialog .noticeItem").filter({hasText:"Web"}).click();
    await page.waitForSelector("#chatLog article");
    await page.waitForTimeout(5400);
    assert.match(await page.locator("#chatLog").innerText(),/answer q2/);
    assert(await page.evaluate(()=>projectNames[selectedProject]==="Demo"));
    add("q2","Web","로그인 테스트","task_complete");
    fs.appendFileSync(path.join(root,"sessions","q2.jsonl"),"\n"+JSON.stringify({
      type:"event_msg",payload:{type:"request_user_input",questions:[{question:"다음 단계로 갈까요?"}]}
    }));
    await page.waitForFunction(()=>!modal.open && notices.some(n=>n.Question==="다음 단계로 갈까요?"));
    await page.click("#boardButton");
    await page.locator("dialog .noticeItem").filter({hasText:"다음 단계로 갈까요?"}).click();
    await page.click("#backToBoard");
    await page.waitForSelector("dialog .noticeList");
    await page.click("#close");
    for (let i=0;i<6;i++) add("extra"+i,"Extra"+i,"자료 정리","exec_approval_request");
    for (let i=0;i<14;i++) add("long"+i,"Extra5","긴 목록 "+i,"exec_approval_request");
    await page.waitForFunction(()=>notices.some(n=>n.ID==="long13"));
    await page.click('#trail [data-level="building"]');
    await page.waitForFunction(()=>atlas.level==="building" && !atlas.busy);
    await label(0).click();
    await page.waitForFunction(()=>atlas.level==="floor" && !atlas.busy);
    await label(1).hover();
    await bubble.getByText("Extra5",{exact:true}).waitFor();
    assert.doesNotMatch(await bubble.innerText(),/Demo/);
    const body = bubble.locator(".bubbleBody");
    await body.hover();
    await page.mouse.wheel(0,300);
    await page.waitForFunction(()=>document.querySelector(".bubbleBody")?.scrollTop>0);
    assert.equal(await page.innerText("#zoom"),"100%");
    await page.keyboard.press("Escape");
    await label(0).hover();
    await bubble.getByText("Demo",{exact:true}).waitFor();
    assert.doesNotMatch(await bubble.innerText(),/Extra5/);
    assert.deepEqual(errors,[]);
    console.log("PASS board, filters, preview, scoped receipt, polling, floor and office hover, scroll");
  } finally {await browser?.close();host.kill()}
});
