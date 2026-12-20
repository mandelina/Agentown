// Exercise the personal build with several sessions in a single office.
const {chromium}=require("playwright");
const fs=require("node:fs"), path=require("node:path"), assert=require("node:assert/strict");
const root=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"agentown-life-"));
fs.mkdirSync(path.join(root,"sessions"));
const count=Number(process.argv[3] || 4);
for(let i=0;i<count;i++) {
  const id="demo-"+i;
  fs.writeFileSync(path.join(root,"sessions",id+".jsonl"),[
    {type:"session_meta",payload:{id,cwd:"/Playground",title:["정원 가꾸기","산책로 만들기","편지 디자인","그림책 정리","나무 심기","꽃 모으기"][i]}},
    {type:"event_msg",payload:{type:"user_message",message:"새 작업"}}
  ].map(r=>JSON.stringify(r)).join("\n"));
}
const host=require("node:child_process").spawn(process.argv[2] || "./build/personal-qa",[],{
  env:{...process.env,CODEX_HOME:root,LOCALAPPDATA:root,XDG_CONFIG_HOME:root}
});
host.stdout.once("data",async data=>{
  let browser;
  try {
    browser=await chromium.launch({executablePath:process.env.CHROMIUM || "/usr/bin/chromium",
      args:["--enable-unsafe-swiftshader"]});
    const page=await browser.newPage({viewport:{width:1480,height:940}});
    const errors=[];
    page.on("pageerror",e=>{errors.push(e.message);console.error(e.message)});
    page.setDefaultTimeout(15000);
    await page.goto(data.toString().trim());
    await page.waitForFunction(()=>world && personalMode && discovered && !atlas.busy);
    await page.evaluate(()=>enterProject(roomSlots[0],1));
    await page.waitForFunction(n=>!atlas.busy && people.length===n,count);
    const positions=()=>page.locator("#labels button").evaluateAll(list=>list.map(e=>[e.style.left,e.style.top]));
    const ids=()=>page.evaluate(()=>people.map(s=>[s.ID,s.Status,s.Workspace,s.Unread]));
    const start=await positions(), roster=await ids();
    await page.evaluate(()=>selectCharacter(people[0]));
    await page.waitForFunction(initial=>Array.from(document.querySelectorAll("#labels button")).some((e,i)=>
      i>0 && Math.abs(parseFloat(initial[i][0])-parseFloat(e.style.left))>2),start);
    assert.deepEqual((await positions())[0],start[0]);
    assert.equal(await page.locator(".sessionRow.paused").count(),1);
    await page.evaluate(()=>selectCharacter(null));
    await page.waitForTimeout(3700);
    await page.screenshot({path:"build/office-"+count+".png"});
    await page.emulateMedia({reducedMotion:"reduce"});
    await page.waitForTimeout(250);
    const still=await positions();
    await page.waitForTimeout(700);
    assert.deepEqual(await positions(),still);
    await page.click("#return");
    await page.waitForTimeout(300);
    await page.emulateMedia({reducedMotion:"no-preference"});
    await page.waitForFunction(initial=>Array.from(document.querySelectorAll("#labels button")).every((e,i)=>
      Math.abs(parseFloat(initial[i][0])-parseFloat(e.style.left))<0.5),start);
    assert.deepEqual(await ids(),roster);
    assert.deepEqual(errors,[]);
    console.log("PASS independent movement, selected session, reduced motion, return to desks, unchanged sessions", count);
  } finally {await browser?.close();host.kill()}
});
