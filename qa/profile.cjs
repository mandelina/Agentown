const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  cp = require("node:child_process"),
  os = require("node:os"),
  path = require("node:path");
const root = fs.mkdtempSync(path.join(os.tmpdir(), "bo-profile-"));
fs.mkdirSync(path.join(root, "sessions"));
for (const id of ["one", "two", "three"]) {
  const rows = [
    {type:"session_meta", payload:{id, cwd:"/Demo", title:id}},
    {type:"event_msg", payload:{type:"agent_message",message:"answer "+id}},
    {type:"event_msg", payload:{type:"task_complete"}},
  ];
  fs.writeFileSync(path.join(root,"sessions",id+".jsonl"),rows.map(r=>JSON.stringify(r)).join("\n"));
}
const host = cp.spawn(process.argv[2] || "./office-auto", [], {
  env: { ...process.env, CODEX_HOME: root, LOCALAPPDATA: root, XDG_CONFIG_HOME: root },
});
async function checkProfiles() {
  let browser;
  try {
    const url=await new Promise((resolve,reject)=>{
      const lines=require("node:readline").createInterface({input:host.stdout});
      const timer=setTimeout(()=>reject(new Error("QA server startup timed out")),12000);
      timer.unref();
      host.once("error",reject);
      host.once("exit",code=>reject(new Error("QA server exited before URL: "+code)));
      lines.once("line",line=>{clearTimeout(timer); resolve(line.trim())});
    });
    assert.match(url,/^http:\/\/127\.0\.0\.1:\d+\/[a-f0-9]+\/$/);
    browser = await chromium.launch({
      executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
      args: ["--enable-unsafe-swiftshader"],
    });
    const page = await browser.newPage(), errors=[];
    page.on("pageerror", e=>{errors.push(e.message);console.error(e.message)});
    page.setDefaultTimeout(12000);
    const requests=[];
    page.on("request", r=>requests.push(r.url().split("/").pop()));
    await page.setViewportSize({width:1400,height:920});
    await page.goto(url+"#lounge");
    await page.waitForFunction(()=>inLounge() && people.length===3 && !!world);
    const stage=await page.locator("#stage").boundingBox();
    await page.mouse.move(stage.x+stage.width/2,stage.y+stage.height/2);
    await page.mouse.wheel(0,-596);
    await page.mouse.move(0,0);
    await page.waitForTimeout(500);
    const clip={x:Math.round(stage.x+stage.width/2)-495,y:Math.round(stage.y+stage.height/2)-224,width:990,height:410};
    await page.evaluate(()=>{
      // Hold the simulated poses across directory polls and keep the silhouettes clear.
      atlas.busy=true;
      document.querySelector("#labels").style.visibility="hidden";
    });
    for (const [name,colors,big,yaw,phase=0.6] of [
      ["side",[0,1,2],true,[1.57,1.57,1.57],Math.PI/2],
      ["other-foot",[0,0,0],true,[1.57,-1.57,1.57],-Math.PI/2],
      ["sway",[0,0,0],true,[0,1.57,-1.57],0],
      ["front",[0,1,2],true,[0,0,0]],
      ["baby",[0,0,0],false,[-1.57,-0.8,0]],
      ["turn",[0,0,0],true,[0.85,1.9,3.14]],
      ["friends",[3,4,5],true,[-1.57,0.6,1.57]],
      ["play",[6,7,0],true,[0,0,0]]
    ]){
      await page.evaluate(({name,colors,big,yaw,phase})=>{
        people.forEach((s,i)=>{
          s.color=colors[i];s.big=big;
          const m=loungeState.friends.get(guestKey(s));
          Object.assign(m,{action:name==="play"?i:7,x:(i-1)*3.85,z:0,yaw:yaw[i]+0.15,step:phase,walkBlend:1});
        });
        world.sync();
      },{name,colors,big,yaw,phase});
      await page.waitForTimeout(700);
      const hits=await page.evaluate(({x,y})=>[190,490,790].map(dx=>
        world.hitPlace({clientX:x+dx,clientY:y+186})),clip);
      assert.deepEqual(hits,[0,1,2],name+" picking");
      await page.screenshot({path:"build/"+(process.argv[3]||"profile")+"-"+name+".png",clip});
      if (name==="side" || name==="other-foot") {
        // Both paws must extend below the belly on either half of a stride.
        const feet=await page.evaluate(({x,y})=>[-40,0,40].map(offset=>{
          for (let dy=360;dy>=290;dy-=2)
            if (world.hitPlace({clientX:x+495+offset,clientY:y+dy})===1) return dy;
          return 0;
        }),clip);
        assert(feet[1] && Math.min(feet[0],feet[2])>=feet[1]+6,name+" paw silhouette "+feet);
      }
    }
    assert.deepEqual(errors,[]);
    assert(!requests.includes("mark-read"));
    console.log("PASS picking, both side-view steps and screenshots for visual inspection");
  } finally {
    host.kill();
    await browser?.close();
    fs.rmSync(root,{recursive:true,force:true,maxRetries:3});
  }
}
checkProfiles().catch(error=>{console.error(error);process.exitCode=1});
