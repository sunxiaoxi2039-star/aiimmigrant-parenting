/* w05 日光圣殿 白模(世界 v2)。普通 <script>,入口页把 THREE 传进来:
   const W=V2.w05world(THREE,scene,ground)  →  {labels 编号组, tick(now), mats 全部材质, center, sun 太阳光, MAT, S0, parts 高光要动的物件}
   形状和位置全部从 docs/世界重建/w05-新路线/layout.json(经 w05-layout.js)和 v2-ground.js 的高度来;
   颜色只求分得清,美术交给 w05-skin.js(?skin=0 回到这里)。每个物件都带 userData.k,皮肤按它认。
   约定同 layout:原点＝兔子出生点脚下,x 右,z 负＝远,y 上,云海 0。 */
(function(root){
  const RAD=Math.PI/180;
  function build(THREE,scene,G){
    const L=G.L,P=L.path,N=P.nodes,HW=P.width/2,BW=P.bank_width/2;
    const SF=P.stairs_from_node!=null?P.stairs_from_node:N.length,LAST=N[N.length-1];
    const mats=[];
    const M=(hex,o)=>{const m=new THREE.MeshStandardMaterial(Object.assign({color:hex,roughness:.92,metalness:0},o||{}));mats.push(m);return m;};
    const OFF={polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2};
    const MAT={
      sea:M(0xE6E9EE,{roughness:1}),cloud:M(0xF3F3F1),bank:M(0xEAEAE6),
      deck:M(0xC8B596,OFF),stair:M(0xE4DACA,OFF),
      white:M(0xFAFAF7),black:M(0x2A2A2C,{roughness:.6}),stone:M(0xE6DFD2),dark:M(0xB9B2A6),
      gold:M(0xD8B05A,{metalness:.55,roughness:.38}),
      water:M(0x9CC4E4,{transparent:true,opacity:.78,roughness:.15,side:THREE.DoubleSide}),
      canopy:M(0xF4F6F2),trunk:M(0x8A6F58),
      lamp:M(0xFFE6B0,{emissive:0xFFC870,emissiveIntensity:1.1}),
      star:M(0xFFE7A8,{emissive:0xF2C76E,emissiveIntensity:1.3}),
      door:M(0xFFE2A6,{emissive:0xFFC060,emissiveIntensity:1.0}),
      cloth:M(0xFBFAF6,{side:THREE.DoubleSide}),
      halo:M(0xF4EEDF,{side:THREE.DoubleSide})
    };
    const add=(geo,mat,x,y,z,shadow,k,parent)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x||0,y||0,z||0);
      m.castShadow=shadow!==false;m.receiveShadow=true;if(k)m.userData.k=k;(parent||scene).add(m);return m;};
    const group=(x,y,z,k)=>{const g=new THREE.Group();g.position.set(x,y,z);g.userData.k=k;scene.add(g);return g;};

    /* 天、雾、光:白天占位。太阳在前方偏右(原画是逆光夕照),投影用的太阳抬到 32° 免得影子拖太长 */
    const SKY=0xC4D8EE,FOG=0xE9EEF3;
    scene.background=new THREE.Color(SKY);scene.fog=new THREE.Fog(FOG,34,140);
    const center=new THREE.Vector3(3,2,-12);
    const hemi=new THREE.HemisphereLight(0xEEF4FF,0xD9D2C6,1.1);hemi.userData.k='hemi';scene.add(hemi);
    const az=(L.sun&&L.sun.az_right_deg||28)*RAD,el=32*RAD;
    const sun=new THREE.DirectionalLight(0xFFF2DE,2.1);
    sun.position.set(center.x+Math.sin(az)*Math.cos(el)*40,center.y+Math.sin(el)*40,center.z-Math.cos(az)*Math.cos(el)*40);
    sun.target.position.copy(center);sun.userData.k='sun';
    sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0004;sun.shadow.normalBias=.05;
    Object.assign(sun.shadow.camera,{left:-24,right:24,top:24,bottom:-24,near:1,far:110});
    scene.add(sun,sun.target);
    /* 画面里的太阳:原画位置(仰角 3.4°、偏右 28°),很远,不吃雾 */
    const se=(L.sun&&L.sun.elev_deg||3.4)*RAD,sd=new THREE.Vector3(Math.sin(az)*Math.cos(se),Math.sin(se),-Math.cos(az)*Math.cos(se));
    const sunBall=new THREE.Mesh(new THREE.SphereGeometry(7,24,16),new THREE.MeshBasicMaterial({color:0xFFF4DA,fog:false}));
    sunBall.position.copy(sd.clone().multiplyScalar(220));sunBall.userData.k='sunBall';scene.add(sunBall);

    /* 云海 */
    const sea=add(new THREE.PlaneGeometry(600,600),MAT.sea,center.x,0,center.z,false,'sea');sea.rotation.x=-Math.PI/2;

    /* 云岛:挤出圆盘,圆角＝bevel;圣殿高台在台阶处切豁口(只切和台阶顶一样高的岛,山顶云阶 H4 也罩着台阶但比它低,不切);
       瀑布池云岛中间挖池子 */
    const LM=Object.fromEntries(L.landmarks.map(m=>[m.id,m]));
    function islandMesh(isl){
      const bev=Math.min(.35,(isl.top+.4)/2-.02),R=isl.r-bev,n=96;
      let pts=[];for(let k=0;k<n;k++){const a=k/n*Math.PI*2;pts.push([isl.x+Math.cos(a)*R,isl.z+Math.sin(a)*R]);}
      if(SF<N.length-1&&isl.top>=LAST[2]-.01&&Math.hypot(LAST[0]-isl.x,LAST[1]-isl.z)<isl.r){
        const A=N[SF],B=N[SF+1],len=Math.hypot(B[0]-A[0],B[1]-A[1]),ux=(B[0]-A[0])/len,uz=(B[1]-A[1])/len,nx=-uz,nz=ux;
        const hw=HW+.05+bev,s0=-3,s1=len+bev;
        const inRect=([x,z])=>{const s=(x-A[0])*ux+(z-A[1])*uz,t=(x-A[0])*nx+(z-A[1])*nz;return s>s0&&s<s1&&Math.abs(t)<hw;};
        /* 沿圆周顺序走,不能按角度排序(见 v2-greybox.js 同名段的说明) */
        const keep=pts.map(p=>!inRect(p));
        let j=keep.findIndex((k,i)=>k&&!keep[(i-1+n)%n]);
        const ring=[];for(let i=0;i<n;i++){const q=(j+i)%n;if(!keep[q])break;ring.push(pts[q]);}
        const side=sgn=>{
          const ox=A[0]+nx*hw*sgn-isl.x,oz=A[1]+nz*hw*sgn-isl.z,b=ox*ux+oz*uz,c=ox*ox+oz*oz-R*R,D=Math.max(0,b*b-c),t=-b-Math.sqrt(D);
          return {rim:[isl.x+ox+ux*t,isl.z+oz+uz*t],corner:[B[0]+ux*bev+nx*hw*sgn,B[1]+uz*bev+nz*hw*sgn]};
        };
        const last=ring[ring.length-1],L0=side(-1),L1=side(1);
        const [near,far]=Math.hypot(L0.rim[0]-last[0],L0.rim[1]-last[1])<Math.hypot(L1.rim[0]-last[0],L1.rim[1]-last[1])?[L0,L1]:[L1,L0];
        pts=ring.concat([near.rim,near.corner,far.corner,far.rim]);
      }
      const shape=new THREE.Shape(pts.map(([x,z])=>new THREE.Vector2(x-isl.x,-(z-isl.z))));
      const pool=LM.L4&&Math.hypot(LM.L4.x-isl.x,LM.L4.z-isl.z)+LM.L4.r<isl.r?LM.L4:null;
      if(pool){const h=new THREE.Path();h.absarc(pool.x-isl.x,-(pool.z-isl.z),pool.r+bev,0,Math.PI*2,true);shape.holes.push(h);}
      const geo=new THREE.ExtrudeGeometry(shape,{depth:Math.max(.01,isl.top+.4-2*bev),bevelEnabled:true,
        bevelThickness:bev,bevelSize:bev,bevelSegments:3,curveSegments:48});
      geo.rotateX(-Math.PI/2);geo.translate(isl.x,-.4+bev,isl.z);
      const o=add(geo,MAT.cloud,0,0,0,true,'island');o.userData.id=isl.id;return o;
    }
    /* 云山:H 开头的云岛不做圆台(叠起来像婚礼蛋糕,还把坡上的栈道和踏点盖住),合成一张高度场:
       每座岛中心 72% 半径是平顶,往外平滑落到云海下;靠栈道的地方压到云堤下面,离栈道越远才许越高 */
    const isHill=i=>!i.walk&&/^H/.test(i.id);
    /* 云山的每个鼓包 {x,z,core 平顶半径,top,W 落差宽};另外让云裹住高处可走岛(圣殿高台)的侧壁,只低于台面 0.25 m */
    /* sx(可选)＝只往左右拉宽的倍数(灰模 r2:Fable 审「云山太瘦」),距离按 hypot((x-cx)/sx, z-cz) 算 */
    const HILLS=L.islands.filter(isHill).map(i=>({x:i.x,z:i.z,r:i.r,sx:i.sx||1,core:.72*i.r,top:i.top,W:.5*i.r+.45*i.top}))
      .concat(L.islands.filter(i=>i.walk&&i.top>3).map(i=>({x:i.x,z:i.z,r:i.r,sx:1,core:i.r-.05,top:i.top-.25,W:.5*i.r+.45*i.top})));
    const BRD=(L.platforms||[]).find(q=>q.id==='B1');
    const ss=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
    function nearPath(x,z){let best=null;
      for(let i=0;i<N.length-1;i++){const [x0,z0,y0]=N[i],[x1,z1,y1]=N[i+1],dx=x1-x0,dz=z1-z0,L2=dx*dx+dz*dz;
        const t=Math.max(0,Math.min(1,((x-x0)*dx+(z-z0)*dz)/L2)),d=Math.hypot(x-(x0+t*dx),z-(z0+t*dz));
        if(!best||d<best.d)best={d,y:y0+t*(y1-y0)};}
      return best;}
    function hillAt(x,z){
      let h=-.5;
      for(const i of HILLS)h=Math.max(h,i.top-(i.top+.5)*ss((Math.hypot((x-i.x)/i.sx,z-i.z)-i.core)/i.W));
      if(h<=-.5)return h;
      /* 棋盘台四周 0.3 m 内压到台面下,云山不许盖住棋盘 */
      if(BRD&&Math.abs(x-BRD.x)<BRD.w/2+.3&&Math.abs(z-BRD.z)<BRD.d/2+.3)h=Math.min(h,BRD.top-.15);
      const q=nearPath(x,z);return Math.min(h,q.y-.2+.3*Math.max(0,q.d-BW+.2));
    }
    /* 物件落脚:可走面 → 云堤 → 云山和其它云岛里最高的 → 海面 */
    function surfW(x,z){
      let h=G.floorAt(x,z);if(h!==null)return h;h=G.bankAt(x,z);if(h!==null)return h;
      let best=Math.max(0,hillAt(x,z));
      for(const i of L.islands)if(!isHill(i)&&Math.hypot(x-i.x,z-i.z)<=i.r)best=Math.max(best,i.top);
      return best;
    }
    L.islands.filter(i=>!isHill(i)).forEach(islandMesh);
    if(HILLS.length){
      let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
      HILLS.forEach(i=>{const e=i.core+i.W+.3;x0=Math.min(x0,i.x-e*i.sx);x1=Math.max(x1,i.x+e*i.sx);z0=Math.min(z0,i.z-e);z1=Math.max(z1,i.z+e);});
      const st=.18,nx=Math.ceil((x1-x0)/st),nz=Math.ceil((z1-z0)/st),pos=[],idx=[],uv=[];
      for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const x=x0+i*st,z=z0+j*st;pos.push(x,hillAt(x,z),z);uv.push(x,z);}
      for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i,b=a+1,c=a+nx+1,d=c+1;
        if(pos[a*3+1]<-.45&&pos[b*3+1]<-.45&&pos[c*3+1]<-.45&&pos[d*3+1]<-.45)continue;
        idx.push(a,c,b,b,c,d);}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
      g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
      const o=add(g,MAT.cloud,0,0,0,true,'hill');o.userData.hillAt=hillAt;}

    /* 栈道和云堤:每段按截面扫出来,折点补圆(和 v2-ground 的「胶囊」判定一致)。
       棋盘台上那两段(折点 5→6→7)不铺木板,露出棋盘;折点 6 不补圆 */
    const S0=[0];for(let i=1;i<N.length;i++)S0.push(S0[i-1]+Math.hypot(N[i][0]-N[i-1][0],N[i][1]-N[i-1][1]));
    const BOARD=(L.platforms||[]).find(q=>q.id==='B1');
    const onBoard=(x,z)=>BOARD&&Math.abs(x-BOARD.x)<BOARD.w/2-.3&&Math.abs(z-BOARD.z)<BOARD.d/2-.3;
    const segOnBoard=i=>onBoard(N[i][0],N[i][1])||onBoard(N[i+1][0],N[i+1][1]);
    /* 台阶段:高差超过 0.45 m 的段(云台之间、上圣殿)画成一级级台阶,踢面约 0.16 m;
       行走仍按坡道算,每级踏面中点＝坡道高,兔脚最多差半级(±8 cm) */
    const STEPPED=i=>i<N.length-1&&N[i+1][2]-N[i][2]>.45;
    function sweep(prof,mat,from,to,k,skip){
      const pos=[],idx=[],uv=[];
      for(let i=from;i<to;i++){
        if(skip&&skip(i))continue;
        const pr=typeof prof==='function'?prof(i):prof,m=pr.length;
        const A=N[i],B=N[i+1],len=Math.hypot(B[0]-A[0],B[1]-A[1]),nx=-(B[1]-A[1])/len,nz=(B[0]-A[0])/len,b=pos.length/3;
        for(const [Q,s] of [[A,S0[i]],[B,S0[i+1]]])for(const [u,v,abs] of pr){pos.push(Q[0]+nx*u,abs?v:Q[2]+v,Q[1]+nz*u);uv.push(u,s);}
        for(let k=0;k<m-1;k++){const a=b+k,c=b+m+k;idx.push(a,a+1,c,a+1,c+1,c);}
      }
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
      g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
      g.setIndex(idx);g.computeVertexNormals();return add(g,mat,0,0,0,true,k);
    }
    const bankProf=[[-BW,-.3,1],[-BW,-.4],[-BW+.12,-.14],[-BW+.4,-.02],[BW-.4,-.02],[BW-.12,-.14],[BW,-.4],[BW,-.3,1]];
    /* 台阶段的云堤中间挖一道槽,台阶嵌在槽里(否则坡面会从每级踏面后半截冒出来) */
    const bankStep=[[-BW,-.3,1],[-BW,-.4],[-BW+.12,-.14],[-BW+.4,-.02],[-HW-.05,-.02],[-HW-.02,-.3],[HW+.02,-.3],[HW+.05,-.02],[BW-.4,-.02],[BW-.12,-.14],[BW,-.4],[BW,-.3,1]];
    sweep(i=>STEPPED(i)?bankStep:bankProf,MAT.bank,0,N.length-1,'bank');
    const deckProf=[[-HW,-.12],[-HW,0],[HW,0],[HW,-.12]];
    sweep(deckProf,MAT.deck,0,Math.min(SF,N.length-1),'deck',i=>segOnBoard(i)||STEPPED(i));
    if(SF<N.length-1)sweep(deckProf,MAT.stair,SF,N.length-1,'stair',STEPPED);
    for(let i=0;i<N.length-1;i++){if(!STEPPED(i))continue;
      const A=N[i],B=N[i+1],dx=B[0]-A[0],dz=B[1]-A[1],len=Math.hypot(dx,dz),dy=B[2]-A[2],n=Math.max(2,Math.round(dy/.16)),dep=len/n;
      for(let k=0;k<n;k++){const t=(k+.5)/n,top=A[2]+t*dy,bot=A[2]-.35,h=top-bot;
        const o=add(new THREE.BoxGeometry(HW*2,h,dep+.004),i>=SF?MAT.stair:MAT.deck,A[0]+dx*t,bot+h/2,A[1]+dz*t,true,i>=SF?'stair':'step');
        o.rotation.y=Math.atan2(dx,dz);}}
    /* 栈道面高:同 v2-ground 的规则(path.surface='nearest' 取最近那段,否则取最高),一段都够不着就用折点高 */
    const NEAR=P.surface==='nearest';
    function deckY(x,z,y0){let b=null,bd=Infinity;
      for(let i=0;i<N.length-1;i++){const [x0,z0,y0_]=N[i],[x1,z1,y1]=N[i+1],dx=x1-x0,dz=z1-z0,L2=dx*dx+dz*dz;
        const t=Math.max(0,Math.min(1,((x-x0)*dx+(z-z0)*dz)/L2)),d=Math.hypot(x-(x0+t*dx),z-(z0+t*dz));
        if(d<=HW+.02){const h=y0_+t*(y1-y0_);if(NEAR?d<bd:(b===null||h>b)){b=h;bd=d;}}}
      return b===null?y0:b;}
    N.forEach(([x,z,y],i)=>{
      if(i>SF)return;
      /* 云堤圆取前后三个折点里最低的:坡上的折点按自己高度补,会在下坡那段上鼓出一块 */
      const yb=Math.min(y,N[Math.max(0,i-1)][2],N[Math.min(N.length-1,i+1)][2]);
      const lp=[[.001,yb-.02],[BW-.4,yb-.02],[BW-.12,yb-.14],[BW,yb-.4],[BW,-.3]].map(([a,b])=>new THREE.Vector2(a,b));
      add(new THREE.LatheGeometry(lp,40),MAT.bank,x,0,z,true,'bank');
      /* 棋盘台上和台沿 0.1 m 内的折点不加圆帽(否则和台面一样高,闪成一块棕斑) */
      if(BOARD&&Math.abs(x-BOARD.x)<BOARD.w/2+.1&&Math.abs(z-BOARD.z)<BOARD.d/2+.1)return;
      const g=new THREE.CylinderGeometry(HW,HW,.12,32),a=g.attributes.position,uv=g.attributes.uv;
      const j=Math.max(1,i),len=S0[j]-S0[j-1],tx=(N[j][0]-N[j-1][0])/len,tz=(N[j][1]-N[j-1][1])/len;
      /* 挨着台阶段的折点只留平台那半个圆(往台阶那边的半圆压到分界线上,不然会盖在台阶上或悬在踏面上) */
      const cut=[];if(i>0&&STEPPED(i-1))cut.push([N[i-1][0]-x,N[i-1][1]-z]);if(i<N.length-1&&STEPPED(i))cut.push([N[i+1][0]-x,N[i+1][1]-z]);
      cut.forEach(c=>{const l=Math.hypot(c[0],c[1]);c[0]/=l;c[1]/=l;});
      /* 圆帽顶面贴着栈道面走(坡上的折点做成水平圆盘,下坡那边会翘出一圈) */
      for(let q=0;q<a.count;q++){let lx=a.getX(q),lz=a.getZ(q);const up=a.getY(q)>0;
        for(const [ux,uz] of cut){const d=lx*ux+lz*uz;if(d>0){lx-=d*ux;lz-=d*uz;}}
        uv.setXY(q,lx*-tz+lz*tx,S0[i]+lx*tx+lz*tz);
        const t=cut.length?y:deckY(x+lx,z+lz,y);a.setXYZ(q,x+lx,up?t:t-.12,z+lz);}
      g.computeVertexNormals();
      add(g,i>=SF?MAT.stair:MAT.deck,0,0,0,true,i>=SF?'stair':'deck');
    });

    /* 踏点:棋子石,石面贴着下面的坡(G.padAt),厚 8 cm */
    G.pads.forEach(p=>{
      const g=new THREE.CylinderGeometry(p.r,p.r,.08,40,1),a=g.attributes.position;
      for(let k=0;k<a.count;k++){const x=p.x+a.getX(k),z=p.z+a.getZ(k),top=G.padAt(x,z,p);a.setXYZ(k,x,a.getY(k)>0?top:top-.08,z);}
      g.computeVertexNormals();add(g,p.color==='black'?MAT.black:MAT.white,0,0,0,true,'pad').userData.pad=p;
    });

    const parts={starLines:[],stars:[],doors:[],halo:null,haloRing:null,temple:null,banners:[],lampLights:[],fall:null};

    /* L11 棋盘台:米色台子,顶面 19 路棋盘,前沿一级台阶,散几颗子(都离栈道远一点) */
    if(BOARD){const q=BOARD,h=q.top-.9;
      const c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d');
      x.fillStyle='#E9D9B4';x.fillRect(0,0,512,512);x.strokeStyle='#8C7350';x.lineWidth=2;
      for(let k=0;k<19;k++){const t=28+k*(456/18);x.beginPath();x.moveTo(28,t);x.lineTo(484,t);x.stroke();x.beginPath();x.moveTo(t,28);x.lineTo(t,484);x.stroke();}
      x.fillStyle='#8C7350';[3,9,15].forEach(a=>[3,9,15].forEach(b=>{x.beginPath();x.arc(28+a*456/18,28+b*456/18,5,0,7);x.fill();}));
      const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=8;
      const top=M(0xFFFFFF,{map:tex,roughness:.8});top.userData.k='boardTop';
      const box=add(new THREE.BoxGeometry(q.w,h,q.d),[MAT.stone,MAT.stone,top,MAT.stone,MAT.stone,MAT.stone],q.x,.9+h/2,q.z,true,'board');
      add(new THREE.BoxGeometry(q.w+.08,.06,q.d+.08),MAT.gold,q.x,q.top-.06,q.z,true,'boardTrim');
      add(new THREE.BoxGeometry(q.w,.15,.35),MAT.stone,q.x,1.075,q.z+q.d/2+.175,true,'boardStep');
      [[.45,-7.0,1],[.7,-7.6,0],[.5,-9.2,1],[3.3,-7.2,0],[3.1,-8.0,1],[3.45,-9.6,0],[2.95,-9.9,1]].forEach(([sx,sz,w])=>{
        const s=add(new THREE.SphereGeometry(.13,20,10),w?MAT.white:MAT.black,sx,q.top+.02,sz,true,'boardStone');s.scale.y=.38;});
      box.userData.id='B1';}

    /* L3 星图台:薄圆台＋金圈＋七颗星、星间连线(高光时逐条点亮) */
    if(LM.L3){const m=LM.L3,base=G.surf(m.x+m.r+.6,m.z);
      add(new THREE.CylinderGeometry(m.r,m.r+.04,m.top-base+.04,48),MAT.stone,m.x,(m.top+base)/2-.02,m.z,true,'starDisc');
      add(new THREE.TorusGeometry(m.r-.07,.03,8,64).rotateX(Math.PI/2),MAT.gold,m.x,m.top+.005,m.z,true,'starRing');
      const S=[[-.55,.2],[-.3,.45],[0,.3],[.25,.5],[.5,.15],[.2,-.25],[-.25,-.4]].map(([a,b])=>[m.x+a,m.z+b]);
      S.forEach(([sx,sz])=>parts.stars.push(add(new THREE.CylinderGeometry(.045,.045,.02,10),MAT.star,sx,m.top+.01,sz,false,'starDot')));
      for(let i=0;i<S.length;i++){const A=S[i],B=S[(i+1)%S.length],l=Math.hypot(B[0]-A[0],B[1]-A[1]);
        const ln=add(new THREE.BoxGeometry(l,.008,.018),MAT.gold.clone(),(A[0]+B[0])/2,m.top+.006,(A[1]+B[1])/2,false,'starLine');
        mats.push(ln.material);ln.rotation.y=-Math.atan2(B[1]-A[1],B[0]-A[0]);parts.starLines.push(ln);}}

    /* L1 日光圣殿(灰模 r2,Fable 审:太高太实像天文台 → 矮鼓扁穹、一圈空柱廊、宽殿基):
       宽殿基＋一级台阶环 → 中间实心内殿(发光拱门朝台阶) → 外圈 12 根空心柱 → 檐环 → 矮鼓 → 压扁的穹顶(带金肋) → 小灯亭和金星 */
    if(LM.L1){const m=LM.L1,y0=m.y,g=group(m.x,y0,m.z,'temple');parts.temple=g;
      const PH=.3,CH=1.35,EH=.22,DH=.15,DS=.62,DR=m.r+.05;
      add(new THREE.CylinderGeometry(m.r+.3,m.r+.34,.12,64),MAT.stone,0,.06,0,true,'templeStep',g);
      add(new THREE.CylinderGeometry(m.r+.15,m.r+.2,PH,64),MAT.stone,0,PH/2,0,true,'templeBase',g);
      add(new THREE.TorusGeometry(m.r+.16,.022,6,80).rotateX(Math.PI/2),MAT.gold,0,PH,0,true,'gold',g);
      const rc=.62*m.r;
      add(new THREE.CylinderGeometry(rc,rc,CH,48),MAT.white,0,PH+CH/2,0,true,'templeWall',g);
      /* 柱子按门的方向排:门正好在两根柱子中间 */
      const ad=Math.atan2(LAST[1]-m.z,LAST[0]-m.x);
      for(let k=0;k<12;k++){const a=ad+(k+.5)/12*Math.PI*2,cx=Math.cos(a)*(m.r-.12),cz=Math.sin(a)*(m.r-.12);
        add(new THREE.CylinderGeometry(.09,.105,CH-.16,14),MAT.white,cx,PH+.08+(CH-.16)/2,cz,true,'column',g);
        add(new THREE.BoxGeometry(.26,.08,.26),MAT.stone,cx,PH+.04,cz,true,'columnBase',g);
        add(new THREE.BoxGeometry(.28,.08,.28),MAT.stone,cx,PH+CH-.04,cz,true,'columnCap',g);}
      const ye=PH+CH;
      add(new THREE.CylinderGeometry(m.r+.08,m.r+.02,EH,64),MAT.stone,0,ye+EH/2,0,true,'cornice',g);
      add(new THREE.TorusGeometry(m.r+.07,.025,6,80).rotateX(Math.PI/2),MAT.gold,0,ye+EH,0,true,'gold',g);
      add(new THREE.CylinderGeometry(DR-.12,m.r-.05,DH,56),MAT.white,0,ye+EH+DH/2,0,true,'templeDrum2',g);
      const yd=ye+EH+DH,dg0=new THREE.Group();dg0.position.y=yd;dg0.scale.y=DS;g.add(dg0);
      add(new THREE.SphereGeometry(DR-.12,48,18,0,Math.PI*2,0,Math.PI/2),MAT.white,0,0,0,true,'dome',dg0);
      /* 穹顶八条金肋:四分之一圆环(XY 平面,从水平到竖直)绕 y 转开,跟穹顶一起压扁 */
      for(let k=0;k<8;k++)add(new THREE.TorusGeometry(DR-.115,.02,5,40,Math.PI/2),MAT.gold,0,0,0,false,'domeRib',dg0).rotation.y=k/8*Math.PI*2;
      const yt=yd+(DR-.12)*DS;
      add(new THREE.CylinderGeometry(.26,.3,.34,16),MAT.white,0,yt+.12,0,true,'lantern',g);
      add(new THREE.SphereGeometry(.28,20,8,0,Math.PI*2,0,Math.PI/2),MAT.gold,0,yt+.29,0,true,'gold',g);
      const st=add(new THREE.OctahedronGeometry(.26),MAT.star,0,yt+.8,0,false,'templeStar',g);st.scale.set(.8,1.25,.8);parts.stars.push(st);
      m._top=yt+.8;
      /* 门:开在内殿上,朝最后一个折点(台阶顶),从两根柱子中间看进去 */
      const a=Math.atan2(LAST[1]-m.z,LAST[0]-m.x),dg=new THREE.Group();dg.position.set(Math.cos(a)*(rc+.02),PH,Math.sin(a)*(rc+.02));
      dg.rotation.y=Math.atan2(Math.cos(a),Math.sin(a));g.add(dg);
      const dw=.72,dh=.98;
      add(new THREE.BoxGeometry(dw,dh,.08),MAT.door,0,dh/2,0,false,'door',dg);
      add(new THREE.CylinderGeometry(dw/2,dw/2,.08,24,1,false,0,Math.PI).rotateX(Math.PI/2).rotateZ(Math.PI/2),MAT.door,0,dh,0,false,'door',dg);
      add(new THREE.TorusGeometry(dw/2+.05,.035,6,24,Math.PI),MAT.gold,0,dh,.05,false,'gold',dg);
      [-1,1].forEach(s=>add(new THREE.BoxGeometry(.07,dh,.09),MAT.gold,s*(dw/2+.05),dh/2,.05,false,'gold',dg));
      parts.doors.push(dg);}

    /* 塔:旗塔(L7/L8)、小穹塔(L9/L10)、灯塔(L6)共用:塔身＋回廊＋灯室＋穹顶＋金星 */
    function tower(m,k,opt){
      const g=group(m.x,m.y,m.z,k),h=m.h,r=m.r,o=Object.assign({shaft:.68,taper:.82,lantern:.16,gallery:true},opt||{});
      add(new THREE.CylinderGeometry(r*1.25,r*1.35,h*.06,24),MAT.stone,0,h*.03,0,true,k+'Base',g);
      const hs=h*o.shaft;add(new THREE.CylinderGeometry(r*o.taper,r,hs,24),MAT.white,0,h*.06+hs/2,0,true,k+'Shaft',g);
      let y=h*.06+hs;
      if(o.gallery){add(new THREE.CylinderGeometry(r*1.15,r*o.taper,h*.03,24),MAT.stone,0,y+h*.015,0,true,k+'Gallery',g);
        add(new THREE.TorusGeometry(r*1.12,.02,5,32).rotateX(Math.PI/2),MAT.gold,0,y+h*.03+.12,0,false,'gold',g);y+=h*.03;}
      const hl=h*o.lantern,lr=r*o.taper*.85;
      const lamp=add(new THREE.CylinderGeometry(lr,lr,hl,16),MAT.lamp,0,y+hl/2,0,false,k+'Light',g);parts.lampLights.push(lamp);
      for(let i=0;i<6;i++){const a=i/6*Math.PI*2;add(new THREE.BoxGeometry(.04,hl,.04),MAT.white,Math.cos(a)*lr*1.02,y+hl/2,Math.sin(a)*lr*1.02,false,k+'Mullion',g);}
      y+=hl;add(new THREE.SphereGeometry(lr*1.15,20,8,0,Math.PI*2,0,Math.PI/2),MAT.white,0,y,0,true,k+'Dome',g);
      y+=lr*1.15;add(new THREE.CylinderGeometry(.02,.02,.25,6),MAT.gold,0,y+.12,0,false,'gold',g);
      const st=add(new THREE.OctahedronGeometry(Math.max(.12,r*.32)),MAT.star,0,y+.32,0,false,k+'Star',g);st.scale.y=1.3;parts.stars.push(st);
      return g;
    }
    ['L7','L8'].forEach(id=>LM[id]&&tower(LM[id],'flagTower'));
    ['L9','L10'].forEach(id=>LM[id]&&tower(Object.assign({},LM[id],{y:surfW(LM[id].x,LM[id].z)}),'miniTower',{shaft:.5,taper:.95,lantern:.18,gallery:false}));
    if(LM.L6)tower(LM.L6,'lighthouse',{shaft:.66,taper:.68,lantern:.14});

    /* L2 兔祖师:两级像台(金边)＋盘坐的兔子(袍身、头、两只长耳、合在身前的手)＋背后圆盘＋像前小钵,先做剪影 */
    if(LM.L2){const m=LM.L2,g=group(m.x,m.y,m.z,'statue');g.rotation.y=(m.face_deg||0)*RAD;
      const h1=(m.top-m.y)*.55,h2=(m.top-m.y)-h1;
      add(new THREE.BoxGeometry(m.w,h1,m.d),MAT.stone,0,h1/2,0,true,'plinth',g);
      add(new THREE.BoxGeometry(m.w*.82,h2,m.d*.82),MAT.stone,0,h1+h2/2,0,true,'plinth',g);
      add(new THREE.BoxGeometry(m.w*.84,.04,m.d*.84),MAT.gold,0,h1+h2-.01,0,true,'gold',g);
      add(new THREE.BoxGeometry(m.w+.02,.04,m.d+.02),MAT.gold,0,h1-.01,0,true,'gold',g);
      const s=m.h/2.2,yb=m.top-m.y;
      const body=[[0,0],[.7,0],[.75,.1],[.7,.24],[.52,.34],[.47,.5],[.45,.7],[.39,.88],[.26,1.0],[.14,1.06],[.001,1.08]].map(([a,b])=>new THREE.Vector2(a*s,b*s));
      const bd=add(new THREE.LatheGeometry(body,40),MAT.white,0,yb,0,true,'statueBody',g);bd.scale.z=.82;
      add(new THREE.SphereGeometry(.36*s,32,20),MAT.white,0,yb+1.36*s,.02*s,true,'statueBody',g).scale.set(1,.96,.92);
      [-1,1].forEach(k=>{const e=add(new THREE.CapsuleGeometry(.085*s,.5*s,6,14),MAT.white,k*.14*s,yb+1.88*s,-.03*s,true,'statueBody',g);
        e.rotation.z=-k*.16;e.scale.z=.55;});
      add(new THREE.SphereGeometry(.17*s,20,12),MAT.white,0,yb+.5*s,.46*s,true,'statueBody',g).scale.set(1.5,.7,.8);
      /* 背后圆盘(灰模 r2,Fable 审:太大、偏):比肩略宽,贴在头后 */
      const hr=.68*s,halo=add(new THREE.CircleGeometry(hr,56),MAT.halo,0,yb+1.35*s,-.36*s,true,'halo',g);parts.halo=halo;
      const ring=add(new THREE.TorusGeometry(hr,.03*s,6,72),MAT.gold.clone(),0,yb+1.35*s,-.355*s,false,'haloRing',g);mats.push(ring.material);parts.haloRing=ring;
      add(new THREE.SphereGeometry(.16,20,8,0,Math.PI*2,Math.PI/2,Math.PI/2),MAT.gold,0,h1+.18,m.d*.45,true,'bowl',g);}

    /* L4 瀑布池:池底＋水面＋一圈白石沿;L5 瀑布贴在池岛朝它那一侧的边上,落到云海 */
    if(LM.L4){const m=LM.L4;
      add(new THREE.CircleGeometry(m.r+.05,48).rotateX(-Math.PI/2),MAT.dark,m.x,m.water-.45,m.z,false,'poolbed');
      add(new THREE.CircleGeometry(m.r+.05,48).rotateX(-Math.PI/2),MAT.water,m.x,m.water,m.z,false,'pool');
      add(new THREE.TorusGeometry(m.r+.02,.07,8,64).rotateX(Math.PI/2),MAT.stone,m.x,1.0,m.z,true,'poolRim');}
    if(LM.L5&&LM.L4){const m=LM.L5,isl=L.islands.find(i=>Math.hypot(LM.L4.x-i.x,LM.L4.z-i.z)<i.r);
      if(isl){const a=Math.atan2(m.z-isl.z,m.x-isl.x),r=isl.r+.06,h=m.y_top-m.y_bot;
        const f=add(new THREE.PlaneGeometry(m.w,h+.25),MAT.water,isl.x+Math.cos(a)*r,m.y_bot+(h+.25)/2-.12,isl.z+Math.sin(a)*r,false,'fall');
        f.rotation.y=Math.atan2(Math.cos(a),Math.sin(a));parts.fall=f;
        add(new THREE.CylinderGeometry(m.w*.7,m.w*.9,.1,24),MAT.water,isl.x+Math.cos(a)*(r+.25),.05,isl.z+Math.sin(a)*(r+.25),false,'splash');}}

    /* L12 金栏小桥:两侧拱形金扶手,两头立柱带圆顶,中间几根细栏杆(右侧栏杆正好是障碍 O3–O7) */
    if(LM.L12){const m=LM.L12;
      ['left','right'].forEach(sd=>{const [A,B]=m[sd],y0=m.y,ht=m.h;
        const pts=[];for(let i=0;i<=16;i++){const t=i/16;pts.push(new THREE.Vector3(A[0]+(B[0]-A[0])*t,y0+ht+.16*Math.sin(Math.PI*t),A[1]+(B[1]-A[1])*t));}
        add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),48,.03,8),MAT.gold,0,0,0,true,'bridgeRail');
        add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p,i)=>new THREE.Vector3(p.x,y0+.2+.1*Math.sin(Math.PI*i/16),p.z))),48,.02,6),MAT.gold,0,0,0,true,'bridgeRail');
        for(let i=0;i<=5;i++){const t=i/5,x=A[0]+(B[0]-A[0])*t,z=A[1]+(B[1]-A[1])*t,top=ht+.16*Math.sin(Math.PI*t);
          const end=i===0||i===5;add(new THREE.CylinderGeometry(end?.05:.022,end?.06:.022,top+(end?.12:0),8),MAT.gold,x,y0+(top+(end?.12:0))/2,z,true,'bridgePost');
          if(end)add(new THREE.SphereGeometry(.075,12,8),MAT.gold,x,y0+top+.16,z,true,'bridgePost');}});}

    /* 旗杆 F1–F4:金杆＋圆顶 */
    const PO=Object.fromEntries((L.posts||[]).map(p=>[p.id,p]));
    /* 杆顶照原画量的高度(彩旗挂点不动),杆脚落到地面上 */
    (L.posts||[]).forEach(p=>{const top=p.y+p.h,base=Math.min(surfW(p.x,p.z),top-.5),hh=top-base;
      add(new THREE.CylinderGeometry(.04,.055,hh,10),MAT.gold,p.x,base+hh/2,p.z,true,'post');
      add(new THREE.SphereGeometry(.08,12,8),MAT.gold,p.x,p.y+p.h+.05,p.z,true,'post');});
    /* 彩旗:两头挂点(旗杆顶 / 塔身 78% 高)之间垂一根绳,绳下挂一条带波浪下摆的白布 */
    const topOf=id=>{const p=PO[id];if(p)return new THREE.Vector3(p.x,p.y+p.h,p.z);const t=LM[id];return t?new THREE.Vector3(t.x,t.y+t.h*.7,t.z):null;};
    (L.banners||[]).forEach(([a,b])=>{const A=topOf(a),B=topOf(b);if(!A||!B)return;
      const n=24,pos=[],uv=[],idx=[],sag=s=>-.35*Math.sin(Math.PI*s),H=.34;
      const rope=[];for(let i=0;i<=n;i++){const s=i/n,p=A.clone().lerp(B,s);p.y+=sag(s);rope.push(p);}
      add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rope),48,.012,5),MAT.gold,0,0,0,false,'rope');
      for(let i=0;i<=n;i++){const s=i/n,p=rope[i],taper=Math.min(1,Math.min(s,1-s)*8),hh=H*taper*(.86+.14*Math.cos(s*n*Math.PI));
        pos.push(p.x,p.y-.01,p.z,p.x,p.y-.01-hh,p.z);uv.push(s,1,s,1-hh/H);}
      for(let i=0;i<n;i++){const q=i*2;idx.push(q,q+1,q+2,q+1,q+3,q+2);}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
      g.setIndex(idx);g.computeVertexNormals();
      const cl=add(g,MAT.cloth,0,0,0,true,'banner');cl.userData.base=Float32Array.from(pos);cl.userData.len=A.distanceTo(B);parts.banners.push(cl);});

    /* 盆景松 T1:弯树干三节＋几片压扁的云状树冠(原画是平平的雪白冠) */
    L.trees.forEach(t=>{const g=group(t.x,t.y,t.z,'tree');g.userData.tree=t;
      const mesh=(geo,mat,x,y,z,k)=>add(geo,mat,x,y,z,true,k||'trunk',g);
      const s=t.h/2,w=t.w/3.3;
      [[0,0,.0,.16,.12,.55,.25],[.05,.5,.02,.12,.09,.5,-.5],[-.12,.92,0,.09,.07,.45,.6]].forEach(([x,y,z,r0,r1,l,tilt])=>{
        const o=mesh(new THREE.CylinderGeometry(r1*s,r0*s,l*s,10),MAT.trunk,x*s,(y+l/2)*s,z*s);o.rotation.z=tilt;});
      mesh(new THREE.CylinderGeometry(.08*s,.05*s,1.0*w,8).rotateZ(Math.PI/2),MAT.trunk,-.45*w,1.05*s,0);
      mesh(new THREE.CylinderGeometry(.07*s,.04*s,.9*w,8).rotateZ(Math.PI/2),MAT.trunk,.45*w,1.25*s,0);
      [[-1.05,1.08,0,.62],[-.5,1.2,.15,.5],[.95,1.32,0,.58],[.3,1.45,-.1,.5],[-.1,1.85,0,.62],[.5,1.7,.25,.4]].forEach(([x,y,z,r])=>{
        const c=mesh(new THREE.SphereGeometry(r*w,20,12),MAT.canopy,x*w,y*s,z*w,'canopy');c.scale.y=.38;});
      add(new THREE.CylinderGeometry(.5*w,.42*w,.28,24),MAT.stone,0,.14,0,true,'pot',g);});

    /* 灯:小白宝塔灯(座、杆、发光灯身、四角攒尖顶、顶珠),高约 0.6 m */
    L.lamps.forEach(d=>{const y=surfW(d.x,d.z),g=group(d.x,y,d.z,'lamp');
      add(new THREE.CylinderGeometry(.08,.1,.06,8),MAT.stone,0,.03,0,true,'lampBase',g);
      add(new THREE.CylinderGeometry(.035,.045,.22,8),MAT.white,0,.17,0,true,'lampPost',g);
      add(new THREE.BoxGeometry(.2,.03,.2),MAT.white,0,.29,0,true,'lampBase',g);
      const lt=add(new THREE.BoxGeometry(.15,.16,.15),MAT.lamp,0,.385,0,false,'lampLight',g);parts.lampLights.push(lt);
      add(new THREE.ConeGeometry(.17,.13,4).rotateY(Math.PI/4),MAT.white,0,.53,0,true,'lampRoof',g);
      add(new THREE.SphereGeometry(.03,8,6),MAT.gold,0,.61,0,false,'gold',g);});

    /* 编号牌(按钮开关) */
    const labels=new THREE.Group();labels.visible=false;scene.add(labels);
    function tag(text,x,y,z,col){
      const c=document.createElement('canvas'),ctx=c.getContext('2d');ctx.font='bold 36px sans-serif';
      const w=Math.ceil(ctx.measureText(text).width)+24;c.width=w;c.height=52;
      ctx.font='bold 36px sans-serif';ctx.fillStyle=col||'rgba(20,24,40,.82)';ctx.fillRect(0,0,w,52);
      ctx.fillStyle='#fff';ctx.textBaseline='middle';ctx.fillText(text,12,27);
      const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
      const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthTest:false,fog:false}));
      s.scale.set(w/52*.42,.42,1);s.position.set(x,y,z);s.renderOrder=10;labels.add(s);
    }
    L.islands.forEach(i=>tag(i.id+' '+i.name,i.x,(isHill(i)?hillAt(i.x,i.z):i.top)+.9,i.z,i.walk?'rgba(30,110,70,.85)':null));
    const lmY=m=>m.id==='L1'?m.y+(m._top||4)+.6:m.id==='L2'?m.top+m.h+.4:m.id==='L12'?m.y+m.h+.6
      :m.h!=null&&m.y!=null?m.y+m.h+.7:(m.top||m.y_top||m.water||1.5)+.7;
    L.landmarks.forEach(m=>{const x=m.x!=null?m.x:(m.left[0][0]+m.right[1][0])/2,z=m.z!=null?m.z:(m.left[0][1]+m.right[1][1])/2;
      tag(m.id+' '+m.name,x,lmY(m),z,'rgba(140,90,20,.85)');});
    G.pads.forEach(p=>tag(p.id,p.x,p.top+.45,p.z,p.color==='black'?'rgba(0,0,0,.85)':'rgba(120,120,120,.85)'));
    (L.posts||[]).forEach(p=>tag(p.id,p.x,p.y+p.h+.4,p.z,'rgba(150,110,20,.85)'));
    L.trees.forEach(t=>tag(t.id,t.x,t.y+t.h+.3,t.z,'rgba(60,100,60,.85)'));
    L.lamps.forEach(d=>tag(d.id,d.x,surfW(d.x,d.z)+1,d.z,'rgba(150,120,30,.85)'));

    /* 动:彩旗轻轻飘,瀑布上下抖一点 */
    function tick(now){
      const t=now*.001;
      parts.banners.forEach((b,bi)=>{const a=b.geometry.attributes.position,o=b.userData.base;
        for(let i=0;i<a.count;i++){if(i%2===0)continue;const k=(i-1)/2,w=Math.sin(t*1.7+k*.5+bi)*.05;a.setXYZ(i,o[i*3]+w*.6,o[i*3+1],o[i*3+2]+w);}
        a.needsUpdate=true;});
    }
    return {labels,tick,mats,center,sun,sunBall,hemi,MAT,S0,parts};
  }
  root.V2=root.V2||{};root.V2.w05world=build;
})(typeof window!=='undefined'?window:globalThis);
