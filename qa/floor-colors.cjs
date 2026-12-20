// Exercise personal character assignment using temporary sessions and preferences.
const { chromium } = require("playwright");
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const root = fs.mkdtempSync(path.join(require("node:os").tmpdir(), "agentown-floors-"));
fs.mkdirSync(path.join(root, "sessions"));
const tasks = [
  ["정원 만들기", "우편함 꾸미기", "사진첩 만들기", "나무 심기"],
  ["꽃 색상 테스트", "버튼 테스트", "정원 테스트", "산책로 테스트"],
  ["그림책 리뷰", "정원 리뷰", "편지 검토", "지도 검토"],
];
function add(id, cwd, title) {
  fs.writeFileSync(path.join(root,"sessions",id+".jsonl"),[
    {type:"session_meta",payload:{id,cwd,title}},
    {type:"event_msg",payload:{type:"user_message",message:"새 작업"}}
  ].map(row=>JSON.stringify(row)).join("\n"));
}
const custom={};
tasks.forEach((titles,floor)=>titles.forEach((title,i)=>{
  const id="room-"+floor+"-"+i;
  add(id,"/Garden",title);
  custom[id]={color:0}; // legacy automatic preferences
}));
custom["room-1-2"]={color:0,floor:0,name:"새싹",task:""};
add("solo","/Library","책장 정리");
const host=require("node:child_process").spawn(process.argv[2] || "./build/personal-qa",[],{
  env:{...process.env,CODEX_HOME:root,LOCALAPPDATA:root,XDG_CONFIG_HOME:root}
});
host.stdout.once("data",async data=>{
  let browser;
  try {
    browser=await chromium.launch({executablePath:process.env.CHROMIUM || "/usr/bin/chromium",
      args:["--enable-unsafe-swiftshader"]});
    const tab=await browser.newPage({viewport:{width:1400,height:900},reducedMotion:"reduce"});
    const errors=[];
    tab.on("pageerror",e=>errors.push(e.message));
    tab.setDefaultTimeout(12000);
    await tab.goto(data.toString().trim());
    await tab.waitForFunction(()=>world && personalMode && discovered && !atlas.busy);
    const [garden,library]=await tab.evaluate(()=>["Garden","Library"].map(name=>roomSlots.find(id=>projectNames[id]===name)));
    await tab.evaluate(async ({garden,custom})=>{
      const r=await api("prefs",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({custom})},garden);
      if(!r.ok) throw Error("fixture");
    },{garden,custom});
    const enter=async (id,floor)=>{
      await tab.evaluate(([id,floor])=>enterProject(id,floor),[id,floor]);
      await tab.waitForFunction(([id,floor])=>!atlas.busy && selectedProject===id && atlas.floor===floor && people.length>0,[id,floor]);
    };
    const cast=()=>tab.evaluate(()=>people.map((s,i)=>({
      id:s.ID,color:s.color,name:s.name,alias:sessionName(s.ID),
      portrait:+document.querySelectorAll(".sessionRow canvas")[i].dataset.baby,
      label:document.querySelectorAll("#labels button")[i].textContent
    })));
    const original=[];
    for(const floor of [1,2,3]) {
      await enter(garden,floor);
      const room=await cast();
      assert.equal(room.length,4);
      assert.equal(new Set(room.map(s=>s.color)).size,4);
      for(const s of room) {
        assert.equal(s.color,s.portrait);
        assert.equal(s.name,s.alias);
        assert(s.label.includes(s.name));
      }
      if(floor===2) assert.equal(room.find(s=>s.name==="새싹").color,0);
      original.push(room);
      await tab.waitForTimeout(350);
      await tab.screenshot({path:"build/floor-"+floor+".png"});
    }
    assert.equal(new Set(original.flat().map(s=>s.color)).size,8);
    await enter(library,1);
    await enter(garden,1);
    assert.deepEqual(await cast(),original[0]);
    assert.deepEqual(await tab.evaluate(async ()=> (await projectData(selectedProject,"prefs")).custom),custom);
    const newColor=(original[0][0].color+1)%8;
    await tab.locator(".sessionDetail").first().click();
    await tab.click('[data-color="'+newColor+'"]');
    await tab.fill("#name","우체부");
    const saved=tab.waitForResponse(r=>r.url().endsWith("/prefs") && r.request().method()==="POST");
    await tab.click("#save");
    assert((await saved).ok());
    await enter(library,1);
    await enter(garden,1);
    const edited=(await cast()).find(s=>s.id===original[0][0].id);
    assert.equal(edited.color,newColor);
    assert.equal(edited.name,"우체부");
    assert.deepEqual(errors,[]);
    console.log("PASS three floors, balanced cast, legacy settings, revisit, manual selection, name and portraits");
  } finally {await browser?.close();host.kill()}
});
