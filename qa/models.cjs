const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = fs.mkdtempSync(path.join(require("node:os").tmpdir(),"agentown-models-"));
fs.mkdirSync(path.join(root,"sessions"));
fs.writeFileSync(path.join(root,"sessions/demo.jsonl"),[
  {type:"session_meta",payload:{cwd:"/project",id:"demo",title:"새 작업"}},
  {type:"event_msg",payload:{type:"user_message",message:"새 작업"}}
].map(row=>JSON.stringify(row)).join("\n"));
const host = require("node:child_process").spawn(process.argv[2] || "./build/qa.exe",[],{
  env:{...process.env,CODEX_HOME:root,LOCALAPPDATA:root,XDG_CONFIG_HOME:root}
});
host.stdout.once("data",async data=>{
  let browser;
  try {
    browser = await chromium.launch({executablePath:process.env.CHROMIUM || "/usr/bin/chromium",
      args:["--enable-unsafe-swiftshader"]});
    const page=await browser.newPage({viewport:{width:1360,height:880},reducedMotion:"reduce"});
    const errors=[];
    page.on("pageerror",e=>{errors.push(e.message);console.error(e.message)});
    page.setDefaultTimeout(8000);
    // Optional rendering fixture supplied from outside the repository.
    const personal=process.argv[3]==="--personal";
    const fixture=process.argv[3] && !personal && process.argv[3]!=="--locked";
    if (fixture) await page.route("**/appearance.js",route=>route.fulfill({path:process.argv[3],contentType:"text/javascript"}));
    await page.goto(data.toString().trim());
    await page.waitForFunction(()=>world && discovered && !atlas.busy);
    if (personal) {
      for (const expected of [true, false]) {
        assert.equal(await page.evaluate(()=>personalMode),expected);
        await page.click("#extras summary");
        assert.equal(await page.isVisible("#models"),expected);
        await page.click("#themePicker");
        await page.click("#switchTheme");
        await page.waitForFunction(value=>personalMode===value && world && discovered && !atlas.busy,!expected);
      }
    }
    await page.click("#extras summary");
    if (!fixture && !personal) {
      assert.equal(await page.isVisible("#models"),false);
      await page.click("#themePicker");
      await page.getByText("기본 · 번호 마커").waitFor();
      const locked=process.argv[3]==="--locked";
      assert.equal(await page.isVisible("#themePassword"),locked);
      if (locked) {
        await page.click("#applyTheme");
        await page.locator('#themeOptions [role=status]').getByText(/12자/).waitFor();
      }
      await page.click("#close");
    } else {
      await page.click("#models");
      for (const name of ["models","babies"]) {
        if (name==="babies") await page.getByRole("button",{name:"아기",exact:true}).click();
        const cards=page.locator(".models canvas");
        assert.equal(await cards.count(),8);
        assert.equal(new Set(await cards.evaluateAll(cs=>cs.map(c=>c.toDataURL()))).size,8);
        await page.locator("dialog").screenshot({path:"build/"+name+".png"});
      }
      await page.setViewportSize({width:390,height:800});
      assert(await page.locator("dialog").evaluate(d=>d.scrollWidth<=d.clientWidth));
      await page.click("#close");
      await page.setViewportSize({width:1360,height:880});
    }
    const level=name=>page.waitForFunction(name=>!atlas.busy && atlas.level===name,name);
    async function building(button) {
      await page.click(button);
      await level("building");
      assert.equal(await page.locator('#labels [data-place]').count(),4);
      assert.equal(new URL(page.url()).hash,"#building");
    }
    await building("#home");
    await page.click('[data-floor="3"]');
    await level("floor");
    await page.click('#labels [data-place="0"]');
    await level("office");
    await page.click('#labels [data-place="0"]');
    await level("room");
    assert(await page.evaluate(()=>quietRoom() && atlas.floor===3 && cleaningRoom()===personalMode));
    await page.waitForTimeout(350);
    if (fixture || personal) await page.screenshot({path:"build/review-cleaning.png"});
    assert.equal(await page.locator("#labels button,.sessionRow").count(),0);
    await page.evaluate(()=>enterProject(roomSlots[0],2));
    await page.waitForFunction(()=>quietRoom() && !cleaningRoom());
    await page.evaluate(()=>enterProject(roomSlots[0],1));
    await page.waitForFunction(()=>!quietRoom() && people.length===1);
    await building("#logo");
    await page.click(".projectShortcuts button");
    await level("room");
    assert(await page.evaluate(()=>list && selectedProject===roomSlots[0]));
    await page.click('#locationInfo a[href="#lounge"]');
    await level("lounge");
    await building("#brand");
    await page.click('[data-floor="4"]');
    await level("lounge");
    await building("#home");
    assert.deepEqual(errors,[]);
    console.log("PASS theme, both building controls, all map levels and direct links", personal ? "with personal startup and switching" : fixture ? "with local gallery" : "");
  } finally {
    await browser?.close();
    host.kill();
  }
});
