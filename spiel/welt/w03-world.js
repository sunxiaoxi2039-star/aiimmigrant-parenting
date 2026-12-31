/* w03 天空花园 白模(世界 v2)。普通 <script>,入口页把 THREE 传进来:
   const W=V2.w03world(THREE,scene,ground)  →  {labels 编号组, tick(now), mats 全部材质, center, sun, sunBall, hemi, MAT, S0, parts 高光要动的物件, surfW, hillAt}
   形状和位置全部从 docs/世界重建/w03-新路线/layout.json(经 w03-layout.js)和 v2-ground.js 的高度来;
   颜色只求分得清,美术交给 w03-skin.js(?skin=0 回到这里)。每个物件都带 userData.k,皮肤按它认。
   约定同 layout:原点＝兔子出生点脚下,x 右,z 负＝远,y 上,云海 0。
   栈道、台阶、云台、踏点的画法照 w05-world.js;本关新加风车、大树、草坪栈桥、藤桥、两间圆屋、花藤拱门、神龛、两池、三道瀑布、小溪、苔球灌木。 */
(function(root){
  const RAD=Math.PI/180;
  function build(THREE,scene,G){
    const L=G.L,P=L.path,N=P.nodes,HW=P.width/2,BW=P.bank_width/2;
    const SF=P.stairs_from_node!=null?P.stairs_from_node:N.length,LAST=N[N.length-1];
    const mats=[];
    const M=(hex,o)=>{const m=new THREE.MeshStandardMaterial(Object.assign({color:hex,roughness:.92,metalness:0},o||{}));mats.push(m);return m;};
    const OFF={polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2};
    /* 瀑布和小溪的流水纹:浅蓝底上一条条竖的亮纹,贴图往下滚就像在流 */
    function stripes(){const c=document.createElement('canvas');c.width=64;c.height=256;const x=c.getContext('2d');
      x.fillStyle='#A9D3EE';x.fillRect(0,0,64,256);
      for(let i=0;i<46;i++){x.fillStyle=`rgba(232,246,255,${.3+.06*((i*37)%10)})`;const px=(i*23)%64,w=2+(i*7)%5,y0=(i*53)%256,h=30+(i*31)%110;
        x.fillRect(px,y0,w,h);x.fillRect(px,y0-256,w,h);}
      const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;return t;}
    const FLOW={transparent:true,opacity:.85,roughness:.2,side:THREE.DoubleSide};
    const MAT={
      sea:M(0xE6E9EE,{roughness:1}),cloud:M(0xF3F3F1),bank:M(0xEAEAE6),
      deck:M(0xC8B596,OFF),stair:M(0xE4DACA,OFF),
      white:M(0xFAFAF7),black:M(0x34343A,{roughness:.35}),stone:M(0xE6DFD2),dark:M(0xB9B2A6),
      gold:M(0xD8B05A,{metalness:.55,roughness:.38}),
      water:M(0x9CC4E4,{transparent:true,opacity:.78,roughness:.15,side:THREE.DoubleSide}),
      canopy:M(0x9CC77A),trunk:M(0x8A6A4E),
      lamp:M(0xFFE6B0,{emissive:0xFFC870,emissiveIntensity:1.1}),
      star:M(0xFFE7A8,{emissive:0xF2C76E,emissiveIntensity:1.3}),
      door:M(0xFFE2A6,{emissive:0xFFC060,emissiveIntensity:1.0}),
      wood:M(0xC79A64),grass:M(0xA8D48A),bush:M(0x8FBF6A),vine:M(0x6FA35A),
      flower:M(0xFFFFFF),pink:M(0xF6C6D6),
      window:M(0xFFE6B0,{emissive:0xFFC870,emissiveIntensity:1.1}),
      fall:M(0xFFFFFF,Object.assign({map:stripes()},FLOW)),
      stream:M(0xFFFFFF,Object.assign({map:stripes()},FLOW,OFF))
    };
    const add=(geo,mat,x,y,z,shadow,k,parent)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x||0,y||0,z||0);
      m.castShadow=shadow!==false;m.receiveShadow=true;if(k)m.userData.k=k;(parent||scene).add(m);return m;};
    const group=(x,y,z,k)=>{const g=new THREE.Group();g.position.set(x,y,z);g.userData.k=k;scene.add(g);return g;};
    const parts={blades:null,windmill:null,bladeAngle:0,bladeSpeed:.6,wind:1,canopy:[],tree:null,fence:null,bridge:null,
      bridgeFlowers:[],archFlowers:[],falls:[],stream:null,doors:[],lampLights:[],stars:[],pools:[],windows:[],bushes:null};

    /* 天、雾、光:晴天正午,太阳在左前上方(原画受光面朝左前,影子往右后) */
    const SKY=0xBFD9F0,FOG=0xE4EEF6;
    scene.background=new THREE.Color(SKY);scene.fog=new THREE.Fog(FOG,34,140);
    const center=new THREE.Vector3(2,2.5,-11);
    const hemi=new THREE.HemisphereLight(0xEEF4FF,0xD9D2C6,1.1);hemi.userData.k='hemi';scene.add(hemi);
    const az=(L.sun&&L.sun.az_right_deg!=null?L.sun.az_right_deg:-130)*RAD,el=45*RAD;
    const sun=new THREE.DirectionalLight(0xFFF4E2,2.2);
    sun.position.set(center.x+Math.sin(az)*Math.cos(el)*40,center.y+Math.sin(el)*40,center.z-Math.cos(az)*Math.cos(el)*40);
    sun.target.position.copy(center);sun.userData.k='sun';
    sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0004;sun.shadow.normalBias=.05;
    Object.assign(sun.shadow.camera,{left:-24,right:24,top:24,bottom:-24,near:1,far:110});
    scene.add(sun,sun.target);
    const se=(L.sun&&L.sun.elev_deg||50)*RAD,sd=new THREE.Vector3(Math.sin(az)*Math.cos(se),Math.sin(se),-Math.cos(az)*Math.cos(se));
    const sunBall=new THREE.Mesh(new THREE.SphereGeometry(7,24,16),new THREE.MeshBasicMaterial({color:0xFFF4DA,fog:false}));
    sunBall.position.copy(sd.clone().multiplyScalar(220));sunBall.userData.k='sunBall';scene.add(sunBall);
    const sea=add(new THREE.PlaneGeometry(600,600),MAT.sea,center.x,0,center.z,false,'sea');sea.rotation.x=-Math.PI/2;

    /* 云岛:可走的(神龛台、大树草坪、风车草地、花园小岛)和前景两团云是圆柱岛,顶面是草(神龛台除外);
       H 开头的云台是一整片起伏的高度场 */
    const LM=Object.fromEntries(L.landmarks.map(m=>[m.id,m]));
    const isl=id=>L.islands.find(i=>i.id===id);
    const GRASSY=new Set(['I2','I3','I4']);
    function islandMesh(isl){
      const bev=Math.min(.35,(isl.top+.4)/2-.02),R=isl.r-bev,n=96;
      let pts=[];for(let k=0;k<n;k++){const a=k/n*Math.PI*2;pts.push([isl.x+Math.cos(a)*R,isl.z+Math.sin(a)*R]);}
      if(SF<N.length-1&&isl.top>=LAST[2]-.01&&Math.hypot(LAST[0]-isl.x,LAST[1]-isl.z)<isl.r){
        const A=N[SF],B=N[SF+1],len=Math.hypot(B[0]-A[0],B[1]-A[1]),ux=(B[0]-A[0])/len,uz=(B[1]-A[1])/len,nx=-uz,nz=ux;
        const hw=HW+.05+bev,s0=-3,s1=len+bev;
        const inRect=([x,z])=>{const s=(x-A[0])*ux+(z-A[1])*uz,t=(x-A[0])*nx+(z-A[1])*nz;return s>s0&&s<s1&&Math.abs(t)<hw;};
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
      const pool=LM.L7&&Math.hypot(LM.L7.x-isl.x,LM.L7.z-isl.z)+LM.L7.r<isl.r?LM.L7:null;
      if(pool){const h=new THREE.Path();h.absarc(pool.x-isl.x,-(pool.z-isl.z),pool.r+bev,0,Math.PI*2,true);shape.holes.push(h);}
      const geo=new THREE.ExtrudeGeometry(shape,{depth:Math.max(.01,isl.top+.4-2*bev),bevelEnabled:true,
        bevelThickness:bev,bevelSize:bev,bevelSegments:3,curveSegments:48});
      geo.rotateX(-Math.PI/2);geo.translate(isl.x,-.4+bev,isl.z);
      /* ExtrudeGeometry 第 0 组是上下两个盖面,第 1 组是侧面和倒角:草坪岛顶面用草色 */
      const o=add(geo,GRASSY.has(isl.id)?[MAT.grass,MAT.cloud]:MAT.cloud,0,0,0,true,'island');o.userData.id=isl.id;return o;
    }
    const isHill=i=>!i.walk&&/^H/.test(i.id);
    const HILLS=L.islands.filter(isHill).map(i=>({x:i.x,z:i.z,r:i.r,sx:i.sx||1,core:.72*i.r,top:i.top,W:.5*i.r+.45*i.top}))
      .concat(L.islands.filter(i=>i.walk&&i.top>3).map(i=>({x:i.x,z:i.z,r:i.r,sx:1,core:i.r-.05,top:i.top-.25,W:.5*i.r+.45*i.top})));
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
      /* 栈桥底下、山腰池里把云台压下去 */
      for(const q of (L.platforms||[]))if(q.shape==='disc'?Math.hypot(x-q.x,z-q.z)<q.r+.3:Math.abs(x-q.x)<q.w/2+.3&&Math.abs(z-q.z)<q.d/2+.3)h=Math.min(h,q.top-.15);
      if(LM.L8&&Math.hypot(x-LM.L8.x,z-LM.L8.z)<LM.L8.r+.1)h=Math.min(h,LM.L8.water-.4);
      /* r2 美术审:踏点、圆台不许被云坡切出缺口——四周压低,往外按 1:1 慢慢回升 */
      for(const p of G.pads){const d=Math.hypot(x-p.x,z-p.z)-p.r-.25;if(d<1)h=Math.min(h,p.top-.2+Math.max(0,d));}
      for(const q of (L.platforms||[]))if(q.shape==='disc'){const d=Math.hypot(x-q.x,z-q.z)-q.r-.5;if(d<1.2)h=Math.min(h,q.top-.2+Math.max(0,d));}
      const q=nearPath(x,z);return Math.min(h,q.y-.2+.3*Math.max(0,q.d-BW+.2));
    }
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

    /* 栈道:路肩(白)＋木栈道;高差大的段画成台阶;折点处圆盖接缝;九个踏点 */
    const S0=[0];for(let i=1;i<N.length;i++)S0.push(S0[i-1]+Math.hypot(N[i][0]-N[i-1][0],N[i][1]-N[i-1][1]));
    /* 台阶段:高差超过 0.45 m 的段(云台之间、上神龛)画成一级级台阶,踢面约 0.16 m;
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
    const bankStep=[[-BW,-.3,1],[-BW,-.4],[-BW+.12,-.14],[-BW+.4,-.02],[-HW-.05,-.02],[-HW-.02,-.3],[HW+.02,-.3],[HW+.05,-.02],[BW-.4,-.02],[BW-.12,-.14],[BW,-.4],[BW,-.3,1]];
    sweep(i=>STEPPED(i)?bankStep:bankProf,MAT.bank,0,N.length-1,'bank');
    const deckProf=[[-HW,-.12],[-HW,0],[HW,0],[HW,-.12]];
    sweep(deckProf,MAT.deck,0,Math.min(SF,N.length-1),'deck',STEPPED);
    if(SF<N.length-1)sweep(deckProf,MAT.stair,SF,N.length-1,'stair',STEPPED);
    for(let i=0;i<N.length-1;i++){if(!STEPPED(i))continue;
      const A=N[i],B=N[i+1],dx=B[0]-A[0],dz=B[1]-A[1],len=Math.hypot(dx,dz),dy=B[2]-A[2],n=Math.max(2,Math.round(dy/.16)),dep=len/n;
      for(let k=0;k<n;k++){const t=(k+.5)/n,top=A[2]+t*dy,bot=A[2]-.35,h=top-bot;
        const o=add(new THREE.BoxGeometry(HW*2,h,dep+.004),i>=SF?MAT.stair:MAT.deck,A[0]+dx*t,bot+h/2,A[1]+dz*t,true,i>=SF?'stair':'step');
        o.rotation.y=Math.atan2(dx,dz);}}
    const NEAR=P.surface==='nearest';
    function deckY(x,z,y0){let b=null,bd=Infinity;
      for(let i=0;i<N.length-1;i++){const [x0,z0,y0_]=N[i],[x1,z1,y1]=N[i+1],dx=x1-x0,dz=z1-z0,L2=dx*dx+dz*dz;
        const t=Math.max(0,Math.min(1,((x-x0)*dx+(z-z0)*dz)/L2)),d=Math.hypot(x-(x0+t*dx),z-(z0+t*dz));
        if(d<=HW+.02){const h=y0_+t*(y1-y0_);if(NEAR?d<bd:(b===null||h>b)){b=h;bd=d;}}}
      return b===null?y0:b;}
    N.forEach(([x,z,y],i)=>{
      if(i>SF)return;
      const yb=Math.min(y,N[Math.max(0,i-1)][2],N[Math.min(N.length-1,i+1)][2]);
      const lp=[[.001,yb-.02],[BW-.4,yb-.02],[BW-.12,yb-.14],[BW,yb-.4],[BW,-.3]].map(([a,b])=>new THREE.Vector2(a,b));
      add(new THREE.LatheGeometry(lp,40),MAT.bank,x,0,z,true,'bank');
      const g=new THREE.CylinderGeometry(HW,HW,.12,32),a=g.attributes.position,uv=g.attributes.uv;
      const j=Math.max(1,i),len=S0[j]-S0[j-1],tx=(N[j][0]-N[j-1][0])/len,tz=(N[j][1]-N[j-1][1])/len;
      const cut=[];if(i>0&&STEPPED(i-1))cut.push([N[i-1][0]-x,N[i-1][1]-z]);if(i<N.length-1&&STEPPED(i))cut.push([N[i+1][0]-x,N[i+1][1]-z]);
      cut.forEach(c=>{const l=Math.hypot(c[0],c[1]);c[0]/=l;c[1]/=l;});
      for(let q=0;q<a.count;q++){let lx=a.getX(q),lz=a.getZ(q);const up=a.getY(q)>0;
        for(const [ux,uz] of cut){const d=lx*ux+lz*uz;if(d>0){lx-=d*ux;lz-=d*uz;}}
        uv.setXY(q,lx*-tz+lz*tx,S0[i]+lx*tx+lz*tz);
        const t=cut.length?y:deckY(x+lx,z+lz,y);a.setXYZ(q,x+lx,up?t:t-.12,z+lz);}
      g.computeVertexNormals();
      add(g,i>=SF?MAT.stair:MAT.deck,0,0,0,true,i>=SF?'stair':'deck');
    });
    /* 拐角小云台(圆形平台,shape:'disc'):木圆台面＋一圈往下鼓的云边;踏点就放在台面中间 */
    (L.platforms||[]).filter(q=>q.shape==='disc').forEach(q=>{
      add(new THREE.CylinderGeometry(q.r,q.r,.12,48),MAT.deck,q.x,q.top+.016-.06,q.z,true,'landing');
      const rp=[[q.r+.38,q.top-.58],[q.r+.45,q.top-.4],[q.r+.36,q.top-.2],[q.r+.18,q.top-.07],[q.r-.02,q.top+.012]];
      add(new THREE.LatheGeometry(rp.map(([u,v])=>new THREE.Vector2(u,v)),48),MAT.bank,q.x,0,q.z,true,'landingRim');
    });
    /* 踏点:鼓起的扁鹅卵石(直径占路宽八成,中间高 9 cm,脚下判定仍按 G.padAt 平面)＋下面一圈宽出 10 cm 的木座 */
    const PEB=[[1,-.06],[1,.012],[.92,.042],[.75,.066],[.5,.084],[.25,.091],[0,.093]];   // 从外沿往上往里走,法线才朝外
    G.pads.forEach(p=>{
      const g=new THREE.LatheGeometry(PEB.map(([u,v])=>new THREE.Vector2(u*p.r,v)),40),a=g.attributes.position;
      for(let k=0;k<a.count;k++){const x=p.x+a.getX(k),z=p.z+a.getZ(k);a.setXYZ(k,x,G.padAt(x,z,p)+a.getY(k),z);}
      g.computeVertexNormals();add(g,p.color==='black'?MAT.black:MAT.white,0,0,0,true,'pad').userData.pad=p;
      const b=new THREE.CylinderGeometry(p.r+.1,p.r+.13,.12,40,1),ba=b.attributes.position;
      for(let k=0;k<ba.count;k++){const x=p.x+ba.getX(k),z=p.z+ba.getZ(k),t=G.padAt(x,z,p)+.008;ba.setXYZ(k,x,ba.getY(k)>0?t:t-.12,z);}
      b.computeVertexNormals();add(b,p.color==='black'?MAT.wood:MAT.trunk,0,0,0,true,'padBase');
    });

    /* 共用小零件 */
    const FLW=new THREE.SphereGeometry(.06,8,6),CHAIN=new THREE.TorusGeometry(.05,.012,6,12),
      STR=new THREE.CylinderGeometry(.006,.006,.3,4),LBOX=new THREE.BoxGeometry(.1,.12,.1);
    /* 水平圆弧(从角 a0 到 a1,角＝atan2(z,x)) */
    function arc(R,tube,a0,a1,mat,x,y,z,k,parent){
      const o=add(new THREE.TorusGeometry(R,tube,6,Math.max(8,Math.round((a1-a0)*R*8)),a1-a0).rotateX(Math.PI/2),mat,x,y,z,true,k,parent);
      o.rotation.y=-a0;return o;}

    /* 两池:L7 花园池(挖在花园小岛上,池底＋水面＋石沿);L8 山腰池(云台压下去当池底) */
    if(LM.L7){const m=LM.L7;
      add(new THREE.CircleGeometry(m.r+.02,48).rotateX(-Math.PI/2),MAT.dark,m.x,.5,m.z,false,'poolbed');
      parts.pools.push(add(new THREE.CircleGeometry(m.r+.25,48).rotateX(-Math.PI/2),MAT.water,m.x,m.water,m.z,false,'pool'));
      add(new THREE.TorusGeometry(m.r+.27,.08,8,64).rotateX(Math.PI/2),MAT.stone,m.x,1.0,m.z,true,'poolRim');}
    if(LM.L8){const m=LM.L8;
      parts.pools.push(add(new THREE.CircleGeometry(m.r+.2,48).rotateX(-Math.PI/2),MAT.water,m.x,m.water,m.z,false,'pool'));
      add(new THREE.TorusGeometry(m.r+.22,.08,8,64).rotateX(Math.PI/2),MAT.stone,m.x,m.water+.03,m.z,true,'poolRim');}

    /* 三道瀑布(L10–L12):从高处(池沿或台沿)起,沿地面往镜头方向一路贴着往下铺,到平地或到底就停,底下一圈水花 */
    const fallPts=[];
    function drape(m){
      const hw=m.w/2,sf=z=>Math.max(surfW(m.x-hw,z),surfW(m.x,z),surfW(m.x+hw,z))+.06;
      let z0=m.z;
      const pool=[LM.L7,LM.L8].find(p=>p&&p.z<m.z&&Math.abs(p.x-m.x)<p.r&&m.z-p.z<p.r+2);
      if(pool)z0=pool.z+pool.r+.2;
      else for(let k=0;k<38&&surfW(m.x,z0)<m.y_top-.1;k++)z0-=.08;
      const pos=[],uv=[],idx=[],hist=[];let z=z0,prev=Math.max(m.y_top,sf(z0)),v=0,lz=z0;
      const row=(zz,y)=>{pos.push(m.x-hw,y,zz,m.x+hw,y,zz);uv.push(0,v,1,v);hist.push(y);fallPts.push([m.x,zz,hw+.3]);lz=zz;};
      row(z0,prev);const y0=prev;
      for(let k=0;k<75;k++){const z1=z+.08,h=sf(z1);if(h>prev+.03)break;
        v+=Math.hypot(.08,prev-h)*.7;row(z1+.03,h);prev=h;z=z1;
        if(h<=m.y_bot+.05)break;
        const n=hist.length;if(y0-h>=.3&&n>6&&hist[n-6]-h<.05)break;}
      const rows=hist.length;for(let i=0;i<rows-1;i++){const a=2*i;idx.push(a,a+2,a+1,a+1,a+2,a+3);}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
      g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
      const f=add(g,MAT.fall,0,0,0,false,'fall');f.userData.id=m.id;parts.falls.push(f);
      add(new THREE.CylinderGeometry(m.w*.7,m.w*.9,.08,24),MAT.water,m.x,prev-.03,lz+.1,false,'splash');
    }
    L.landmarks.filter(m=>m.y_top!=null&&m.y_bot!=null&&m.x!=null).forEach(drape);

    /* L13 小溪:顺着几个点画一条 0.4 m 宽的水带,贴地 */
    const streamPts=[];
    if(LM.L13&&LM.L13.pts){
      const cv=new THREE.CatmullRomCurve3(LM.L13.pts.map(([x,z])=>new THREE.Vector3(x,0,z)));
      const pos=[],uv=[],idx=[],K=60;let v=0,pp=null;
      for(let k=0;k<=K;k++){const p=cv.getPointAt(k/K),tg=cv.getTangentAt(k/K),nx=-tg.z,nz=tg.x;
        if(pp)v+=p.distanceTo(pp)*.7;pp=p;streamPts.push([p.x,p.z]);
        const y=Math.max(surfW(p.x+nx*.2,p.z+nz*.2),surfW(p.x-nx*.2,p.z-nz*.2),surfW(p.x,p.z))+.04;
        pos.push(p.x+nx*.2,y,p.z+nz*.2,p.x-nx*.2,y,p.z-nz*.2);uv.push(0,v,1,v);}
      for(let k=0;k<K;k++){const a=2*k;idx.push(a,a+2,a+1,a+1,a+2,a+3);}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
      g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
      parts.stream=add(g,MAT.stream,0,0,0,false,'stream');}

    /* L3 风车:白塔身＋金腰带＋尖顶＋四片风叶(高光时转快)＋木门＋一圈木栅栏(门前留口) */
    if(LM.L3){const m=LM.L3,g=group(m.x,m.y,m.z,'windmill');g.rotation.y=(m.face_deg||0)*RAD;parts.windmill=g;
      add(new THREE.CylinderGeometry(.5,.7,1.5,32),MAT.white,0,.75,0,true,'millTower',g);
      add(new THREE.TorusGeometry(.575,.03,6,48).rotateX(Math.PI/2),MAT.gold,0,1.0,0,false,'gold',g);
      add(new THREE.ConeGeometry(.62,.55,32),MAT.stone,0,1.775,0,true,'millRoof',g);
      add(new THREE.SphereGeometry(.05,10,8),MAT.gold,0,2.08,0,false,'gold',g);
      add(new THREE.CylinderGeometry(.04,.04,.4,8).rotateX(Math.PI/2),MAT.dark,0,1.6,.55,true,'axle',g);
      const bl=new THREE.Group();bl.position.set(0,1.6,.74);bl.userData.k='blades';bl.scale.setScalar(.75);g.add(bl);parts.blades=bl;
      add(new THREE.SphereGeometry(.09,14,10),MAT.gold,0,0,0,true,'gold',bl);
      /* 六片桨叶:根部窄、梢部宽、圆头(原画那种花瓣风车) */
      const pS=new THREE.Shape();pS.moveTo(-.06,.12);pS.lineTo(-.2,.9);pS.quadraticCurveTo(-.22,1.12,0,1.14);pS.quadraticCurveTo(.22,1.12,.2,.9);pS.lineTo(.06,.12);pS.lineTo(-.06,.12);
      const PADDLE=new THREE.ExtrudeGeometry(pS,{depth:.035,bevelEnabled:true,bevelThickness:.012,bevelSize:.012,bevelSegments:2,curveSegments:10});
      add(new THREE.TorusGeometry(.17,.035,8,32),MAT.gold,0,0,.03,false,'gold',bl);
      for(let k=0;k<6;k++){const a=k*Math.PI/3+Math.PI/6;
        add(PADDLE,MAT.white,0,0,-.02,true,'sail',bl).rotation.z=a-Math.PI/2;
        add(new THREE.BoxGeometry(.035,.75,.03),MAT.gold,Math.cos(a)*.5,Math.sin(a)*.5,.04,false,'gold',bl).rotation.z=a-Math.PI/2;}
      add(new THREE.BoxGeometry(.34,.5,.06),MAT.wood,0,.25,.68,true,'millDoor',g);
      add(new THREE.CircleGeometry(.17,16,0,Math.PI),MAT.wood,0,.5,.712,false,'millDoor',g);
      parts.windows.push(add(new THREE.CircleGeometry(.09,14),MAT.window,0,1.18,.56,false,'millWindow',g));
      const R=m.fence_r||1.15,open=a=>Math.abs(Math.atan2(Math.sin(a-Math.PI/2),Math.cos(a-Math.PI/2)))<25*RAD;
      for(let k=0;k<16;k++){const a=k/16*Math.PI*2;if(open(a))continue;
        add(new THREE.CylinderGeometry(.03,.03,.42,6),MAT.wood,Math.cos(a)*R,.21,Math.sin(a)*R,true,'fencePost',g);}
      [.18,.36].forEach(h=>arc(R,.018,135*RAD,405*RAD,MAT.wood,0,h,0,'fenceRail',g));}

    /* L2 大树:矮粗树干(外撇的根)＋五根粗斜枝＋压扁成伞的树冠(高光时开花),树冠垂低罩住草坪,轻轻晃 */
    if(LM.L2){const m=LM.L2,g=group(m.x,m.y,m.z,'tree');parts.tree=g;
      add(new THREE.CylinderGeometry(.52,.82,1.65,18),MAT.trunk,0,.83,0,true,'trunk',g);
      for(let k=0;k<6;k++){const a=k/6*Math.PI*2+.4;
        /* 板根:圆鼓鼓的长椭球(r2 美术审:别做成尖刺) */
        const r=add(new THREE.SphereGeometry(.3,14,10),MAT.trunk,Math.cos(a)*.8,.1,Math.sin(a)*.8,true,'trunk',g);r.scale.set(2.1,.75,1);r.rotation.set(0,-a,-.18);}
      for(let k=0;k<5;k++){const a=k/5*Math.PI*2+.8;
        add(new THREE.CylinderGeometry(.13,.26,1.9,8),MAT.trunk,Math.cos(a)*.75,2.05,Math.sin(a)*.75,true,'trunk',g).rotation.set(0,-a,-62*RAD);}
      const cp=[[0,3.25,0,1.7]];
      for(let k=0;k<7;k++){const a=k/7*Math.PI*2+.3;cp.push([Math.cos(a)*2.15,2.85+(k%2)*.18,Math.sin(a)*2.15,1.3]);}
      for(let k=0;k<4;k++){const a=k/4*Math.PI*2+1;cp.push([Math.cos(a)*1.15,3.45,Math.sin(a)*1.15,1.25]);}
      cp.forEach(([x,y,z,r],i)=>{const c=add(new THREE.SphereGeometry(r,20,14),MAT.canopy,x,y,z,true,'canopy',g);c.scale.y=.74;
        c.userData.base=c.position.clone();c.userData.i=i;parts.canopy.push(c);});}

    /* 大树草坪一圈白栅栏＋金横杆,朝草坪栈桥那边留口,灯的位置不立柱 */
    const I2=isl('I2'),B2=(L.platforms||[]).find(q=>q.id==='B2');
    if(I2){const R=I2.r-.15,g=group(I2.x,I2.top-.08,I2.z,'lawnFence');parts.fence=g;
      const gap=B2?Math.atan2(B2.z-I2.z,B2.x-I2.x):null,GW=28*RAD;
      const inGap=a=>gap!=null&&Math.abs(Math.atan2(Math.sin(a-gap),Math.cos(a-gap)))<GW;
      const ring=L.lamps.filter(d=>Math.abs(Math.hypot(d.x-I2.x,d.z-I2.z)-R)<.3);
      for(let k=0;k<24;k++){const a=k/24*Math.PI*2,x=Math.cos(a)*R,z=Math.sin(a)*R;
        if(inGap(a)||ring.some(d=>Math.hypot(d.x-I2.x-x,d.z-I2.z-z)<.25))continue;
        add(new THREE.CylinderGeometry(.035,.035,.5,6),MAT.white,x,.25,z,true,'fencePost',g);}
      const a0=gap!=null?gap+GW:0,a1=gap!=null?gap-GW+Math.PI*2:Math.PI*2;
      [.2,.4].forEach(h=>arc(R,.018,a0,a1,MAT.gold,0,h,0,'fenceRail',g));}

    /* B2 草坪栈桥:S6 拐角往右到大树草坪,一块块木板＋两根边梁,底下几根木桩落到云台上 */
    if(B2){const q=B2,g=group(0,0,0,'deck2'),xs=[];
      for(let x=q.x-q.w/2+.1;x<q.x+q.w/2;x+=.2){
        if(nearPath(x,q.z).d<HW||(I2&&Math.hypot(x-I2.x,q.z-I2.z)<I2.r-.45))continue;xs.push(x);
        add(new THREE.BoxGeometry(.16,.06,q.d),MAT.wood,x,q.top-.035,q.z,true,'plank',g);}
      if(xs.length){const xa=xs[0]-.1,xb=xs[xs.length-1]+.1,len=xb-xa;
        [-1,1].forEach(s=>add(new THREE.BoxGeometry(len,.08,.06),MAT.wood,(xa+xb)/2,q.top-.1,q.z+s*(q.d/2-.03),true,'beam',g));
        for(let x=xa+.15;x<xb;x+=.7)[-1,1].forEach(s=>{const z=q.z+s*(q.d/2-.1),b=Math.max(0,hillAt(x,z)),h=q.top-.14-b;
          if(h>.15)add(new THREE.CylinderGeometry(.05,.05,h,8),MAT.wood,x,b+h/2,z,true,'stilt',g);});}}

    /* B1 藤桥:栈道到花园小岛,木板桥面;两边立柱之间各垂一条花藤(白粉小花＋金链圈＋几盏小吊灯)。
       桥面是平的(行走按 1.05),下垂只是藤 */
    const B1=(L.platforms||[]).find(q=>q.id==='B1'),I4=isl('I4');
    if(B1){const q=B1,z0=q.z,g=group(0,0,0,'bridge');parts.bridge=g;const xs=[];
      for(let x=q.x-q.w/2+.09;x<q.x+q.w/2;x+=.18){
        if(nearPath(x,z0).d<HW-.1||(I4&&Math.hypot(x-I4.x,z0-I4.z)<I4.r-.5))continue;xs.push(x);
        add(new THREE.BoxGeometry(.14,.05,q.d),MAT.wood,x,q.top-.025,z0,true,'plank',g);}
      if(xs.length){const xa=xs[0]-.1,xb=xs[xs.length-1]+.1,PH=.95,sag=(LM.L9&&LM.L9.sag)||.35;
        [-1,1].forEach(s=>add(new THREE.BoxGeometry(xb-xa,.08,.06),MAT.wood,(xa+xb)/2,q.top-.09,z0+s*(q.d/2-.03),true,'beam',g));
        const zs=[z0-q.d/2,z0+q.d/2],xw=xa+.05;
        let xe=q.x+q.w/2;while(xe>xa&&Math.min(...zs.map(z=>nearPath(xe,z).d))<HW+.08)xe-=.05;
        zs.forEach(z=>{[xw,xe].forEach(x=>add(new THREE.CylinderGeometry(.05,.06,PH+.1,8),MAT.wood,x,q.top+PH/2-.05,z,true,'bridgePost',g));
          const pts=[];for(let i=0;i<=16;i++){const t=i/16;pts.push(new THREE.Vector3(xw+(xe-xw)*t,q.top+PH-sag*Math.sin(Math.PI*t),z));}
          const cv=new THREE.CatmullRomCurve3(pts),len=cv.getLength();
          add(new THREE.TubeGeometry(cv,48,.03,6),MAT.vine,0,0,0,true,'vine',g);
          for(let d=.12,j=0;d<len;d+=.3,j++){const p=cv.getPointAt(d/len),f=add(FLW,j%2?MAT.pink:MAT.flower,p.x,p.y+.03,p.z,false,'bridgeFlower',g);
            f.userData.t=(p.x-xw)/(xe-xw);parts.bridgeFlowers.push(f);}
          for(let d=.3;d<len;d+=.4){const p=cv.getPointAt(d/len);add(CHAIN,MAT.gold,p.x,p.y-.07,p.z,false,'chain',g);}
          for(let d=.6;d<len-.3;d+=1.2){const p=cv.getPointAt(d/len);add(STR,MAT.gold,p.x,p.y-.15,p.z,false,'string',g);
            parts.lampLights.push(add(LBOX,MAT.lamp,p.x,p.y-.36,p.z,false,'bridgeLamp',g));}});}}

    /* L4/L5 两间白圆屋:圆墙＋金腰线＋压扁的圆顶＋金顶珠＋木门＋两扇发光圆窗 */
    ['L4','L5'].forEach(id=>{const m=LM[id];if(!m)return;const g=group(m.x,m.y,m.z,'hut');g.rotation.y=(m.face_deg||0)*RAD;
      add(new THREE.CylinderGeometry(.9,.92,1.1,32),MAT.white,0,.55,0,true,'hutWall',g);
      add(new THREE.TorusGeometry(.91,.035,6,48).rotateX(Math.PI/2),MAT.gold,0,1.1,0,false,'gold',g);
      add(new THREE.SphereGeometry(.98,32,16,0,Math.PI*2,0,Math.PI/2),MAT.white,0,1.1,0,true,'hutDome',g).scale.y=.8;
      add(new THREE.SphereGeometry(.07,10,8),MAT.gold,0,1.1+.98*.8+.05,0,false,'gold',g);
      add(new THREE.BoxGeometry(.4,.62,.05),MAT.wood,0,.31,.905,true,'hutDoor',g);
      add(new THREE.CircleGeometry(.2,16,0,Math.PI),MAT.wood,0,.62,.935,false,'hutDoor',g);
      [-1,1].forEach(s=>{const a=s*60*RAD,w=add(new THREE.CircleGeometry(.12,16),MAT.window,Math.sin(a)*.93,.7,Math.cos(a)*.93,false,'hutWindow',g);
        w.rotation.y=a;parts.windows.push(w);});});

    /* L6 花藤拱门:四根木柱缠藤＋两根横梁＋五根顶条,顶上一串白粉花,中间吊两盏小灯 */
    if(LM.L6){const m=LM.L6,g=group(m.x,m.y,m.z,'arch'),hx=m.w/2,hz=m.d/2,ph=m.h-.1;
      [-1,1].forEach(sx=>[-1,1].forEach(sz=>{
        add(new THREE.CylinderGeometry(.06,.07,ph,10),MAT.wood,sx*hx,ph/2,sz*hz,true,'archPost',g);
        const pts=[];for(let i=0;i<=48;i++){const t=i/48,a=t*Math.PI*6+sx+sz;pts.push(new THREE.Vector3(sx*hx+Math.cos(a)*.085,t*ph,sz*hz+Math.sin(a)*.085));}
        add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),96,.02,5),MAT.vine,0,0,0,true,'vine',g);}));
      [-1,1].forEach(sz=>add(new THREE.BoxGeometry(m.w+.3,.12,.12),MAT.wood,0,ph,sz*hz,true,'archBeam',g));
      for(let k=0;k<5;k++)add(new THREE.BoxGeometry(.07,.06,m.d+.25),MAT.wood,-.6+k*.3,ph+.09,0,true,'archSlat',g);
      for(let k=0;k<22;k++){const s=k%2?1:-1,u=Math.floor(k/2)/10;
        const f=add(FLW,k%3?MAT.flower:MAT.pink,-hx-.05+(m.w+.1)*u,ph+.13+.04*Math.sin(k*1.7),s*hz+.07*Math.cos(k*1.3),false,'archFlower',g);
        f.userData.t=k/21;parts.archFlowers.push(f);}
      [-.4,.4].forEach(x=>{add(STR,MAT.gold,x,ph-.15,0,false,'string',g);parts.lampLights.push(add(LBOX,MAT.lamp,x,ph-.36,0,false,'archLamp',g));});}

    /* L1 星门神龛:白色船形底座＋两根柱＋扇贝边的拱＋发光的门＋顶上金星(会转) */
    if(LM.L1){const m=LM.L1,g=group(m.x,m.y,m.z,'shrine'),hw=(m.w||2.8)/2,U=24;
      const sh=new THREE.Shape();
      for(let i=0;i<=U;i++){const u=-1+2*i/U,y=.4+.15*u**4;i?sh.lineTo(hw*u,y):sh.moveTo(hw*u,y);}
      for(let i=U-1;i>=1;i--){const u=-1+2*i/U;sh.lineTo(hw*u,.55*u*u);}
      const bg=new THREE.ExtrudeGeometry(sh,{depth:.9,bevelEnabled:true,bevelThickness:.05,bevelSize:.04,bevelSegments:2,curveSegments:8});bg.translate(0,0,-.45);
      add(bg,MAT.white,0,0,0,true,'shrineBase',g);
      add(new THREE.BoxGeometry(hw*2-.2,.04,.92),MAT.gold,0,.41,0,false,'gold',g);
      [-1,1].forEach(s=>add(new THREE.BoxGeometry(.22,1.1,.3),MAT.white,s*.6,.95,0,true,'shrinePillar',g));
      add(new THREE.TorusGeometry(.6,.12,10,32,Math.PI),MAT.white,0,1.5,0,true,'shrineArch',g);
      for(let k=0;k<=6;k++){const a=k*Math.PI/6;add(new THREE.SphereGeometry(.1,12,8),MAT.white,Math.cos(a)*.76,1.5+Math.sin(a)*.76,0,true,'shrineArch',g);}
      parts.doors.push(add(new THREE.BoxGeometry(1.0,1.1,.06),MAT.door,0,.95,0,false,'door',g));
      parts.doors.push(add(new THREE.CircleGeometry(.5,24,0,Math.PI),MAT.door,0,1.5,.035,false,'door',g));
      add(new THREE.SphereGeometry(.05,10,8),MAT.gold,0,2.26,0,false,'gold',g);
      const stS=new THREE.Shape();
      for(let k=0;k<10;k++){const a=Math.PI/2+k*Math.PI/5,r=k%2?.14:.32;k?stS.lineTo(Math.cos(a)*r,Math.sin(a)*r):stS.moveTo(Math.cos(a)*r,Math.sin(a)*r);}
      const sg=new THREE.ExtrudeGeometry(stS,{depth:.08,bevelEnabled:true,bevelThickness:.02,bevelSize:.02,bevelSegments:1});sg.translate(0,0,-.04);
      parts.stars.push(add(sg,MAT.star,0,2.55,0,false,'shrineStar',g));
      m._top=2.85;}

    /* 灯:小白宝塔灯(座、杆、发光灯身、四角攒尖顶、顶珠),高约 0.6 m */
    L.lamps.forEach(d=>{const y=surfW(d.x,d.z),g=group(d.x,y,d.z,'lamp');
      add(new THREE.CylinderGeometry(.08,.1,.06,8),MAT.stone,0,.03,0,true,'lampBase',g);
      add(new THREE.CylinderGeometry(.035,.045,.22,8),MAT.white,0,.17,0,true,'lampPost',g);
      add(new THREE.BoxGeometry(.2,.03,.2),MAT.white,0,.29,0,true,'lampBase',g);
      const lt=add(new THREE.BoxGeometry(.15,.16,.15),MAT.lamp,0,.385,0,false,'lampLight',g);parts.lampLights.push(lt);
      add(new THREE.ConeGeometry(.17,.13,4).rotateY(Math.PI/4),MAT.white,0,.53,0,true,'lampRoof',g);
      add(new THREE.SphereGeometry(.03,8,6),MAT.gold,0,.61,0,false,'gold',g);});

    /* 苔球灌木:随机撒在云台和岛沿上(固定种子,每次一样),不压路、不压可走区、不挡地标和水;一个 InstancedMesh */
    const avoid=[];
    L.landmarks.forEach(m=>{if(m.x!=null)avoid.push([m.x,m.z,(Math.max(m.r||0,m.fence_r||0,(m.w||0)/2,(m.d||0)/2)||.8)+.3]);});
    L.lamps.forEach(d=>avoid.push([d.x,d.z,.4]));
    streamPts.forEach(([x,z])=>avoid.push([x,z,.5]));
    fallPts.forEach(p=>avoid.push(p));
    const rng=(s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;})(20261117);
    const bush=[],cent=[];
    for(let t=0;t<3000&&cent.length<60;t++){const x=-9+rng()*21,z=-27+rng()*32;
      if(surfW(x,z)<.3)continue;
      if([[0,0],[.3,0],[-.3,0],[0,.3],[0,-.3]].some(([a,b])=>G.floorAt(x+a,z+b)!==null||G.bankAt(x+a,z+b)!==null))continue;
      if(G.obstacles.some(o=>Math.hypot(x-o.x,z-o.z)<o.r+.3))continue;
      if(avoid.some(([ax,az,r])=>Math.hypot(x-ax,z-az)<r))continue;
      if(cent.some(([cx,cz])=>Math.hypot(x-cx,z-cz)<.7))continue;
      cent.push([x,z]);const n=1+Math.floor(rng()*3);
      for(let k=0;k<n;k++){const r=.18+rng()*.17,a=rng()*Math.PI*2,ox=k?Math.cos(a)*.22:0,oz=k?Math.sin(a)*.22:0;
        bush.push([x+ox,surfW(x+ox,z+oz)+r*.6,z+oz,r]);}}
    if(bush.length){const im=new THREE.InstancedMesh(new THREE.SphereGeometry(1,14,10),MAT.bush,bush.length),mt=new THREE.Matrix4();
      bush.forEach(([x,y,z,r],i)=>{mt.makeScale(r,r*.85,r);mt.setPosition(x,y,z);im.setMatrixAt(i,mt);});
      im.castShadow=im.receiveShadow=true;im.userData.k='bush';im.userData.list=bush;scene.add(im);parts.bushes=im;}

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
    const lmY=m=>m.id==='L1'?m.y+(m._top||3)+.6:m.id==='L2'?m.y+m.h+.4:m.h!=null&&m.y!=null?m.y+m.h+.7
      :(m.top||m.y_top||m.water||(m.pts&&m.pts[0][2])||1.5)+.7;
    L.landmarks.forEach(m=>{const x=m.x!=null?m.x:m.pts[0][0],z=m.z!=null?m.z:m.pts[0][1];tag(m.id+' '+m.name,x,lmY(m),z,'rgba(140,90,20,.85)');});
    G.pads.forEach(p=>tag(p.id,p.x,p.top+.45,p.z,p.color==='black'?'rgba(0,0,0,.85)':'rgba(120,120,120,.85)'));
    L.trees.forEach(t=>tag(t.id,t.x,t.y+t.h+.95,t.z,'rgba(60,100,60,.85)'));
    L.lamps.forEach(d=>tag(d.id,d.x,surfW(d.x,d.z)+1,d.z,'rgba(150,120,30,.85)'));

    /* 动:风车慢慢转,树冠轻晃,瀑布和小溪往下流,神龛金星转 */
    let lastT=null;
    function tick(now){
      const t=now*.001,dt=lastT===null?0:Math.min(.1,t-lastT);lastT=t;
      if(parts.blades){parts.bladeAngle-=dt*parts.bladeSpeed;parts.blades.rotation.z=parts.bladeAngle;}
      parts.canopy.forEach((c,i)=>{const b=c.userData.base;c.position.x=b.x+Math.sin(t*1.3+i)*.03*parts.wind;c.position.z=b.z+Math.cos(t*1.1+i*1.7)*.03*parts.wind;});
      MAT.fall.map.offset.y-=dt*.6;MAT.stream.map.offset.y-=dt*.5;
      parts.stars.forEach(s=>s.rotation.y=t*.6);
    }
    return {labels,tick,mats,center,sun,sunBall,hemi,MAT,S0,parts,surfW,hillAt};
  }
  root.V2=root.V2||{};root.V2.w03world=build;
})(typeof window!=='undefined'?window:globalThis);
