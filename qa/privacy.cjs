// Run after building the local host. Only synthetic sessions are used.
const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  cp = require("node:child_process"),
  os = require("node:os"),
  path = require("node:path");
const root = fs.mkdtempSync(path.join(os.tmpdir(), "bo-test-")),
  dir = path.join(root, "sessions");
fs.mkdirSync(dir);
const ids = ["019521ab-117c-7db5-8511-8c2fae12db53", "second", "third"];
for (const id of ids) {
  const data = [
    { type: "session_meta", payload: { id, cwd: "/project" } },
    {
      type: "event_msg",
      payload: {
        type: "user_message",
        message: "OPENAI_API_KEY=EXAMPLE_SECRET",
      },
    },
    {
      type: "event_msg",
      payload: {
        type: "agent_message",
        message: "<img src='https://example.invalid'>",
      },
    },
    {
      type: "event_msg",
      payload: { type: "exec_command_end", message: "not visible" },
    },
  ];
  fs.writeFileSync(
    path.join(dir, id + ".jsonl"),
    data.map((x) => JSON.stringify(x)).join("\n"),
  );
}
const host = cp.spawn(process.argv[2] || "./office-auto", [], {
  env: { ...process.env, CODEX_HOME: root, LOCALAPPDATA: root, XDG_CONFIG_HOME: root },
});
host.stdout.once("data", async (data) => {
  const base = data.toString().trim();
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
    args: ["--disable-webgl"],
  });
  try {
    const page = await browser.newPage(),
      errors = [];
    page.setDefaultTimeout(8000);
    page.on("pageerror", (e) => errors.push(e.message));
    const chats = [];
    page.on("request", (req) => {
      if (!req.url().startsWith(base)) errors.push("unexpected network");
      if (req.url().endsWith("/conversation"))
        chats.push(req.postDataJSON().ID);
    });
    await page.goto(base);
    await page.waitForSelector(".item");
    assert.equal(chats.length, 0);
    const index = await page.evaluate(
      (id) => visible.findIndex((s) => s.ID === id),
      ids[0],
    );
    await page.locator(".sessionDetail").nth(index).click();
    await page.waitForSelector("#chatLog article");
    assert.deepEqual(chats, [ids[0]]);
    assert.equal(await page.locator("#chatLog img").count(), 0);
    assert.doesNotMatch(
      await page.innerText("#chatLog"),
      /EXAMPLE_SECRET|not visible/,
    );
    assert.match(await page.innerText("#chatLog"), /가림/);
    assert(await page.isVisible("#openChat"));
    const hide = () =>
      page.evaluate(() => {
        Object.defineProperty(document, "hidden", {
          value: true,
          configurable: true,
        });
        document.dispatchEvent(new Event("visibilitychange"));
        delete document.hidden;
      });
    await hide();
    assert.equal(await page.locator("#chatLog article").count(), 0);
    await page.click("#reloadChat");
    await page.waitForSelector("#chatLog article");
    await page.keyboard.press("Escape");
    await page.waitForSelector("#chatLog", { state: "detached" });
    const other = (index + 1) % 3;
    await page.locator(".sessionDetail").nth(other).click();
    await page.waitForSelector("#chatLog article");
    assert(await page.isHidden("#openChat"));
    await page.click("#close");
    await page.click("#extras summary");
    await page.click("#chat");
    await page.waitForSelector("#thread p");
    await page.fill("#body", "첫 대화");
    await page.click("#send");
    await page.getByText("첫 대화").waitFor();
    const to = await page.locator("#to option").nth(2).getAttribute("value");
    const pair = page.waitForResponse(
      (r) =>
        r.url().endsWith("/messages") &&
        r.request().headers()["x-baby-to"] === to,
    );
    await page.selectOption("#to", to);
    assert.deepEqual(await (await pair).json(), []);
    await page.fill("#body", "임시 내용");
    await hide();
    assert.equal(await page.inputValue("#body"), "");
    await page.click("#resumeDraft");
    assert.equal(await page.inputValue("#body"), "임시 내용");
    await page.fill("#body", "");
    await hide();
    await page.waitForSelector("#thread", { state: "detached" });
    await page.locator(".sessionDetail").nth(index).click();
    await page.waitForSelector("#chatLog article");
    fs.unlinkSync(path.join(dir, ids[0] + ".jsonl"));
    await page.waitForSelector("#chatLog", { state: "detached" });
    assert.deepEqual(errors, []);
    console.log(
      "PASS: on-demand chat, masking, text-only rendering, deep link, background, pair selection, missing session",
    );
  } finally {
    await browser.close();
    host.kill();
  }
});
