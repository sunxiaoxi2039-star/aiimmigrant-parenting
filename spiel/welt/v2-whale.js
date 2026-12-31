/* 新路线 大鲸鱼跃出(世界 v2 公共):座头鲸照真的做——冲出水面、半空翻身喷气、侧身砸回水里,一轮一轮循环。普通 <script>,不 import:
   const Wh=V2.whale(THREE,{L,at,dir,rollSign,period,start,ocean,env,moon,renderer,seed,tw,wind,blow,blowYaw})
     blow:{x,z} 换气喷水的位置(本地米,x 顺着 dir,z 往右手边),默认砸水点再往前 0.35 体长
     →  {group,tick(sec,camera),pose(ct),T:{tb,tc,tAp,tImp,period,L},body,fins,particles,count}
   身子:按座头鲸体型表放样(头扁、背圆、尾柄有棱),一张皮 120×64 段,10 根骨头蒙皮。
   胸鳍:体长三分之一,前缘一排疙瘩;尾叶:中间有缺口、后缘锯齿、肚面黑白花。
   皮:代码画 1024×512 的颜色+凹凸——背黑肚白、喉褶、头上的疙瘩和藤壶、抓痕,法线贴图跟着走。
   动作:照 Segre 2020 的实测——65° 冲出、半空滚 105°、侧身砸下;速度按体长缩放。
   水:冲出时的水帘、身上往下淌的水、鳍上滴水、喷气、砸下去的水花和水雾,全部预先算好,GPU 按时间回放。
   和海面联动:冲出、砸下各给海面一圈波纹,身子在水里时海面跟着鼓、起白沫。 */
(function(root){
const D2R=Math.PI/180,TAU=Math.PI*2;
const ss=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const gs=x=>Math.exp(-x*x);   // 高斯;JS 里 -(x)**2 是语法错
const wrapA=a=>{a=(a+Math.PI)%TAU;if(a<0)a+=TAU;return a-Math.PI;};
/* 体型表:离吻端多远(×L)、背高、肚深、半宽(×L);中间用 Hermite 样条连 */
const PROF=[[0,0,0,0],[.03,.016,.028,.044],[.06,.027,.046,.060],[.10,.041,.065,.071],[.15,.057,.083,.079],
 [.20,.072,.096,.082],[.26,.082,.105,.087],[.33,.090,.108,.089],[.40,.093,.104,.088],[.48,.091,.096,.084],
 [.56,.086,.084,.076],[.64,.076,.068,.063],[.72,.062,.052,.046],[.80,.047,.040,.031],[.86,.036,.033,.022],
 [.91,.026,.025,.016],[.94,.018,.017,.020],[.97,.010,.010,.022]];
const PT=PROF.map((r,k)=>{const o=[0,0,0,0];for(let c=1;c<4;c++){
  if(k===0)o[c]=0;else if(k===1)o[c]=r[c]/.06;
  else if(k===PROF.length-1)o[c]=(r[c]-PROF[k-1][c])/(r[0]-PROF[k-1][0]);
  else o[c]=.5*((r[c]-PROF[k-1][c])/(r[0]-PROF[k-1][0])+(PROF[k+1][c]-r[c])/(PROF[k+1][0]-r[0]));}return o;});
function prof(s){
  if(s<=.03){const f=Math.sqrt(Math.max(0,s)/.03);return [s,PROF[1][1]*f,PROF[1][2]*f,PROF[1][3]*f];}
  if(s>=.97){const r=PROF[PROF.length-1];return [s,r[1],r[2],r[3]];}
  let k=1;while(PROF[k+1][0]<s)k++;
  const a=PROF[k],b=PROF[k+1],h=b[0]-a[0],t=(s-a[0])/h,t2=t*t,t3=t2*t,h00=2*t3-3*t2+1,h10=t3-2*t2+t,h01=3*t2-2*t3,h11=t3-t2,out=[s];
  for(let c=1;c<4;c++)out.push(Math.max(.001,h00*a[c]+h10*h*PT[k][c]+h01*b[c]+h11*h*PT[k+1][c]));return out;}
const ram=(a,b)=>Math.PI*(3*(a+b)-Math.sqrt((3*a+b)*(a+3*b)));   // 椭圆周长近似
const perim=s=>{const p=prof(s);return .5*ram(p[3],p[1])+.5*ram(p[3],p[2]);};
function mkNoise(seed){
  const hash=(x,y)=>{let h=(Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(seed,1442695041))|0;
    h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;};
  const md=(a,p)=>p?((a%p)+p)%p:a;
  function vn(x,y,px,py){const xi=Math.floor(x),yi=Math.floor(y),fx=x-xi,fy=y-yi,ux=fx*fx*(3-2*fx),uy=fy*fy*(3-2*fy);
    const x0=md(xi,px),x1=md(xi+1,px),y0=md(yi,py),y1=md(yi+1,py),a=hash(x0,y0),b=hash(x1,y0),c=hash(x0,y1),d=hash(x1,y1);
    return a+(b-a)*ux+(c-a)*uy+(a-b-c+d)*ux*uy;}
  function fbm(x,y,px,py,oc){let s=0,a=1,n=0;for(let i=0;i<oc;i++){s+=a*vn(x,y,px,py);n+=a;a*=.5;x*=2;y*=2;px*=2;py*=2;}return s/n;}
  return {vn,fbm};}

function whale(THREE,o){
  o=o||{};const L=o.L||14,lam=L/14,sl=Math.sqrt(lam),CG=.42,G=9.8;
  const period=o.period||12,rs=o.rollSign||-1,start=o.start||0;const O=o.ocean,renderer=o.renderer,env=o.env||null;
  const dir=o.dir||{x:1,z:0},at=o.at||{x:0,z:0},psi=Math.atan2(-dir.z,dir.x);
  let sd=o.seed||5;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647,R=(a,b)=>a+(b-a)*rnd();
  const {vn,fbm}=mkNoise(17);const group=new THREE.Group(),rig=new THREE.Group();group.add(rig);
  const lin=c=>c.map(v=>Math.pow(v/255,2.2)),ad=(a,b)=>Math.abs(wrapA(a-b));
  /* 时间轴(秒,一轮内):tb 吻端破水,tc 重心出水,tAp 最高点,tImp 砸水 */
  const tb=3.0,th0=65*D2R,th1=15*D2R,vy=9*sl,vx=vy/Math.tan(th0);
  const tc=tb+CG*L*Math.sin(th0)/vy,tAp=tc+vy/G,yAp=vy*vy/(2*G);
  const tImp=tAp+Math.sqrt(2*(yAp-.1*L)/G),xImp=vx*(tImp-tc),yImp=.1*L,vyImp=vy-G*(tImp-tc);
  /* 砸水以后:沉下去把身子翻正,慢慢浮上来,鲸背露出水面,头顶气孔换气(tB),再拱背潜下去(tD→tE)。
     气孔在吻端后 0.2 身长、背高 0.072L,换气时抬头 4° 让气孔高出水面 0.5 米、跟着浪起伏、尾柄留在水下;喷气点 blow 就是气孔,重心由它反推;浮上来的朝向偏向喷气点,最多偏 34°;blowYaw 可直接给(本地弧度,0＝和跃出同向) */
  const tB=tImp+4.2,bx=o.blow?o.blow.x:xImp+.35*L,bz=o.blow?o.blow.z:0,HB=.22*L,
    psS=o.blowYaw!=null?o.blowYaw:Math.max(-.6,Math.min(.6,Math.atan2(-bz,bx-xImp))),hx=Math.cos(psS),hz=-Math.sin(psS),vs=.8*sl,
    yS=.5-.0874*L,yBH=yS+.072*L+HB*Math.sin(4*D2R),tR0=tImp+1.2,tS=tB-.5,tE=Math.min(tB+3.8,period-.4),tD=Math.min(tB+1.8,tE-1.4),cxB=bx-HB*hx,czB=bz-HB*hz;

  /* ---- 身子:θ=0 朝 +z,90° 朝背;头朝 +x,原点在重心 ---- */
  const finShape=s=>s<.6||s>.69?0:s<.655?Math.pow((s-.6)/.055,1.5):Math.pow(Math.max(0,1-(s-.655)/.035),.7);   // 小背鳍
  function ring(s,th){const p=prof(s),e=2/(2+.6*(1-ss(.12,.3,s))),c=Math.cos(th),sn=Math.sin(th);let y,z;
    if(sn>=0){y=p[1]*Math.pow(sn,e);z=p[3]*Math.sign(c)*Math.pow(Math.abs(c),e);}else{y=p[2]*sn;z=p[3]*c;}
    const dt=ad(th,Math.PI/2),db=ad(th,-Math.PI/2),kr=ss(.72,.84,s)*(1-ss(.93,.97,s));
    y+=kr*(.010*gs(dt/.3)-.008*gs(db/.3));   // 尾柄上下的棱
    y+=.006*gs((s-.6)/.04)*gs(dt/.5)+.022*finShape(s)*gs(dt/.16);
    let x=CG-s;if(sn<0)x+=.006*(1-ss(0,.12,s))*(-sn);return [x*L,y*L,z*L];}
  const WN=[[.12,2],[.27,1],[.42,0],[.56,5],[.68,6],[.79,7],[.88,8],[.935,9]];
  function wts(s){if(s<=WN[0][0])return [WN[0][1],WN[0][1],1,0];if(s>=WN[7][0])return [9,9,1,0];
    let k=0;while(WN[k+1][0]<s)k++;const f=(s-WN[k][0])/(WN[k+1][0]-WN[k][0]);return [WN[k][1],WN[k+1][1],1-f,f];}
  /* 骨头:0 重心、1 颈、2 头、3/4 左右胸鳍、5–9 尾柄到尾叶 */
  const B=[];const mk=(x,y,z,par)=>{const b=new THREE.Bone();b.position.set(x*L,y*L,z*L);if(par!=null)B[par].add(b);B.push(b);};
  mk(0,0,0);mk(.15,0,0,0);mk(.15,0,0,1);mk(-.04,-.055,.07,1);mk(-.04,-.055,-.07,1);
  mk(-.14,0,0,0);mk(-.12,0,0,5);mk(-.11,0,0,6);mk(-.09,0,0,7);mk(-.055,0,0,8);
  const NS=120,NT=64,RW=NT+1,st=[];for(let i=0;i<=NS;i++){const u=i/NS;st.push(.97*(.4*u+.6*(1-Math.cos(Math.PI*u))/2));}
  const nV=(NS+1)*RW+RW+1,pos=new Float32Array(nV*3),uv=new Float32Array(nV*2),si=new Uint16Array(nV*4),sw=new Float32Array(nV*4);let vi=0;
  const put=(p,u,v,w)=>{pos.set(p,vi*3);uv[vi*2]=u;uv[vi*2+1]=v;si[vi*4]=w[0];si[vi*4+1]=w[1];sw[vi*4]=w[2];sw[vi*4+1]=w[3];vi++;};
  for(let i=0;i<=NS;i++){const s=st[i],w=wts(s);for(let j=0;j<=NT;j++)put(ring(s,j/NT*TAU),s/.97,j/NT,w);}
  const cap0=vi;{const w=wts(.97);for(let j=0;j<=NT;j++)put(ring(.97,j/NT*TAU),.99,j/NT,w);}
  const capC=vi;put([(CG-.97)*L,0,0],1,.5,[9,9,1,0]);
  const idx=[];for(let i=0;i<NS;i++)for(let j=0;j<NT;j++){const a=i*RW+j,b=a+RW;idx.push(a,a+1,b,b,a+1,b+1);}
  for(let j=0;j<NT;j++)idx.push(capC,cap0+j,cap0+j+1);
  const bg=new THREE.BufferGeometry();bg.setAttribute('position',new THREE.BufferAttribute(pos,3));bg.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  bg.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(si,4));bg.setAttribute('skinWeight',new THREE.BufferAttribute(sw,4));
  bg.setIndex(idx);bg.computeVertexNormals();
  const nrm=bg.attributes.normal.array;
  for(let i=0;i<=NS;i++){const a=i*RW*3,b=(i*RW+NT)*3,x=nrm[a]+nrm[b],y=nrm[a+1]+nrm[b+1],z=nrm[a+2]+nrm[b+2],l=Math.hypot(x,y,z)||1;   // 接缝处法线合一
    nrm[a]=nrm[b]=x/l;nrm[a+1]=nrm[b+1]=y/l;nrm[a+2]=nrm[b+2]=z/l;}
  {let x=0,y=0,z=0;for(let j=0;j<=NT;j++){x+=nrm[j*3];y+=nrm[j*3+1];z+=nrm[j*3+2];}const l=Math.hypot(x,y,z)||1;
    for(let j=0;j<=NT;j++){nrm[j*3]=x/l;nrm[j*3+1]=y/l;nrm[j*3+2]=z/l;}}
  for(let k=cap0;k<=capC;k++){nrm[k*3]=-1;nrm[k*3+1]=0;nrm[k*3+2]=0;}
  bg.computeTangents();
  {const Tg=bg.attributes.tangent.array;for(let k=0;k<nV;k++){if(Math.hypot(Tg[k*4],Tg[k*4+1],Tg[k*4+2])>1e-6)continue;   // 吻端/尾端退化处补切线
    const nx=nrm[k*3],ny=nrm[k*3+1],nz=nrm[k*3+2];let tx=-nz,ty=0,tz=nx;if(Math.hypot(tx,tz)<1e-3){tx=ny;ty=-nx;tz=0;}
    const l=Math.hypot(tx,ty,tz)||1;Tg[k*4]=tx/l;Tg[k*4+1]=ty/l;Tg[k*4+2]=tz/l;Tg[k*4+3]=1;}}

  /* ---- 鳍:两面各一张,a 展向、b 弦向;顶点色画花纹 ---- */
  const fp=[],fc=[],fu=[],fsi=[],fsw=[],fi=[],finDrip=[];
  function sheet(NA,NB,f,bone,drip){for(const side of [1,-1]){const s0=fp.length/3,W=NB+1,ix=(ia,k)=>s0+ia*W+k;
      for(let ia=0;ia<=NA;ia++){const a=ia/NA;for(let k=0;k<=NB;k++){const b=(1-Math.cos(Math.PI*k/NB))/2,r=f(a,b,side);
        fp.push(...r.p);fc.push(...r.c);fu.push(r.p[2]/1.5,r.p[0]/1.5);fsi.push(bone,0,0,0);fsw.push(1,0,0,0);
        if(side<0&&drip(a,b))finDrip.push(fp.length/3-1,bone);}}
      const A=ix(NA>>1,NB>>1),Bq=ix((NA>>1)+1,NB>>1),C=ix(NA>>1,(NB>>1)+1);
      const e1=[0,1,2].map(c=>fp[Bq*3+c]-fp[A*3+c]),e2=[0,1,2].map(c=>fp[C*3+c]-fp[A*3+c]),flip=(e1[2]*e2[0]-e1[0]*e2[2])*side<0;
      for(let ia=0;ia<NA;ia++)for(let k=0;k<NB;k++){const a=ix(ia,k),b=ix(ia+1,k),c=ix(ia,k+1),d=ix(ia+1,k+1);
        if(!flip)fi.push(a,b,c,b,d,c);else fi.push(a,c,b,b,c,d);}}}
  const naca=b=>5*(.2969*Math.sqrt(b)-.126*b-.3516*b*b+.2843*b**3-.1036*b**4);
  const FW=lin([186,190,194]),FD=lin([42,46,54]),FK=lin([38,42,50]),mix3=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  for(const zs of [1,-1]){const R0=[(CG-.31)*L,-.055*L,.07*L];   // 胸鳍:长三分之一体长,前缘 9 个疙瘩
    sheet(120,12,(a,b,side)=>{const ph=(a-.1)/.83*9;const tk=ph>0&&ph<9?.0032*L*(1-.55*a)*Math.pow(.5-.5*Math.cos(TAU*ph),1.4):0;
      const xle=R0[0]+.025*L-.04*L*a*a+tk,ch=Math.max(.004,.07*Math.sqrt(Math.max(0,1-Math.pow(a,2.5)))*(1-.25*a))*L,T=Math.min(.016*L*(1-.6*a),.25*ch);
      const p=[xle-(ch+tk)*b,R0[1]+side*T*naca(b),zs*(R0[2]+.30*L*a)];let c=mix3(FW,FD,ss(.26,.1,a)*.9);
      if(side>0)c=mix3(c,FD,ss(.55,.75,fbm(a*7+(zs>0?0:13),b*3,0,0,3))*.7);else c=mix3(c,FD,ss(.62,.8,fbm(a*13+(zs>0?5:21),b*5,0,0,3))*.4);c=mix3(c,FD,ss(.9,1,b)*.35+Math.min(1,tk/(.0032*L))*.3);c=c.map(v=>v*(.92+.16*fbm(a*40+7,b*9,0,0,2)));return {p,c};},
      zs>0?3:4,(a,b)=>b>.7||a>.85);}
  sheet(64,14,(a,b,side)=>{const e=2*a-1,ae=Math.abs(e),xle=-.50*L-.10*L*Math.pow(ae,1.6),   // 尾叶:中间缺口、后缘锯齿、肚面黑白花
      ch=Math.max(.002,.075*Math.pow(Math.max(0,1-Math.pow(ae,2.2)),.6)*(1+.35*Math.sin(Math.PI*ae)))*L,
      cut=.022*L*gs(e/.07)+.0025*L*Math.sin(40*e)*ae,T=Math.min(.016*L*(1-.75*ae),.3*ch);
    const p=[xle-(ch-cut)*b,side*T*naca(b),e*.15*L];let c=FK;
    if(side<0){const n=fbm(a*9,b*4,0,0,3);c=mix3(FW,FK,Math.max(ss(.5,.62,n),ss(.82,.95,b),ss(.18,.05,ae)*.8,ss(.06,0,b)*.6));}
    return {p,c};},9,(a,b)=>b>.75);
  const fg=new THREE.BufferGeometry();fg.setAttribute('position',new THREE.Float32BufferAttribute(fp,3));fg.setAttribute('color',new THREE.Float32BufferAttribute(fc,3));
  fg.setAttribute('uv',new THREE.Float32BufferAttribute(fu,2));fg.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(fsi,4));fg.setAttribute('skinWeight',new THREE.Float32BufferAttribute(fsw,4));
  fg.setIndex(fi);fg.computeVertexNormals();

  /* ---- 皮:u 沿身子(米)、v 绕一圈;HF 高度(米)→法线贴图,AL 颜色(0–255,sRGB) ---- */
  const TW=o.tw||1024,TH=TW>>1,HF=new Float32Array(TW*TH),AL=new Float32Array(TW*TH*3),cS=new Float32Array(TW),cR=new Float32Array(TW);
  for(let i=0;i<TW;i++){cS[i]=(i+.5)/TW*.97;cR[i]=Math.max(.01,perim(cS[i])*L/TAU);}
  const thM=s=>(-45*Math.pow(Math.max(0,1-s/.25),1.5)-5)*D2R,DK=[40,44,52],WH=[192,198,202],BAR=[214,212,200];   // thM:嘴线在哪个角度
  for(let i=0;i<TW;i++){const s=cS[i],tm=thM(s),mOn=ss(.262,.238,s);
    for(let jj=0;jj<TH;jj++){const v=(jj+.5)/TH,th=v*TAU,thd=th/D2R,db=ad(th,-Math.PI/2),k=jj*TW+i;
      const m1=fbm(s*26,v*18,0,18,4),m2=vn(s*300,v*220,0,220),m3=fbm(s*14,v*10,0,10,3);
      const lum=.8+.4*m1+.1*(m2-.5);let r=DK[0]*lum,g=DK[1]*lum,b=DK[2]*lum,h=0;
      let edge=65*D2R;if(s<.27)edge=Math.min(edge,Math.PI/2+tm-.2);const en=(m3-.5)*.55;
      let wv=ss(edge+.1,edge-.1,db+en)*(1-ss(.38,.52,s+en*.15))*ss(.004,.03,s);   // 肚皮白,边缘碎
      if(wv>0){wv*=1-ss(.6,.72,fbm(s*150,v*96,0,96,2))*(.8-.65*ss(.55,.95,wv));const wl_=.88+.2*m1;r+=(WH[0]*wl_-r)*wv;g+=(WH[1]*wl_-g)*wv;b+=(WH[2]*wl_-b)*wv;}
      let pl=ss(.012,.06,s)*(1-ss(.42,.5,s))*ss(58*D2R,50*D2R,db);if(s<.27)pl*=ss(Math.PI/2+tm-.04,Math.PI/2+tm-.14,db);
      if(pl>0){const td=thd+1.2*Math.sin(37*s)+.8*Math.sin(91*s+.3*th),q=(td-212)/(116/28),f=q-Math.floor(q)-.5,gr=gs(f/.13);   // 喉褶 28 道
        h-=.016*lam*pl*gr;const dk=1-.22*pl*gr;r*=dk;g*=dk;b*=dk;}
      if(mOn>0)for(let sg=1;sg>=-1;sg-=2){const dm=wrapA(sg>0?th-tm:(Math.PI-tm)-th)*cR[i];   // 嘴线
        h+=mOn*(-.03*lam*gs(dm/(.03*lam))+.012*lam*gs((dm+.07*lam)/(.03*lam)));
        const dk=1-.7*mOn*gs(dm/(.025*lam));r*=dk;g*=dk;b*=dk;}
      h+=.0024*lam*(m2-.5)+.004*lam*(m1-.5);
      HF[k]=h;AL[k*3]=r;AL[k*3+1]=g;AL[k*3+2]=b;}}
  function bump(s0,t0,ra,rb,hh,paint){   // 皮上一个鼓包/凹坑:ra 沿身子、rb 绕圈(米);paint>0 涂藤壶色、<0 压暗
    const i0=Math.max(0,Math.floor((s0*L-ra)/(.97*L)*TW)),i1=Math.min(TW-1,Math.ceil((s0*L+ra)/(.97*L)*TW)),jc=Math.round(wrapA(t0)/TAU*TH-.5);
    for(let i=i0;i<=i1;i++){const ds=(cS[i]-s0)*L/ra;if(ds*ds>=1)continue;const rows=Math.min(TH/2-1,Math.ceil(rb/cR[i]/TAU*TH)+1);
      for(let dj=-rows;dj<=rows;dj++){const jj=((jc+dj)%TH+TH)%TH,th=(jj+.5)/TH*TAU,dt=wrapA(th-t0)*cR[i]/rb,d2=ds*ds+dt*dt;if(d2>=1)continue;
        const w=(1-d2)*(1-d2),k=jj*TW+i;HF[k]+=hh*w;
        if(paint>0){const f=paint*w;for(let c=0;c<3;c++)AL[k*3+c]+=(BAR[c]-AL[k*3+c])*f;}
        else if(paint<0){const f=1+paint*w;AL[k*3]*=f;AL[k*3+1]*=f;AL[k*3+2]*=f;}}}}
  const tub=(s,t,big)=>{const r=(big?.075:.05)*lam;bump(s,t,r,r,(big?.04:.032)*lam,rnd()<.35?.55:0);};   // 头上的疙瘩
  const Rp=s=>perim(s)*L/TAU;
  for(let n=0;n<8;n++)tub(.016+.024*n,Math.PI/2+(rnd()-.5)*.06);
  for(const side of [1,-1])for(let n=0;n<6;n++)tub(.03+.03*n,Math.PI/2+side*(.35+.1*rnd()));
  for(let n=0;n<25;n++)tub(.008+.062*rnd(),-Math.PI/2+(rnd()-.5)*80*D2R,true);
  for(let n=0;n<10;n++){const s=.03+.19*n/9,tm=thM(s),dd=.12*lam/Rp(s);tub(s,tm-dd);tub(s,Math.PI-tm+dd);}
  for(let n=0;n<8;n++)bump(.69+.028*n,Math.PI/2,.2*lam,.09*lam,.035*lam,0);   // 背鳍后面一串骨节
  for(const sg of [1,-1])bump(.205,Math.PI/2+sg*.07*lam/Rp(.205),.14*lam,.022*lam,-.03*lam,-.5);   // 两道喷气孔
  bump(.19,Math.PI/2,.09*lam,.13*lam,.03*lam,0);
  for(const th of [9*D2R,171*D2R]){bump(.255,th,.15*lam,.1*lam,.028*lam,0);bump(.255,th,.045*lam,.028*lam,-.012*lam,-.85);}   // 眼睛
  for(let c=0;c<8;c++){const s0=.005+.085*rnd(),t0=-Math.PI/2+(rnd()-.5)*100*D2R;   // 下巴上的藤壶团
    for(let n=0;n<9;n++)bump(Math.max(.002,s0+(rnd()-.5)*.012),t0+(rnd()-.5)*.15,.025*lam,.025*lam,.02*lam,.9);}
  for(let n=0;n<6;n++)bump(R(.06,.16),-Math.PI/2+(rnd()-.5)*70*D2R,.024*lam,.024*lam,.014*lam,.5);
  const cv=document.createElement('canvas');cv.width=TW;cv.height=TH;const cx=cv.getContext('2d'),img=cx.createImageData(TW,TH);
  for(let k=0;k<TW*TH;k++){img.data[k*4]=AL[k*3];img.data[k*4+1]=AL[k*3+1];img.data[k*4+2]=AL[k*3+2];img.data[k*4+3]=255;}
  cx.putImageData(img,0,0);cx.lineCap='round';cx.lineWidth=1.1;
  for(let n=0;n<13;n++){const s0=.28+.58*rnd(),t0=(-20+200*rnd())*D2R,Rs=Math.max(.05,Rp(s0)),pu=TW/(.97*L),pv=TH/(TAU*Rs);   // 虎鲸抓痕:三四道一组
    const len=(1+1.3*rnd())*lam,an=(rnd()-.5)*1.2,cnt=3+(rnd()<.5?1:0),x0=s0/.97*TW,y0=(((t0%TAU)+TAU)%TAU)/TAU*TH,ca=Math.cos(an),sa=Math.sin(an);
    cx.strokeStyle='rgba(150,156,162,'+(.35+.3*rnd()).toFixed(2)+')';
    for(let c=0;c<cnt;c++){const off=(c-(cnt-1)/2)*.075*lam,bx=-sa*off,by=ca*off;
      const ax=(-ca*len/2+bx)*pu,ay=(-sa*len/2+by)*pv,ex=(ca*len/2+bx)*pu,ey=(sa*len/2+by)*pv,mx=(-sa*.15*len+bx)*pu,my=(ca*.15*len+by)*pv;
      for(let oy=-TH;oy<=TH;oy+=TH){cx.beginPath();cx.moveTo(x0+ax,y0+ay+oy);cx.quadraticCurveTo(x0+mx,y0+my+oy,x0+ex,y0+ey+oy);cx.stroke();}}}
  const alb=new THREE.CanvasTexture(cv);alb.colorSpace=THREE.SRGBColorSpace;alb.flipY=false;alb.wrapS=THREE.ClampToEdgeWrapping;alb.wrapT=THREE.RepeatWrapping;
  if(renderer)alb.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  const nd=new Uint8Array(TW*TH*4);
  for(let jj=0;jj<TH;jj++){const jU=(jj+1)%TH,jD=(jj-1+TH)%TH;
    for(let i=0;i<TW;i++){const iL=Math.max(0,i-1),iR=Math.min(TW-1,i+1),du=(iR-iL)*.97*L/TW,dv=2*Math.max(.004,TAU*cR[i]/TH);
      const hx=(HF[jj*TW+iR]-HF[jj*TW+iL])/du,hy=(HF[jU*TW+i]-HF[jD*TW+i])/dv,l=Math.hypot(hx,hy,1),k=(jj*TW+i)*4;
      nd[k]=(-hx/l*.5+.5)*255+.5|0;nd[k+1]=(-hy/l*.5+.5)*255+.5|0;nd[k+2]=(1/l*.5+.5)*255+.5|0;nd[k+3]=255;}}
  const nrmT=new THREE.DataTexture(nd,TW,TH,THREE.RGBAFormat);nrmT.wrapS=THREE.ClampToEdgeWrapping;nrmT.wrapT=THREE.RepeatWrapping;
  nrmT.magFilter=THREE.LinearFilter;nrmT.minFilter=THREE.LinearMipmapLinearFilter;nrmT.generateMipmaps=true;nrmT.flipY=false;nrmT.needsUpdate=true;
  const DN=128,dd=new Uint8Array(DN*DN*4),dh=(i,j)=>fbm(i/DN*8,j/DN*8,8,8,3);   // 鳍上的细纹
  for(let j=0;j<DN;j++)for(let i=0;i<DN;i++){const hx=(dh(i+1,j)-dh(i-1,j))*6,hy=(dh(i,j+1)-dh(i,j-1))*6,l=Math.hypot(hx,hy,1),k=(j*DN+i)*4;
    dd[k]=(-hx/l*.5+.5)*255+.5|0;dd[k+1]=(-hy/l*.5+.5)*255+.5|0;dd[k+2]=(1/l*.5+.5)*255+.5|0;dd[k+3]=255;}
  const det=new THREE.DataTexture(dd,DN,DN,THREE.RGBAFormat);det.wrapS=det.wrapT=THREE.RepeatWrapping;det.magFilter=THREE.LinearFilter;
  det.minFilter=THREE.LinearMipmapLinearFilter;det.generateMipmaps=true;det.needsUpdate=true;

  /* ---- 材质:湿皮＝底层半粗糙 + 一层很亮的水膜(clearcoat) ---- */
  const bodyMat=new THREE.MeshPhysicalMaterial({map:alb,normalMap:nrmT,roughness:.58,metalness:0,clearcoat:.55,clearcoatRoughness:.2,
    clearcoatNormalMap:nrmT,clearcoatNormalScale:new THREE.Vector2(.6,.6),envMap:env,envMapIntensity:1});
  const finMat=new THREE.MeshPhysicalMaterial({vertexColors:true,roughness:.55,metalness:0,clearcoat:.5,clearcoatRoughness:.22,
    normalMap:det,normalScale:new THREE.Vector2(.3,.3),side:THREE.DoubleSide,envMap:env,envMapIntensity:.7});
  const body=new THREE.SkinnedMesh(bg,bodyMat),fins=new THREE.SkinnedMesh(fg,finMat);
  body.add(B[0]);B[0].updateMatrixWorld(true);const skel=new THREE.Skeleton(B);body.bind(skel);fins.bind(skel);
  body.frustumCulled=fins.frustumCulled=false;rig.add(body,fins);

  /* ---- 动作 ---- */
  const AMP=[1.5,3,5,8,12].map(a=>a*D2R),LAG=[0,.5,1,1.5,2];
  function kin0(ct){   // → [x, y, 俯仰, 横滚, 偏航]
   if(ct<tc)return [vx*(ct-tc),vy*(ct-tc),th0,0,0];
   if(ct<tImp){const u=ct-tc,f=u/(tImp-tc);return [vx*u,vy*u-.5*G*u*u,th0+(th1-th0)*ss(0,1,f),rs*105*D2R*ss(.35,1,f),rs*8*D2R*ss(.4,1,f)];}
   const u=ct-tImp;return [xImp+vx*(1-Math.exp(-2*u))/2,yImp+vyImp*(1-Math.exp(-3*u))/3-1.2*u,th1-20*D2R*ss(0,1.5,u),rs*(105+45*ss(0,1.2,u))*D2R,rs*8*D2R];}
  const A2=kin0(tImp+2);
  function kin(ct){   // → [x, y, 俯仰, 横滚, 偏航, z]
   if(ct<tImp+1){const k=kin0(ct);k.push(0);return k;}
   let x,y,z,p,r,yw;const g=ct-tB;
   if(ct<tS){const e=ss(tR0+.8,tS,ct),ex=ss(tR0,tS,ct),sx=cxB+hx*vs*(tS-tB),sz=czB+hz*vs*(tS-tB);
     x=A2[0]+(sx-A2[0])*ex;z=sz*ex;y=A2[1]+(yS-A2[1])*e;
     p=A2[2]+(4*D2R-A2[2])*e+12*D2R*Math.sin(Math.PI*e);r=rs*150*D2R*(1-ss(tR0,tS-.8,ct));yw=rs*8*D2R+(psS-rs*8*D2R)*ss(tR0,tS-.4,ct);}
   else{const dv=ss(tD,tE,ct);x=cxB+hx*vs*g;z=czB+hz*vs*g;y=yS-3.4*sl*dv;p=4*D2R-18*D2R*ss(tD-.2,tD+1.4,ct);r=0;yw=psS;}
   const w=ss(tImp+1,tImp+2,ct);if(w>=1)return [x,y,p,r,yw,z];
   const a=kin0(ct),b=[x,y,p,r,yw,z];a.push(0);return a.map((v,i)=>v+(b[i]-v)*w);}
  const HOP={h:0};   // 玩线加:招招手以后下一跳高几米(只抬腾空那一段,出水、砸水的时间和位置不变)
  function pose(ct){const k=kin(ct);if(HOP.h){const u=(ct-tc)/(tImp-tc);if(u>0&&u<1)k[1]+=HOP.h*Math.sin(Math.PI*u);}rig.position.set(k[0],k[1],k[5]);rig.rotation.set(k[3],k[4],k[2],'ZYX');
   const sw=Math.max(1-ss(tc+.2,tc+.7,ct),.6*ss(tImp+1.2,tImp+2.2,ct)*(1-ss(tS-.6,tS,ct)),.25*ss(tS-.6,tS,ct),.4*ss(tD,tD+.8,ct)),dvb=3*D2R*ss(tD,tD+1.2,ct),air=ss(tc-.1,tc+.4,ct)*(1-ss(tImp-.1,tImp+.4,ct)),lat=rs*4*D2R*ss(tAp,tImp,ct)*(1-ss(tImp+.5,tImp+2,ct)),om=TAU*.9/sl;
   for(let i=0;i<5;i++)B[5+i].rotation.set(0,lat*(i<3?1:.5),AMP[i]*Math.sin(om*ct-LAG[i])*sw-3*D2R*air+dvb);
   B[1].rotation.z=5*D2R*air;B[2].rotation.z=4*D2R*air;
   const sp=ss(tc-.2,tc+.5,ct)*(1-ss(tImp+.3,tImp+1.5,ct)),flap=10*D2R*Math.sin(TAU*1.1/sl*ct)*sp,swp=(-55+43*sp)*D2R,dih=(25-45*sp)*D2R+flap;
   B[3].rotation.set(dih,swp,0,'YXZ');B[4].rotation.set(-dih,-swp,0,'YXZ');}

  /* ---- 水:按动作逐帧算出每颗水滴从哪、什么时候、以什么速度出发;GPU 只按时间回放 ---- */
  const FC=new Map(),P=[],V=[],T=[],S=[];
  const grab=tt=>{pose(tt);group.updateMatrixWorld(true);return B.map((b,k)=>new THREE.Matrix4().multiplyMatrices(b.matrixWorld,skel.boneInverses[k]));};
  const fr=t=>{const key=Math.round(t*60);let f=FC.get(key);if(!f){const tt=key/60;f={t:tt,A:grab(tt),B:grab(tt+1/60),ws:null};FC.set(key,f);}return f;};
  const _v=new THREE.Vector3();
  function sk(M,x,y,z,w,out){out.set(0,0,0);_v.set(x,y,z).applyMatrix4(M[w[0]]).multiplyScalar(w[2]);out.add(_v);
    if(w[3]>0){_v.set(x,y,z).applyMatrix4(M[w[1]]).multiplyScalar(w[3]);out.add(_v);}return out;}
  const axisAt=(M,s,out)=>sk(M,(CG-s)*L,0,0,wts(s),out);
  const rad=s=>{const p=prof(s);return .5*(p[3]+.5*(p[1]+p[2]))*L;};
  function waterS(f){if(f.ws!=null)return f.ws;const p=new THREE.Vector3();let py=null,ps=0;   // 身子在哪一段穿过水面
    for(let s=0;s<=.9701;s+=.02){axisAt(f.A,s,p);if(p.y<0){f.ws=py==null?0:ps+(s-ps)*py/(py-p.y);return f.ws;}py=p.y;ps=s;}return f.ws=.97;}
  const stIdx=s=>{let lo=0,hi=NS;while(hi-lo>1){const m=(lo+hi)>>1;if(st[m]<s)lo=m;else hi=m;}return s-st[lo]<st[hi]-s?lo:hi;};
  // kind:0 水滴、1 水雾、2 喷气、3 水帘
  const em=(p,v,t0,life,k,gf,size,grow,kind)=>{P.push(p.x,p.y,p.z);V.push(v.x,v.y,v.z);T.push(t0,life,k,gf);S.push(size*sl,grow*sl,kind,rnd());};
  const wW=o.wind||{x:1.2,z:.4},wl={x:wW.x*Math.cos(psi)-wW.z*Math.sin(psi),z:wW.x*Math.sin(psi)+wW.z*Math.cos(psi)};
  const pA=new THREE.Vector3(),pB=new THREE.Vector3(),q=new THREE.Vector3(),q2=new THREE.Vector3(),vel=new THREE.Vector3(),hd=new THREE.Vector3();
  {const dur=tc+.6-tb;   // 1 冲出时身子带起的水帘
   for(let n=0;n<6500;n++){const r0=rnd(),t=tb+dur*r0*r0,f=fr(t),ws=waterS(f);if(ws<=0||ws>=.97)continue;
     const rp=ring(ws,rnd()*TAU),w=wts(ws);sk(f.A,rp[0],rp[1],rp[2],w,pA);sk(f.B,rp[0],rp[1],rp[2],w,pB);
     axisAt(f.A,ws-.01,q);axisAt(f.A,ws+.01,q2);hd.copy(q).sub(q2).normalize();
     const lim=1.5*rad(ws);let lm=Math.abs(hd.y)>1e-3?-pA.y/hd.y:0;lm=Math.max(-lim,Math.min(lim,lm));pA.addScaledVector(hd,lm);pB.addScaledVector(hd,lm);
     vel.copy(pB).sub(pA).multiplyScalar(60*(.9-.6*(t-tb)/dur)*(.75+.5*rnd()));
     axisAt(f.A,ws,q);const ox=pA.x-q.x,oz=pA.z-q.z,ol=Math.hypot(ox,oz)||1,ko=1+3*rnd();vel.x+=ox/ol*ko;vel.z+=oz/ol*ko;vel.y+=2*rnd();
     if(n<5600)em(pA,vel,t,R(1.5,3),R(.15,.6),1,R(.02,.08),0,0);else em(pA,vel,t,R(.8,1.4),R(.4,.8),1,R(.5,1.3),.4,3);}}
  for(let n=0;n<4500;n++){const t=R(tb+.15,tImp+.1),f=fr(t);   // 2 身上往下淌的水
    for(let tr=0;tr<12;tr++){const i=stIdx(rnd()*.97),v=i*RW+(rnd()*NT|0),w=[si[v*4],si[v*4+1],sw[v*4],sw[v*4+1]];
      sk(f.A,pos[v*3],pos[v*3+1],pos[v*3+2],w,pA);if(pA.y<=.3)continue;sk(f.B,pos[v*3],pos[v*3+1],pos[v*3+2],w,pB);
      axisAt(f.A,st[i],q);vel.copy(pB).sub(pA).multiplyScalar(60*(.55+.4*rnd())).add(q2.copy(pA).sub(q).normalize().multiplyScalar(.2+rnd()));
      em(pA,vel,t,R(1.2,2.8),R(.2,.7),1,R(.015,.05),0,0);break;}}
  for(let n=0;n<700&&finDrip.length;n++){const t=R(tc-.1,tImp),f=fr(t),m=(rnd()*finDrip.length/2|0)*2,vi=finDrip[m],bo=finDrip[m+1];   // 3 鳍边滴水
    pA.set(fp[vi*3],fp[vi*3+1],fp[vi*3+2]).applyMatrix4(f.A[bo]);if(pA.y<=.2)continue;pB.set(fp[vi*3],fp[vi*3+1],fp[vi*3+2]).applyMatrix4(f.B[bo]);
    vel.copy(pB).sub(pA).multiplyScalar(60*(.6+.3*rnd()));vel.y-=.5*rnd();em(pA,vel,t,R(1.2,2.5),R(.2,.6),1,R(.015,.05),0,0);}
  const HIT=[];   // 5 砸水:身子每一段什么时候、在哪儿拍到水面
  for(let qq=0;qq<=30;qq++){const s=qq/30*.75,rr=rad(s);
    for(let t=tImp-.5;t<=tImp+1.2;t+=.02){const f=fr(t);axisAt(f.A,s,pA);if(pA.y>.9*rr)continue;axisAt(f.B,s,pB);
      axisAt(f.A,s-.02,q);axisAt(f.A,s+.02,q2);const dx=q.x-q2.x,dz=q.z-q2.z,dl=Math.hypot(dx,dz)||1;
      HIT.push({s,t:f.t,p:pA.clone(),v:pB.clone().sub(pA).multiplyScalar(60),d:{x:dx/dl,z:dz/dl},r:rr,m:Math.sqrt(rr/rad(.33))});break;}}
  const pickHit=()=>{for(let k=0;k<50;k++){const h=HIT[rnd()*HIT.length|0];if(rnd()<h.m*h.m)return h;}return HIT[rnd()*HIT.length|0];};
  if(HIT.length){
    const JET=[];for(let j=0;j<48;j++)JET.push({h:pickHit(),side:rnd()<.5?1:-1,ho:2+5*rnd(),vy:5+6*rnd(),al:(rnd()-.5)*.75*L/30,dt:.3*rnd()});
    for(let n=0;n<10000;n++){const sheet=n>=9200,jt=!sheet&&rnd()<.55?JET[rnd()*JET.length|0]:null,h=jt?jt.h:pickHit(),side=jt?jt.side:rnd()<.5?1:-1,nx=-h.d.z*side,nz=h.d.x*side,
        sp=(.6+.3*Math.min(1.6,Math.abs(h.v.y)/7.3))*h.m,along=jt?jt.al+(rnd()-.5)*.3:(rnd()-.5)*.75*L/30,t=h.t+(jt?jt.dt+.12*rnd():(sheet?.2:.4)*Math.pow(rnd(),1.5)),rr=h.r*(.8+.5*rnd());
      pA.set(h.p.x+nx*rr+h.d.x*along,.05,h.p.z+nz*rr+h.d.z*along);
      const ho=jt?jt.ho*(.85+.3*rnd()):sheet?2.5+4*rnd():2+5*rnd(),vy=jt?jt.vy*(.7+.45*rnd()):sheet?4+5*rnd():3+7*rnd();
      vel.set(nx*ho+.3*h.v.x,vy*sp*sl,nz*ho+.3*h.v.z);
      if(h.s<.15){const bb=(2+4*rnd())*(1-h.s/.15);vel.x+=h.d.x*bb;vel.z+=h.d.z*bb;}
      if(sheet)em(pA,vel,t,R(1,1.7),R(.3,.7),1,R(.6,1.6),.4,3);else em(pA,vel,t,R(2,3.2),R(.15,.45),1,R(.025,.09),0,0);}
    for(let n=0;n<150;n++){const h=pickHit(),side=rnd()<.5?1:-1,nx=-h.d.z*side,nz=h.d.x*side,off=h.r+1+4*rnd();
      pA.set(h.p.x+nx*off,R(.5,3),h.p.z+nz*off);vel.set((rnd()-.5)*.8,R(.3,.9),(rnd()-.5)*.8);em(pA,vel,h.t+.3+.9*rnd(),R(2.5,4.5),R(.8,1.4),.02,R(1.2,2.6),.35,1);}}
  for(let n=0;n<50;n++){const t=R(tb+.1,tc+.5),a=rnd()*TAU,r=3*Math.sqrt(rnd());pA.set(Math.cos(a)*r,R(.5,3),Math.sin(a)*r);   // 6 出水时的水雾
    vel.set(Math.cos(a)*.5,R(.3,.8),Math.sin(a)*.5);em(pA,vel,t,R(2,4),1,.02,R(1,3),.6,1);}
  {   // 7 鲸背浮上来换气:头顶气孔两个鼻孔,一柱 4–6 米的雾,顶上被风吹散
   for(let n=0;n<590;n++){const t=tB+.7*Math.pow(rnd(),1.4),sd2=n&1?1:-1,j=(rnd()-.5)*.2;pA.set(bx+(rnd()-.5)*.3-hz*(sd2*.18*sl+j),yBH+.05,bz+hx*(sd2*.18*sl+j));
     vel.set((rnd()-.5)*.55+.25-hz*sd2*.1,1,hx*sd2*.1+(rnd()-.5)*.55);vel.normalize();
     if(n<480){vel.multiplyScalar((7+5*rnd())*sl);em(pA,vel,t,R(1.3,2.3),R(2,2.8),.04,R(.12,.3),R(.8,1.4),2);}   // 雾散得快一点,别在天上留一团
     else{vel.multiplyScalar((5+5*rnd())*sl);em(pA,vel,t,R(.9,1.5),R(.8,1.6),1,R(.025,.05),0,0);}}}   // 水滴少、慢、细,落回柱子里不闪成亮片

  const NP=P.length/3,ig=new THREE.InstancedBufferGeometry();
  ig.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));ig.setIndex([0,1,2,0,2,3]);
  ig.setAttribute('aP',new THREE.InstancedBufferAttribute(new Float32Array(P),3));
  ig.setAttribute('aV',new THREE.InstancedBufferAttribute(new Float32Array(V),3));
  ig.setAttribute('aT',new THREE.InstancedBufferAttribute(new Float32Array(T),4));
  ig.setAttribute('aS',new THREE.InstancedBufferAttribute(new Float32Array(S),4));
  ig.instanceCount=NP;
  const ac=document.createElement('canvas');ac.width=ac.height=256;const ax=ac.getContext('2d');   // 2×2 小图:三种雾团 + 一格水帘丝
  ax.fillStyle='#000';ax.fillRect(0,0,256,256);ax.globalCompositeOperation='lighter';
  for(let cell=0;cell<3;cell++){const ox=(cell%2)*128,oy=(cell>>1)*128;
    for(let n=0;n<26;n++){const a=rnd()*TAU,d=24*Math.sqrt(rnd()),x=ox+64+Math.cos(a)*d,y=oy+64+Math.sin(a)*d,r=12+16*rnd();
      const g=ax.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(255,255,255,.22)');g.addColorStop(1,'rgba(255,255,255,0)');
      ax.fillStyle=g;ax.beginPath();ax.arc(x,y,r,0,TAU);ax.fill();}}
  for(let n=0;n<34;n++){const x=136+112*rnd(),y0=128+40*rnd(),y1=Math.min(255,y0+50+70*rnd());
    const g=ax.createLinearGradient(0,y0,0,y1);g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(.3,'rgba(255,255,255,.35)');g.addColorStop(1,'rgba(255,255,255,0)');
    ax.strokeStyle=g;ax.lineWidth=1+2.5*rnd();ax.beginPath();ax.moveTo(x,y0);ax.lineTo(x+(rnd()-.5)*6,y1);ax.stroke();}
  const atlas=new THREE.CanvasTexture(ac);atlas.flipY=false;
  const U={uT:{value:0},uPx:{value:.001},uF:{value:1},uWind:{value:new THREE.Vector3(wl.x,0,wl.z)},
    uMoon:{value:(o.moon?o.moon.clone():new THREE.Vector3(-.397,.463,-.793)).normalize()},uAtlas:{value:atlas},
    uAmb:{value:new THREE.Color(.20,.25,.42)},uMoonC:{value:new THREE.Color(1.08,1.116,1.2)}};
  const VS=`attribute vec3 aP,aV;attribute vec4 aT,aS;
    uniform float uT,uPx,uF;uniform vec3 uWind,uMoon;
    varying vec2 vQ;varying float vA,vK,vC,vCos;
    #include <fog_pars_vertex>
    void main(){
      float tau=uT-aT.x,life=aT.y,k=aT.z,gf=aT.w,kind=aS.z;
      if(tau<0.||tau>life){gl_Position=vec4(0.,0.,-2.,1.);return;}
      vec3 vt=vec3(uWind.x,-9.8*gf/k,uWind.z);float e=exp(-k*tau);
      vec3 p=aP+vt*tau+(aV-vt)*(1.-e)/k,vel=vt+(aV-vt)*e;   // 带阻力的抛物线,闭式解
      float sz=aS.x+aS.y*tau;
      vec4 mvPosition=modelViewMatrix*vec4(p,1.);
      float s2=max(sz,uPx*.75*(-mvPosition.z)),a=(sz/s2)*(sz/s2);   // 最小 1.5 像素,亮度守恒
      a*=smoothstep(0.,.04,tau)*(1.-smoothstep(.55,1.,tau/life))*smoothstep(-.15,.25,p.y);
      vK=kind;vC=floor(fract(aS.w*13.7)*3.);vQ=position.xy;
      if(kind<.5||kind>2.5){vec2 v2=(modelViewMatrix*vec4(vel,0.)).xy;float vl=length(v2);vec2 dr=vl>1e-4?v2/vl:vec2(0.,1.);
        float st=vl*(kind<.5?.02:.03);mvPosition.xy+=vec2(dr.y,-dr.x)*position.x*s2+dr*position.y*(s2+st);a*=s2/(s2+st);}   // 水滴顺速度拉长
      else{float an=aS.w*6.2832+tau*(fract(aS.w*3.7)-.5)*.6,c=cos(an),s=sin(an);mvPosition.xy+=mat2(c,s,-s,c)*position.xy*s2;}
      vA=a*uF*(kind<.5?.7:kind<1.5?.05:kind<2.5?.07*min(1.,2.*aS.x/sz):.1)*(.5+fract(aS.w*7.31));   // 喷气越散越淡
      gl_Position=projectionMatrix*mvPosition;
      vCos=dot(normalize((viewMatrix*vec4(uMoon,0.)).xyz),normalize(mvPosition.xyz));
      #include <fog_vertex>
    }`;
  const FS=`uniform sampler2D uAtlas;uniform vec3 uAmb,uMoonC;
    varying vec2 vQ;varying float vA,vK,vC,vCos;
    #include <fog_pars_fragment>
    float hg(float c,float g){float g2=g*g;return (1.-g2)/pow(1.+g2-2.*g*c,1.5);}
    void main(){
      float m;
      if(vK<.5){float r2=dot(vQ,vQ);m=max(0.,1.-r2)*exp(-3.*r2);}
      else{float cell=vC;m=texture2D(uAtlas,(vQ*.5+.5+vec2(mod(cell,2.),floor(cell/2.)))*.5).r;}
      float a=m*vA;if(a<.002)discard;
      float g=vK<.5?.75:vK<1.5?.55:vK<2.5?.6:.7,ph=min(hg(vCos,g),vK<.5?6.:3.5);   // 迎着月亮看,水花透亮
      gl_FragColor=vec4(uAmb*(vK<.5?1.5:1.25)+uMoonC*(ph*(vK<.5?.3:.22)+.06),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
      gl_FragColor=vec4(gl_FragColor.rgb*a,a*(vK<.5?.5:1.));
    }`;
  const pmat=new THREE.ShaderMaterial({uniforms:THREE.UniformsUtils.merge([THREE.UniformsLib.fog]),fog:true,transparent:true,depthWrite:false,
    blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,vertexShader:VS,fragmentShader:FS});
  Object.assign(pmat.uniforms,U);
  const pm=new THREE.Mesh(ig,pmat);pm.frustumCulled=false;pm.renderOrder=3;group.add(pm);

  group.position.set(at.x,0,at.z);group.rotation.y=psi;FC.clear();
  const _w=new THREE.Vector3(),_a=new THREE.Vector3(),_b=new THREE.Vector3(),_c=new THREE.Vector3(),_d=new THREE.Vector3(),_s=new THREE.Vector2();
  function tick(sec,cam){const ct=((sec-start)%period+period)%period,base=sec-ct;pose(ct);U.uT.value=ct;U.uF.value=1-ss(period-2,period,ct);
    const wb=O?ss(tS-1.2,tS,ct)*(1-ss(tD,tD+1,ct)):0;   // 浮在水面那几秒跟着浪起伏
    if(wb>0){_w.copy(rig.position);group.updateMatrixWorld(true);group.localToWorld(_w);rig.position.y+=.8*wb*O.height(_w.x,_w.z,sec);}
    body.visible=fins.visible=ct>tb-.4&&ct<tE+.3;pm.visible=ct>tb-.1&&ct<tImp+9;
    if(cam&&renderer){renderer.getDrawingBufferSize(_s);U.uPx.value=2*Math.tan(cam.fov*D2R/2)/_s.y;}
    if(O){const fade=1-ss(period-3,period,ct);group.updateMatrixWorld(true);
      _w.set(0,0,0);group.localToWorld(_w);O.impact(0,_w.x,_w.z,base+tb,.55*lam,fade);
      _w.set(xImp,0,0);group.localToWorld(_w);O.impact(1,_w.x,_w.z,base+tImp,lam,fade);
      const r=.09*L;_a.set((CG-.97)*L,0,0);rig.localToWorld(_a);_b.set(CG*L,0,0);rig.localToWorld(_b);   // 身子哪一段贴着水面
      let t0=0,t1=1;const dy=_b.y-_a.y;
      if(Math.abs(dy)<1e-6){if(Math.abs(_a.y)>r){t0=1;t1=0;}}
      else{let u0=(-r-_a.y)/dy,u1=(r-_a.y)/dy;if(u0>u1){const x=u0;u0=u1;u1=x;}t0=Math.max(0,u0);t1=Math.min(1,u1);}
      let act=Math.max(ct>tb-.2?1-ss(tImp,tImp+3,ct):0,.45*ss(tS-.8,tS,ct)*(1-ss(tD,tD+1.2,ct)));if(t0>=t1)act=0;
      _c.copy(_a).lerp(_b,t0);_d.copy(_a).lerp(_b,Math.max(t0,t1));_c.y=_d.y=0;O.body(_c,_d,r,act*fade);}}
  return {group,tick,pose,T:{tb,tc,tAp,tImp,period,L},hop:HOP,body,fins,particles:pm,count:NP};
}
(root.V2=root.V2||{}).whale=whale;
})(typeof window!=='undefined'?window:globalThis);
