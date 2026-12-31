/* w02 雪地启程 白模(世界 v2)。普通 <script>,入口页把 THREE 传进来:
   const W=V2.w02world(THREE,scene,ground)  →  {labels 编号组, tick(now), mats 全部材质, center, sun, sunBall, hemi, MAT, S0, parts 高光要动的物件, surfW, hillAt,
     cornices 三条雪檐(组,userData.pieces＝可单独崩落的雪块), iceLake 冰湖面, falls 三道瀑布, cliffs 三层方崖}
   形状和位置全部从 docs/世界重建/w02-新路线/layout.json(经 w02-layout.js)和 v2-ground.js 的高度来;
   颜色只求分得清,美术交给 w02-skin.js(?skin=0 回到这里)。每个物件都带 userData.k,皮肤按它认。
   约定同 layout:原点＝兔子出生点脚下,x 右,z 负＝远,y 上,云海 0。
   结构照 w03-world.js(栈道、台阶、踏点、瀑布、小溪、灯、散布小物件、编号牌);
   r2(美术审 6.0 后):三层方崖 K1–K3(平顶、朝镜头一面直壁、棱上倒 0.45 m 圆角)、崖顶外挑的雪檐(独立 mesh,瀑布处断开)、
   崖顶三个方台池、三道从雪檐缺口直落的瀑布、崖脚一整片冰湖(湖岸是 layout 折线);
   另有前景雪原和山肩的高度场、拱桥(桥面跟九个行走圆台走)、溪沟和雪堤、两座雪屋、灯塔、棋桌和三个凳、
   雪村栅栏和两段台阶、星门(平台座)、两座带旋梯的白瓷塔楼、雪松、雪球。 */
(function(root){
  const RAD=Math.PI/180;
  function build(THREE,scene,G){
    const L=G.L,P=L.path,N=P.nodes,HW=P.width/2,BW=P.bank_width/2;
    const SF=P.stairs_from_node!=null?P.stairs_from_node:N.length,LAST=N[N.length-1];
    const mats=[];
    const M=(hex,o)=>{const m=new THREE.MeshStandardMaterial(Object.assign({color:hex,roughness:.92,metalness:0},o||{}));mats.push(m);return m;};
    const OFF={polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2};
    /* 瀑布和小溪的流水纹:冰蓝底上一条条竖的亮纹,贴图往下滚就像在流 */
    function stripes(){const c=document.createElement('canvas');c.width=64;c.height=256;const x=c.getContext('2d');
      x.fillStyle='#A9D8EE';x.fillRect(0,0,64,256);
      for(let i=0;i<40;i++){x.fillStyle=`rgba(240,250,255,${.22+.05*((i*37)%10)})`;const px=(i*23)%64,w=2+(i*7)%5,y0=(i*53)%256,h=30+(i*31)%110;
        x.fillRect(px,y0,w,h);x.fillRect(px,y0-256,w,h);}
      const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;return t;}
    const FLOW={transparent:true,opacity:.88,roughness:.2,side:THREE.DoubleSide};
    const MAT={
      sea:M(0xE8EEF5,{roughness:1}),snow:M(0xF3F6F9),bank:M(0xEEF2F6),cornice:M(0xF8FBFE),
      deck:M(0xD0AE84,OFF),stair:M(0xECE8E1,OFF),
      white:M(0xFAFAF7),porcelain:M(0xF8F9FB,{roughness:.32}),black:M(0x34343A,{roughness:.35}),stone:M(0xE3E1DC),dark:M(0xA7B3C0),
      gold:M(0xD8B05A,{metalness:.55,roughness:.38}),
      ice:M(0xA9D8EE,{transparent:true,opacity:.94,roughness:.12,side:THREE.DoubleSide}),   // 原画冰湖 #BFE3F2,打光后偏白,底色压深一档
      icicle:M(0xD6EEF8,{roughness:.15}),
      pine:M(0xA9C2B1),trunk:M(0x8A6A4E),wood:M(0xC79A64),grid:M(0x6B4E33),
      lamp:M(0xFFE6B0,{emissive:0xFFC870,emissiveIntensity:1.1}),
      star:M(0xFFE7A8,{emissive:0xF2C76E,emissiveIntensity:1.3}),
      door:M(0xFFE2A6,{emissive:0xFFC060,emissiveIntensity:1.0}),
      window:M(0xFFE6B0,{emissive:0xFFC870,emissiveIntensity:1.1}),
      snowball:M(0xEDF2F7),
      cliff:M(0xDCE5EE),foam:M(0xFFFFFF,{roughness:1}),
      fall:M(0xFFFFFF,Object.assign({map:stripes()},FLOW)),
      stream:M(0xFFFFFF,Object.assign({map:stripes()},FLOW,OFF))
    };
    const add=(geo,mat,x,y,z,shadow,k,parent)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x||0,y||0,z||0);
      m.castShadow=shadow!==false;m.receiveShadow=true;if(k)m.userData.k=k;(parent||scene).add(m);return m;};
    const group=(x,y,z,k)=>{const g=new THREE.Group();g.position.set(x,y,z);g.userData.k=k;scene.add(g);return g;};
    const parts={cornices:[],falls:[],pools:[],lake:null,stream:null,bridge:null,doors:[],lampLights:[],stars:[],windows:[],
      trees:[],beacon:null,snowballs:null,cliffs:[]};

    /* 天、雾、光:晴天,太阳在左后上方(原画受光面朝左前,影子往右后);雪地本身很亮,半球光比 w03 低一点 */
    const SKY=0xAFD3F0,FOG=0xE6F0F8;
    scene.background=new THREE.Color(SKY);scene.fog=new THREE.Fog(FOG,36,150);
    const center=new THREE.Vector3(3,2.5,-11);
    const hemi=new THREE.HemisphereLight(0xEEF4FF,0xD3DAE4,1.0);hemi.userData.k='hemi';scene.add(hemi);
    const az=(L.sun&&L.sun.az_right_deg!=null?L.sun.az_right_deg:-130)*RAD,el=45*RAD;
    const sun=new THREE.DirectionalLight(0xFFF6E8,2.0);
    sun.position.set(center.x+Math.sin(az)*Math.cos(el)*40,center.y+Math.sin(el)*40,center.z-Math.cos(az)*Math.cos(el)*40);
    sun.target.position.copy(center);sun.userData.k='sun';
    sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0004;sun.shadow.normalBias=.05;
    Object.assign(sun.shadow.camera,{left:-24,right:24,top:24,bottom:-24,near:1,far:110});
    scene.add(sun,sun.target);
    const se=(L.sun&&L.sun.elev_deg||50)*RAD,sd=new THREE.Vector3(Math.sin(az)*Math.cos(se),Math.sin(se),-Math.cos(az)*Math.cos(se));
    const sunBall=new THREE.Mesh(new THREE.SphereGeometry(7,24,16),new THREE.MeshBasicMaterial({color:0xFFF6E0,fog:false}));
    sunBall.position.copy(sd.clone().multiplyScalar(220));sunBall.userData.k='sunBall';scene.add(sunBall);
    const sea=add(new THREE.PlaneGeometry(600,600),MAT.sea,center.x,0,center.z,false,'sea');sea.rotation.x=-Math.PI/2;

    const LM=Object.fromEntries(L.landmarks.map(m=>[m.id,m]));
    const isl=id=>L.islands.find(i=>i.id===id);
    const ss=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
    const POOLS=L.landmarks.filter(m=>m.water!=null&&m.r!=null&&m.x!=null);   // 圆冰池(只剩前冰池 L17)
    const RPOOLS=L.landmarks.filter(m=>m.water!=null&&m.w!=null&&m.d!=null);  // 崖顶方台池 L10–L12
    const LAKE=L.landmarks.find(m=>Array.isArray(m.poly));                     // 冰湖 L9(湖岸折线)
    const CLIFFS=L.cliffs||[];                                                  // 三层方崖 K1–K3
    const FALLS=L.landmarks.filter(m=>m.y_top!=null&&m.y_bot!=null&&m.x!=null);
    const STREAM=L.landmarks.find(m=>Array.isArray(m.pts));
    const inRect=(c,x,z,m)=>Math.abs(x-c.x)<c.w/2+(m||0)&&Math.abs(z-c.z)<c.d/2+(m||0);
    /* 冰湖岸线:layout 折线过一条闭合样条再均匀取 120 点;lakeSD 是到岸线的带号距离(湖里为负) */
    let LP=null,LB=null;
    if(LAKE){const cv=new THREE.CatmullRomCurve3(LAKE.poly.map(([x,z])=>new THREE.Vector3(x,0,z)),true,'centripetal');
      LP=cv.getSpacedPoints(120).slice(0,120).map(v=>[v.x,v.z]);
      LB=LP.reduce((b,[x,z])=>[Math.min(b[0],x),Math.max(b[1],x),Math.min(b[2],z),Math.max(b[3],z)],[Infinity,-Infinity,Infinity,-Infinity]);}
    function lakeSD(x,z){
      if(!LP||x<LB[0]-3||x>LB[1]+3||z<LB[2]-3||z>LB[3]+3)return Infinity;
      let ins=false,d=Infinity;
      for(let i=0,j=LP.length-1;i<LP.length;j=i++){const [xi,zi]=LP[i],[xj,zj]=LP[j];
        if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)ins=!ins;
        const dx=xj-xi,dz=zj-zi,L2=dx*dx+dz*dz,t=Math.max(0,Math.min(1,((x-xi)*dx+(z-zi)*dz)/L2));
        d=Math.min(d,Math.hypot(x-xi-t*dx,z-zi-t*dz));}
      return ins?-d:d;}
    /* 崖顶高度(在崖上才有):方台池里取池面 */
    const POOL_UP=.035;
    function cliffTop(x,z){let t=null;
      for(const c of CLIFFS)if(inRect(c,x,z,-.02))t=Math.max(t==null?-1:t,c.top);
      if(t!=null)for(const p of RPOOLS)if(inRect(p,x,z)){const c=CLIFFS.find(c=>c.id===p.on);if(c&&c.top===t)t+=POOL_UP;}
      return t;}

    /* 可走的雪地(星门高台、棋桌雪地、右雪岛、雪村、灯塔前雪地)是圆柱岛,顶面全是雪;
       H 开头的雪台是一整片起伏的高度场(前景雪原 + 三层雪台 + 几座雪崖),坡宽用 layout 的 edge */
    function islandMesh(isl){
      const bev=Math.min(.35,(isl.top+.4)/2-.02),R=isl.r-bev,n=96;
      let pts=[];for(let k=0;k<n;k++){const a=k/n*Math.PI*2;pts.push([isl.x+Math.cos(a)*R,isl.z+Math.sin(a)*R]);}
      /* 最后一个岛(星门高台)给上岛台阶切一道豁口,照 w03 */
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
      POOLS.filter(p=>Math.hypot(p.x-isl.x,p.z-isl.z)+p.r<isl.r).forEach(p=>{const h=new THREE.Path();h.absarc(p.x-isl.x,-(p.z-isl.z),p.r+bev,0,Math.PI*2,true);shape.holes.push(h);});
      const geo=new THREE.ExtrudeGeometry(shape,{depth:Math.max(.01,isl.top+.4-2*bev),bevelEnabled:true,
        bevelThickness:bev,bevelSize:bev,bevelSegments:3,curveSegments:48});
      geo.rotateX(-Math.PI/2);geo.translate(isl.x,-.4+bev,isl.z);
      const o=add(geo,MAT.snow,0,0,0,true,'island');o.userData.id=isl.id;return o;
    }
    const isHill=i=>!i.walk&&/^H/.test(i.id);
    const HILLS=L.islands.filter(isHill).map(i=>({x:i.x,z:i.z,r:i.r,sx:i.sx||1,core:.72*i.r,top:i.top,W:i.edge||(.5*i.r+.45*i.top)}));
    function nearPath(x,z){let best=null;
      for(let i=0;i<N.length-1;i++){const [x0,z0,y0]=N[i],[x1,z1,y1]=N[i+1],dx=x1-x0,dz=z1-z0,L2=dx*dx+dz*dz;
        const t=Math.max(0,Math.min(1,((x-x0)*dx+(z-z0)*dz)/L2)),d=Math.hypot(x-(x0+t*dx),z-(z0+t*dz));
        if(!best||d<best.d)best={d,y:y0+t*(y1-y0)};}
      return best;}
    /* 小溪中心线(折线):最近距离、该处水面高和半宽 */
    function nearStream(x,z){if(!STREAM)return null;let best=null;const p=STREAM.pts;
      for(let i=0;i<p.length-1;i++){const [x0,z0,y0,w0]=p[i],[x1,z1,y1,w1]=p[i+1],dx=x1-x0,dz=z1-z0,L2=dx*dx+dz*dz;
        const t=Math.max(0,Math.min(1,((x-x0)*dx+(z-z0)*dz)/L2)),d=Math.hypot(x-(x0+t*dx),z-(z0+t*dz));
        if(!best||d<best.d)best={d,y:y0+t*(y1-y0),hw:((w0||STREAM.w)+t*((w1||STREAM.w)-(w0||STREAM.w)))/2,t:i+t};}
      return best;}
    function hillAt(x,z){
      let h=-.5;
      for(const i of HILLS)h=Math.max(h,i.top-(i.top+.5)*ss((Math.hypot((x-i.x)/i.sx,z-i.z)-i.core)/i.W));
      /* 冰湖:湖底在水面下 0.3 m;岸外 0.3 m 一圈雪岸高过水面 10 cm,往外 1.3 m 落回原地形(小溪在后面再挖开出口) */
      const lsd=LAKE?lakeSD(x,z):Infinity;
      if(lsd<0)h=LAKE.water-.3;
      else if(lsd<1.6)h=Math.max(h,LAKE.water+.1-(LAKE.water+.6)*ss((lsd-.3)/1.3));
      /* 小溪:两岸雪堤高过水面 8 cm,往外 0.85 m 回到原地形;溪里挖成浅沟(中间低于水面 14 cm);湖里不起堤 */
      const s=nearStream(x,z);
      if(s&&s.d<s.hw+.9){const top=s.y+.08;if(lsd>.3)h=Math.max(h,top+(Math.max(h,-.5)-top)*ss((s.d-s.hw-.05)/.85));
        if(s.d<s.hw+.05)h=Math.min(h,s.y-.14+.22*ss((s.d-(s.hw-.2))/.25));}
      if(h<=-.5)return h;
      /* 桥和台阶底下、冰湖和台池里把雪压下去(池子自己有一圈雪沿) */
      for(const q of (L.platforms||[]))if(q.shape==='disc'?Math.hypot(x-q.x,z-q.z)<q.r+.3:Math.abs(x-q.x)<q.w/2+.3&&Math.abs(z-q.z)<q.d/2+.3)h=Math.min(h,q.top-.15);
      for(const p of POOLS)if(Math.hypot(x-p.x,z-p.z)<p.r+.1)h=Math.min(h,p.water-.3);
      /* 方崖自己是实体,高度场在崖里压到崖顶以下,不从崖面里冒出来 */
      for(const c of CLIFFS)if(inRect(c,x,z,.1))h=Math.min(h,c.top-.3);
      /* 踏点、圆台不许被雪坡切出缺口——四周压低,往外按 1:1 慢慢回升(照 w03 r2) */
      for(const p of G.pads){const d=Math.hypot(x-p.x,z-p.z)-p.r-.25;if(d<1)h=Math.min(h,p.top-.2+Math.max(0,d));}
      for(const q of (L.platforms||[]))if(q.shape==='disc'){const d=Math.hypot(x-q.x,z-q.z)-q.r-.5;if(d<1.2)h=Math.min(h,q.top-.2+Math.max(0,d));}
      const q=nearPath(x,z);return Math.min(h,q.y-.2+.3*Math.max(0,q.d-BW+.2));
    }
    function surfW(x,z){
      let h=G.floorAt(x,z);if(h!==null)return h;h=G.bankAt(x,z);if(h!==null)return h;
      let best=Math.max(0,hillAt(x,z));
      for(const i of L.islands)if(!isHill(i)&&Math.hypot(x-i.x,z-i.z)<=i.r)best=Math.max(best,i.top);
      const ct=cliffTop(x,z);if(ct!=null)best=Math.max(best,ct);
      if(LAKE&&lakeSD(x,z)<0)best=Math.max(best,LAKE.water);
      return best;
    }
    L.islands.filter(i=>!isHill(i)).forEach(islandMesh);
    if(HILLS.length){
      let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
      HILLS.forEach(i=>{const e=i.core+i.W+.3;x0=Math.min(x0,i.x-e*i.sx);x1=Math.max(x1,i.x+e*i.sx);z0=Math.min(z0,i.z-e);z1=Math.max(z1,i.z+e);});
      if(LB){x0=Math.min(x0,LB[0]-1.8);x1=Math.max(x1,LB[1]+1.8);z0=Math.min(z0,LB[2]-1.8);z1=Math.max(z1,LB[3]+1.8);}
      const st=.18,nx=Math.ceil((x1-x0)/st),nz=Math.ceil((z1-z0)/st),pos=[],idx=[],uv=[];
      for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const x=x0+i*st,z=z0+j*st;pos.push(x,hillAt(x,z),z);uv.push(x,z);}
      for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i,b=a+1,c=a+nx+1,d=c+1;
        if(pos[a*3+1]<-.45&&pos[b*3+1]<-.45&&pos[c*3+1]<-.45&&pos[d*3+1]<-.45)continue;
        idx.push(a,c,b,b,c,d);}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
      g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
      const o=add(g,MAT.snow,0,0,0,true,'hill');o.userData.hillAt=hillAt;}

    /* K1–K3 三层方崖:平顶(雪)、四面直壁(崖色),顶棱倒 0.45 m 圆角、竖棱外圆角 0.6 m;从地下 0.4 m 拉到崖顶。
       Extrude 的倒角会把轮廓往外撑 bevelSize,所以轮廓先缩进 CB,外壁正好落在 layout 的矩形上(照 islandMesh) */
    const CB=.45;
    CLIFFS.forEach(c=>{
      const hw=c.w/2-CB,hd=c.d/2-CB,r=.15,sh=new THREE.Shape();
      sh.moveTo(-hw+r,-hd);sh.lineTo(hw-r,-hd);sh.quadraticCurveTo(hw,-hd,hw,-hd+r);sh.lineTo(hw,hd-r);sh.quadraticCurveTo(hw,hd,hw-r,hd);
      sh.lineTo(-hw+r,hd);sh.quadraticCurveTo(-hw,hd,-hw,hd-r);sh.lineTo(-hw,-hd+r);sh.quadraticCurveTo(-hw,-hd,-hw+r,-hd);
      const geo=new THREE.ExtrudeGeometry(sh,{depth:c.top+.4-2*CB,bevelEnabled:true,bevelThickness:CB,bevelSize:CB,bevelSegments:4,curveSegments:6});
      geo.rotateX(-Math.PI/2);geo.translate(c.x,-.4+CB,c.z);
      const o=add(geo,[MAT.snow,MAT.cliff],0,0,0,true,'cliff');o.userData.id=c.id;o.userData.top=c.top;o.userData.front=c.z+c.d/2;parts.cliffs.push(o);
    });

    /* 栈道:路肩(雪)＋木栈道;高差大的段画成台阶;折点处圆盖接缝(照 w03) */
    const S0=[0];for(let i=1;i<N.length;i++)S0.push(S0[i-1]+Math.hypot(N[i][0]-N[i-1][0],N[i][1]-N[i-1][1]));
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
      for(let k=0;k<n;k++){const t=(k+.5)/n,top=A[2]+t*dy,bot=i>=SF?-.4:A[2]-.35,h=top-bot;   // 上星门的台阶是实心石阶,一直落到地下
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
    /* 拐角小雪台(C 开头的圆形平台):木圆台面＋一圈往下鼓的雪边;踏点就放在台面中间。B 开头的九个圆台是拱桥的行走面,不画(桥自己画) */
    const PLAT=L.platforms||[];
    PLAT.filter(q=>q.shape==='disc'&&!/^B/.test(q.id)).forEach(q=>{
      add(new THREE.CylinderGeometry(q.r,q.r,.12,48),MAT.deck,q.x,q.top+.016-.06,q.z,true,'landing');
      const rp=[[q.r+.38,q.top-.58],[q.r+.45,q.top-.4],[q.r+.36,q.top-.2],[q.r+.18,q.top-.07],[q.r-.02,q.top+.012]];
      add(new THREE.LatheGeometry(rp.map(([u,v])=>new THREE.Vector2(u,v)),48),MAT.bank,q.x,0,q.z,true,'landingRim');
    });
    /* 雪村两段台阶(rect 平台 V1–V6):白石踏步,前沿一条木边;往下埋 0.6 m。PA/PB 星门高台就是上层方崖 K3 的平顶,不另画 */
    PLAT.filter(q=>q.shape==='rect'&&/^V/.test(q.id)).forEach(q=>{
      add(new THREE.BoxGeometry(q.w,.6,q.d),MAT.stair,q.x,q.top-.3,q.z,true,'villageStep');
      add(new THREE.BoxGeometry(q.w+.02,.05,.06),MAT.wood,q.x,q.top-.02,q.z+q.d/2-.02,true,'villageStepEdge');
    });
    /* 踏点:鼓起的扁鹅卵石(直径占路宽八成,中间高 9 cm,脚下判定仍按 G.padAt 平面)＋下面一圈宽出 10 cm 的木座 */
    const PEB=[[1,-.06],[1,.012],[.92,.042],[.75,.066],[.5,.084],[.25,.091],[0,.093]];
    G.pads.forEach(p=>{
      const g=new THREE.LatheGeometry(PEB.map(([u,v])=>new THREE.Vector2(u*p.r,v)),40),a=g.attributes.position;
      for(let k=0;k<a.count;k++){const x=p.x+a.getX(k),z=p.z+a.getZ(k);a.setXYZ(k,x,G.padAt(x,z,p)+a.getY(k),z);}
      g.computeVertexNormals();add(g,p.color==='black'?MAT.black:MAT.white,0,0,0,true,'pad').userData.pad=p;
      const b=new THREE.CylinderGeometry(p.r+.1,p.r+.13,.12,40,1),ba=b.attributes.position;
      for(let k=0;k<ba.count;k++){const x=p.x+ba.getX(k),z=p.z+ba.getZ(k),t=G.padAt(x,z,p)+.008;ba.setXYZ(k,x,ba.getY(k)>0?t:t-.12,z);}
      b.computeVertexNormals();add(b,p.color==='black'?MAT.wood:MAT.trunk,0,0,0,true,'padBase');
    });

    /* 共用小零件 */
    const STR=new THREE.CylinderGeometry(.006,.006,.3,4),LBOX=new THREE.BoxGeometry(.1,.12,.1);
    function arc(R,tube,a0,a1,mat,x,y,z,k,parent){
      const o=add(new THREE.TorusGeometry(R,tube,6,Math.max(8,Math.round((a1-a0)*R*8)),a1-a0).rotateX(Math.PI/2),mat,x,y,z,true,k,parent);
      o.rotation.y=-a0;return o;}
    const tube=(pts,r,mat,k,parent,seg)=>add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),seg||48,r,6),mat,0,0,0,true,k,parent);

    /* 前冰池 L17(圆):冰蓝水面＋一圈鼓起的雪沿(碗),沿口高过水面 8 cm,外沿往下埋进雪里 */
    POOLS.forEach(p=>{
      const w=p.water,r=p.r;
      const water=add(new THREE.CircleGeometry(r+.15,64).rotateX(-Math.PI/2),MAT.ice,p.x,w,p.z,false,'pool');
      water.userData.id=p.id;parts.pools.push(water);
      const rp=[[r+.62,w-.66],[r+.52,w-.25],[r+.36,w+.06],[r+.2,w+.09],[r+.04,w+.02],[r-.06,w-.2]].map(([u,v])=>new THREE.Vector2(u,v));
      add(new THREE.LatheGeometry(rp,64),MAT.snow,p.x,0,p.z,true,'poolRim').userData.id=p.id;
    });
    /* L9 冰湖:一整片平的冰面,湖岸取样条(和高度场的雪岸同一条线);水面略大出岸线 0.15 m 压进雪岸下 */
    if(LAKE){
      const cx=LAKE.x,cz=LAKE.z,sh=new THREE.Shape();
      LP.forEach(([x,z],i)=>{const a=LP[(i+LP.length-1)%LP.length],b=LP[(i+1)%LP.length],tx=b[0]-a[0],tz=b[1]-a[1],l=Math.hypot(tx,tz)||1;
        let nx=tz/l,nz=-tx/l;if(lakeSD(x+nx*.05,z+nz*.05)<lakeSD(x,z))(nx=-nx,nz=-nz);   // 法线朝湖外
        const X=x+nx*.15-cx,Y=-(z+nz*.15-cz);i?sh.lineTo(X,Y):sh.moveTo(X,Y);});
      const g=new THREE.ShapeGeometry(sh,2);g.rotateX(-Math.PI/2);
      const water=add(g,MAT.ice,cx,LAKE.water,cz,false,'lake');water.receiveShadow=true;
      water.userData.id=LAKE.id;water.userData.shore=LP;parts.lake=water;parts.pools.push(water);
    }
    /* L10–L12 崖顶方台池:冰面略高出崖顶 3.5 cm,左右后三面一圈雪唇;前沿只在瀑布口两边各留一截,中间是出水口 */
    const lip=(x0,z0,x1,z1,y,parent)=>{const len=Math.hypot(x1-x0,z1-z0);if(len<.15)return;
      const o=add(new THREE.CapsuleGeometry(.2,Math.max(.01,len-.3),4,10).rotateZ(Math.PI/2),MAT.snow,(x0+x1)/2,y,(z0+z1)/2,true,'poolLip',parent);
      o.rotation.y=-Math.atan2(z1-z0,x1-x0);o.scale.y=.35;return o;};   // r2:压扁加宽成一圈雪埂,不再像细管
    RPOOLS.forEach(p=>{
      const c=CLIFFS.find(c=>c.id===p.on),y=(c?c.top:p.water)+POOL_UP;
      const water=add(new THREE.PlaneGeometry(p.w,p.d).rotateX(-Math.PI/2),MAT.ice,p.x,y,p.z,false,'pool');
      water.userData.id=p.id;parts.pools.push(water);
      const x0=p.x-p.w/2,x1=p.x+p.w/2,zb=p.z-p.d/2,zf=p.z+p.d/2,ly=y+.01;
      lip(x0,zb,x0,zf,ly);lip(x1,zb,x1,zf,ly);
      /* 后沿贴着上一层崖壁就不要雪唇 */
      if(!CLIFFS.some(k=>k.top>(c?c.top:0)&&Math.abs(k.z+k.d/2-zb)<.35&&x1>k.x-k.w/2&&x0<k.x+k.w/2))lip(x0,zb,x1,zb,ly);
      const f=FALLS.find(f=>f.from===p.on),gx0=f?f.x-f.w/2-.08:x1,gx1=f?f.x+f.w/2+.08:x1;
      lip(x0,zf,Math.max(x0,gx0),zf,ly);lip(Math.min(x1,gx1),zf,x1,zf,ly);
    });
    /* L13–L15 三道瀑布:从台池前沿的出水口流过崖顶,在崖棱上翻过去,贴着直壁外 14 cm 直落到下一层的池面(或冰湖),底下一圈水花。
       每道一条带子(两列顶点),uv 的 v 按长度走,贴图往下滚就像在流 */
    const fallPts=[];
    FALLS.forEach(m=>{
      const c=CLIFFS.find(c=>c.id===m.from),top=c?c.top:m.y_top,front=c?c.z+c.d/2:m.z;
      const src=RPOOLS.find(p=>p.on===m.from),z0=src?src.z+src.d/2:front-.6;
      const zl=front+.35,ct=cliffTop(m.x,zl);
      const yb=ct!=null?ct+.01:(LAKE&&lakeSD(m.x,zl)<.3?LAKE.water+.01:Math.max(0,hillAt(m.x,zl)));
      let prof=[[z0,top+.05],[front-.5,top+.05],[front-.24,top+.02],[front-.06,top-.16],[front+.08,top-.46],[front+.13,top-.85]];
      prof=prof.filter((p,i)=>i===0||p[0]>z0+.02);
      const drop=top-.85-yb,nd=Math.max(2,Math.round(drop/.3));
      for(let k=1;k<=nd;k++)prof.push([front+.13+.03*k/nd,top-.85-drop*k/nd]);
      const hw=m.w/2,pos=[],uv=[],idx=[];let v=0;
      prof.forEach(([z,y],i)=>{if(i)v+=Math.hypot(z-prof[i-1][0],y-prof[i-1][1])*.7;
        const w=hw*(1+.12*Math.max(0,(top-y)/Math.max(1,top-yb)));
        pos.push(m.x-w,y,z,m.x+w,y,z);uv.push(0,v,1,v);fallPts.push([m.x,z,hw+.35]);});
      for(let i=0;i<prof.length-1;i++){const a=2*i;idx.push(a,a+2,a+1,a+1,a+2,a+3);}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
      g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
      const f=add(g,MAT.fall,0,0,0,false,'fall');f.userData.id=m.id;f.userData.top=[m.x,top+.05,front];f.userData.bot=[m.x,yb,front+.16];
      f.userData.from=m.from;parts.falls.push(f);
      /* 水花:几团压扁的白泡沫 */
      for(let k=0;k<5;k++){const t=(k-2)/2,r=.22+.06*((k*3)%2);
        add(new THREE.SphereGeometry(1,12,8),MAT.foam,m.x+t*hw*.85,yb+.02,front+.3+.12*((k*7)%3),false,'splash').scale.set(r*1.3,r*.45,r);}
    });

    /* L16 小溪:冰湖流出,斜穿拱桥底下往镜头流;每点自己的宽度(越往前越宽),水面平铺在溪沟里 */
    const streamPts=[];
    if(STREAM){
      const cv=new THREE.CatmullRomCurve3(STREAM.pts.map(([x,z,y,w])=>new THREE.Vector3(x,y,z)));
      const cw=new THREE.CatmullRomCurve3(STREAM.pts.map(([x,z,y,w])=>new THREE.Vector3(w||STREAM.w,0,0)));
      const pos=[],uv=[],idx=[],K=80;let v=0,pp=null;
      for(let k=0;k<=K;k++){const u=k/K,p=cv.getPoint(u),tg=cv.getTangent(u),l=Math.hypot(tg.x,tg.z),nx=-tg.z/l,nz=tg.x/l,hw=cw.getPoint(u).x/2;
        if(pp)v+=p.distanceTo(pp)*.7;pp=p;streamPts.push([p.x,p.z,hw]);
        pos.push(p.x+nx*hw,p.y,p.z+nz*hw,p.x-nx*hw,p.y,p.z-nz*hw);uv.push(0,v,1,v);}
      for(let k=0;k<K;k++){const a=2*k;idx.push(a,a+2,a+1,a+1,a+2,a+3);}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
      g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
      parts.stream=add(g,MAT.stream,0,0,0,false,'stream');}

    /* L18–L20 三条雪檐:每层崖顶前棱外挑一条雪唇(压在倒角上,往镜头探出约 0.65 m,厚约 0.36 m),瀑布口断开;
       每条按约 0.9 m 切成几块(子组,userData.pieces),高光时可以一块块断开崩落;底下挂冰柱 */
    L.landmarks.filter(m=>/^雪檐/.test(m.name)).forEach((m,i)=>{
      const c=CLIFFS.find(c=>c.id===m.on),top=c?c.top:m.y,front=c?c.z+c.d/2:m.z;
      const g=group(m.x,top,front,'cornice');g.userData.id=m.id;g.userData.base=g.position.clone();g.userData.i=i;g.userData.from=m.on;
      const w=m.w||1.6,a=-w/2+.25,b=w/2-.25,gl=m.gap_x!=null?m.gap_x-m.x-(m.gap_w||1.6)/2:null,gr=gl!=null?gl+(m.gap_w||1.6):null;
      const runs=gl==null?[[a,b]]:[[a,Math.min(b,gl)],[Math.max(a,gr),b]];
      const pieces=[];
      runs.filter(([u,v])=>v-u>=.5).forEach(([u,v])=>{
        const n=Math.max(1,Math.round((v-u)/.9)),pl=(v-u)/n;
        for(let k=0;k<n;k++){const cx=u+pl*(k+.5),pg=new THREE.Group();pg.position.set(cx,0,0);pg.userData.k='cornicePiece';g.add(pg);
          pg.userData.base=pg.position.clone();pg.userData.len=pl;pieces.push(pg);
          const body=add(new THREE.CapsuleGeometry(.3,Math.max(.05,pl-.5),6,16).rotateZ(Math.PI/2),MAT.cornice,0,.06,.25,true,'corniceBody',pg);
          body.scale.set(1,.6,1.3);
          for(let q=0;q<2;q++){const r=.2+.05*((k+q)%2);
            add(new THREE.SphereGeometry(r,14,10),MAT.cornice,(q-.5)*pl*.5,.16,.2+.06*q,true,'cornicePuff',pg).scale.set(1.3,.55,1.1);}
          /* 前沿往下垂的雪舌 */
          add(new THREE.SphereGeometry(.16,12,8),MAT.cornice,(k%2?.2:-.15)*pl,-.08,.56,true,'corniceDrip',pg).scale.set(1.4,.9,.8);
          for(let q=0;q<3;q++){const h=.14+.1*(((k+q)*7)%3)/2;
            add(new THREE.ConeGeometry(.032,h,8).rotateX(Math.PI),MAT.icicle,(-.35+.35*q)*pl,-.14-h/2,.5,false,'icicle',pg);}
        }});
      g.userData.pieces=pieces;parts.cornices.push(g);
    });

    /* L8 拱桥:从栈道右沿跨过小溪到右雪岛。桥面高沿中心线取行走面(九个圆台取最高)再平滑,兔脚和桥板只差几厘米;
       木板横铺、两侧拱形木裙板、栏杆(立柱＋扶手＋中横杆,扶手高 0.4 m,不到兔子肩);桥头两根金顶柱 */
    const BR=LM.L8;
    if(BR){const g=group(0,0,0,'bridge');parts.bridge=g;
      const ax=BR.ax,az=BR.az,bx=BR.bx,bz=BR.bz,len=Math.hypot(bx-ax,bz-az),ux=(bx-ax)/len,uz=(bz-az)/len,nx=-uz,nz=ux,hw=BR.w/2,yaw=Math.atan2(ux,uz);
      const K=60,raw=[];for(let k=0;k<=K;k++){const t=k/K,x=ax+ux*len*t,z=az+uz*len*t,f=G.floorAt(x,z);raw.push(f==null?BR.top+BR.rise*Math.sin(Math.PI*t):f);}
      const sm=raw.map((_,k)=>{let s=0,c=0;for(let j=-4;j<=4;j++){const q=raw[Math.max(0,Math.min(K,k+j))];s+=q;c++;}return s/c;});
      const deck=s=>{const f=Math.max(0,Math.min(1,s/len))*K,k=Math.floor(f),u=f-k;return sm[k]+(sm[Math.min(K,k+1)]-sm[k])*u;};
      let s0=0;while(s0<len&&nearPath(ax+ux*s0,az+uz*s0).d<HW)s0+=.02;
      const s1=len+.15;
      const pt=(s,off,dy)=>new THREE.Vector3(ax+ux*s+nx*off,deck(s)+dy,az+uz*s+nz*off);
      for(let s=s0+.07;s<s1;s+=.15){const sl=(deck(s+.05)-deck(s-.05))/.1;
        const o=add(new THREE.BoxGeometry(BR.w,.05,.13),MAT.wood,ax+ux*s,deck(s)-.025,az+uz*s,true,'plank',g);
        o.rotation.order='YXZ';o.rotation.set(-Math.atan(sl),yaw,0);}
      /* 两侧裙板:上沿贴桥面,下沿是拱(两头埋进岸,中间离桥面 22 cm) */
      [-1,1].forEach(sg=>{const pos=[],idx=[],n=40,off=sg*(hw-.02);
        for(let k=0;k<=n;k++){const s=s0+(s1-s0)*k/n,t=(s-s0)/(s1-s0),top=deck(s)-.04,bot=.45+(top-.22-.45)*Math.pow(Math.sin(Math.PI*t),.6);
          const x=ax+ux*s+nx*off,z=az+uz*s+nz*off;pos.push(x,top,z,x,bot,z);}
        for(let k=0;k<n;k++){const a=2*k;idx.push(a,a+1,a+2,a+1,a+3,a+2);}
        const gg=new THREE.BufferGeometry();gg.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));gg.setIndex(idx);gg.computeVertexNormals();
        add(gg,MAT.wood,0,0,0,true,'bridgeSide',g).material=MAT.wood;
        /* 边梁、扶手、中横杆、立柱 */
        const ps=[],rs=[],ms=[];for(let k=0;k<=24;k++){const s=s0+(s1-s0)*k/24;ps.push(pt(s,off,-.04));rs.push(pt(s,off,.4));ms.push(pt(s,off,.2));}
        tube(ps,.045,MAT.wood,'beam',g);tube(rs,.035,MAT.wood,'rail',g);tube(ms,.018,MAT.wood,'rail',g);
        for(let s=s0+.05;s<=s1-.03;s+=(s1-s0-.08)/7){const p=pt(s,off,0);add(new THREE.CylinderGeometry(.035,.04,.43,8),MAT.wood,p.x,p.y+.19,p.z,true,'bridgePost',g);}
        [s0+.05,s1-.05].forEach(s=>{const p=pt(s,off,0);
          add(new THREE.CylinderGeometry(.06,.07,.54,10),MAT.white,p.x,p.y+.25,p.z,true,'bridgeNewel',g);
          add(new THREE.SphereGeometry(.075,12,8),MAT.gold,p.x,p.y+.56,p.z,false,'gold',g);});
      });
      g.userData.deck=deck;g.userData.s0=s0;g.userData.s1=s1;}

    /* L5/L6 两座雪屋:矮圆墙＋大雪顶(半球)＋顶上一团雪＋金顶尖;前面一个小门斗(木拱门),两扇发光圆窗;屋檐一圈雪 */
    ['L5','L6'].forEach(id=>{const m=LM[id];if(!m)return;const g=group(m.x,m.y,m.z,'igloo');g.rotation.y=(m.face_deg||0)*RAD;g.userData.id=id;
      const r=m.r||1,wall=.5,dome=.95;
      add(new THREE.CylinderGeometry(r,r*1.02,wall,40),MAT.white,0,wall/2,0,true,'iglooWall',g);
      add(new THREE.SphereGeometry(r*1.01,40,20,0,Math.PI*2,0,Math.PI/2),MAT.snow,0,wall,0,true,'iglooDome',g).scale.y=dome;
      add(new THREE.TorusGeometry(r*1.02,.08,8,48).rotateX(Math.PI/2),MAT.snow,0,wall,0,true,'iglooEave',g);
      add(new THREE.SphereGeometry(.42,20,12),MAT.snow,0,wall+r*dome-.06,0,true,'iglooCap',g).scale.y=.42;
      const top=wall+r*dome+.1;
      add(new THREE.SphereGeometry(.08,12,8),MAT.gold,0,top,0,false,'gold',g);
      add(new THREE.ConeGeometry(.045,(m.h||1.9)-top-.05,10),MAT.gold,0,top+((m.h||1.9)-top-.05)/2+.04,0,false,'gold',g);
      /* 门斗:前沿不超出障碍圆 r+0.05 */
      add(new THREE.BoxGeometry(.66,.72,.3),MAT.white,0,.36,r-.08,true,'iglooPorch',g);
      add(new THREE.CylinderGeometry(.33,.33,.3,20,1,false,0,Math.PI).rotateZ(Math.PI/2).rotateY(Math.PI/2),MAT.white,0,.72,r-.08,true,'iglooPorch',g);
      add(new THREE.BoxGeometry(.42,.56,.04),MAT.wood,0,.28,r+.075,true,'iglooDoor',g);
      add(new THREE.CircleGeometry(.21,16,0,Math.PI),MAT.wood,0,.56,r+.096,false,'iglooDoor',g);
      [-1,1].forEach(s=>{const a=s*58*RAD,w=add(new THREE.CircleGeometry(.12,16),MAT.window,Math.sin(a)*(r+.025),.3,Math.cos(a)*(r+.025),false,'iglooWindow',g);
        w.rotation.y=a;parts.windows.push(w);});});

    /* L4 灯塔:白瓷圆塔(下粗上细)＋两道金腰带＋小门和两扇窗＋阳台和金栏杆＋发光灯室＋金圆顶和尖 */
    if(LM.L4){const m=LM.L4,g=group(m.x,m.y,m.z,'lighthouse'),r=m.r||.72,H=m.h||3.5;
      add(new THREE.CylinderGeometry(r+.06,r+.1,.18,32),MAT.stone,0,.09,0,true,'lhBase',g);
      const tH=H*.6;
      add(new THREE.CylinderGeometry(r*.74,r,tH,32),MAT.porcelain,0,.18+tH/2,0,true,'lhTower',g);
      [.32,.68].forEach(f=>{const y=.18+tH*f,rr=r-(r-r*.74)*f;add(new THREE.TorusGeometry(rr+.01,.035,6,48).rotateX(Math.PI/2),MAT.gold,0,y,0,false,'gold',g);});
      add(new THREE.BoxGeometry(.34,.52,.06),MAT.wood,0,.44,r-.02,true,'lhDoor',g);
      add(new THREE.CircleGeometry(.17,16,0,Math.PI),MAT.wood,0,.7,r+.012,false,'lhDoor',g);
      [[.18+tH*.5,0],[.18+tH*.82,0]].forEach(([y])=>{const rr=r-(r-r*.74)*((y-.18)/tH)+.012;
        const w=add(new THREE.CircleGeometry(.09,14),MAT.window,0,y,rr,false,'lhWindow',g);parts.windows.push(w);});
      const by=.18+tH;
      add(new THREE.CylinderGeometry(r*.98,r*.9,.1,32),MAT.porcelain,0,by+.05,0,true,'lhBalcony',g);
      for(let k=0;k<14;k++){const a=k/14*Math.PI*2;add(new THREE.CylinderGeometry(.015,.015,.24,5),MAT.gold,Math.cos(a)*r*.92,by+.22,Math.sin(a)*r*.92,false,'gold',g);}
      add(new THREE.TorusGeometry(r*.92,.02,6,48).rotateX(Math.PI/2),MAT.gold,0,by+.34,0,false,'gold',g);
      const lh=.55,lr=r*.56;
      parts.beacon=add(new THREE.CylinderGeometry(lr,lr,lh,24),MAT.lamp,0,by+.1+lh/2,0,false,'beacon',g);
      for(let k=0;k<6;k++){const a=k/6*Math.PI*2;add(new THREE.BoxGeometry(.04,lh,.04),MAT.white,Math.cos(a)*lr,by+.1+lh/2,Math.sin(a)*lr,true,'lhMullion',g);}
      const ry=by+.1+lh;
      add(new THREE.CylinderGeometry(lr+.08,lr+.08,.06,24),MAT.gold,0,ry+.03,0,true,'gold',g);
      add(new THREE.SphereGeometry(lr+.06,24,12,0,Math.PI*2,0,Math.PI/2),MAT.gold,0,ry+.06,0,true,'lhRoof',g).scale.y=.85;
      const tip=ry+.06+(lr+.06)*.85;
      add(new THREE.SphereGeometry(.06,10,8),MAT.gold,0,tip+.04,0,false,'gold',g);
      add(new THREE.ConeGeometry(.03,Math.max(.1,H-tip-.08),8),MAT.gold,0,tip+.08+Math.max(.1,H-tip-.08)/2,0,false,'gold',g);}

    /* 雪村一圈木栅栏:岛沿往里 0.2 m,两段台阶和灯的位置留口 */
    const I4=isl('I4');
    if(I4){const R=I4.r-.2,g=group(I4.x,I4.top,I4.z,'villageFence');
      const gaps=PLAT.filter(q=>q.shape==='rect'&&/^V/.test(q.id)&&Math.abs(Math.hypot(q.x-I4.x,q.z-I4.z)-I4.r)<1.6).map(q=>Math.atan2(q.z-I4.z,q.x-I4.x));
      const inGap=a=>gaps.some(b=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))<13*RAD);
      const ring=L.lamps.filter(d=>Math.abs(Math.hypot(d.x-I4.x,d.z-I4.z)-R)<.35);
      const near=a=>ring.some(d=>Math.hypot(d.x-I4.x-Math.cos(a)*R,d.z-I4.z-Math.sin(a)*R)<.3);
      const n=44;let run=null;
      const flush=(a0,a1)=>{if(a1>a0)[.16,.32].forEach(h=>arc(R,.022,a0,a1,MAT.wood,0,h,0,'fenceRail',g));};
      for(let k=0;k<=n;k++){const a=k/n*Math.PI*2,ok=k<n&&!inGap(a)&&!near(a);
        if(ok){add(new THREE.CylinderGeometry(.035,.035,.42,6),MAT.wood,Math.cos(a)*R,.21,Math.sin(a)*R,true,'fencePost',g);if(run===null)run=a;}
        else if(run!==null){flush(run,a-Math.PI*2/n);run=null;}}
      if(run!==null)flush(run,Math.PI*2);}

    /* L7 棋桌:木桌面＋四条腿＋桌面九路线和黑白子;三个凳(O8–O10)是木鼓＋雪垫 */
    if(LM.L7){const m=LM.L7,g=group(m.x,m.y,m.z,'goTable');g.rotation.y=(m.face_deg||0)*RAD;
      const w=m.w,d=m.d,h=m.h||.45;
      add(new THREE.BoxGeometry(w,.12,d),MAT.wood,0,h-.06,0,true,'tableTop',g);
      [-1,1].forEach(sx=>[-1,1].forEach(sz=>add(new THREE.BoxGeometry(.14,h-.12,.14),MAT.wood,sx*(w/2-.14),(h-.12)/2,sz*(d/2-.14),true,'tableLeg',g)));
      const gw=Math.min(w,d)-.22,n=9,st=gw/(n-1);
      for(let k=0;k<n;k++){const u=-gw/2+k*st;
        add(new THREE.BoxGeometry(gw,.004,.012),MAT.grid,0,h+.002,u,false,'grid',g);
        add(new THREE.BoxGeometry(.012,.004,gw),MAT.grid,u,h+.002,0,false,'grid',g);}
      const STONE=new THREE.SphereGeometry(.045,14,8);
      [[2,2,1],[3,2,0],[4,3,1],[3,4,0],[5,4,1],[4,5,0],[6,5,1],[2,6,0],[6,2,0],[5,6,1],[3,3,1],[5,3,0],[4,4,1],[6,6,0]].forEach(([i,j,b])=>{
        add(STONE,b?MAT.black:MAT.white,-gw/2+i*st,h+.018,-gw/2+j*st,true,'goStone',g).scale.y=.42;});}
    L.obstacles.filter(o=>/凳/.test(o.name)).forEach(o=>{const y=surfW(o.x,o.z),g=group(o.x,y,o.z,'stool');
      add(new THREE.CylinderGeometry(o.r-.03,o.r-.01,.28,20),MAT.wood,0,.14,0,true,'stoolDrum',g);
      add(new THREE.TorusGeometry(o.r-.02,.018,6,24).rotateX(Math.PI/2),MAT.trunk,0,.08,0,false,'stoolBand',g);
      add(new THREE.SphereGeometry(o.r-.02,18,10),MAT.snow,0,.29,0,true,'stoolSnow',g).scale.y=.36;});

    /* L1 星门:白色平台门座＋两根柱＋扇贝边的拱＋发光的门＋顶上金星(会转);比 w03 神龛高,总高约 h */
    if(LM.L1){const m=LM.L1,g=group(m.x,m.y,m.z,'gate'),hw=(m.w||2.6)/2,U=24,H=m.h||4;
      /* 平的白石门座(r1 的船形托去掉),前沿一级矮台阶 */
      add(new THREE.BoxGeometry(hw*2,.42,1.0),MAT.white,0,.21,0,true,'gateBase',g);
      add(new THREE.BoxGeometry(hw*2-.4,.2,.4),MAT.white,0,.1,.7,true,'gateStep',g);
      add(new THREE.BoxGeometry(hw*2-.2,.04,1.02),MAT.gold,0,.43,0,false,'gold',g);
      const ph=H*.5,ar=.78;
      [-1,1].forEach(s=>{add(new THREE.BoxGeometry(.3,ph,.36),MAT.white,s*ar,.42+ph/2,0,true,'gatePillar',g);
        add(new THREE.BoxGeometry(.38,.08,.42),MAT.gold,s*ar,.42+ph,0,false,'gold',g);});
      const ay=.42+ph;
      add(new THREE.TorusGeometry(ar,.15,10,32,Math.PI),MAT.white,0,ay,0,true,'gateArch',g);
      for(let k=0;k<=8;k++){const a=k*Math.PI/8;add(new THREE.SphereGeometry(.12,12,8),MAT.white,Math.cos(a)*(ar+.18),ay+Math.sin(a)*(ar+.18),0,true,'gateArch',g);}
      parts.doors.push(add(new THREE.BoxGeometry(ar*2-.3,ph,.06),MAT.door,0,.42+ph/2,0,false,'door',g));
      parts.doors.push(add(new THREE.CircleGeometry(ar-.15,24,0,Math.PI),MAT.door,0,ay,.035,false,'door',g));
      const ball=ay+ar+.32;
      add(new THREE.SphereGeometry(.06,10,8),MAT.gold,0,ball,0,false,'gold',g);
      const stS=new THREE.Shape();
      for(let k=0;k<10;k++){const a=Math.PI/2+k*Math.PI/5,r=k%2?.16:.36;k?stS.lineTo(Math.cos(a)*r,Math.sin(a)*r):stS.moveTo(Math.cos(a)*r,Math.sin(a)*r);}
      const sg=new THREE.ExtrudeGeometry(stS,{depth:.08,bevelEnabled:true,bevelThickness:.02,bevelSize:.02,bevelSegments:1});sg.translate(0,0,-.04);
      const sy=Math.min(H-.36,ball+.4);
      parts.stars.push(add(sg,MAT.star,0,sy,0,false,'gateStar',g));
      m._top=sy+.36;}

    /* L2/L3 两座白瓷塔楼:圆塔身＋金腰带＋小阳台＋圆顶＋金尖;外面一圈旋梯从地面绕到阳台 */
    ['L2','L3'].forEach(id=>{const m=LM[id];if(!m)return;const g=group(m.x,m.y,m.z,'tower');g.userData.id=id;
      const r=m.r,H=m.h,bh=H*.6;
      add(new THREE.CylinderGeometry(r,r*1.08,bh,28),MAT.porcelain,0,bh/2,0,true,'towerBody',g);
      add(new THREE.TorusGeometry(r*1.02,.03,6,40).rotateX(Math.PI/2),MAT.gold,0,bh*.45,0,false,'gold',g);
      add(new THREE.CylinderGeometry(r*1.22,r*1.1,.08,28),MAT.porcelain,0,bh+.04,0,true,'towerBalcony',g);
      add(new THREE.TorusGeometry(r*1.2,.018,6,40).rotateX(Math.PI/2),MAT.gold,0,bh+.22,0,false,'gold',g);
      for(let k=0;k<12;k++){const a=k/12*Math.PI*2;add(new THREE.CylinderGeometry(.012,.012,.16,4),MAT.gold,Math.cos(a)*r*1.2,bh+.14,Math.sin(a)*r*1.2,false,'gold',g);}
      add(new THREE.CylinderGeometry(r*.8,r*.8,.32,24),MAT.porcelain,0,bh+.24,0,true,'towerDrum',g);
      add(new THREE.SphereGeometry(r*.86,24,12,0,Math.PI*2,0,Math.PI/2),MAT.porcelain,0,bh+.4,0,true,'towerDome',g).scale.y=1.1;
      const tip=bh+.4+r*.86*1.1;
      add(new THREE.SphereGeometry(.05,10,8),MAT.gold,0,tip+.03,0,false,'gold',g);
      add(new THREE.ConeGeometry(.03,Math.max(.1,H-tip-.06),8),MAT.gold,0,tip+.06+Math.max(.1,H-tip-.06)/2,0,false,'gold',g);
      [.35,.7].forEach(f=>{const w=add(new THREE.CircleGeometry(.08,14),MAT.window,0,bh*f,r*(1.08-.08*f)+.012,false,'towerWindow',g);parts.windows.push(w);});
      const n=16;for(let k=0;k<n;k++){const a=Math.PI/2-k*(300/n)*RAD,y=.08+(bh-.12)*k/(n-1),rr=r*1.08+.14;
        const s=add(new THREE.BoxGeometry(.28,.06,.2),MAT.porcelain,Math.cos(a)*rr,y,Math.sin(a)*rr,true,'towerStep',g);s.rotation.y=-a;}});

    /* 雪松:粗短树干＋四个圆鼓鼓的根＋三根斜枝＋几团大圆冠(下面淡青绿的叶团、上面压一层雪) */
    const RT=new THREE.SphereGeometry(1,14,10),CAN=new THREE.SphereGeometry(1,20,14);
    L.trees.forEach(t=>{const y=surfW(t.x,t.z),g=group(t.x,y,t.z,'pine');g.userData.id=t.id;parts.trees.push(g);
      const h=t.h,w=t.w,tr=Math.min(.32,.15*w);
      add(new THREE.CylinderGeometry(tr*.62,tr,.52*h,12),MAT.trunk,0,.26*h-.05,0,true,'trunk',g);
      for(let k=0;k<4;k++){const a=k/4*Math.PI*2+.6,rr=Math.min(.14,.07*w);
        const o=add(RT,MAT.trunk,Math.cos(a)*tr*1.05,.05,Math.sin(a)*tr*1.05,true,'root',g);o.scale.set(rr*2,rr*.75,rr);o.rotation.set(0,-a,-.2);}
      for(let k=0;k<3;k++){const a=k/3*Math.PI*2+.3;
        add(new THREE.CylinderGeometry(tr*.28,tr*.45,.3*w,8),MAT.trunk,Math.cos(a)*.12*w,.5*h,Math.sin(a)*.12*w,true,'branch',g).rotation.set(0,-a,-58*RAD);}
      const cp=[[0,.7*h,0,.3*w],[0,.88*h,0,.19*w]];
      for(let k=0;k<3;k++){const a=k/3*Math.PI*2+.3;cp.push([Math.cos(a)*.3*w,(.54+(k%2)*.06)*h,Math.sin(a)*.3*w,.22*w]);}
      cp.forEach(([x,yy,z,r],i)=>{const c=add(CAN,MAT.pine,x,yy,z,true,'canopy',g);c.scale.set(r,r*.74,r);
        const s=add(CAN,MAT.snow,x,yy+r*.2,z,true,'canopySnow',g);s.scale.set(r*1.05,r*.5,r*1.05);c.userData.i=i;});});

    /* 灯:小白石灯笼(座、杆、发光灯身、四角攒尖顶、顶上一小团雪),高约 0.6 m */
    L.lamps.forEach(d=>{const y=surfW(d.x,d.z),g=group(d.x,y,d.z,'lamp');
      add(new THREE.CylinderGeometry(.08,.1,.06,8),MAT.stone,0,.03,0,true,'lampBase',g);
      add(new THREE.CylinderGeometry(.035,.045,.22,8),MAT.white,0,.17,0,true,'lampPost',g);
      add(new THREE.BoxGeometry(.2,.03,.2),MAT.white,0,.29,0,true,'lampBase',g);
      const lt=add(new THREE.BoxGeometry(.15,.16,.15),MAT.lamp,0,.385,0,false,'lampLight',g);parts.lampLights.push(lt);
      add(new THREE.ConeGeometry(.17,.13,4).rotateY(Math.PI/4),MAT.white,0,.53,0,true,'lampRoof',g);
      add(new THREE.SphereGeometry(.09,10,8),MAT.snow,0,.6,0,true,'lampSnow',g).scale.y=.5;});

    /* 雪球:随机撒在雪原、山肩和岛沿上(固定种子,每次一样),不压路、不压可走区、不挡地标和水,冰湖和崖顶不放;一个 InstancedMesh */
    const avoid=[];
    L.landmarks.forEach(m=>{if(m.x!=null)avoid.push([m.x,m.z,(Math.max(m.r||0,(m.w||0)/2,(m.d||0)/2)||.8)+.3]);});
    if(BR)for(let s=0;s<=1;s+=.1)avoid.push([BR.ax+(BR.bx-BR.ax)*s,BR.az+(BR.bz-BR.az)*s,.9]);
    L.lamps.forEach(d=>avoid.push([d.x,d.z,.4]));
    L.trees.forEach(t=>avoid.push([t.x,t.z,t.w/2]));
    streamPts.forEach(([x,z,hw])=>avoid.push([x,z,hw+.35]));
    fallPts.forEach(p=>avoid.push(p));
    const rng=(s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;})(20261117);
    const balls=[],cent=[];
    for(let t=0;t<4000&&cent.length<45;t++){const x=-10+rng()*25,z=-28+rng()*33;
      if(surfW(x,z)<.3)continue;
      if(lakeSD(x,z)<2.5||CLIFFS.some(c=>inRect(c,x,z,.3)))continue;   // 湖面和湖岸 2.5 m 内、崖顶都留空(美术审 r1:湖边不放雪球堆)
      if([[0,0],[.3,0],[-.3,0],[0,.3],[0,-.3]].some(([a,b])=>G.floorAt(x+a,z+b)!==null||G.bankAt(x+a,z+b)!==null))continue;
      if(G.obstacles.some(o=>Math.hypot(x-o.x,z-o.z)<o.r+.3))continue;
      if(avoid.some(([ax,az,r])=>Math.hypot(x-ax,z-az)<r))continue;
      if(cent.some(([cx,cz])=>Math.hypot(x-cx,z-cz)<.7))continue;
      cent.push([x,z]);const n=1+Math.floor(rng()*3);
      for(let k=0;k<n;k++){const r=.16+rng()*.2,a=rng()*Math.PI*2,ox=k?Math.cos(a)*.24:0,oz=k?Math.sin(a)*.24:0;
        balls.push([x+ox,surfW(x+ox,z+oz)+r*.45,z+oz,r]);}}
    if(balls.length){const im=new THREE.InstancedMesh(new THREE.SphereGeometry(1,16,10),MAT.snowball,balls.length),mt=new THREE.Matrix4();
      balls.forEach(([x,y,z,r],i)=>{mt.makeScale(r,r*.8,r);mt.setPosition(x,y,z);im.setMatrixAt(i,mt);});
      im.castShadow=im.receiveShadow=true;im.userData.k='snowball';im.userData.list=balls;scene.add(im);parts.snowballs=im;}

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
    CLIFFS.forEach(c=>tag(c.id+' '+c.name,c.x,c.top+.9,c.z,'rgba(60,90,140,.85)'));
    L.islands.forEach(i=>tag(i.id+' '+i.name,i.x,(isHill(i)?hillAt(i.x,i.z):i.top)+.9,i.z,i.walk?'rgba(30,110,70,.85)':null));
    const lmY=m=>m.id==='L1'?m.y+(m._top||4)+.5:m.h!=null&&m.y!=null?m.y+m.h+.6:m.top!=null?m.top+(m.rise||0)+.9
      :m.y_top!=null?m.y_top+.6:m.water!=null?m.water+.6:m.y!=null?m.y+.7:m.pts?m.pts[0][2]+.6:1.5;
    L.landmarks.forEach(m=>{const x=m.x!=null?m.x:m.pts[0][0],z=m.z!=null?m.z:m.pts[0][1];tag(m.id+' '+m.name,x,lmY(m),z,'rgba(140,90,20,.85)');});
    G.pads.forEach(p=>tag(p.id,p.x,p.top+.45,p.z,p.color==='black'?'rgba(0,0,0,.85)':'rgba(120,120,120,.85)'));
    L.trees.forEach(t=>tag(t.id,t.x,surfW(t.x,t.z)+t.h+.4,t.z,'rgba(60,100,60,.85)'));
    L.lamps.forEach(d=>tag(d.id,d.x,surfW(d.x,d.z)+1,d.z,'rgba(150,120,30,.85)'));

    /* 动:瀑布和小溪往下流,星门金星转,灯塔灯室一明一暗 */
    let lastT=null;
    function tick(now){
      const t=now*.001,dt=lastT===null?0:Math.min(.1,t-lastT);lastT=t;
      MAT.fall.map.offset.y-=dt*.6;MAT.stream.map.offset.y-=dt*.5;
      parts.stars.forEach(s=>s.rotation.y=t*.6);
      MAT.lamp.emissiveIntensity=1.05+.12*Math.sin(t*2.2);
    }
    return {labels,tick,mats,center,sun,sunBall,hemi,MAT,S0,parts,surfW,hillAt,
      cornices:parts.cornices,iceLake:parts.lake,falls:parts.falls,cliffs:parts.cliffs};
  }
  root.V2=root.V2||{};root.V2.w02world=build;
})(typeof window!=='undefined'?window:globalThis);
