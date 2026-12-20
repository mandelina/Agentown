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
event("agent_message", "첫 답변");
event("task_complete");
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
      calls.push(route.request().postDataJSON().ID);
      return route.fulfill({status:204});
    });
    page.on("request", req => {
      if (/\/(conversation|mark-read)$/.test(req.url())) calls.push("read");
    });
    await page.goto(data.toString().trim());
    const room = page.locator('[data-filter="7"]');
    await page.waitForFunction(() => !!world && !!people[0]?.Unread);
    await page.click(".item");
    await page.waitForTimeout(700);
    await page.selectOption("#roomFilter","7");
    await page.click("#labels button");
    await page.waitForTimeout(700);
    const rect = await page.locator("#labels button").boundingBox();
    await page.mouse.click(rect.x+rect.width/2,rect.y+rect.height+40);
    await page.waitForTimeout(700);
    assert.deepEqual(calls,[id,id]);
    assert.equal(await page.locator(".sessionRow.paused .readNow").count(),1);
    assert.equal(await page.locator("dialog[open]").count(),0);
    assert(await page.evaluate(()=>!!people[0].Unread));
    await page.click(".sessionDetail");
    await page.locator("#chatLog").getByText("첫 답변").waitFor();
    await page.click("#close");
    await page.click(".sessionDetail");
    event("task_started");
    event("agent_message", "새 답변");
    event("turn_complete");
    await page.click("#markRead");
    await page.getByText(/세션이 바뀌었어요/).waitFor();
    await page.click("#close");
    await page.reload();
    await page.locator("#labels button").waitFor();
    await page.selectOption("#roomFilter","7");
    assert.equal(await page.innerText(".sessionRow .answerPreview"),"새 답변");
    await page.screenshot({path:"build/quick-read.png"});
    const before = calls.length;
    await page.click(".sessionRow .readNow");
    await page.waitForFunction(() => filter === -1 && people.length && !people[0].Unread);
    assert.equal(await page.locator("dialog[open], .sessionRow .readNow").count(),0);
    assert.equal(await page.locator(".answerPreview").count(),0);
    assert.equal(calls.length,before+1);
    event("thread_name_updated");
    await page.reload();
    await page.locator("#labels button").waitFor();
    assert.equal(await room.locator("b").innerText(), "0");
    event("task_complete");
    await page.waitForFunction(() => !!people[0]?.Unread);
    event("user_message", "다음 작업");
    await page.waitForFunction(() => people[0]?.Status === 0 && !people[0].Unread);
    assert.deepEqual(errors, []);
    console.log("PASS: 3D reading room, stale receipt, return, reload, repeat, resume");
  } finally {
    await browser?.close();
    host.kill();
  }
});
