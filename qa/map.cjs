const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  cp = require("node:child_process"),
  os = require("node:os"),
  path = require("node:path");
const root = fs.mkdtempSync(path.join(os.tmpdir(), "bo-map-"));
fs.mkdirSync(path.join(root, "sessions"));
for (let n = 0; n < 8; n++) {
  for (const title of ["latest preview", "테스트", "코드 리뷰"]) {
    const id = "session" + n + "-" + title.length + "-" + title.charCodeAt(0);
    const rows = [
      {type:"session_meta", payload:{id, cwd:"/Project" + n, title}},
      {type:"event_msg", payload:{type:"user_message", message:"test"}},
    ];
    if (n === 2) rows.push({type:"event_msg", payload:{type:"task_complete"}});
    fs.writeFileSync(path.join(root, "sessions", id + ".jsonl"), rows.map(r => JSON.stringify(r)).join("\n"));
  }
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
    const page = await browser.newPage(), errors = [];
    page.on("pageerror", e => {errors.push(e.message);console.error(e.message)});
    page.setDefaultTimeout(8000);
    let stops = 0, loads = 0;
    page.on("request", req => {
      if (req.resourceType() === "document") loads++;
      if (req.url().endsWith("/automation") && req.method() === "POST" && req.postDataJSON().Mode === "off") stops++;
    });
    await page.goto(data.toString().trim());
    async function at(level) {
      await page.waitForFunction(l => atlas.level === l && !atlas.busy && discovered, level);
      await page.waitForTimeout(160);
      if (process.env.MAP_SHOTS) await page.screenshot({path:"build/map-"+level+".png"});
    }
    const label = i => page.locator('#labels [data-place="' + i + '"]');
    await at("building");
    const initial = await label(2).boundingBox();
    await page.mouse.move(400,400);
    await page.mouse.down({button:"right"});
    await page.mouse.move(407,400);
    await page.mouse.up({button:"right"});
    await page.waitForTimeout(120);
    assert.ok(Math.abs((await label(2).boundingBox()).y - initial.y) < 3);
    await page.click("#zoom");
    await page.mouse.move(460,400);
    await page.mouse.wheel(0, -320);
    await page.waitForFunction(() => parseInt(document.querySelector("#zoom").textContent) > 125);
    await page.mouse.wheel(0, 320);
    await page.waitForFunction(() => document.querySelector("#zoom").textContent === "100%");
    // Hit actual meshes beside or below their labels.
    async function hit(i, dx, dy) {
      const rect = await label(i).boundingBox();
      const x = rect.x + rect.width / 2 + dx, y = rect.y + rect.height + dy;
      assert.equal(await page.evaluate(([x,y]) => document.elementFromPoint(x,y).id, [x,y]), "scene");
      await page.mouse.click(x, y);
    }
    await hit(1, 110, -22);
    await at("floor");
    await hit(0, 0, 55);
    await at("office");
    await hit(2, 0, 54);
    await at("room");
    assert.deepEqual(await page.evaluate(() => visible.map(s=>[s.Project,s.Title])), [["Project2","테스트"]]);
    await page.selectOption("#roomFilter","7");
    await page.click(".sessionDetail");
    await page.click("#markRead");
    await page.waitForFunction(() => filter === -1 && atlas.floor === 2 && !visible[0].Unread);
    assert.equal(await page.evaluate(() => sessions.filter(s => s.Unread).length), 2);
    await page.click('#trail [data-level="office"]');
    await at("office");
    await label(4).click();
    await at("room");
    assert.equal(await page.evaluate(() => visible[0].Project), "Project4");
    assert.equal(stops,1);
    await page.click('#trail [data-level="building"]');
    await at("building");
    await label(2).click();
    await at("floor");
    await label(1).click();
    await at("office");
    await label(1).click();
    await at("room");
    assert.deepEqual(await page.evaluate(() => visible.map(s=>[s.Project,s.Title])), [["Project7","코드 리뷰"]]);
    await page.click("#reset");
    await at("room");
    assert.equal(await page.locator(".sessionRow").count(),3);
    assert.equal(loads,1);
    assert.deepEqual(errors, []);
    console.log("PASS: wheel, floors, offices, rooms, project switch, automation stop, back, no reload");
  } finally {
    await browser?.close();
    host.kill();
  }
});
