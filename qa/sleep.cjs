const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  cp = require("node:child_process"),
  os = require("node:os"),
  path = require("node:path");
const root = fs.mkdtempSync(path.join(os.tmpdir(), "bo-sleep-"));
fs.mkdirSync(path.join(root, "sessions"));
function add(id, project, title, type) {
  const rows = [
    {type:"session_meta", payload:{id, cwd:"/"+project, title}},
    {type:"event_msg", payload:{type:"agent_message",message:"answer"}},
    {type:"event_msg", payload:{type}},
  ];
  fs.writeFileSync(path.join(root,"sessions",id+".jsonl"),rows.map(r=>JSON.stringify(r)).join("\n"));
}
add("a","Apricot","테스트 활동","user_message");
add("b","Berry","바나나","user_message");
const file=path.join(root,"sessions","a.jsonl");
const original=fs.readFileSync(file,"utf8");
function sleepRoom(yes){
  const time=new Date(Date.now()-(yes ? 8*86400000 : 0));
  fs.utimesSync(file,time,time);
}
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
    const url=data.toString().trim();
    const personal = process.argv[3]==="--personal";
    const fixture = !personal && process.argv[3];
    if (fixture) await page.context().route("**/appearance.js", route =>
      route.fulfill({path:fixture,contentType:"text/javascript"}));
    await page.goto(url);
    const ready=()=>page.waitForFunction(()=>!atlas.busy&&discovered&&!failed);
    const refresh=()=>page.evaluate(()=>discover(atlas.revision));
    await ready();
    const [a,b]=await page.evaluate(()=>roomSlots);
    await page.locator('[data-room-id="'+a+'"]').click();
    await page.waitForFunction(()=>!atlas.busy&&sessions.length===1);
    await page.click("#home");
    await page.waitForFunction(()=>!atlas.busy && atlas.level==="building");
    await page.click('[data-floor="1"]');
    await page.waitForFunction(()=>!atlas.busy && atlas.level==="floor");
    await page.click('#labels [data-place="0"]');
    await page.waitForFunction(()=>!atlas.busy && atlas.level==="office");
    await page.click('#labels [data-place="0"]');
    await page.waitForFunction(()=>!atlas.busy && atlas.level==="room");
    assert.equal(await page.locator("#retireRoom").count(),0);
    assert(await page.evaluate(()=>quietRoom()&&!resting()));
    sleepRoom(true);
    await page.waitForSelector("#retireRoom");
    assert.equal(await page.evaluate(()=>sessions.length),0);
    assert.equal(await page.locator(".sleepCard h2").innerText(),"Apricot");
    assert.match(await page.locator(".sleepCard").innerText(), personal || fixture ? /파자마파티즈/ : /고양이/);
    assert.match(await page.locator("#hint").innerText(), personal || fixture ? /파자마파티즈/ : /자고 있어요/);
    await page.waitForTimeout(600);
    await page.screenshot({path:"build/sleep.png"});
    const shot=await page.locator("#scene").screenshot();
    await page.waitForTimeout(900);
    assert(!shot.equals(await page.locator("#scene").screenshot()),"cleaners should move");
    await page.emulateMedia({reducedMotion:"reduce"});
    await page.waitForTimeout(300);
    const still=await page.locator("#scene").screenshot();
    await page.waitForTimeout(500);
    assert(still.equals(await page.locator("#scene").screenshot()),"reduced motion should pause cleaning");
    await page.emulateMedia({reducedMotion:"no-preference"});
    await page.click("#retireRoom");
    await page.click("#keepRoom");
    const flat=await browser.newPage();
    flat.on("pageerror",e=>errors.push(e.message));
    await flat.addInitScript(()=>{
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(kind,...args){
        return kind.includes("webgl")?null:get.call(this,kind,...args);
      };
    });
    if (fixture) await flat.route("**/appearance.js", route =>
      route.fulfill({path:fixture,contentType:"text/javascript"}));
    await flat.goto(url+"#"+a);
    await flat.waitForSelector("#retireRoom");
    assert.match(await flat.locator(".sleepCard").innerText(), personal || fixture ? /파자마파티즈/ : /고양이/);
    await flat.screenshot({path:"build/sleep-flat.png"});
    await flat.selectOption("#project",b);
    await flat.waitForFunction(()=>!world && !atlas.busy && sessions[0]?.ID==="b");
    await flat.close();
    await page.reload();
    await page.waitForSelector("#retireRoom");
    await page.click('#trail [data-level="office"]');
    await page.waitForFunction(()=>atlas.level==="office"&&!atlas.busy);
    await page.waitForSelector("#labels .sleeping");
    await page.screenshot({path:"build/sleep-map.png"});
    await page.click("#labels .sleeping");
    await page.waitForFunction(()=>resting()&&!atlas.busy&&atlas.level==="room");
    await page.click("#retireRoom");
    sleepRoom(false);
    await page.click("#retireConfirm");
    await page.waitForFunction(()=>!resting()&&sessions.length===1&&roomSlots[0]===selectedProject);
    assert.equal(await page.locator("#retireRoom").count(),0);
    assert.deepEqual(await page.evaluate(()=>roomSlots),[a,b]);
    add("letter","Berry","알림 확인","task_complete");
    await refresh();
    await page.click('[data-floor="4"]');
    await page.waitForFunction(()=>inLounge()&&!atlas.busy);
    await page.click(".guestLetter");
    await page.waitForSelector("#chatLog article");
    sleepRoom(true);
    await refresh();
    assert.equal(await page.locator("dialog[open] #chatLog article").count(),1);
    await page.click("#close");
    await page.click('#trail [data-level="building"]');
    await page.waitForFunction(()=>!atlas.busy&&atlas.level==="building");
    await page.click(".projectShortcuts .sleeping");
    await page.waitForFunction(()=>!atlas.busy&&atlas.level==="room"&&resting());
    await page.click("#retireRoom");
    await page.click("#retireConfirm");
    await page.waitForFunction(()=>atlas.level==="building"&&!atlas.busy&&!roomSlots[0]);
    assert.equal(fs.readFileSync(file,"utf8"),original);
    assert.equal(await page.locator(".projectShortcuts .sleeping").count(),0);
    add("new","Clover","새 입주","task_started");
    await refresh();
    assert.deepEqual(await page.evaluate(()=>roomSlots.map(roomTitle)),["Clover","Berry"]);
    sleepRoom(false);
    await refresh();
    assert.deepEqual(await page.evaluate(()=>roomSlots.map(roomTitle)),["Clover","Berry","Apricot"]);
    assert.deepEqual(errors,[]);
    console.log("PASS empty floor protection, sleep after 7d, animated room, cancel, reload, office, wake race, removal, file intact, reuse");
  } finally {await browser?.close();host.kill()}
});
