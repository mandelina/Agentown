for(const card of document.querySelectorAll("article")){
 const link=card.querySelector("a[download]"), url=link.href, digest=card.querySelector("code").textContent;
 const controls=document.createElement("div")
 const status=document.createElement("p")
 status.setAttribute("role","status")
 const field=document.createElement("input")
 field.readOnly=true
 field.hidden=true
 field.value=url
 field.setAttribute("aria-label","ZIP 주소")
 const button=(title,fn)=>{
   const b=document.createElement("button")
   b.textContent=title;b.onclick=fn;controls.append(b)
 }
 if(window.showSaveFilePicker && window.self===window.top)button("다른 이름으로 저장",async()=>{
   try{
     const handle=await window.showSaveFilePicker({suggestedName:new URL(url).pathname.split('/').pop(),types:[{description:"ZIP",accept:{"application/zip":[".zip"]}}]})
     status.textContent="ZIP 확인 중…"
     const r=await fetch(url,{cache:"no-store"})
     if(!r.ok)throw Error("HTTP "+r.status)
     const bytes=await r.arrayBuffer()
     const sha=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),v=>v.toString(16).padStart(2,"0")).join("")
     if(sha!==digest)throw Error("파일 확인 실패 · 로그인 상태를 확인해 주세요")
     const writer=await handle.createWritable()
     await writer.write(bytes);await writer.close()
     status.textContent="저장 완료 · "+handle.name
   }catch(e){status.textContent=e.name==="AbortError"?"저장을 취소했어요.":"저장 실패 · "+e.message}
 })
 button("ZIP 주소 복사",async()=>{
   field.hidden=false;field.select()
   try{await navigator.clipboard.writeText(url);status.textContent="주소를 복사했어요. 같은 계정으로 로그인한 Chrome이나 Edge 주소창에 붙여 넣으세요."}
   catch{status.textContent="선택된 주소를 직접 복사해 외부 브라우저 주소창에 붙여 넣으세요."}
 })
 link.addEventListener("click",()=>status.textContent="시작되지 않으면 ZIP 주소 복사를 누르고 외부 브라우저에서 열어 주세요.")
 controls.append(field,status)
 link.after(controls)
}
