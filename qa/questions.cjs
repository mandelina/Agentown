const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  cp = require("node:child_process"),
  os = require("node:os"),
  path = require("node:path");
const root = fs.mkdtempSync(path.join(os.tmpdir(), "bo-questions-"));
fs.mkdirSync(path.join(root, "sessions"));
function append(id, type, payload) {
  fs.appendFileSync(path.join(root, "sessions", id + ".jsonl"),
    JSON.stringify({ type, payload }) + "\n");
}
const question = "019521ab-117c-7db5-8511-8c2fae12db53";
for (const [id, title] of [[question, "화면 색상 선택"], ["letter", "검색 화면"], ["approval", "실행 권한"]])
  append(id, "session_meta", { id, cwd: "/project", title });
append("letter", "event_msg", { type: "task_complete" });
append("approval", "event_msg", { type: "exec_approval_request" });
append(question, "response_item", { type: "function_call", name: "request_user_input", call_id: "ask" });
append(question, "event_msg", { type: "request_user_input" });
append(question, "response_item", { type: "function_call_output", call_id: "other" });
const host = cp.spawn(process.argv[2] || "./office-auto", [], {
  env: { ...process.env, CODEX_HOME: root, LOCALAPPDATA: root, XDG_CONFIG_HOME: root },
});
host.stdout.once("data", async (data) => {
  let browser;
  try {
    browser = await chromium.launch({
      executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
      args: [process.env.BO_2D ? "--disable-webgl" : "--enable-unsafe-swiftshader"],
    });
    const page = await browser.newPage(), errors = [], opened = [];
    page.setDefaultTimeout(12000);
    page.on("pageerror", e => errors.push(e.message));
    await page.route("**/open-thread", r => {
      opened.push(r.request().postDataJSON().ID);
      return r.fulfill({ status: 204 });
    });
    await page.goto(data.toString().trim());
    await page.waitForFunction(() => people.length === 3);
    assert.equal(await page.evaluate(() => !!world), !process.env.BO_2D);
    const tab = id => page.locator('#overview [data-filter="' + id + '"]');
    for (const id of [4, 5, 7]) assert.equal(await tab(id).locator("b").innerText(), "1");
    await page.selectOption("#roomFilter","5");
    assert.deepEqual(await page.evaluate(() => people.map(s => s.ID)), [question]);
    const openedResponse = page.waitForResponse("**/open-thread");
    // Hit the speech bubble beside the first character, not its name label.
    if (process.env.BO_2D) {
      const rect = await page.locator("#scene").boundingBox();
      await page.mouse.click(rect.x + rect.width * 171 / 480, rect.y + rect.height * 136 / 336);
    } else {
      await page.waitForFunction(() => parseFloat(document.querySelector("#labels button").style.left) > 40);
      const rect = await page.locator("#labels button").boundingBox();
      await page.mouse.click(rect.x + rect.width / 2 + 48, rect.y + rect.height + 46);
    }
    await openedResponse;
    assert.deepEqual(opened, [question]);
    await page.selectOption("#roomFilter","7");
    assert.deepEqual(await page.evaluate(() => people.map(s => s.ID)), ["letter"]);
    await page.selectOption("#roomFilter","4");
    assert.deepEqual(await page.evaluate(() => people.map(s => s.ID)), ["approval"]);
    append(question, "response_item", { type: "function_call_output", call_id: "ask" });
    await page.waitForFunction(() => sessions.some(s => s.Status === 0));
    assert.equal(await tab(5).locator("b").innerText(), "0");
    append(question, "event_msg", { type: "turn_complete" });
    await page.waitForFunction(() => sessions.filter(s => s.Unread).length === 2);
    await page.selectOption("#roomFilter","5");
    await page.getByText(/궁금증이 다 풀렸어요/).waitFor();
    await page.route("**/sessions", r => r.fulfill({ status: 503 }));
    await page.getByText(/로컬 연결이 끊겼어요/).waitFor();
    await page.selectOption("#roomFilter","7");
    await page.getByText(/로컬 연결이 끊겼어요/).waitFor();
    assert.deepEqual(errors, []);
    console.log("PASS: question, approval, unread, Codex link, matched output and completion");
  } finally {
    await browser?.close();
    host.kill();
  }
});
