// Windows test host with the launch-only overlay, plus the compiled testdata CLI.
const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  cp = require("node:child_process"),
  os = require("node:os"),
  path = require("node:path");
const root = fs.mkdtempSync(path.join(os.tmpdir(), "bo-orca-"));
fs.mkdirSync(path.join(root,"sessions"));
const bin=path.join(root,"Programs","orca","resources","bin");
fs.mkdirSync(bin,{recursive:true});
fs.copyFileSync(process.argv[3],path.join(bin,"orca.exe"));
const lines=[
  {type:"session_meta",payload:{id:"existing",cwd:root,title:"Existing",creator_account_id:"PRIVATE_ACCOUNT",originator:"orca_desktop"}},
  {type:"event_msg",payload:{type:"user_message",message:"hello"}},
];
fs.writeFileSync(path.join(root,"sessions","one.jsonl"),lines.map(l=>JSON.stringify(l)).join("\n"));
const host=cp.spawn(process.argv[2],[],{env:{...process.env,CODEX_HOME:root,LOCALAPPDATA:root}});
host.stdout.once("data",async data=>{
 let browser;
 try {
  browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:["--enable-unsafe-swiftshader"]});
  const page=await browser.newPage(),errors=[],calls=[];
  page.setDefaultTimeout(16000);
  page.on("pageerror",e=>errors.push(e.message));
  page.on("request",req=>{if(/\/(conversation|messages|open-thread)$/.test(req.url())) calls.push(req.url())});
  page.on("response",async r=>{
   if(/\/(directory|sessions)$/.test(r.url())){
    const text=await r.text().catch(()=>"");
    if(text.includes("PRIVATE_"))errors.push("private data");
   }
  });
  await page.goto(data.toString().trim());
  await page.waitForFunction(()=>sessions.length===1);
  await page.click("#source");
  await page.click("#toggleOrca");
  await page.waitForFunction(()=>orcaInfo.Online && sessions.length===2);
  assert.deepEqual(await page.evaluate(()=>[orcaInfo.Linked,orcaInfo.Added,orcaInfo.Unresolved]),[1,1,1]);
  await page.click("#source");
  await page.locator("#orcaRooms button").waitFor();
  if(process.env.ORCA_SHOTS)await page.screenshot({path:"build/orca-demo.png"});
  await page.click("#close");
  await page.click('[data-global="5"]');
  await page.waitForFunction(()=>!atlas.busy && filter===5);
  await page.click(".item");
  assert.match(await page.innerText("dialog"),/Orca 읽기 전용/);
  await page.click("#close");
  assert.deepEqual(calls,[]);
  await page.click("#extras summary");
  await page.click("#chat");
  assert.match(await page.innerText("dialog"),/두 개 이상의 세션/);
  assert.equal(await page.locator("#from option").count(),0);
  await page.click("#close");
  await page.click("#source");
  const second=await browser.newPage();
  await second.goto(data.toString().trim());
  await second.waitForFunction(()=>orcaInfo.Enabled);
  await second.click("#boardButton");
  await second.click("dialog .noticeItem");
  await second.waitForSelector("#backToBoard");
  assert.equal(await second.locator("#chatLog").count(),0);
  const third=await browser.newPage();
  await third.goto(data.toString().trim());
  await third.waitForFunction(()=>orcaInfo.Enabled);
  await third.click("#source");
  await third.click("#toggleOrca");
  await second.waitForFunction(()=>!orcaInfo.Enabled && !modal.open);
  await page.waitForFunction(()=>!orcaInfo.Enabled && sessions.length===1);
  assert.equal(await page.locator("#toggleOrca").innerText(),"읽기 전용 연결");
  assert.equal(await page.locator("#toggleOrca").getAttribute("data-action"),"on");
  assert.deepEqual(errors,[]);
  console.log("PASS: read-only opt-in, Codex de-dup, Gemini, source badge, inbox, privacy, disconnect");
 } finally {await browser?.close();host.kill()}
});
