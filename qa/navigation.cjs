const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  cp = require("node:child_process"),
  os = require("node:os"),
  path = require("node:path");
const root = fs.mkdtempSync(path.join(os.tmpdir(), "bo-nav-")),
  dir = path.join(root, "sessions");
fs.mkdirSync(dir);
const id = "019521ab-117c-7db5-8511-8c2fae12db53";
fs.writeFileSync(
  path.join(dir, id + ".jsonl"),
  JSON.stringify({ type: "session_meta", payload: { id, cwd: "/project" } }) +
    "\n" +
    JSON.stringify({
      type: "event_msg",
      payload: { type: "user_message", message: "원문" },
    }),
);
const idx = path.join(root, "session_index.jsonl");
fs.writeFileSync(idx, JSON.stringify({ id, thread_name: "검색 UI 수정" }));
const host = cp.spawn(process.argv[2] || "./office-auto", [], {
  env: { ...process.env, CODEX_HOME: root, LOCALAPPDATA: root, XDG_CONFIG_HOME: root },
});
host.stdout.once("data", async (data) => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const page = await b.newPage({ viewport: { width: 1280, height: 840 } }),
      calls = [],
      errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (r) => {
      if (r.url().endsWith("/conversation")) calls.push("read");
    });
    await page.route("**/open-thread", (r) => {
      calls.push(r.request().postDataJSON().ID);
      return r.fulfill({ status: 204 });
    });
    await page.goto(data.toString().trim());
    await page.waitForFunction(
      () =>
        !!world &&
        document.querySelector("#labels button")?.style.top.endsWith("%"),
    );
    const label = page.locator("#labels button");
    assert.match(await label.innerText(), /검색 UI 수정/);
    assert.doesNotMatch(await page.innerText("body"), /019521/);
    await label.click();
    await page.waitForTimeout(700);
    await page.click(".item");
    await page.waitForTimeout(700);
    const rect = await label.boundingBox();
    const x = rect.x + rect.width / 2,
      y = rect.y + rect.height + 40;
    await page.mouse.click(x, y);
    await page.waitForTimeout(700);
    assert.deepEqual(calls, [id, id]);
    assert.equal(await page.locator(".sessionRow.paused").count(), 1);
    assert.equal(await page.locator("#labels .paused").count(), 1);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 100, y + 120, { steps: 3 });
    await page.mouse.up();
    await page.waitForTimeout(700);
    assert.equal(calls.length, 2);
    assert.equal(await page.locator(".sessionRow.paused").count(), 0);
    assert.equal(await page.locator("dialog[open]").count(), 0);
    await page.click(".sessionDetail");
    await page.waitForSelector("#chatLog article");
    assert.deepEqual(calls, [id, id, "read"]);
    await page.click("#close");
    fs.appendFileSync(
      idx,
      "\n" + JSON.stringify({ id, thread_name: "제목 변경" }),
    );
    await page.locator(".item").filter({ hasText: "제목 변경" }).waitFor();
    assert.deepEqual(errors, []);
    console.log(
      "PASS: title, 3D character, label, list, drag, details, rename",
    );
  } finally {
    await b.close();
    host.kill();
  }
});
