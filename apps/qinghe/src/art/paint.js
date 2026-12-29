const W=1200, H=640;
let ctx, rand;
function seed(n) { return () => { n = (Math.imul(n, 1664525) + 1013904223) >>> 0; return n/4294967296; }; }
function make(w,h) { const c=document.createElement('canvas'); c.width=w; c.height=h; ctx=c.getContext('2d'); return c; }
function ink(d,f,s,w=1) { const p=new Path2D(d); if(f){ctx.fillStyle=f;ctx.fill(p);} if(s){ctx.strokeStyle=s;ctx.lineWidth=w;ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke(p);} }
function trace(points,f,s,w=1,close=true) {
  if(!points.length)return;
  ctx.beginPath();ctx.moveTo(...points[0]);for(const pt of points.slice(1))ctx.lineTo(...pt);
  if(close)ctx.closePath();
  if(f){ctx.fillStyle=f;ctx.fill();}
  if(s){ctx.strokeStyle=s;ctx.lineWidth=w;ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke();}
}
function line(d,s,w=1){ink(d,null,s,w);}
function oval(x,y,a,b,f) { ctx.beginPath();ctx.ellipse(x,y,a,b,0,0,Math.PI*2);ctx.fillStyle=f;ctx.fill(); }
function rect(x,y,w,h,f) { ctx.fillStyle=f;ctx.fillRect(x,y,w,h); }
function grad(x1,y1,x2,y2,colors) { const g=ctx.createLinearGradient(x1,y1,x2,y2);for(const [at,c] of colors)g.addColorStop(at,c);return g; }
function wipeOpacity(f,a){ctx.save();ctx.globalAlpha=a;f();ctx.restore();}
function strokeGrain(level=1,w=W,h=H) {
  for(let i=0;i<9500*level;i++){ const x=rand()*w, y=rand()*h, a=rand()*.085*level; const light=rand()>.43; rect(x,y,.2+rand()*3,.3+rand()*.7,light?'rgba(255,244,210,'+a+')':'rgba(37,42,29,'+a+')'); }
}
function rawGrain(level=1,w=W,h=H) {
  const im=ctx.getImageData(0,0,w,h);
  for(let p=0;p<im.data.length;p+=4) {
    if(!im.data[p+3])continue;
    const n=(rand()-.5)*12*level; im.data[p]+=n; im.data[p+1]+=n*.8; im.data[p+2]+=n*.65;
  }
  ctx.putImageData(im,0,0);
}
function skyline(coords, floor, dark, light, ridge, detail=1) {
  const ps=[];
  for(let i=0;i<coords.length-1;i++) {
    const [x1,y1]=coords[i], [x2,y2]=coords[i+1];
    const steps=Math.max(2,Math.ceil(Math.abs(x2-x1)/10));
    for(let j=0;j<steps;j++){const t=j/steps;const y=y1+(y2-y1)*(t*.85+Math.pow(t,2)*.15);ps.push([x1+(x2-x1)*t,y+(rand()-.5)*13*detail*Math.sin(Math.PI*t)]);}
  }
  ps.push(coords[coords.length-1]);const top=Math.min(...coords.map(x=>x[1]));
  const fill=grad(0,top,0,floor,[[0,dark],[.65,light],[1,'#d0c7a2']]);
  trace([...ps,[ps[ps.length-1][0],floor],[ps[0][0],floor]],fill,ridge,1.05);
  for(let j=0;j<coords.length-2;j++){
    const [x,y]=coords[j];const [xb,yb]=coords[j+1];const [xc,yc]=coords[j+2];if(yb>=Math.min(y,yc)+1)continue;
    const direction=rand()>.5?1:-1;
    for(let i=0;i<17*detail;i++){
      const reach=18+rand()*48;
      const sx=xb+(rand()-.5)*Math.min(100,Math.abs(xc-x)/1.7);
      const sy=yb+18+rand()*Math.max(14, Math.min(floor-yb-25,112))+Math.abs(sx-xb)*.59;
      const d=direction*(15+rand()*38)*(rand()<.2?-1:1);
      const p='M'+sx+' '+sy+' q'+(d*.05)+' '+(reach*.33)+' '+d+' '+reach;
      line(p, 'rgba(33,66,58,'+(.018+rand()*.12*detail)+')',.4+rand()*2.8);
      if(rand()>.55)line('M'+(sx-3)+' '+(sy+5)+' l'+(d*.62)+' '+(reach*.77),'rgba(243,231,190,.14)', .6);
    }
  }
}
function lowMist(y,a=.43) {
  const g=grad(0,y-30,0,y+45,[[0,'rgba(227,220,189,0)'],[.42,'rgba(231,224,194,'+a+')'],[1,'rgba(221,213,177,0)']]);
  rect(0,y-30,W,75,g);
}
function water(y, dim=false){
  rect(0,y,W,H-y,grad(0,y,0,H,[[0,'#c6c9ad'],[.37,'#9cad97'],[1,dim?'#526c63':'#8e9e88']]));
  for(let j=0;j<450;j++){
    const yy=y+rand()*(H-y), t=(yy-y)/(H-y), x=rand()*W, l=5+rand()*(62+140*t);
    line('M'+x+' '+yy+' q'+(l*.32)+' '+(-.7-rand()*2.5)+' '+l+' '+(rand()-.5)*1.7, rand()>.43?'rgba(239,228,192,'+(.035+rand()*.25)+')':'rgba(41,79,69,'+(.044+rand()*.19)+')',.4+rand()*1.1);
  }
}
function craneBird(x,y,s,a=.85) {
  ctx.save();ctx.translate(x,y);ctx.scale(s,s);ctx.globalAlpha=a;
  ink('M-19 0 Q-11 -6 -2 2 Q8 -7 20 -3 Q6 -2 0 6 Q-10 0 -19 0Z','#35443e');
  ctx.restore();
}
function reeds(x,y,w,h,count,main='#334d40') {
  for(let i=0;i<count;i++){
    const xx=x+rand()*w, yy=y+rand()*13, len=(.23+rand()*.8)*h, lean=(rand()-.5)*h*.8, tx=xx+lean, ty=yy-len;
    const mix=i%5===0?'#a19462':i%7===0?'#b1a174':main;
    line('M'+xx+' '+yy+' Q'+(xx+lean*.52)+' '+(yy-len*.78)+' '+tx+' '+ty,mix,.45+rand()*2);
    if(rand()<.4)ink('M'+(tx-1)+' '+(ty+8)+' Q'+(tx-6)+' '+(ty-2)+' '+tx+' '+(ty-6)+' Q'+(tx+4)+' '+(ty+1)+' '+(tx-1)+' '+(ty+8),mix);
    if(rand()<.86)line('M'+(xx+lean*.55)+' '+(yy-len*.54)+' q'+(lean*.48-9)+' '+(-len*.37)+' '+(lean*.5-14)+' '+(-len*.48),mix,.7);
  }
}
function pine(x,y,s,mirror=false,shade='#213b34',light='#314b3d') {
  ctx.save();ctx.translate(x,y);ctx.scale(mirror?-s:s,s);
  ink('M-22 8 Q-11 -13 -6 -48 Q0 -84 -18 -123 Q-33 -165 -25 -197 Q-24 -173 -12 -147 Q7 -117 7 -90 Q9 -41 19 -16 L42 2 Q19 -4 9 0 L-3 11 L0 -5Z',shade);
  line('M-8 -4 Q2 -25 0 -65 Q0 -121 -19 -153',light, 1.9);
  line('M8 -15 Q7 -46 4 -52',light, 1.7);
  const st=[[-10,-136,-90,-147],[-4,-110,72,-129],[-23,-179,-55,-193],[-5,-151,32,-166],[8,-83,110,-107],[-3,-95,-63,-120],[-25,-187,-6,-202]];
  for(const [sx,sy,tx,ty] of st){
    ink('M'+sx+' '+sy+' Q'+((sx+tx)/2)+' '+(sy+8)+' '+tx+' '+ty+' Q'+((sx+tx)/2)+' '+(sy-6)+' '+sx+' '+(sy-5)+'Z',shade);
    for(let i=0;i<51;i++){
      const xx=tx+(rand()-.5)*110*(.3+Math.abs(tx)/90), yy=ty+(rand()-.5)*27+Math.abs(xx-tx)*.15;
      const len=7+rand()*18;
      ctx.globalAlpha=.12+rand()*.68;
      line('M'+(xx-len)+' '+(yy+4)+' Q'+xx+' '+(yy-5-rand()*5)+' '+(xx+len)+' '+yy,i%3===0?light:shade,1.3+rand()*2.0);
      if(i%11===0)line('M'+(xx-len*.9)+' '+(yy+3)+' L'+(xx+len*.9)+' '+(yy+17),'rgba(209,199,151,.28)',.65);
    }
    ctx.globalAlpha=1;
  }
  ctx.restore();
}
function rock(x,y,s,c='#54675a') {
  ctx.save();ctx.translate(x,y);ctx.scale(s,s);
  ink('M-32 6L-21 -13L-2 -21L15 -17L29 -2L27 7L-8 11Z',c,'rgba(31,53,48,.6)',1.1);
  ink('M-32 6L-21 -13L-2 -21L15 -17L-2 -8L-3 -1L-13 4Z','rgba(223,220,182,.29)');
  line('M-20 -7L-7 -12L5 -11 M-1 1L7 -6L18 -10 M-28 5L-14 4L-8 1','rgba(32,54,50,.45)',.9);
  ctx.restore();
}
function roof(x,y,s,main='#483f35') {
  ctx.save();ctx.translate(x,y);ctx.scale(s,s);
  ink('M-77 -6Q-48 -9 -26 -29Q-8 -36 9 -51Q19 -30 45 -20Q58 -12 80 -10Q77 -6 69 -3L-65 6Z',main,'#343930',1.5);
  ink('M-78 -6Q-49 -12 -24 -29L9 -51Q3 -26 -24 -17L-55 -6Z','#826d50');
  line('M-77 -6 Q-47 -9 -28 -26 Q-4 -32 9 -51 M-65 1 Q3 -13 73 -8 M9 -50Q34 -23 78 -10','#a18a63',1.6);
  for(let i=0;i<22;i++){
    const x=-62+i*6.5, tx=10+(x-10)*.37, ty=-48+Math.abs(tx-9)*.42;
    line('M'+x+' '+(-1-(x+58)*.042)+' Q'+(x+5)+' '+(-9-Math.cos(i)*1.3)+' '+tx+' '+ty,'rgba(232,195,135,.25)',.9);
  }
  ctx.restore();
}
function pavilion(x,y,s,kind='home'){
  ctx.save();ctx.translate(x,y);ctx.scale(s,s);
  const main=kind==='home'?'#733d32':'#695447';
  ink('M-57 -85L56 -79L73 -67L68 -1L-57 4L-66 -20Z','#ad9871','#514738',1.25);
  ink('M42 -77L71 -67L66 -2L42 1Z','#7c6d57');
  ink('M-57 -69L42 -73L42 -2L-57 4Z','#baa981');
  for(const xx of [-57,-26,12,43])ink('M'+(xx-2)+' -73L'+(xx+2)+' -72L'+(xx+3)+' 3L'+(xx-1)+' 5Z',main);
  for(const xx of [-41,-6,27]){
    rect(xx-8,-57,17,39,'#5d4b3a');rect(xx-6,-54,13,30,'#b28c56');
    for(let i=0;i<4;i++)rect(xx-5+i*3.5,-54,1.2,31,'#77543d');
    rect(xx-6,-44,14,1.5,'#72523a');
  }
  line('M-60 -68L44 -71L69 -63 M-61 -8L42 -11L69 -14 M-57 1L48 -3L69 -7',main,3.6);
  roof(2,-73,1.02);
  if(kind==='home'){
    ink('M-32 -122L33 -126L36 -94L-30 -91Z','#a18b64');
    for(const xx of [-30,-11,9,31])line('M'+xx+' -124 L'+(xx+2)+' -94',main,2.4);
    for(const xx of [-20,-1,19])rect(xx-5,-115,10,16,'#584b3c');
    roof(1,-121,.6,'#584439');
    for(const sx of [-38,38]){
      line('M'+sx+' -71V-59','#523e31',1.2);oval(sx,-54,4.8,7.3,'#9f5040');line('M'+(sx-2)+' -59 v9','#c68a53',.8);
    }
  }
  ctx.restore();
}
function pier(x,y,s,right=false){
  ctx.save();ctx.translate(x,y);ctx.scale(right?-s:s,s);
  ink('M-138 -29L-102 -46L-3 -32L96 -17L119 -7L75 0L20 -7L-135 -10Z','#776349','#514736',1.9);
  for(let i=0;i<21;i++){const xx=-126+i*11;line('M'+xx+' '+(-36+(xx+126)*.1)+'L'+(xx-9)+' '+(-13+(xx+126)*.054),'#a38a62',1.0);}
  for(let i=0;i<8;i++){const xx=-113+i*28, yy=-14+(xx+100)*.035;ink('M'+(xx-2)+' '+(yy-32)+'L'+(xx+3)+' '+(yy-33)+'L'+(xx+4)+' '+(yy+24)+'L'+(xx-2)+' '+(yy+25)+'Z','#5f5441');line('M'+xx+' '+(yy+26)+'l24 4','rgba(59,81,72,.45)',1);}
  line('M-115 -43 Q-5 -39 85 -27','#625442',1.25);
  ctx.restore();
}
function boatscape(x,y,s, sail=true){
  ctx.save();ctx.translate(x,y);ctx.scale(s,s);
  ink('M-116 -3Q-86 11 26 5Q70 1 116 -17Q101 6 68 16Q-32 33 -93 12Z','#504839','#48493b',1.7);
  line('M-105 4Q-25 22 77 7 M-80 13Q-8 27 59 17','#a48159',1);
  if(sail) {
    line('M22 -5L17 -163 M19 -156L-74 -4 M19 -148L98 -11','#5a5140',2.05);
    ink('M15 -157 Q-13 -104 -59 -20 Q-16 -33 12 -23 Q21 -88 15 -157Z','#e1c69a','#887051',1.2);
    ink('M23 -160 Q38 -106 80 -35 Q53 -49 23 -32 Q21 -76 23 -160Z','#bfa579','#867151',1.05);
    for(let i=0;i<7;i++){const yy=-145+i*17,p=(yy+158)/135;line('M'+(14-69*p)+' '+yy+' Q-8 '+(yy+5)+' 17 '+(yy+9),'rgba(137,104,69,.39)',1);line('M25 '+yy+' Q45 '+(yy+1)+' '+(27+p*49)+' '+(yy+2),'rgba(98,86,63,.32)',1.05);}
    ink('M18 -163Q-1 -167 -7 -159Q5 -153 18 -159Z','#9b5944');
  } else {
    ink('M-38 -2Q-28 -31 -6 -38Q23 -35 50 -10L49 -2Z','#8b7655','#605443',1.25);
    for(let j=0;j<8;j++){const t=j/7;line('M'+(-36+11*t)+' '+(-5-25*t)+'Q'+(-10+31*t)+' '+(-40+7*t)+' '+(29+22*t)+' -5','#b49a6b',1);}
  }
  line('M-140 23Q-100 25 -62 19 M-47 29Q24 26 69 21 M83 18Q120 14 141 6','rgba(237,222,178,.59)',1);
  ctx.restore();
}
function shore(x,y,w,h,c1,c2){
  const ps=[];
  for(let i=0;i<=32;i++){const t=i/32;ps.push([x+t*w, y+Math.sin(t*9)*13+(rand()-.5)*8+Math.pow(t,1.12)*h]);}
  const [firstX,firstY]=ps[0], [lastX,lastY]=ps[ps.length-1];
  const rightEdge=x+w<W && lastY<H?
    'Q'+(lastX+30)+' '+(lastY+14)+' '+(lastX+101)+' '+(H+6):'L'+(x+w)+' '+(H+6);
  const leftEdge=x>0 && firstY<H?
    'L'+(firstX+109)+' '+(H+6)+'Q'+(firstX+98)+' '+(firstY+34)+' '+(firstX+53)+' '+(firstY+33)+'Q'+(firstX+14)+' '+(firstY+31)+' '+firstX+' '+firstY:
    'L'+x+' '+(H+6)+'L'+firstX+' '+firstY;
  const polygon='M'+ps.map(p=>p.join(' ')).join('L')+rightEdge+leftEdge+'Z';
  ink(polygon,grad(0,y,0,H,[[0,c1],[1,c2]]),'rgba(56,70,54,.42)',.8);
  ctx.save();ctx.clip(new Path2D(polygon));
  for(let i=0;i<290;i++){
    const t=rand(), sx=x+t*w, sy=y+Math.sin(t*9)*13+t*h+rand()*46;
    line('M'+sx+' '+sy+'l'+(4+rand()*21)+' '+((rand()-.5)*4),i%3===0?'rgba(36,58,46,.20)':'rgba(218,205,159,.18)',.4+rand()*1.3);
  }
  ctx.restore();
}
function sky(name){
  const base=name==='grove'?'#d5d0ad':name==='dock'?'#d6d1b1':'#dfd5b6';
  rect(0,0,W,H,grad(0,0,0,H,[[0,base],[.45,'#e6dabb'],[1,'#b3b593']]));
  const sun = name==='home'?[909,144,45]:name==='dock'?[774,132,37]:[685,179,39];
  const halo=ctx.createRadialGradient(sun[0],sun[1],sun[2]*.45,sun[0],sun[1],sun[2]*2.8);
  halo.addColorStop(0,'rgba(240,223,181,.67)');halo.addColorStop(1,'rgba(240,223,181,0)');
  rect(sun[0]-sun[2]*3,sun[1]-sun[2]*3,sun[2]*6,sun[2]*6,halo);
  oval(...sun.slice(0,2),sun[2],sun[2],'rgba(172,83,53,.66)');
  for(let i=0;i<115;i++){const x=rand()*W,y=8+rand()*267,l=3+rand()*190;line('M'+x+' '+y+'q'+(l*.44)+' '+((rand()-.5)*12)+' '+l+' '+((rand()-.5)*5),'rgba(245,227,187,'+(rand()*.22)+')',.42+rand()*2.2);}
}
function home(){
  skyline([[-10,293],[44,246],[108,199],[150,211],[196,160],[243,193],[311,264],[366,208],[414,235],[444,214],[487,242],[589,277],[672,216],[726,174],[753,202],[821,149],[857,172],[909,252],[977,193],[1031,209],[1094,110],[1119,123],[1210,272]],432,'#91a394','#bbc0a2','rgba(80,104,96,.22)',1.2);
  lowMist(365,.64);
  skyline([[-10,345],[53,323],[139,306],[209,338],[258,320],[345,353],[401,343],[469,368],[533,318],[599,327],[674,298],[721,339],[779,360],[861,285],[935,241],[965,268],[1032,221],[1076,243],[1144,199],[1210,251]],444,'#718a7c','#9fa994','rgba(46,71,62,.30)',1.3);
  lowMist(389,.51);
  water(420);
  wipeOpacity(()=>{pavilion(772,403,.38,'dock'); pavilion(825,401,.53,'dock');pavilion(891,410,.48,'dock');pavilion(1016,438,.59,'dock');},.5);
  for(let i=0;i<43;i++){const x=515+rand()*632,y=397+rand()*44;oval(x,y,6+rand()*24,4+rand()*8,'rgba(63,92,72,.34)');}
  boatSceneryChannel();
  shore(617,515,620,-112,'#748a69','#313f35');
  pavilion(969,440,1.25);
  pavilion(1062,456,.83,'dock');
  for(let i=0;i<25;i++){const x=684+rand()*516,y=486+rand()*105;if(i%3===0)rock(x,y,.3+rand()*.61,'#667967');else reeds(x,y,34,18+rand()*24,11,'#52664e');}
  pier(810,515,.87);
  for(let i=0;i<10;i++){const x=992+rand()*200,y=506+rand()*60;rock(x,y,.5+rand()*.55,'#5b6f5e');}
  pine(1203,544,2.14,true,'#2f493d','#48604a');
  pine(1128,448,.94,false,'#3e5c4b','#566e56');
  reeds(1034,628,170,64,60,'#354e42');
  shore(-55,615,530,20,'#728264','#404c3e');
  reeds(0,636,375,36,62,'#4a5c49');
  rock(234,618,1.3,'#667463');
  boatSceneryPeople();
  craneBird(800,214,.68,.74);craneBird(850,236,.56,.64);craneBird(763,229,.44,.64);craneBird(726,242,.34,.53);craneBird(816,261,.39,.61);
  const wash=grad(0,0,730,170,[[0,'rgba(229,217,185,.27)'],[1,'rgba(229,217,185,0)']]);rect(0,0,W,H,wash);
}
function boatSceneryChannel(){
  boatScapeLittle(397,405,.36);boatScapeLittle(551,444,.54);
  boatScapeLittle(586,510,.91,true);
}
function boatScapeLittle(x,y,s,sail=false){ wipeOpacity(()=>boatscape(x,y,s,sail),s>.65?.99:.62); }
function boatSceneryPeople(){
  ctx.save();ctx.translate(851,494);ctx.scale(.66,.66);
  ink('M-6 -29 Q-4 -36 2 -32L6 -26L9 -15L7 -2L3 0L1 -15L-1 -2L-5 2L-7 -9L-7 -24Z','#383e36');
  ink('M-11 -32L2 -40L10 -32L2 -30Z','#8b7252','#62523d',1);
  line('M0 -25L8 -7','#a28757',1);
  ctx.restore();
}
function dock(){
  skyline([[-20,249],[49,170],[88,182],[135,125],[217,157],[243,212],[312,266],[342,238],[383,250],[423,215],[485,268],[544,233],[581,200],[641,237],[661,261],[714,230],[794,289],[860,218],[908,238],[938,194],[985,211],[1011,170],[1062,209],[1117,136],[1160,166],[1215,225]],416,'#8c9f90','#b5bba0','rgba(85,107,97,.28)',1.4);
  lowMist(332,.60);
  skyline([[-15,367],[84,314],[129,308],[193,277],[232,302],[284,277],[337,315],[395,322],[477,366],[540,353],[615,382],[697,348],[774,366],[842,340],[933,270],[969,291],[1040,236],[1087,266],[1155,229],[1220,273]],420,'#658274','#9fac96','rgba(64,92,80,.43)',1.1);
  lowMist(390,.56);
  water(417,true);
  for(let i=0;i<30;i++){const x=rand()*W,y=420+(rand()-.5)*18;line('M'+x+' '+y+'l'+(16+rand()*88)+' -2','rgba(65,91,73,.38)',1.2);}
  pavilion(175,445,.9,'dock'); pavilion(259,438,.57,'dock'); pavilion(1070,447,.99); pavilion(1154,462,.8,'dock');
  shore(-20,490,383,106,'#778868','#354c40');
  shore(862,581,375,-104,'#728363','#3d5447');
  pier(133,517,1.25);pier(1086,523,1.18,true);
  wipeOpacity(()=>boatscape(685,451,.56,true),.73); wipeOpacity(()=>boatscape(343,470,.68,false),.9);boatscape(972,535,.90,true);
  for(let i=0;i<26;i++){const x=rand()>.45?rand()*248:974+rand()*190,y=475+rand()*157;rock(x,y,.26+rand()*.69,'#63796a');}
  pine(-6,568,1.4,false,'#2e483d','#506854');
  reeds(0,636,257,58,70,'#3c5546');reeds(958,640,300,62,69,'#344e43');
  for(const [x,y,s] of [[561,211,.52],[606,199,.60],[654,220,.50],[699,217,.38]])craneBird(x,y,s,.66);
}
function bamboo(x,y,s,lean,colors,detail=true) {
  ctx.save();ctx.translate(x,y);ctx.scale(s,s);
  const [outer, inner, end]=colors;
  const bx=(z)=>lean*z/300;
  for(let i=0;i<7;i++){
    const yi=-i*48, wi=8-i*.55, ut=yi-46;
    ink('M'+(bx(yi)-wi)+' '+yi+' L'+(bx(ut)-wi+.9)+' '+ut+' L'+(bx(ut)+wi-.5)+' '+ut+' L'+(bx(yi)+wi)+' '+yi+'Z',grad(bx(yi)-wi,yi,bx(yi)+wi,yi,[[0,outer],[.38,inner],[1,end]]));
    line('M'+(bx(yi)-wi)+' '+yi+'l'+(wi*2)+' -.55',outer,1.8);
    if(i<2||!detail)continue;
    for(const sign of [1,-1]) {
      const x1=bx(yi), y1=yi-4; const spread=28+rand()*60;
      const x2=x1+sign*spread,y2=y1-15-rand()*37;
      line('M'+x1+' '+y1+' Q'+((x1+x2)*.47)+' '+((y1+y2)*.52)+' '+x2+' '+y2,outer,.82);
      for(let k=0;k<5;k++){
        const t=.20+k/6;
        const lx=x1+(x2-x1)*t,ly=y1+(y2-y1)*t; const reach=(8+rand()*24)*sign, lift=rand()*19-14;
        ink('M'+lx+' '+ly+' Q'+(lx+reach*.7)+' '+(ly+lift*.7-5)+' '+(lx+reach)+' '+(ly+lift)+' Q'+(lx+reach*.38)+' '+(ly+lift*.7+8)+' '+lx+' '+ly, k%3===0?inner:outer);
      }
    }
  }
  ctx.restore();
}
function grove(){
  skyline([[-20,290],[46,230],[137,249],[213,165],[289,193],[370,246],[427,205],[473,191],[561,245],[625,260],[704,206],[741,220],[790,182],[877,216],[901,244],[977,203],[1052,149],[1080,190],[1160,165],[1219,275]],447,'#8ea08c','#b9bd9d','rgba(78,108,89,.25)',1.3);
  lowMist(350,.81);
  skyline([[-10,335],[64,296],[109,317],[181,262],[239,268],[289,303],[424,347],[488,386],[559,359],[632,391],[741,359],[819,308],[917,280],[1004,245],[1065,267],[1108,227],[1215,242]],509,'#678373','#a4ac90','rgba(78,105,87,.43)',1.1);
  rect(0,411,W,H-411,grad(0,411,0,H,[[0,'#a0a280'],[.43,'#667f66'],[1,'#385042']]));
  ink('M507 428C469 465 411 482 421 502C439 527 514 528 535 551C558 570 516 600 520 647 L1096 647C1024 591 786 576 698 534C649 502 675 490 631 477C565 460 535 438 593 428Z',grad(0,428,0,H,[[0,'#c8bb90'],[.46,'#b0a178'],[1,'#897b61']]),'#8c8a67',1);
  for(let i=0;i<500;i++){const x=rand()*W,y=426+rand()*217,l=2+rand()*27;line('M'+x+' '+y+'l'+l+' '+(rand()-.5)*4,i%3===0?'rgba(219,205,160,.22)':'rgba(33,68,52,.17)',.4+rand()*1.1);}
  for(let i=0;i<68;i++){
    const x=i<35?rand()*410:820+rand()*391,y=395+rand()*170;
    wipeOpacity(()=>bamboo(x,y,.36+rand()*.45,(rand()-.5)*90,['#53715a','#809575','#526b55'],i%3===0),.15+rand()*.33);
  }
  lowMist(440,.62);
  for(const [x,y,s,l] of [[-8,620,1.62,53],[29,565,1.49,-70],[121,551,1.28,32],[173,531,1.40,9],[273,502,.83,-25],[924,512,.93,20],[1008,552,1.41,-34],[1075,558,1.35,24],[1129,576,1.53,-35],[1177,598,1.72,-39],[1237,626,1.66,56]])bamboo(x,y,s,l,['#294c40','#668168','#3e5e4b']);
  for(let i=0;i<41;i++){const t=rand(),x=rand()>.49?t*330:875+t*355,y=473+rand()*169;if(i%3===0)rock(x,y,.42+rand()*.75,'#657363');else reeds(x,y,25,15+rand()*37,10,'#395f4c');}
  reeds(0,639,374,63,77,'#304d42');reeds(949,644,290,58,72,'#3a5645');
  ctx.save();ctx.translate(875,508);ctx.scale(.85,.85);
  ink('M-5 1L-8 -80L-3 -86L4 -81L4 2Z','#534e3d','#414d41',1.15);
  ink('M-31 -71L-4 -83L28 -74L30 -65L-2 -60L-32 -61Z','#826c4d','#4d4d3e',1.2);
  line('M-27 -68L-1 -78L22 -72 M-17 -64L16 -69','#b09b6f',.86);
  ink('M-3 -58Q16 -54 20 -41Q11 -41 11 -29Q-3 -39 -3 -58Z','#985c48');
  ctx.restore();
  for(const [x,y,s] of [[619,255,.53],[658,244,.42],[706,260,.4]])craneBird(x,y,s,.46);
}
function landscape(name) {
  const canvas=make(W,H);rand=seed(name==='home'?39276:name==='dock'?9102:80702);
  sky(name);
  ({home,dock,grove})[name]();
  strokeGrain(1);
  rawGrain(.37);
  return canvas;
}
function render(name){return ['home','dock','grove'].includes(name)?landscape(name):gearPainting[name]?itemGear(name):sprite(name);}

const SW=320, SH=420;
const rolesPainting = {
  guard: {ink:'#271f20', trim:'#aa6d4f', light:'#a86454', cloth:'#653a3e', dark:'#3d2b32', shade:'#493034', white:'#ddccaa', skin:'#b88465', skinLight:'#d5a27b', skinShade:'#885742', hair:'#32272a'},
  boat:  {ink:'#1e2f2b', trim:'#a1925b', light:'#6a9b81', cloth:'#3a6e61', dark:'#21483f', shade:'#32584e', white:'#c7c5a0', skin:'#a97952', skinLight:'#c69263', skinShade:'#794d38', hair:'#322e25'},
  clerk: {ink:'#312824', trim:'#a27f43', light:'#c49b62', cloth:'#997044', dark:'#594536', shade:'#755539', white:'#e6d5ad', skin:'#bea17a', skinLight:'#e4b98c', skinShade:'#987050', hair:'#412e27'},
  boss:  {ink:'#231e22', trim:'#b98051', light:'#966252', cloth:'#593d3d', dark:'#31262c', shade:'#472e31', white:'#e1c2a2', skin:'#ab7859', skinLight:'#cda17a', skinShade:'#794e3b', hair:'#30252b'},
  bandit:{ink:'#292a25', trim:'#9c8258', light:'#8b8a69', cloth:'#595c4d', dark:'#383a32', shade:'#4c4b40', white:'#d1bd8d', skin:'#ae845e', skinLight:'#c79c6b', skinShade:'#7d573f', hair:'#332c28'}
};
function cloth(d,c,y1,y2,highlight=false,w=2.25){
  ink(d,grad(90,y1,230,y2,[[0,c.dark],[.45,highlight?c.light:c.cloth],[.75,c.cloth],[1,c.shade]]),c.ink,w);
  ctx.save();ctx.clip(new Path2D(d));
  for(let i=0;i<675;i++){
    const x=43+rand()*238,y=y1-5+rand()*(y2-y1+10);
    line('M'+x+' '+y+'l'+(rand()*9-4.5)+' '+(rand()*8-4),i%3===0?'rgba(239,213,162,.075)':'rgba(25,28,24,.065)',.3+rand()*.8);
  }
  ctx.restore();
}
function fabricLines(paths,c) {
  for(const d of paths)line(d,c.shade,1.5);
}
function legs(c,k){
  const far=k==='boat'?'M165 274Q187 268 205 288Q208 327 219 354L233 374L229 385L202 385L193 364Q176 339 156 309Z':'M156 274Q179 271 197 286Q198 323 199 351L213 371L206 382L180 381L173 361Q166 333 145 309Z';
  cloth(far,c,270,385);
  line(k==='boat'?'M204 313Q204 345 216 362 M173 300Q183 334 199 355':'M185 308Q180 326 186 352 M156 297Q164 327 182 356',c.trim,1.3);
  const near=k==='clerk'?'M127 278Q146 276 165 284Q154 321 152 350L158 375L147 385L120 382L116 362Q113 337 111 314Z':'M118 282Q136 275 163 284Q149 331 139 356L141 378L130 390L105 383L105 362Q105 324 113 311Z';
  cloth(near,c,274,380);
  line(k==='clerk'?'M137 306Q129 331 132 355':'M133 304Q119 334 118 356',c.dark,1.8);
  const rearFoot=k==='boat'?'M196 363Q206 366 217 358L227 373Q247 372 254 384L252 390L215 390L206 385Z':'M175 355Q186 361 200 354L203 369Q223 373 225 384L222 389L186 390L176 384Z';
  ink(rearFoot,'#323132',c.ink,2.25);
  ink(k==='boat'?'M103 360Q122 364 140 358L140 374Q158 378 163 390L163 397L108 396L102 391Z':k==='clerk'?'M114 362Q127 365 152 361L153 376Q168 380 173 391L170 397L120 397L112 391Z':'M102 361Q120 365 140 359L140 374Q157 381 164 390L161 397L110 397L101 391Z','#302d2b',c.ink,2.45);
  line(k==='clerk'?'M115 390Q139 393 169 391 M119 370L151 370':'M102 391Q126 396 161 391 M106 370L139 369',c.trim,1.4);
  if(k==='boat'){line('M110 361L138 368 M107 369L138 378 M106 380L133 384 M208 365L225 376 M208 376L237 383',c.white,1.15);}
  else if(k==='guard'||k==='boss'){line('M108 365L138 366 M106 376L141 377 M177 361L200 360 M180 372L208 373',c.trim,1.25);}
}
function neckFace(c,k){
  const rugged=k==='boat'||k==='bandit'||k==='boss', age=k==='clerk';
  const wide=k==='boss';
  ink('M136 121Q153 112 171 118L170 144Q160 158 139 149L130 137Z',c.skinShade,c.ink,1.9);
  ink('M128 79Q141 61 169 67Q188 72 190 93L187 111L196 120L187 125L188 137Q177 147 165 142Q149 140 140 129Q127 120 126 107Z',grad(127,85,192,138,[[0,c.skinShade],[.49,c.skinLight],[.73,c.skin],[1,c.skinShade]]),c.ink,2.4);
  ink('M130 105Q126 97 120 103Q115 109 122 120Q127 124 133 118L136 113Z',c.skin,c.ink,1.6);
  line('M123 108Q127 105 130 112L127 117',c.skinShade,1.45);
  ink('M164 100Q174 95 184 100L184 104Q174 102 163 105Z',c.hair);
  line('M169 109Q176 106 182 110 M180 123L187 124',c.ink,1.2);
  oval(178.6,109.5,1.9,2.2,c.ink);
  line('M182 111Q184 117 191 121L186 122',c.skinShade,.95);
  line('M175 131Q181 132 187 130',c.ink,1.3);
  line('M149 114Q157 118 166 115',c.skinShade,1.15);
  if(rugged)line(wide?'M151 101Q166 107 179 126':'M160 118L154 124','#a45e4a',wide?2.8:1.8);
  if(age) {
    ink('M147 120Q159 132 170 131Q178 129 187 131L185 139L181 142Q175 154 161 154Q165 147 160 143Q149 139 147 120Z','#625346',c.ink,1.2);
    line('M157 129Q161 137 166 138 M169 145L165 151','#ab9070',.95);
  }
  if(k==='guard'||k==='boss') {
    const guard=k==='guard';
    ink('M123 108Q113 94 114 82Q117 60 137 55Q151 48 174 53Q189 55 188 75Q179 73 175 76Q163 75 149 87Q137 91 135 110L129 120Z',c.hair,c.ink,2.3);
    ink('M127 70Q136 59 156 60Q183 59 186 70Q168 65 149 80L139 93Z',guard?'#58403b':'#543732');
    line('M128 89Q135 73 154 68 M142 61Q152 55 168 59 M125 96L125 102',c.trim,1.15);
    if(guard){
      ink('M134 59Q128 44 139 34Q154 22 164 41L159 54Z',c.hair,c.ink,2);
      line('M136 47Q147 45 156 48 M139 42Q149 39 154 43','#805b49',1.15);
      ink('M135 52L160 46L158 52L137 58Z',c.trim,c.ink,1);
      ink('M137 56Q112 52 91 71Q111 67 122 76L103 79Q121 86 135 65Z','#8d5147',c.ink,1.3);
      line('M108 75Q120 71 133 58','#bc7d62',1);
    } else {
      ink('M119 78Q132 83 146 76L181 69L191 74L188 82Q151 85 126 91L119 87Z','#984f42',c.ink,1.55);
      ink('M121 84Q103 86 97 97Q86 101 69 97Q89 104 102 107Q116 94 131 91Z','#7b3c35',c.ink,1.5);
      line('M127 83L182 75','#bd7864',1.1);
    }
  } else if(k==='boat'){
    ink('M121 88Q117 106 123 114Q133 112 137 102Q151 103 164 93L180 93Q172 75 156 73Z',c.hair,c.ink,1.6);
    ink('M77 95Q104 76 128 42Q143 36 155 39Q178 56 203 83L209 88Q184 100 150 102Q113 108 79 102Z',grad(93,46,198,100,[[0,'#6c6540'],[.53,'#cbb07a'],[1,'#8a794f']]),c.ink,2.35);
    ink('M78 101Q137 96 162 91L208 89Q180 101 144 105Q106 109 78 103Z','#786a46',c.ink,1.5);
    for(let i=0;i<9;i++){
      const x=85+i*14;line('M'+x+' '+(100-i*.9)+' Q'+(125+i*4)+' '+(74-i*.4)+' '+(137+i*2)+' '+(46+i*.9),i%3===1?'#d5be87':'#837551',.9);
    }
    line('M100 91Q151 86 197 79 M111 82Q153 76 185 68 M122 68Q155 65 173 57','#a58e5b',1.2);
    line('M127 104Q138 119 149 129',c.trim,1.2);
  } else if(k==='clerk'){
    ink('M119 86Q112 70 115 50L132 40L168 38L184 48L184 77L190 81L183 91Q145 84 119 91Z','#4d3d34',c.ink,2.35);
    ink('M118 50Q133 68 166 52Q179 48 183 48L183 72Q151 76 119 81Z','#5f4c3c');
    line('M116 51Q143 67 181 49 M121 80Q153 73 183 75','#9d7f57',1.35);
    ink('M125 53Q109 43 91 51L96 63Q112 64 123 60Z','#65533e',c.ink,1.5);
    ink('M166 57Q179 41 200 48L198 57Q181 55 174 67Z','#584638',c.ink,1.35);
    line('M119 85Q151 80 187 83','#bd9c64',1.35);
  } else {
    ink('M119 102Q112 81 122 65Q145 50 181 66Q190 71 190 93Q168 83 144 101L137 115Z','#494034',c.ink,2);
    line('M118 84Q141 68 182 77',c.trim,2);
    ink('M144 113Q164 121 190 119Q194 129 186 137Q168 149 148 136Z','#625847',c.ink,1.5);
    line('M150 122Q170 126 187 124 M152 128Q165 135 182 130','#a08a65',1.1);
  }
}
function heavyWeapon(c,k) {
  if(k==='guard'){
    ink('M199 201Q219 161 251 108L267 74Q273 64 278 48L286 50Q281 88 268 119Q249 161 215 210Z',grad(199,180,286,59,[[0,'#5f6763'],[.38,'#adac96'],[.68,'#ddd2ac'],[1,'#afad94']]),c.ink,2.1);
    line('M213 204Q257 146 275 82L285 50','rgba(248,227,176,.78)',1.9);
    line('M203 204Q230 175 251 138','#7f8b82',1.15);
    ink('M192 214Q203 209 210 213L187 262L179 258Z','#4b3531',c.ink,1.8);
    line('M188 245L197 247 M184 252L194 254 M193 236L202 239',c.trim,1.85);
    ink('M189 206Q205 202 224 212L223 219Q211 219 201 215L187 214Z','#ad7f4e',c.ink,1.5);
  }
  if(k==='boss'){
    ink('M193 199Q217 150 245 105L263 80Q281 61 299 57Q290 76 289 99Q290 126 273 148Q247 173 214 216Z',grad(194,213,299,61,[[0,'#5d6664'],[.42,'#a7a690'],[.7,'#c4c3a5'],[1,'#7d8075']]),c.ink,2.7);
    line('M210 211Q239 170 271 142Q287 122 289 98L299 58','#edc996',2.4);
    ink('M217 192Q238 156 267 112Q276 94 281 80Q272 118 264 136Z','#88584d');
    ink('M197 207L215 217L188 266L176 262Z','#513b32',c.ink,2.3);
    line('M196 227L208 229 M190 238L203 240 M183 250L194 253',c.trim,2.4);
    ink('M187 199Q201 194 225 209L224 217Q206 215 188 210Z','#9d623f',c.ink,1.9);
  }
  if(k==='boat'){
    ink('M185 231L246 42Q248 34 256 37Q263 39 261 45L199 236Z',grad(234,45,263,45,[[0,'#725d40'],[.36,'#ae8e56'],[.72,'#c6a365'],[1,'#655337']]),c.ink,1.6);
    ink('M58 367L155 261L189 232L200 235L170 275L82 378Q68 389 56 383Q47 378 58 367Z',grad(62,384,179,237,[[0,'#91734c'],[.44,'#b49a61'],[1,'#826944']]),c.ink,2.2);
    line('M62 377Q116 315 160 270L192 236 M70 381Q121 322 169 275','#ceb072',1.1);
    line('M197 210L203 214 M199 202L206 207 M200 195L208 199 M202 188L211 192','#63573e',1.4);
  }
  if(k==='bandit'){
    ink('M207 193Q232 177 254 155Q273 143 299 137Q285 156 279 167Q244 198 218 214Z',grad(205,196,288,144,[[0,'#68736c'],[.64,'#b9b7a0'],[1,'#878a7e']]),c.ink,2.4);
    line('M217 210Q260 182 281 165Q284 153 298 139','#e4cc97',1.6);
    ink('M206 208L218 213L188 250L179 243Z','#564535',c.ink,1.75);
    line('M187 238L197 240 M191 232L201 233',c.trim,1.5);
  }
}
function robes(c,k) {
  const armored=k==='guard'||k==='boss';
  if(k==='clerk'){
    cloth('M112 146 Q95 179 98 220 Q101 244 85 271 L66 329 Q96 328 113 341 Q135 349 157 334 Q161 323 177 324 L206 333 Q200 308 202 282 Q189 249 184 204 Q179 167 165 146 Q145 154 127 140 Z',c,146,348,true);
    ink('M95 220 Q119 222 137 235 Q144 264 117 313L99 337L69 329Q91 292 99 246Z',c.dark);
    ink('M144 216Q167 231 179 277 Q195 307 203 332L187 327Q172 290 156 279L136 326 L113 341 Q139 302 146 265 Z','rgba(230,176,91,.24)');
    fabricLines(['M115 224 Q122 255 112 276 Q107 301 87 324','M156 230 Q147 269 137 294','M167 237 Q167 270 197 323','M114 285 Q127 303 111 328','M150 307L147 331'],c);
    line('M70 324 Q97 324 111 336 Q128 344 147 335 M172 321 Q183 319 201 326',c.trim,1.75);
  } else {
    const d=k==='boat'?'M112 145 Q91 175 91 210 Q88 232 76 249 L60 275 Q86 280 114 288 L157 285 Q178 278 204 291 Q201 272 197 250 Q192 224 187 177 Q179 159 156 139Z':k==='boss'?'M111 142 Q90 146 74 175 Q70 203 81 230 Q72 277 48 324 Q81 321 108 308L117 328L145 310L164 327L187 310L206 335L220 316L202 279L200 231Q203 178 181 145Z':'M116 142 Q101 145 86 169 Q80 195 89 221 Q82 260 63 303 Q87 305 107 300L118 319L141 311L165 298L186 311L205 303L194 281Q202 233 190 188Q184 157 167 142Z';
    cloth(d,c,142,329,true);
    ink(k==='boat'?'M91 213 Q122 224 137 237 Q127 265 110 288L63 275Q81 249 91 213Z':'M94 205 Q114 218 126 241 Q119 276 92 305L65 304Q83 260 94 205Z',c.dark);
    ink('M143 209Q171 229 173 263 Q188 278 199 304L187 306Q175 285 162 286L146 302Q152 278 147 260Q142 242 143 209Z','rgba(237,198,144,.20)');
    fabricLines(['M111 223Q113 258 99 282','M123 232Q131 260 115 294','M141 242Q145 258 139 278','M176 243 Q175 260 190 285','M157 259Q154 276 151 280'],c);
    line(k==='boat'?'M64 272Q102 278 112 284L155 282Q180 277 199 286':'M65 301 Q96 299 109 296L119 314L140 306L164 293L186 306L201 300',c.trim,1.55);
  }
  const openD='M122 139Q142 145 151 156L166 139Q176 141 181 147Q168 178 139 203L127 195Q144 177 143 162Q128 159 116 155Z';
  ink(openD,grad(116,138,183,200,[[0,c.white],[.44,c.light],[.8,c.white],[1,c.trim]]),c.ink,1.75);
  line('M119 152Q132 155 145 165Q141 179 129 190 M169 143Q162 163 144 183',c.trim,1.35);
  ink('M89 215Q119 228 149 222L185 214L192 226Q170 233 147 235Q111 237 89 226Z', armored?'#3d2b28':k==='clerk'?'#66503a':'#514c36',c.ink,1.85);
  line('M94 219Q122 231 152 226L187 219 M101 229Q126 234 145 232',c.trim,1.55);
  ink('M138 224Q145 218 154 222L158 227L150 236L140 235Z',c.trim,c.ink,1.45);
  ink('M143 225L151 225L149 231L143 232Z',c.ink);
  if(armored){
    for(let i=0;i<4;i++){
      const yy=154+i*13;
      ink('M102 '+yy+'Q118 '+(yy-4)+' 139 '+(yy+3)+'L135 '+(yy+11)+'Q114 '+(yy+9)+' 100 '+(yy+11)+'Z',i%2?c.cloth:c.dark,c.ink,1.3);
      line('M105 '+(yy+2)+'Q122 '+(yy-1)+' 137 '+(yy+5),c.trim,1.05);
      for(let j=0;j<3;j++)oval(107+j*9,yy+4+(j%3)*.4,1.25,1.45,c.light);
    }
    for(let i=0;i<3;i++){
      const y=241+i*13;
      ink('M104 '+y+'Q119 '+(y+7)+' 136 '+(y+6)+'L132 '+(y+19)+'Q115 '+(y+18)+' 99 '+(y+11)+'Z',c.shade,c.ink,1.25);
      line('M105 '+(y+1)+'Q118 '+(y+8)+' 133 '+(y+9),c.trim,1.05);
    }
  } else {
    const trim=k==='clerk'?'#bba16e':'#b6a16d';
    line('M120 226Q119 249 107 261 M124 230Q125 251 130 255',trim,1.2);
    oval(108,260,2.5,4.2,trim);oval(130,254,2,3.6,trim);
  }
}
function sleeves(c,k) {
  const armored=k==='guard'||k==='boss';
  const behind=k==='clerk'?'M171 152Q195 148 206 165Q210 187 233 204Q227 218 210 224Q186 213 176 194L163 168Z':'M169 149Q191 142 205 166Q206 188 218 203Q211 218 197 219Q180 195 171 179L161 163Z';
  cloth(behind,c,145,224);
  if(armored){
    ink('M173 148Q196 144 208 162Q209 172 204 185Q179 177 173 170Z',c.dark,c.ink,1.9);
    line('M175 152Q194 149 204 164 M176 161Q193 160 206 174',c.trim,1.3);
  }
  const near=k==='clerk'?'M107 146Q92 144 82 163Q70 185 86 208Q106 225 143 233L162 213Q132 200 119 177L124 158Z':k==='boat'?'M104 150Q80 153 79 180Q78 198 110 220Q126 227 160 221L179 205Q171 191 161 189L139 196L124 176L122 157Z':'M110 149Q91 143 76 159Q63 178 82 203Q101 217 138 222L166 209L164 192L148 185L127 195L118 176L126 156Z';
  cloth(near,c,146,236,true);
  if(armored) {
    ink('M107 144Q81 142 69 162L72 186Q84 181 98 183L119 168L128 155Z',grad(73,163,121,168,[[0,c.dark],[.56,c.light],[1,c.shade]]),c.ink,2.25);
    ink('M71 161Q81 147 104 146L118 150Q104 157 89 161L73 172Z',c.trim,c.ink,1.1);
    line('M73 175Q94 164 115 161 M75 183Q90 178 106 173',c.trim,1.25);
    for(let j=0;j<3;j++)oval(80+j*10,178-j*3,1.34,1.5,c.white);
    ink('M128 194Q151 181 164 191L167 208Q153 215 137 219Z',c.dark,c.ink,1.8);
    line('M133 195L140 216 M142 191L150 213 M152 188L158 211',c.trim,1.35);
  } else {
    line('M99 152Q93 169 99 186Q111 201 136 209 M104 164Q101 185 124 196 M83 180Q93 198 107 203',c.trim,1.45);
    ink(k==='clerk'?'M141 207Q150 205 161 213Q156 222 146 232L130 229Z':'M159 187Q170 188 178 203L163 217L150 211Z',c.light,c.ink,1.55);
    line(k==='clerk'?'M137 224L150 208 M143 228L156 211':'M154 207L170 196 M159 211L174 200',c.trim,1.05);
  }
  if(k==='clerk'){
    ink('M230 199Q239 198 246 202L248 211Q245 220 234 223L220 217Q223 206 230 199Z',c.skin,c.ink,1.7);
    line('M237 203L241 210L237 214 M232 207L235 212L231 217',c.skinShade,1.05);
    ink('M153 213Q162 209 170 212L180 217Q181 224 177 230L164 236L145 231Z',c.skinLight,c.ink,1.75);
    line('M164 216L169 225L164 231 M171 215L176 221L171 227',c.skinShade,1.1);
  } else {
    ink('M202 193Q209 193 215 199L214 210Q207 215 199 211L192 202Q194 196 202 193Z',c.skin,c.ink,1.7);
    line('M204 197L209 202L205 207 M199 197L203 202L199 205',c.skinShade,1.2);
    if(armored||k==='bandit'){
      ink('M165 193Q178 190 190 202L197 217Q192 226 178 228L164 210Z',c.skinLight,c.ink,1.75);
      line('M179 198L185 211L181 218 M186 202L192 214L187 221',c.skinShade,1.15);
    } else {
      ink('M174 193Q179 185 190 189L197 198Q199 206 192 211L178 208L168 202Z',c.skinLight,c.ink,1.75);
      line('M182 194L190 199L187 204 M186 192L193 197L192 204',c.skinShade,1.1);
    }
  }
}
function accountingProp(c) {
  ctx.save();ctx.translate(207,211);ctx.rotate(-.22);
  ink('M-40 -18L40 -20L41 25L-41 27Z','#71533a',c.ink,2.4);
  ink('M-33 -11L33 -14L34 19L-34 20Z','#302923',c.trim,1.55);
  for(let i=0;i<7;i++){
    const x=-27+i*9;line('M'+x+' -12L'+(x+1)+' 19','#bd9b60',1.35);
    oval(x,-7,3.6,2.65,'#b68855');
    oval(x+1,7+(i%2)*3,3.7,2.45,'#9a6c43');
    oval(x+1,13+(i%3)*1.65,3.8,2.65,'#b28550');
    line('M'+(x-2)+' -7L'+(x+2)+' -7','#d5a976',.52);
  }
  line('M-35 0L34 -1','#b88a57',2);
  line('M-38 -14L38 -17 M-38 23L38 21','#d2a069',1.8);
  ctx.restore();
}
function sprite(k) {
  const canvas=make(SW,SH);
  const recruited=recruitedPainting[k];
  const c=recruited ? recruited.c : rolesPainting[k];
  rand=seed(44512 + [...Object.keys(rolesPainting),...Object.keys(recruitedPainting)].indexOf(k)*4791);
  ctx.save();
  if(k==='boss'||k==='bandit'){ctx.translate(SW,0);ctx.scale(-1,1);}
  const shadow=ctx.createRadialGradient(153,395,2,153,395,72);
  shadow.addColorStop(0,'rgba(32,40,32,.28)');shadow.addColorStop(1,'rgba(32,40,32,0)');
  ctx.save();ctx.translate(0,395);ctx.scale(1,.18);ctx.translate(0,-395);rect(64,322,179,147,shadow);ctx.restore();
  if(recruited){
    variant(k,c,recruited.role);
    ctx.restore();
    rawGrain(.32,SW,SH);
    return canvas;
  }
  if(k==='boss'){
    ink('M121 100Q84 134 78 191Q55 230 53 265Q44 299 25 310Q55 311 87 297Q127 281 155 238L179 168Q156 138 148 107Z','#4b282e',c.ink,2);
    line('M112 117Q81 158 82 190Q66 262 40 301 M130 132Q109 198 113 229',c.light,1.65);
  }
  if(k==='guard'){
    ink('M114 146Q98 131 77 141Q47 161 28 150Q50 170 71 167Q41 182 20 173Q58 198 91 177Z','#8e504c',c.ink,1.85);
    line('M39 178Q74 180 91 162 M47 158Q70 164 98 148','#c28268',1.45);
  }
  legs(c,k); robes(c,k); neckFace(c,k);
  heavyWeapon(c,k);
  if(k==='clerk')accountingProp(c);
  sleeves(c,k);
  if(k==='boat')line('M192 208L190 215 M197 212L194 219',c.trim,1.3);
  if(k==='clerk'){line('M126 231Q120 242 120 249','#cfaa6d',1.3);oval(119,249,2,2.9,'#e1bf79');}
  ctx.restore();
  rawGrain(.32,SW,SH);
  return canvas;
}

const recruitedPainting = {
  cheng: {role:'guard', c:{ink:'#2d2423',trim:'#c2a26e',light:'#776960',cloth:'#4d4446',dark:'#333139',shade:'#493b3b',white:'#d1b989',skin:'#b68761',skinLight:'#d8ad7f',skinShade:'#8f6047',hair:'#4b423b'}},
  tang: {role:'boat', c:{ink:'#263c38',trim:'#9dac83',light:'#7d8b78',cloth:'#466e70',dark:'#284c55',shade:'#315761',white:'#d0c4a3',skin:'#ba8b68',skinLight:'#e0b18a',skinShade:'#98664e',hair:'#302f32'}},
  lu: {role:'clerk', c:{ink:'#33282a',trim:'#ba865a',light:'#996756',cloth:'#785145',dark:'#513c3a',shade:'#64463d',white:'#dec8a3',skin:'#c09a71',skinLight:'#dab487',skinShade:'#8e6650',hair:'#53463f'}},
  han: {role:'guard', c:{ink:'#312329',trim:'#a87d73',light:'#965967',cloth:'#704050',dark:'#4c2d3b',shade:'#583642',white:'#e0cbb2',skin:'#b68974',skinLight:'#dfb69b',skinShade:'#995d51',hair:'#33292d'}},
  luo: {role:'boat', c:{ink:'#2f3a2c',trim:'#b39961',light:'#84905b',cloth:'#596544',dark:'#394b3c',shade:'#46563a',white:'#dad0a2',skin:'#b38156',skinLight:'#cb9a67',skinShade:'#825339',hair:'#40332c'}},
  wen: {role:'clerk', c:{ink:'#3d302a',trim:'#b18b5d',light:'#bc925e',cloth:'#a57e5e',dark:'#695047',shade:'#80634a',white:'#ead4ab',skin:'#cc9c7e',skinLight:'#e2b193',skinShade:'#a37459',hair:'#42312c'}}
};
function variantClothEdges(c,id) {
  if(id==='tang'){
    ink('M118 144Q93 134 59 148Q32 155 22 145Q39 163 66 161L87 158L67 173Q96 177 121 158Z','#94614f',c.ink,1.7);
    line('M30 149Q55 158 79 151Q103 143 120 148 M67 171Q86 162 103 156','#c08862',1.4);
  } else if(id==='han'){
    ink('M126 63Q104 51 94 71Q83 89 63 97Q84 99 93 91Q84 115 62 128Q88 129 104 105Q118 90 134 87Z',c.hair,c.ink,1.9);
    line('M118 67Q104 66 96 82Q85 110 74 122','#8c655e',1.25);
  } else if(id==='lu'){
    ink('M114 147Q93 139 77 157Q59 179 59 239Q59 274 36 310Q76 295 86 262L105 208Z',c.dark,c.ink,1.7);
    line('M86 159Q68 181 68 223Q66 272 50 294',c.trim,1.5);
  }
}
function variantFace(c,id) {
  if(id==='luo'){ neckFace(c,'boat'); ink('M151 121Q170 127 188 127Q186 137 176 142L166 142Q158 140 151 134Z','#503f33',c.ink,1.1);line('M156 123Q166 127 184 129','#8c7460',1); return; }
  const female=id==='han'||id==='wen'||id==='tang';
  const old=id==='cheng'||id==='lu';
  ink('M132 127Q150 114 168 127L173 145Q154 158 139 148L129 142Z',c.skinShade,c.ink,1.6);
  const d=female?'M129 82Q142 65 170 67Q188 72 188 93L184 108L194 117L187 121L189 126Q182 145 167 144Q151 140 140 128Q130 120 128 107Z':'M123 80Q139 63 170 67Q188 71 190 89L187 108L196 118L187 124L189 136Q177 149 163 145Q146 141 135 129Q125 120 123 105Z';
  ink(d,grad(125,91,193,141,[[0,c.skinShade],[.5,c.skinLight],[.76,c.skin],[1,c.skinShade]]),c.ink,2.05);
  ink('M133 112Q124 99 120 106L119 113Q125 122 132 118Z',c.skin,c.ink,1.35);
  line('M123 110Q129 108 130 114',c.skinShade,1.1);
  ink(female?'M162 100Q170 97 181 98L182 101Q174 100 163 103Z':'M160 98Q173 93 184 98L183 103Q169 100 161 103Z',c.hair);
  line('M165 107Q177 103 182 105 M179 118L188 121',c.ink,1.2);
  oval(177.2,106.8,1.9,2.65,c.ink);
  line('M174 128Q180 129 187 127',female?'#853f42':c.ink,1.35);
  if(female){line('M169 126Q178 124 184 125','#a86159',.8);line('M151 118L163 119','#b97869',1.5);}
  if(old){line('M160 110q3 1 8 1 M157 115l6 3 M174 123l4 -1 M167 127l-2 6',c.skinShade,1.1);}
  if(id==='lu'||id==='cheng'){
    ink(id==='lu'?'M143 115Q148 124 161 130Q171 124 186 131L185 137Q175 142 173 159L159 169Q160 155 150 148Q142 137 143 115Z':'M143 118Q154 128 164 132Q173 126 187 130L186 139Q177 151 159 152Q147 140 143 118Z',id==='lu'?'#a69a7e':'#786b5b',c.ink,1.5);
    line(id==='lu'?'M151 130Q155 143 163 150L160 163 M164 134Q173 133 183 132':'M150 126Q155 142 163 144 M164 134Q174 130 184 133',id==='lu'?'#e1cc9e':'#af9777',1.1);
  }
  if(id==='lu'){
    ink('M110 87L117 54L129 46Q137 36 134 23L145 17L161 28L179 26L189 44L184 79L194 84L183 91Q155 78 110 91Z','#563933',c.ink,2.3);
    ink('M119 77L124 54L144 42L144 25L157 35L175 34L181 47L177 72Q150 71 119 77Z','#765749');
    line('M116 81Q154 73 187 81 M126 58Q151 50 180 50 M138 29Q145 37 148 45','#cb9c67',1.55);
    ink('M126 89Q104 110 112 149Q109 182 100 204Q115 190 121 149Q117 122 137 87Z','#884b41',c.ink,1);
    line('M119 107Q113 131 115 157L104 198',c.trim,1.2);
  } else if(id==='cheng'){
    ink('M115 102Q104 90 108 70Q113 54 129 46Q160 37 182 56L190 76Q173 74 163 85L142 93L133 109Z','#4b4543',c.ink,2.3);
    ink('M107 77Q104 61 123 47Q155 33 177 51L188 63L185 74Q180 59 168 57L159 78Q139 71 124 92L113 90Z','#7a6659',c.ink,2.15);
    line('M112 71Q133 48 165 50L177 56 M117 79Q131 64 157 64 M157 49Q165 55 166 64','#bc9b6b',1.45);
    ink('M108 90L124 82L130 92L123 105L117 127L109 124Z','#62534a',c.ink,1.6);
    for(let j=0;j<3;j++)oval(111+j*3.9,94+j*4,1.45,1.6,'#c4a070');
  } else {
    ink('M121 104Q109 94 114 77Q117 59 133 52Q147 44 169 52Q185 58 189 77L185 85Q164 71 148 90L142 107L132 114Z',c.hair,c.ink,2.2);
    ink(id==='wen'?'M127 64Q114 49 125 36Q136 26 145 36L156 46L149 62Z':'M135 62Q124 50 132 37Q141 24 156 35L161 55Z',c.hair,c.ink,1.8);
    line('M125 83Q145 64 174 64 M128 71Q140 59 157 59 M133 46Q144 41 152 46',c.trim,1.25);
    ink('M124 77Q149 62 179 65L186 72Q159 69 129 83Z',id==='tang'?'#a06c58':id==='wen'?'#947354':'#955463',c.ink,.9);
    if(id==='wen'){line('M104 60Q117 53 141 49','#c3a169',2.1);oval(106,60,4,3.6,'#a86c54');}
    if(id==='tang'){ink('M119 80Q101 79 87 88L102 91Q93 97 80 96Q101 106 121 91Z','#a36f57',c.ink,1.3);line('M98 89Q110 89 119 83',c.white,1.1);}
    if(id==='han'){ink('M143 42Q147 28 168 25L168 29Q151 36 148 47Z','#b38668',c.ink,1.1);oval(166,26,3,2,'#bb8c77');}
    line('M128 113L128 125',c.trim,1.1);oval(128,127,2.15,3,c.trim);
  }
}
function variantProps(c,id) {
  if(id==='wen'){
    ctx.save();ctx.translate(209,211);ctx.rotate(-.26);
    ink('M-39 -29L32 -29L43 -20L40 26L-33 25L-43 16Z','#7f5944',c.ink,2.1);
    ink('M-37 -25Q-5 -34 0 -23Q15 -28 34 -26L35 21Q15 15 0 24Q-17 16 -35 22Z','#cdb78a',c.ink,1.1);
    line('M0 -22V23 M-34 18Q-17 13 -2 19Q16 12 33 17','#927954',1.55);
    for(let j=0;j<7;j++)line('M'+(-30+(j%3))+' '+(-21+j*5)+'l'+(15+(j%2)*5)+' -.4 M8 '+(-21+j*5)+'l'+(19-(j%3))+' .75','#a08058',.85);
    ink('M18 -6L29 -7L28 4L18 5Z','#9d6651');
    ctx.restore();
  }
  if(id==='lu')accountingProp(c);
  if(id==='tang'){
    heavyWeapon(c,'boat');
    ink('M249 45Q252 38 258 35L267 20L274 19L273 25Q274 47 259 54Z',grad(248,23,273,48,[[0,'#dbd1a9'],[.6,'#92785d'],[1,'#687268']]),c.ink,2.15);
    line('M261 47Q270 37 272 23','#e9cd9c',1.65);
  }
  if(id==='luo')heavyWeapon(c,'boat');
  if(id==='cheng'){
    heavyWeapon(c,'boss');line('M221 197L215 213','#edc996',1.6);
  }
  if(id==='han'){
    heavyWeapon(c,'guard');
    ink('M182 259L192 256L188 272Q182 278 174 275Q183 267 182 259Z','#8d5361',c.ink,1.1);
  }
}
function variant(id, c, k) {
  variantClothEdges(c,id);legs(c,k);robes(c,k);
  variantFace(c,id);variantProps(c,id);sleeves(c,k);
  if(id==='luo'){
    ink('M93 225Q117 221 117 235Q117 251 108 253Q99 254 98 244Q94 225 113 225Q124 224 121 239Q118 251 111 252Z',null,'#b59c64',2);
    line('M95 229Q101 228 104 240 M99 230Q108 233 107 247','#d0b680',1.3);
  }
  if(id==='cheng'){
    ink('M100 155L108 152L116 157L115 169L108 177L99 168Z','#91744f',c.ink,1.1);
    line('M103 156L112 163L109 171 M112 156L103 165','#d0b080',1.0);
  }
}

const gearPainting = {
  iron:{role:'blade',tone:'#9e8d76'}, oar:{role:'oar',tone:'#9e774f'}, abacus:{role:'abacus',tone:'#785744'},
  cloth_guard:{role:'coat',tone:'#436651'}, cloth_boat:{role:'vest',tone:'#958463'}, cloth_clerk:{role:'coat',tone:'#9d835b'},
  reed:{role:'blade',tone:'#688873'}, tide:{role:'ruler',tone:'#a37c4c'}, wader:{role:'vest',tone:'#537464'},
  harness:{role:'shoulder',tone:'#8d633f'}, goldblade:{role:'blade',tone:'#8b613e'}, redmail:{role:'mail',tone:'#736464'}
};
function itemGear(id){
  const A=160; const canvas=make(A,A); rand=seed(1119+Object.keys(gearPainting).indexOf(id)*71);
  const {role,tone}=gearPainting[id];
  const shadow=ctx.createRadialGradient(80,133,1,80,133,63);
  shadow.addColorStop(0,'rgba(45,36,29,.25)');shadow.addColorStop(1,'rgba(45,36,29,0)');
  ctx.save();ctx.translate(0,133);ctx.scale(1,.16);ctx.translate(0,-133);rect(13,70,134,131,shadow);ctx.restore();
  if(role==='blade'){
    ink(id==='goldblade'?'M49 111 Q85 61 112 21Q126 13 143 14Q137 41 122 65Q93 97 64 122Z':'M48 114Q83 69 113 31L132 16Q128 39 120 54Q98 88 64 121Z',
        grad(51,120,141,16,[[0,'#68726a'],[.38,'#969e90'],[.76,'#d6c7a1'],[1,'#a8a890']]),'#383c32',2);
    line('M61 115Q96 82 119 48Q126 31 133 16',id==='goldblade'?'#dfad65':'#f2dbac',2.35);
    line('M59 109Q94 72 113 42', '#6b766e',1.3);
    ink('M45 112L64 123L36 150L22 143Z',tone,'#44332a',2.05);
    for(let i=0;i<4;i++)line('M'+(25+i*5)+' '+(140-i*5)+'l12 4',id==='reed'?'#c4af75':'#d2a575',1.35);
    ink('M43 104L72 120L65 125L39 113Z',id==='goldblade'?'#b59056':id==='reed'?'#63806c':'#8e704f','#493c30',1.5);
    if(id==='reed')line('M50 105Q46 125 60 134Q66 143 56 147','#784c39',1.65);
  } else if(role==='oar'){
    ink('M67 93L121 20Q126 14 131 19Q137 22 132 29L78 101Q64 120 58 134Q44 152 28 145L24 141Q21 132 28 121Q54 106 67 93Z',
      grad(21,133,135,18,[[0,'#6e533c'],[.23,'#a88653'],[.55,'#b2965e'],[1,'#e0b77a']]),'#533e2d',2);
    line('M31 137Q37 128 54 116Q74 101 83 88L131 20 M35 141Q46 132 55 125','#d3a66c',1.4);
    for(let i=0;i<4;i++)line('M'+(63+i*4)+' '+(96-i*4)+'l10 4','#755d43',1.25);
  } else if(role==='abacus') {
    ctx.save();ctx.translate(81,77);ctx.rotate(-.22);ctx.scale(1.15,1.5);
    ink('M-40 -18L40 -20L41 25L-41 27Z',tone,'#382b22',2);
    ink('M-33 -11L33 -14L34 19L-34 20Z','#473a30','#ac815a',1.4);
    for(let i=0;i<7;i++){
      const x=-27+i*9;line('M'+x+' -12L'+(x+1)+' 19','#c5a16b',1.1);
      for(const yy of [-8,7+i%2*2,16]){oval(x,yy,3.5,2.6,'#a5754c');line('M'+(x-2)+' '+(yy-.8)+'h4','#cf9d6d',.65);}
    }
    line('M-39 -16L39 -17 M-39 24L39 21 M-34 0L34 -1','#bd885b',1.6);
    ctx.restore();
  } else if(role==='ruler'){
    ink('M36 127L115 16L132 17L138 25L58 142L37 141Z',grad(36,143,137,16,[[0,'#71573e'],[.35,'#988356'],[.75,'#c5a876'],[1,'#a37c4c']]),'#514234',2.2);
    ink('M37 127L115 16L126 19L45 132Z','#b89968');
    line('M47 135L130 20 M54 140L134 26','#e1bb7d',1.65);
    for(let i=0;i<15;i++)line('M'+(48+5*i)+' '+(132-7.25*i)+'l'+(i%3===0?8:5)+' 3','#66523c',1.05);
    oval(119,26,3.7,4,'#6f5a3e');
  } else if(role==='coat'||role==='vest'||role==='mail'||role==='shoulder'){
    const body=role==='shoulder'?'M79 33L43 31Q20 34 14 62L25 88L48 79L47 117Q77 128 113 118L115 89L139 81L148 59Q136 36 114 34L89 36Z':role==='vest'?'M49 31L67 28L79 45L96 27L114 34L112 51Q115 58 127 63L124 119Q78 141 38 117L34 65Q47 56 47 45Z':'M61 25L74 28L80 40L92 26L104 27L128 42L147 75L127 94L112 76L120 132Q77 145 39 132L48 76L35 93L15 75L32 44Z';
    ink(body,grad(17,34,136,126,[[0,'#413d32'],[.27,tone],[.59,tone],[1,'#5d5141']]),'#463c31',2.25);
    ctx.save();ctx.clip(new Path2D(body));
    if(role==='mail'){
      for(let j=0;j<20;j++)for(let i=0;i<23;i++){
        const x=16+i*6+(j%2)*3,y=33+j*5.2;
        line('M'+(x-3)+' '+y+'q3 -5 6 0q-3 5 -6 0Z',(i+j)%3===0?'#aa9b80':'#524c44',.62);
      }
      line('M34 44L49 82L39 132 M128 43L112 80L120 131 M59 27L80 52L103 29','#985a47',2.6);
    } else {
      for(let j=0;j<1600;j++){const x=22+rand()*117,y=24+rand()*115;line('M'+x+' '+y+'l'+(rand()*4-2)+' '+(rand()*2-1),j%2?'rgba(245,217,153,.12)':'rgba(47,48,39,.15)',.4+rand()*.55);}
      line('M41 65Q49 84 47 102L45 127 M111 75Q109 94 115 123 M44 109Q74 125 111 111','#4a4a3a',1.65);
      line('M47 113Q74 125 109 115','#ae8756',1.05);
      if(role==='shoulder'){
        ink('M18 62Q37 34 60 41L62 64Q52 70 26 79Z','#98734c','#553f32',1.62);
        ink('M139 64Q129 42 110 42L101 62Q117 72 136 76Z','#927051','#553f32',1.62);
        line('M24 63Q37 55 57 52 M108 52Q123 53 135 63','#d2ac71',1.25);
      }
    }
    ctx.restore();
    const trim=id==='redmail'?'#a46c56': '#ba9a6a';
    ink('M60 26Q68 27 75 30 L81 42 L91 28L101 27 Q94 44 83 56L75 55Z',trim,'#634b3e',1.35);
    line('M70 31L81 48L111 73L111 120 M81 48L69 68L69 118',trim,1.7);
    if(id==='wader'||id==='redmail')for(let i=0;i<5;i++){line('M69 '+(69+i*10)+'L97 '+(70+i*10),trim,1.4);oval(95,70+i*10,2.6,2.1,trim);}
    if(role==='vest')line('M50 32Q54 57 39 65 M112 36Q108 51 123 63','#bba77a',1.7);
    if(role==='coat')line('M19 76L35 86 M124 87L143 76',trim,1.8);
  }
  rawGrain(.24,A,A);
  return canvas;
}
