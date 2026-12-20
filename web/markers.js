// Neutral session numbers until a public character design is approved.
const personalMode = false;
const palette = ["#6d57c8","#316dbe","#9c600a","#884aaf","#ae3e69","#347659","#ac5120","#087578"];
const names = palette.map((_,i) => "마커 " + (i+1));
const characterLabels = palette.map(() => "세션 표시");
function portrait(g,k) {
  g.save();
  g.scale(g.canvas.width/240,g.canvas.height/240);
  g.clearRect(0,0,240,240);
  g.fillStyle = palette[k];
  g.beginPath();
  g.arc(120,120,111,0,Math.PI*2);
  g.fill();
  g.strokeStyle = "white";
  g.lineWidth = 8;
  g.stroke();
  g.fillStyle = "white";
  g.font = "bold 130px sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(String(k+1),120,126);
  g.restore();
}
function createCharacterKit({T,group,mesh,shade,tex,cam}) {
  const materials = new Map();
  const plane = new T.PlaneGeometry(2.48,2.48);
  function actor(s,x,z,parent) {
    const a=group(parent,x,0,z);
    shade(a,0,0,2.8,1.6);
    if (!materials.has(s.color)) {
      const map=tex(256,g=>portrait(g,s.color));
      materials.set(s.color,new T.MeshBasicMaterial({map,transparent:true,alphaTest:0.4}));
    }
    const badge=mesh(a,plane,materials.get(s.color),0,1.97,0);
    return {a,badge,x,z,path:[],s,labelHeight:3.5};
  }
  function pose(a,i) {
    a.badge.quaternion.copy(cam.quaternion);
    if (a.motion && a.s.activity!==a.motion.action) updateGuestAction(i,a.motion.action);
  }
  return {actor,pose};
}
