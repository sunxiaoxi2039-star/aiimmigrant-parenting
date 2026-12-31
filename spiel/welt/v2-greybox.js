/* 新路线 灰色白模(世界 v2 公共)。普通 <script>,不 import;入口页把 THREE 传进来:
   const W=V2.greybox(THREE,scene,ground)  →  {labels 编号组, tick(now), mats 全部材质(线框开关用), center 场景中心}
   只有形状和位置,全部从 layout.json(经 w04-layout.js)和 v2-ground.js 的高度来;颜色只为分得清是什么,不是美术。
   约定同 layout:原点＝兔子出生点脚下,x 右,z 负＝远,y 上,海面 0。 */
(function(root){
  function build(THREE,scene,G){
    const L=G.L,P=L.path,N=P.nodes,HW=P.width/2,BW=P.bank_width/2;
    const SF=P.stairs_from_node!=null?P.stairs_from_node:N.length;
    const mats=[];
    const M=(hex,o)=>{const m=new THREE.MeshStandardMaterial(Object.assign({color:hex,roughness:.92,metalness:0},o||{}));mats.push(m);return m;};
    const MAT={
      sea:M(0x56637F,{roughness:.55}),cloud:M(0xDCDCDA),bank:M(0xCFCFCC),
      deck:M(0x9C9286,{polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),   // 路面和岛顶几乎同高,往前推一点免得岛顶白点透上来
      stair:M(0xBDB2A2,{polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),
      white:M(0xF4F4F2),black:M(0x2A2A2C,{roughness:.6}),stone:M(0xB4B4B0),dark:M(0x8A8A88),
      water:M(0x7F9CC4,{transparent:true,opacity:.75,roughness:.2,side:THREE.DoubleSide}),
      tree:M(0xA9B3A9),trunk:M(0x7A7068),lamp:M(0xFFE3A0,{emissive:0xFFD27A,emissiveIntensity:1.2}),
      star:M(0xFFE7A8,{emissive:0xF2C76E,emissiveIntensity:1.4}),
      whale:M(0xBFD0F0,{transparent:true,opacity:.35,depthWrite:false,fog:false})
    };
    const add=(geo,mat,x,y,z,shadow,k)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x||0,y||0,z||0);
      m.castShadow=shadow!==false;m.receiveShadow=true;if(k)m.userData.k=k;scene.add(m);return m;};   // k:给皮肤(v2-skin.js)认物件用

    /* 天、雾、灯:一盏月光(左上方、唯一投影)＋天光半球 */
    const SKY=0x2B3350;scene.background=new THREE.Color(SKY);scene.fog=new THREE.Fog(SKY,34,120);
    const center=new THREE.Vector3(4,1,-14);
    scene.add(new THREE.HemisphereLight(0xC8D2F0,0x3A4560,.9));
    const moon=new THREE.DirectionalLight(0xF0F2FF,1.7);
    moon.position.set(center.x-22,center.y+34,center.z+8);moon.target.position.copy(center);
    moon.castShadow=true;moon.shadow.mapSize.set(2048,2048);moon.shadow.bias=-.0004;moon.shadow.normalBias=.05;
    Object.assign(moon.shadow.camera,{left:-30,right:30,top:30,bottom:-30,near:1,far:110});
    scene.add(moon,moon.target);
    const stars=new Float32Array(600*3);
    for(let i=0;i<600;i++){const a=Math.random()*6.283,e=Math.acos(.08+Math.random()*.92),r=160;
      stars.set([center.x+Math.cos(a)*Math.sin(e)*r,Math.cos(e)*r,center.z+Math.sin(a)*Math.sin(e)*r],i*3);}
    const sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.BufferAttribute(stars,3));
    const starPts=new THREE.Points(sg,new THREE.PointsMaterial({color:0xFFFFFF,size:1.2,sizeAttenuation:false,fog:false}));starPts.userData.k='stars';scene.add(starPts);
    const moonBall=new THREE.Mesh(new THREE.SphereGeometry(5,24,16),new THREE.MeshBasicMaterial({color:0xFFF4CF,fog:false}));
    moonBall.position.set(-60,70,-120);moonBall.userData.k='moon';scene.add(moonBall);

    /* 海 */
    const sea=add(new THREE.PlaneGeometry(500,500),MAT.sea,center.x,0,center.z,false,'sea');sea.rotation.x=-Math.PI/2;

    /* 云岛:挤出圆盘,圆角＝bevel;观星台高台在台阶处切一道豁口,瀑布池云岛中间挖池子 */
    function islandMesh(isl){
      const bev=Math.min(.35,(isl.top+.4)/2-.02),R=isl.r-bev,n=96;
      let pts=[];for(let k=0;k<n;k++){const a=k/n*Math.PI*2;pts.push([isl.x+Math.cos(a)*R,isl.z+Math.sin(a)*R]);}
      if(SF<N.length-1&&Math.hypot(N[N.length-1][0]-isl.x,N[N.length-1][1]-isl.z)<isl.r){
        /* 豁口:台阶段两侧外扩 bevel(倒角会往里收),往外多伸 3 m 保证切穿岛边 */
        const A=N[SF],B=N[SF+1],len=Math.hypot(B[0]-A[0],B[1]-A[1]),ux=(B[0]-A[0])/len,uz=(B[1]-A[1])/len,nx=-uz,nz=ux;
        const hw=HW+.05+bev,s0=-3,s1=len+bev;
        const inRect=([x,z])=>{const s=(x-A[0])*ux+(z-A[1])*uz,t=(x-A[0])*nx+(z-A[1])*nz;return s>s0&&s<s1&&Math.abs(t)<hw;};
        /* 沿圆周顺序走:保留的点从豁口后第一个开始绕一圈,走到豁口前再按 近侧交点→近侧里角→远侧里角→远侧交点 补上;
           不能按角度排序,豁口斜着进岛(和半径差约 20°),按角度排会把多边形排成交叉的蝴蝶结,豁口就被填回去 */
        const keep=pts.map(p=>!inRect(p));
        let j=keep.findIndex((k,i)=>k&&!keep[(i-1+n)%n]);
        const ring=[];for(let i=0;i<n;i++){const q=(j+i)%n;if(!keep[q])break;ring.push(pts[q]);}
        const side=sgn=>{
          const ox=A[0]+nx*hw*sgn-isl.x,oz=A[1]+nz*hw*sgn-isl.z,b=ox*ux+oz*uz,c=ox*ox+oz*oz-R*R,D=Math.max(0,b*b-c),t=-b-Math.sqrt(D);   // 从 A 顺着坡道方向第一次进圆的点
          return {rim:[isl.x+ox+ux*t,isl.z+oz+uz*t],corner:[B[0]+ux*bev+nx*hw*sgn,B[1]+uz*bev+nz*hw*sgn]};
        };
        const last=ring[ring.length-1],L0=side(-1),L1=side(1);
        const [near,far]=Math.hypot(L0.rim[0]-last[0],L0.rim[1]-last[1])<Math.hypot(L1.rim[0]-last[0],L1.rim[1]-last[1])?[L0,L1]:[L1,L0];
        pts=ring.concat([near.rim,near.corner,far.corner,far.rim]);
      }
      const shape=new THREE.Shape(pts.map(([x,z])=>new THREE.Vector2(x-isl.x,-(z-isl.z))));
      const pool=L.landmarks.find(m=>m.id==='L2'&&m.on===isl.id);
      if(pool){const h=new THREE.Path();h.absarc(pool.x-isl.x,-(pool.z-isl.z),pool.r+bev,0,Math.PI*2,true);shape.holes.push(h);}
      const geo=new THREE.ExtrudeGeometry(shape,{depth:Math.max(.01,isl.top+.4-2*bev),bevelEnabled:true,
        bevelThickness:bev,bevelSize:bev,bevelSegments:3,curveSegments:48});
      geo.rotateX(-Math.PI/2);geo.translate(isl.x,-.4+bev,isl.z);
      const o=add(geo,MAT.cloud,0,0,0,true,'island');o.userData.id=isl.id;return o;
    }
    L.islands.forEach(islandMesh);

    /* 栈道和云堤:每段按截面扫出来,折点处补一个圆(和 v2-ground 的「胶囊」判定一模一样) */
    const S0=[0];for(let i=1;i<N.length;i++)S0.push(S0[i-1]+Math.hypot(N[i][0]-N[i-1][0],N[i][1]-N[i-1][1]));   // 各折点的弧长
    function sweep(prof,mat,from,to,k){
      const pos=[],idx=[],uv=[],m=prof.length;
      for(let i=from;i<to;i++){
        const A=N[i],B=N[i+1],len=Math.hypot(B[0]-A[0],B[1]-A[1]),nx=-(B[1]-A[1])/len,nz=(B[0]-A[0])/len,b=pos.length/3;
        for(const [Q,s] of [[A,S0[i]],[B,S0[i+1]]])for(const [u,v,abs] of prof){pos.push(Q[0]+nx*u,abs?v:Q[2]+v,Q[1]+nz*u);uv.push(u,s);}
        for(let k=0;k<m-1;k++){const a=b+k,c=b+m+k;idx.push(a,a+1,c,a+1,c+1,c);}   // 法线朝外(单面,双面会自己给自己投影出条纹)
      }
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
      g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
      g.setIndex(idx);g.computeVertexNormals();return add(g,mat,0,0,0,true,k);
    }
    const bankProf=[[-BW,-.3,1],[-BW,-.4],[-BW+.12,-.14],[-BW+.4,-.02],[BW-.4,-.02],[BW-.12,-.14],[BW,-.4],[BW,-.3,1]];
    sweep(bankProf,MAT.bank,0,N.length-1,'bank');
    const deckProf=[[-HW,-.12],[-HW,0],[HW,0],[HW,-.12]];
    sweep(deckProf,MAT.deck,0,Math.min(SF,N.length-1),'deck');
    if(SF<N.length-1)sweep(deckProf,MAT.stair,SF,N.length-1,'stair');
    N.forEach(([x,z,y],i)=>{
      const lp=[[.001,y-.02],[BW-.4,y-.02],[BW-.12,y-.14],[BW,y-.4],[BW,-.3]].map(([a,b])=>new THREE.Vector2(a,b));
      if(i<=SF)add(new THREE.LatheGeometry(lp,40),MAT.bank,x,0,z,true,'bank');   // 台阶顶不补云堤圆:半径 4 m 的平盘在台顶高度,会把整段坡道盖住
      if(i<=SF){const g=new THREE.CylinderGeometry(HW,HW,.12,32),a=g.attributes.position,uv=g.attributes.uv;
        const j=Math.max(1,i),len=S0[j]-S0[j-1],tx=(N[j][0]-N[j-1][0])/len,tz=(N[j][1]-N[j-1][1])/len;   // 折点圆片的 uv 接着上一段的走向
        for(let q=0;q<a.count;q++){const lx=a.getX(q),lz=a.getZ(q);uv.setXY(q,lx*-tz+lz*tx,S0[i]+lx*tx+lz*tz);}
        add(g,i>=SF?MAT.stair:MAT.deck,x,y-.06,z,true,i>=SF?'stair':'deck');}   // 台阶顶不补圆:坡道末端本来就和台顶齐平,补了反而压出一道坎
    });

    /* 踏点:棋子石,石面贴着下面的坡(G.padAt),厚 8 cm */
    G.pads.forEach(p=>{
      const g=new THREE.CylinderGeometry(p.r,p.r,.08,40,1),a=g.attributes.position;
      for(let k=0;k<a.count;k++){const x=p.x+a.getX(k),z=p.z+a.getZ(k),top=G.padAt(x,z,p);a.setXYZ(k,x,a.getY(k)>0?top:top-.08,z);}
      g.computeVertexNormals();add(g,p.color==='black'?MAT.black:MAT.white,0,0,0,true,'pad').userData.pad=p;
    });

    /* 地标 */
    const LM=Object.fromEntries(L.landmarks.map(m=>[m.id,m]));
    const islOf=id=>L.islands.find(i=>i.id===id);
    if(LM.L1){const m=LM.L1,base=islOf(m.on).top;   // 星图台:圆台＋顶上一圈星盘
      add(new THREE.CylinderGeometry(m.r,m.r*1.06,m.top-base,40),MAT.stone,m.x,(m.top+base)/2,m.z,true,'L1');
      add(new THREE.TorusGeometry(m.r*.7,.05,8,48).rotateX(Math.PI/2),MAT.star,m.x,m.top+.02,m.z,true,'L1');}
    if(LM.L2){const m=LM.L2;   // 瀑布池:岛中间挖空,池底＋水面
      add(new THREE.CircleGeometry(m.r+.05,48).rotateX(-Math.PI/2),MAT.dark,m.x,m.water-.45,m.z,false,'poolbed');
      add(new THREE.CircleGeometry(m.r+.05,48).rotateX(-Math.PI/2),MAT.water,m.x,m.water,m.z,false,'pool');}
    if(LM.L3){const m=LM.L3,isl=islOf(LM.L2?LM.L2.on:'I3');   // 瀑布:贴在池岛朝 +z 的边上,一直落到海面
      const a=Math.atan2(m.z-isl.z,m.x-isl.x),r=isl.r+.06,h=m.y_top-m.y_bot;
      const f=add(new THREE.PlaneGeometry(m.w,h),MAT.water,isl.x+Math.cos(a)*r,m.y_bot+h/2,isl.z+Math.sin(a)*r,false,'fall');
      f.rotation.y=Math.atan2(Math.cos(a),Math.sin(a));
      add(new THREE.CylinderGeometry(m.w*.7,m.w*.9,.1,24),MAT.water,f.position.x,.05,f.position.z,false,'splash');}
    if(LM.L4){const m=LM.L4,dock=L.islands.find(i=>Math.hypot(i.x-m.x,i.z-m.z)<i.r),y0=dock?dock.top:.2;   // 帆船
      const g=new THREE.Group();g.position.set(m.x,y0,m.z);g.userData.k='boat';scene.add(g);
      const hull=new THREE.Mesh(new THREE.CylinderGeometry(.55,.32,m.len,16,1).rotateX(Math.PI/2),MAT.stone);
      hull.scale.y=.6;hull.position.y=.3;hull.userData.k='hull';g.add(hull);
      const mast=new THREE.Mesh(new THREE.CylinderGeometry(.05,.06,m.mast,8),MAT.trunk);mast.position.y=.3+m.mast/2;mast.userData.k='mast';g.add(mast);
      const sail=new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0,.7,-.05),new THREE.Vector3(0,m.mast,-.05),new THREE.Vector3(0,.7,-m.len*.42)]),MAT.white);
      sail.material=MAT.white.clone();sail.material.side=THREE.DoubleSide;mats.push(sail.material);sail.geometry.computeVertexNormals();sail.userData.k='sail';g.add(sail);
      const st=new THREE.Mesh(new THREE.OctahedronGeometry(.18),MAT.star);st.position.y=.3+m.mast+.15;st.userData.k='mastStar';g.add(st);
      g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});}
    if(LM.L5){const m=LM.L5,base=islOf(m.on).top;   // 观星台:圆楼＋穹顶＋朝栈道的门
      add(new THREE.CylinderGeometry(m.r,m.r,m.wall,48),MAT.stone,m.x,base+m.wall/2,m.z,true,'L5wall');
      add(new THREE.SphereGeometry(m.dome,40,16,0,Math.PI*2,0,Math.PI/2),MAT.white,m.x,base+m.wall,m.z,true,'L5dome');
      const E=N[N.length-1],a=Math.atan2(E[1]-m.z,E[0]-m.x);
      const door=add(new THREE.BoxGeometry(1.0,1.8,.25),MAT.black,m.x+Math.cos(a)*m.r,base+.9,m.z+Math.sin(a)*m.r,true,'door');
      door.rotation.y=Math.atan2(Math.cos(a),Math.sin(a));}
    let whale=null;
    if(LM.L6){const m=LM.L6;   // 鲸鱼:半透明,不吃雾,慢慢游
      whale=new THREE.Group();whale.position.set(m.x,m.y,m.z);whale.userData.k='whale';scene.add(whale);
      const body=new THREE.Mesh(new THREE.SphereGeometry(1,32,16),MAT.whale);body.scale.set(m.len/2,m.len*.12,m.len*.16);whale.add(body);
      const tail=new THREE.Mesh(new THREE.ConeGeometry(m.len*.12,m.len*.18,4).rotateZ(Math.PI/2),MAT.whale);tail.position.x=m.len*.55;tail.scale.z=.25;whale.add(tail);
      whale.userData.base=whale.position.clone();}

    /* 树 */
    L.trees.forEach(t=>{
      const g=new THREE.Group();g.position.set(t.x,t.y,t.z);g.userData.k='tree';g.userData.tree=t;scene.add(g);
      const mesh=(geo,mat,y)=>{const o=new THREE.Mesh(geo,mat);o.position.y=y;o.castShadow=true;o.receiveShadow=true;g.add(o);return o;};
      if(t.kind==='雪花丛'){[[0,0,.22],[.22,.08,.16],[-.18,.1,.15]].forEach(([x,z,r])=>mesh(new THREE.SphereGeometry(r,12,8),MAT.white,r*.8).position.set(x,r*.8,z));return;}
      mesh(new THREE.CylinderGeometry(.08,.11,t.h*.3,8),MAT.trunk,t.h*.15);
      if(t.kind==='柏树')mesh(new THREE.ConeGeometry(.42,t.h*.85,12),MAT.tree,t.h*.15+t.h*.42);
      else if(t.kind==='雪松')[0,1,2].forEach(k=>mesh(new THREE.ConeGeometry(.75-k*.2,t.h*.42,12),MAT.tree,t.h*(.32+k*.22)));
      else mesh(new THREE.SphereGeometry(t.h*.32,16,12),MAT.tree,t.h*.62);
    });

    /* 灯:0.55 m 灯杆＋暖色灯头(白模不点真灯,只发光) */
    L.lamps.forEach(d=>{const y=G.surf(d.x,d.z);
      add(new THREE.CylinderGeometry(.04,.05,.55,8),MAT.dark,d.x,y+.275,d.z,true,'lamp');
      add(new THREE.SphereGeometry(.09,12,8),MAT.lamp,d.x,y+.6,d.z,false,'lamp');});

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
    L.islands.forEach(i=>tag(i.id+' '+i.name,i.x,i.top+.9,i.z,i.walk?'rgba(30,110,70,.85)':null));
    L.landmarks.forEach(m=>{const y=m.id==='L5'?islOf(m.on).top+m.wall+m.dome+.5:m.id==='L6'?m.y+3:m.id==='L4'?4.2:(m.top||m.y_top||2)+.7;
      tag(m.id+' '+m.name,m.x,y,m.z,'rgba(140,90,20,.85)');});
    G.pads.forEach(p=>tag(p.id,p.x,p.top+.45,p.z,p.color==='black'?'rgba(0,0,0,.85)':'rgba(120,120,120,.85)'));
    L.trees.forEach(t=>tag(t.id,t.x,t.y+t.h+.3,t.z,'rgba(60,100,60,.85)'));
    L.lamps.forEach(d=>tag(d.id,d.x,G.surf(d.x,d.z)+1,d.z,'rgba(150,120,30,.85)'));
    if(SF<N.length-1){const A=N[SF],B=N[SF+1];tag('台阶待美术(现为坡道)',(A[0]+B[0])/2,(A[2]+B[2])/2+1.1,(A[1]+B[1])/2,'rgba(160,40,40,.85)');}

    function tick(now){
      if(whale){const b=whale.userData.base;whale.position.set(b.x+Math.sin(now*.00006)*6,b.y+Math.sin(now*.0004)*.4,b.z);}
    }
    return {labels,tick,mats,center,moon,MAT,S0,whale:()=>whale};
  }
  root.V2=root.V2||{};root.V2.greybox=build;
})(typeof window!=='undefined'?window:globalThis);
