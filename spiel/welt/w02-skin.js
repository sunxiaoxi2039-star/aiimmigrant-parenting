/* w02 雪地启程 皮肤(新路线第三步):只换样子,不动行走面。结构照 w03-skin.js / w05-skin.js。
   Fable 5.2 五条:1 雪崖顶边圆角 0.8–1.0 m、上下各一道软雪棱、崖脚半埋雪包(顶层右墙同样);2 雪檐沿朝镜头的崖顶连续、厚 0.5、
   伸出 0.8–1.0、每层拆 5–7 块、挂 8–12 根冰挂;4 天空 #5FA8EA→#DCEEFB、灰地换云海、2–3 层积云包住崖和雪村后面;
   5 盆景松(树干 #D9BE94)、黑踏点加厚加高光、灯晕缩小、冰湖 #BFE6F5/#9FD4EC 加淡反光、左塔不再伸出崖边。第 3 条(机位、台阶)改在 layout.json。
   总配色:雪 #FBFDFF、阴面 #C9DDF5、木 #E3C9A0,白占七成;金色只给灯、门、窗、星门。光:左上暖白主光、右边冷蓝补光,星门最亮。
   入口 V2.w02skin(THREE,scene,G,W,renderer),返回 {tick,...};高光 w02-highlight.js 用返回里的雪檐块、材质和灯。 */
(function(root){
  function skin(THREE,scene,G,W,renderer){
    const L=G.L,MAT=W.MAT,C=W.center,N=L.path.nodes,HW=L.path.width/2,BW=L.path.bank_width/2,RAD=Math.PI/180,ticks=[];
    const byK=k=>{const r=[];scene.traverse(o=>{if(o.userData.k===k)r.push(o);});return r;};
    const col=h=>new THREE.Color(h);
    const keep=m=>{W.mats.push(m);return m;};
    function canvasTex(w,h,draw,srgb){
      const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
      const t=new THREE.CanvasTexture(c);if(srgb!==false)t.colorSpace=THREE.SRGBColorSpace;
      t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return t;
    }
    let seed=23;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
    const LM=Object.fromEntries(L.landmarks.map(m=>[m.id,m]));
    const CLIFFS=L.cliffs||[];
    const RPOOLS=L.landmarks.filter(m=>m.water!=null&&m.w!=null&&m.d!=null);
    const CPOOLS=L.landmarks.filter(m=>m.water!=null&&m.r!=null&&m.x!=null);
    const FALLS=L.landmarks.filter(m=>m.y_top!=null&&m.y_bot!=null&&m.x!=null);
    const STREAM=L.landmarks.find(m=>Array.isArray(m.pts));
    const LAKE=L.landmarks.find(m=>Array.isArray(m.poly));
    const OBS=G.obstacles||[];
    const inRect=(c,x,z,m)=>Math.abs(x-c.x)<c.w/2+(m||0)&&Math.abs(z-c.z)<c.d/2+(m||0);
    const sstep=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
    const SNOW=0xFBFDFF,SHADE=0xC9DDF5;
    /* r2 暗面压到 #B8CDEE:天光、冷补光、雪的自发光都降一点(数值见 皮肤说明.md r2 节的取色) */
    const HEMI=1.0,FILL=.72,EMS=.06;

    /* 冰湖岸线(和 w02-world.js 同一条样条):湖里为负的带号距离 */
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
    const onPath=(x,z)=>{let d=Infinity,y=0;
      for(let i=0;i<N.length-1;i++){const [x0,z0,y0]=N[i],[x1,z1,y1]=N[i+1],dx=x1-x0,dz=z1-z0;
        const t=Math.max(0,Math.min(1,((x-x0)*dx+(z-z0)*dz)/(dx*dx+dz*dz))),dd=Math.hypot(x-(x0+t*dx),z-(z0+t*dz));
        if(dd<d){d=dd;y=y0+t*(y1-y0);}}
      return {d,y};};
    const streamD=(x,z)=>{if(!STREAM)return Infinity;let d=Infinity;const p=STREAM.pts;
      for(let i=0;i<p.length-1;i++){const [x0,z0,,w0]=p[i],[x1,z1,,w1]=p[i+1],dx=x1-x0,dz=z1-z0;
        const t=Math.max(0,Math.min(1,((x-x0)*dx+(z-z0)*dz)/(dx*dx+dz*dz)));
        d=Math.min(d,Math.hypot(x-(x0+t*dx),z-(z0+t*dz))-((w0||STREAM.w)+t*((w1||STREAM.w)-(w0||STREAM.w)))/2);}
      return d;};
    /* 几何合并:position/normal(/color)+index */
    function mergeGeos(list){
      let nv=0;const P=[],Nn=[],Cc=[],I=[],hasC=list.some(g=>g.attributes.color);
      for(const g of list){const p=g.attributes.position,nm=g.attributes.normal,cl=g.attributes.color;
        for(let i=0;i<p.count;i++){P.push(p.getX(i),p.getY(i),p.getZ(i));Nn.push(nm.getX(i),nm.getY(i),nm.getZ(i));
          if(hasC){if(cl)Cc.push(cl.getX(i),cl.getY(i),cl.getZ(i));else Cc.push(1,1,1);}}
        if(g.index)for(let i=0;i<g.index.count;i++)I.push(g.index.getX(i)+nv);else for(let i=0;i<p.count;i++)I.push(i+nv);
        nv+=p.count;}
      const out=new THREE.BufferGeometry();out.setAttribute('position',new THREE.Float32BufferAttribute(P,3));
      out.setAttribute('normal',new THREE.Float32BufferAttribute(Nn,3));if(hasC)out.setAttribute('color',new THREE.Float32BufferAttribute(Cc,3));
      out.setIndex(I);return out;}

    /* ---------- 色调映射:Neutral(白雪不偏黄、不发灰),曝光 1 ---------- */
    if(THREE.NeutralToneMapping!==undefined)renderer.toneMapping=THREE.NeutralToneMapping;
    renderer.toneMappingExposure=1;

    /* ---------- 天空:天顶 #5FA8EA,地平线 #DCEEFB,太阳那边一点暖 ---------- */
    const ZEN=0x5FA8EA,MID=0x9CCBF0,HOR=0xDCEEFB,WARM=0xFFF2DC,LAV=0xDCE6F6;
    const sunD=W.sunBall.position.clone().normalize();
    const skyU={top:{value:col(ZEN)},mid:{value:col(MID)},hor:{value:col(HOR)},warm:{value:col(WARM)},lav:{value:col(LAV)},
      sunD:{value:sunD},t:{value:0},glow:{value:1}};
    const NOISE=`float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y);}
      float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}`;
    const sky=new THREE.Mesh(new THREE.SphereGeometry(260,48,24),new THREE.ShaderMaterial({
      side:THREE.BackSide,depthWrite:false,fog:false,uniforms:skyU,
      vertexShader:`varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w;}`,
      fragmentShader:`uniform vec3 top,mid,hor,warm,lav,sunD;uniform float t,glow;varying vec3 vD;${NOISE}
        void main(){vec3 d=normalize(vD);float y=max(d.y,0.);
          vec3 c=mix(hor,mid,smoothstep(.0,.07,y));c=mix(c,top,smoothstep(.05,.3,y));
          float s=max(dot(d,sunD),0.),hz=1.-smoothstep(0.,.3,y);
          c=mix(c,warm,clamp((pow(s,8.)*.4+pow(s,2.2)*.08)*hz*glow,0.,1.));
          c=mix(c,lav,pow(1.-s,2.)*.12*(1.-smoothstep(0.,.4,y)));
          vec2 uv=d.xz/(d.y+.12);float w=fbm(uv*.8+vec2(t*.003,0.));
          w=smoothstep(.56,.86,w)*smoothstep(.05,.18,y)*(1.-smoothstep(.45,.85,y));
          c=mix(c,vec3(1.,1.,1.),w*.35);
          c+=vec3(1.,.95,.82)*pow(s,260.)*.3*glow+vec3(1.,.97,.88)*pow(s,9000.)*.9;
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }`}));
    sky.position.copy(C);sky.renderOrder=-10;sky.frustumCulled=false;sky.userData.k='sky';scene.add(sky);
    scene.background=null;
    scene.fog=new THREE.Fog(HOR,40,175);
    W.sunBall.visible=false;
    const glowTex=canvasTex(128,128,(x,w)=>{const g=x.createRadialGradient(64,64,0,64,64,64);
      g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.25,'rgba(255,255,255,.45)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,w,w);});
    const halo=(color,size,opacity,fog)=>{const s=new THREE.Sprite(keep(new THREE.SpriteMaterial({map:glowTex,color,transparent:true,opacity,
      blending:THREE.AdditiveBlending,depthWrite:false,fog:!!fog})));s.scale.set(size,size,1);return s;};
    const sunHalos=[halo(0xFFE6B8,22,.22),halo(0xFFF1CC,6,.6)];
    sunHalos.forEach(h=>{h.position.copy(W.sunBall.position);h.renderOrder=-5;scene.add(h);});

    /* ---------- 光:左上暖白主光(和白模同方位 -130°,高 48°),右边冷蓝补光,天光淡蓝 ---------- */
    const az=-130*RAD,el=48*RAD;
    const sunDirL=new THREE.Vector3(Math.sin(az)*Math.cos(el),Math.sin(el),-Math.cos(az)*Math.cos(el));
    W.sun.position.copy(C).addScaledVector(sunDirL,40);W.sun.target.position.copy(C);W.sun.color.set(0xFFF3E0);W.sun.intensity=4.9;   // r2:主光降一成,亮面停在 #F7F8FA
    Object.assign(W.sun.shadow.camera,{left:-26,right:26,top:26,bottom:-26,near:1,far:120});W.sun.shadow.camera.updateProjectionMatrix();
    W.sun.shadow.normalBias=.04;
    W.hemi.color.set(0xEAF2FF);W.hemi.groundColor.set(SHADE);W.hemi.intensity=HEMI;
    const fill=new THREE.DirectionalLight(0xA9C4F0,FILL);fill.position.set(C.x+30,C.y+18,C.z+4);fill.target.position.copy(C);scene.add(fill,fill.target);
    const envScene=new THREE.Scene();envScene.add(new THREE.Mesh(sky.geometry,sky.material));
    {const sb=new THREE.Mesh(new THREE.SphereGeometry(16,16,12),new THREE.MeshBasicMaterial({color:0xFFF3E0}));sb.position.copy(sunD).multiplyScalar(200);envScene.add(sb);
      const zb=new THREE.Mesh(new THREE.SphereGeometry(70,16,12),new THREE.MeshBasicMaterial({color:0x9CC8F0}));zb.position.set(0,210,0);envScene.add(zb);
      const gb=new THREE.Mesh(new THREE.CylinderGeometry(240,240,4,32),new THREE.MeshBasicMaterial({color:0xE8F0FA}));gb.position.set(0,-30,0);envScene.add(gb);}
    const pm=new THREE.PMREMGenerator(renderer),env=pm.fromScene(envScene,.02).texture;pm.dispose();
    scene.environment=env;if('environmentIntensity' in scene)scene.environmentIntensity=.35;

    /* 轮廓光写进自发光(照 w03) */
    const rimU={uSun:{value:sunDirL.clone()},uRimK:{value:1},uRimB:{value:.6}};
    function rimify(m,color,strength,pw){
      const rc={value:col(color)},rs={value:strength},rp={value:pw||2.5};
      const prev=m.onBeforeCompile;
      m.onBeforeCompile=(sh,r)=>{if(prev)prev(sh,r);
        sh.uniforms.uSun=rimU.uSun;sh.uniforms.uRimK=rimU.uRimK;sh.uniforms.uRimB=rimU.uRimB;sh.uniforms.uRimC=rc;sh.uniforms.uRimS=rs;sh.uniforms.uRimP=rp;
        sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uSun,uRimC;uniform float uRimK,uRimB,uRimS,uRimP;')
          .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
          {vec3 Vv=normalize(vViewPosition);vec3 Sv=normalize((viewMatrix*vec4(uSun,0.)).xyz);
           float fr=pow(1.-clamp(dot(normal,Vv),0.,1.),uRimP);float back=clamp(dot(-Vv,Sv),0.,1.);
           float side=clamp(dot(normal,Sv)*.6+.4,0.,1.);
           totalEmissiveRadiance+=uRimC*uRimS*uRimK*fr*side*(uRimB+(1.-uRimB)*back*back);}`);};
      m.customProgramCacheKey=()=>'w02rim'+(prev?'+'+m.uuid:'');
      m.needsUpdate=true;return m;
    }

    /* ---------- 雪和白:受光 #FBFDFF,阴面 #C9DDF5 ---------- */
    const snowify=(m,e,rs)=>{m.color.set(SNOW);m.roughness=1;m.metalness=0;m.emissive=col(SHADE);m.emissiveIntensity=e;rimify(m,0xFFEFD8,rs,2.4);return m;};
    [MAT.snow,MAT.bank,MAT.cornice,MAT.snowball].forEach(m=>snowify(m,EMS,.3));
    MAT.white.color.set(0xFAF9F6);MAT.white.roughness=.5;MAT.white.emissive=col(0x6E7488);MAT.white.emissiveIntensity=.12;rimify(MAT.white,0xFFF4E4,.22);
    MAT.porcelain.color.set(0xFBFAF7);MAT.porcelain.roughness=.3;MAT.porcelain.emissive=col(0x6E7488);MAT.porcelain.emissiveIntensity=.1;rimify(MAT.porcelain,0xFFF4E4,.25);
    MAT.stone.color.set(0xEEF1F5);MAT.stone.roughness=.7;MAT.stone.emissive=col(0x4A5068);MAT.stone.emissiveIntensity=.12;rimify(MAT.stone,0xFFF4E4,.18);

    /* ---------- 金:只给星门(灯、门、窗是发光材质);雪屋、灯塔、塔楼、桥柱上的金件换白瓷 ---------- */
    const goldSet=m=>{m.color.set(0xE6BE72);m.metalness=.85;m.roughness=.26;m.emissive=col(0x6A4818);m.emissiveIntensity=.45;m.envMapIntensity=1.3;m.needsUpdate=true;return m;};
    goldSet(MAT.gold);rimify(MAT.gold,0xFFE2B0,.5);
    const chinaM=keep(new THREE.MeshStandardMaterial({color:0xF7F5F0,roughness:.28,metalness:0,emissive:0x6E7488,emissiveIntensity:.1}));rimify(chinaM,0xFFF4E4,.25);
    /* r2:灯塔穹顶 #E0B860(暖金,不发光);其余金件仍换白瓷 */
    const domeM=keep(new THREE.MeshStandardMaterial({color:0xE0B860,roughness:.38,metalness:.3,emissive:0x5A3C14,emissiveIntensity:.35,envMapIntensity:1.2}));rimify(domeM,0xFFE2B0,.4);
    scene.traverse(o=>{if(!o.isMesh||(o.userData.k!=='gold'&&o.userData.k!=='lhRoof'))return;
      if(o.userData.k==='lhRoof'){o.material=domeM;return;}
      let p=o.parent,gate=false;while(p&&p!==scene){if(p.userData.k==='gate'){gate=true;break;}p=p.parent;}
      if(!gate)o.material=chinaM;});

    /* ---------- 云海:原来的灰地面换成会起伏的云 ---------- */
    const seaU={uSunD:{value:sunD}};
    MAT.sea.color.set(0xF6F9FD);MAT.sea.roughness=1;MAT.sea.emissive=col(SHADE);MAT.sea.emissiveIntensity=.12;
    MAT.sea.onBeforeCompile=sh=>{sh.uniforms.uSunD=seaU.uSunD;
      sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWp;')
        .replace('#include <begin_vertex>','#include <begin_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;');
      sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 vWp;uniform vec3 uSunD;${NOISE}
          float cl(vec2 p){return fbm(p*.14)+.3*fbm(p*.45+3.1);}`)
        .replace('#include <color_fragment>',`#include <color_fragment>
          float h0=cl(vWp.xz);vec2 gG=vec2(cl(vWp.xz+vec2(.35,0.))-h0,cl(vWp.xz+vec2(0.,.35))-h0)/.35;
          diffuseColor.rgb*=mix(vec3(.82,.88,.97),vec3(1.),smoothstep(.3,.7,h0));`)
        .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
          normal=normalize((viewMatrix*vec4(normalize(vec3(-gG.x*2.,1.,-gG.y*2.)),0.)).xyz);`)
        .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
          totalEmissiveRadiance+=vec3(1.,.93,.8)*pow(max(dot(normalize(vWp-cameraPosition),uSunD),0.),6.)*.2;`);};
    MAT.sea.customProgramCacheKey=()=>'w02sea';MAT.sea.needsUpdate=true;
    byK('sea').forEach(o=>{o.receiveShadow=true;});

    /* ---------- 1 雪崖:圆角顶边 0.8–1.0 m、下面一道外撇的崖脚、上下各一道软雪棱;瀑布缝 #A9C8EE ----------
       每座崖按 layout 矩形重新放样(竖棱圆角 1 m),只换几何,不动 userData;崖顶平面不变(台池、星门广场照旧)。 */
    const cliffM=keep(new THREE.MeshStandardMaterial({color:SNOW,vertexColors:true,roughness:1,emissive:col(SHADE),emissiveIntensity:EMS+.03}));
    rimify(cliffM,0xFFEFD8,.3,2.4);
    const lin=h=>{const c=col(h);return [c.r,c.g,c.b];};
    const SL=lin(SNOW),GT=lin(0xA9C8EE).map((v,i)=>v/SL[i]);
    const CL={};
    for(const o of W.cliffs){
      const c=CLIFFS.find(k=>k.id===o.userData.id);if(!c)continue;
      const x0=c.x-c.w/2,x1=c.x+c.w/2,z0=c.z-c.d/2,z1=c.z+c.d/2,top=c.top,rc=Math.min(1,c.w/2-.1,c.d/2-.1),ST=.18;
      const pts=[],corners=[[x1-rc,z1-rc,0],[x0+rc,z1-rc,90],[x0+rc,z0+rc,180],[x1-rc,z0+rc,270]];
      for(let k=0;k<4;k++){const [ccx,ccz,a0]=corners[k],na=Math.max(6,Math.round(rc*Math.PI/2/ST));
        for(let j=0;j<na;j++){const a=(a0+90*j/na)*RAD;pts.push({x:ccx+Math.cos(a)*rc,z:ccz+Math.sin(a)*rc,nx:Math.cos(a),nz:Math.sin(a)});}
        const [ncx,ncz]=corners[(k+1)%4],a1=(a0+90)*RAD,ca=Math.round(Math.cos(a1)),sa=Math.round(Math.sin(a1));
        const sx=ccx+ca*rc,sz=ccz+sa*rc,ex=ncx+ca*rc,ez=ncz+sa*rc,len=Math.hypot(ex-sx,ez-sz),ns=Math.max(1,Math.round(len/ST));
        for(let j=0;j<ns;j++){const t=j/ns;pts.push({x:sx+(ex-sx)*t,z:sz+(ez-sz)*t,nx:ca,nz:sa});}}
      const n=pts.length;let s=0;pts.forEach((p,i)=>{if(i)s+=Math.hypot(p.x-pts[i-1].x,p.z-pts[i-1].z);p.s=s;});
      const f=FALLS.find(q=>q.from===c.id),RWEST=c.id==='K3'?.6:.9;
      pts.forEach(p=>{
        /* 往里走多远碰到可走面(高台)、台池或障碍:圆角不许吃进去 */
        let fin=1.3;
        for(let t=.04;t<=1.3;t+=.04){const qx=p.x-p.nx*t,qz=p.z-p.nz*t,fl=G.floorAt(qx,qz);
          if((fl!==null&&fl>=top-.6)||RPOOLS.some(q=>q.on===c.id&&inRect(q,qx,qz,.04))||OBS.some(b=>Math.hypot(qx-b.x,qz-b.z)<b.r+.05)){fin=t;break;}}
        p.fin=fin;
        const w=[Math.max(0,p.nz)**2,Math.max(0,-p.nx)**2,Math.max(0,p.nx)**2,Math.max(0,-p.nz)**2];
        let R=(.9*w[0]+RWEST*w[1]+.5*w[2]+.4*w[3])/(w[0]+w[1]+w[2]+w[3]);
        p.gap=f&&p.nz>.3?1-sstep(.1,.45,Math.abs(p.x-f.x)-f.w/2):0;
        R+=(.45-R)*p.gap;                                   // 瀑布口照白模的 0.45 m 倒角,水帘正好贴着翻下去
        p.R0=Math.max(.08,Math.min(R,fin-.05));
        p.fy=W.surfW(p.x+p.nx*.4,p.z+p.nz*.4);
        let nw=0;for(const t of [.15,.35,.55]){if(G.floorAt(p.x+p.nx*t,p.z+p.nz*t)!==null)nw=1;}p.nw=nw;
      });
      /* 圆角先取邻域最小再平滑(不超过任何一处的上限);崖脚高度、瀑布口、贴路平滑 */
      const ring=(arr,i)=>arr[(i+n)%n];
      {const r0=pts.map(p=>p.R0),rm=r0.map((_,i)=>{let m=Infinity;for(let j=-3;j<=3;j++)m=Math.min(m,ring(r0,i+j));return m;});
        pts.forEach((p,i)=>{let a=0;for(let j=-3;j<=3;j++)a+=ring(rm,i+j);p.R=a/7;});}
      for(const [key,win] of [['fy',4],['gap',2],['nw',3]]){const v=pts.map(p=>p[key]);
        pts.forEach((p,i)=>{let a=0;for(let j=-win;j<=win;j++)a+=ring(v,i+j);p[key]=a/(2*win+1);});}
      const NW=Math.max(16,Math.ceil((top+.4)/.13)),NR=8,rows=NW+NR+1;
      const pos=[],cl=[],idx=[];
      const wob=(s,y)=>.035*Math.sin(s*2.1+y*1.3)+.025*Math.sin(s*5.3-y*2.7+1.7);
      pts.forEach(p=>{
        const R=p.R,yt=top-R,quiet=Math.max(p.gap,p.nw),span=Math.max(.3,yt-p.fy);
        const yLo=p.fy+Math.min(.55,span*.3),yHi=yt-Math.min(.3,span*.25);
        const off=y=>(.22*(1-sstep(p.fy,p.fy+.7,y))+.13*Math.exp(-(((y-yLo)/.17)**2))+.12*Math.exp(-(((y-yHi)/.2)**2)))*(1-quiet)
          +wob(p.s,y)*(1-p.gap)-.1*p.gap;
        const tint=y=>{const ao=.94+.06*sstep(p.fy,p.fy+.45,y),g=p.gap*(1-sstep(yt-.1,top,y)*.6);return GT.map(v=>(1+(v-1)*g)*ao);};
        for(let j=0;j<=NW;j++){const y=-.4+(yt+.4)*j/NW,u=off(y);pos.push(p.x+p.nx*u,y,p.z+p.nz*u);cl.push(...tint(y));}
        const ot=off(yt);
        for(let j=1;j<=NR;j++){const ph=Math.PI/2*j/NR,u=-R+(R+ot)*Math.cos(ph),y=yt+R*Math.sin(ph);
          pos.push(p.x+p.nx*u,y,p.z+p.nz*u);cl.push(...tint(y));}
      });
      for(let i=0;i<n;i++){const i2=(i+1)%n;for(let r=0;r<rows-1;r++){const a=i*rows+r,b=i2*rows+r,cc=a+1,d=b+1;idx.push(a,cc,b,b,cc,d);}}
      const side=new THREE.BufferGeometry();side.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
      side.setAttribute('color',new THREE.Float32BufferAttribute(cl,3));side.setIndex(idx);side.computeVertexNormals();
      /* 崖顶:圆角内圈多边形 */
      const inner=pts.map(p=>new THREE.Vector2(p.x-p.nx*p.R,p.z-p.nz*p.R));
      const tris=THREE.ShapeUtils.triangulateShape(inner,[]),cp=[],cn=[],ci=[];
      inner.forEach(v=>{cp.push(v.x,top,v.y);cn.push(0,1,0);});
      tris.forEach(([a,b,d])=>{const A=inner[a],B=inner[b],D=inner[d],cy=(B.y-A.y)*(D.x-A.x)-(B.x-A.x)*(D.y-A.y);
        if(cy>0)ci.push(a,b,d);else ci.push(a,d,b);});
      const cap=new THREE.BufferGeometry();cap.setAttribute('position',new THREE.Float32BufferAttribute(cp,3));
      cap.setAttribute('normal',new THREE.Float32BufferAttribute(cn,3));cap.setIndex(ci);
      o.geometry.dispose();o.geometry=mergeGeos([side,cap]);side.dispose();cap.dispose();
      o.material=cliffM;o.position.set(0,0,0);o.rotation.set(0,0,0);o.castShadow=o.receiveShadow=true;
      CL[c.id]={pts,top,x0,x1,z0,z1,rc,c};
    }

    /* ---------- 2 雪檐(r2):沿每层朝镜头的崖顶连续,瀑布口断开;伸出收到 0.6–0.7 m、厚度减三成(外沿约 0.3 m),
       外沿往下卷成一道垂弧、每块中段再往下垂一点(不是平伞);每层拆 5–7 块(组 k=cornicePiece,高光一块块掉);
       冰挂 6/7/6 根,粗一倍、长 0.3–0.9 m,集中挂在三道瀑布口两侧 ---------- */
    const corniceMat=keep(new THREE.MeshStandardMaterial({color:SNOW,roughness:1,emissive:col(SHADE),emissiveIntensity:EMS+.03}));rimify(corniceMat,0xFFEFD8,.38,2.4);
    const icicleMat=keep(new THREE.MeshPhysicalMaterial({color:0xD6EEFA,roughness:.1,clearcoat:.7,clearcoatRoughness:.1,emissive:0x8CC6EA,emissiveIntensity:.28,transparent:true,opacity:.93}));
    const cornices=[],icGeo=new THREE.ConeGeometry(1,1,8,1).rotateX(Math.PI),ICN=[6,7,6];
    W.cornices.forEach((g,li)=>{
      const D=CL[g.userData.from],m=LM[g.userData.id];if(!D)return;
      for(const ch of [...g.children]){g.remove(ch);ch.traverse(q=>{if(q.isMesh&&q.geometry)q.geometry.dispose();});}
      const {pts,top,z1,rc}=D,n=pts.length,gw=m&&m.gap_w||1.6,gl=m&&m.gap_x!=null?m.gap_x-gw/2:null,gr=gl!=null?gl+gw:null,WRAP=.9;
      const elig=pts.map(p=>{
        if(p.nz<-.05)return 0;const front=p.nz>.3;
        if(!front&&p.z<z1-rc-WRAP)return 0;
        if(front&&gl!=null&&p.x>gl&&p.x<gr)return 0;
        let lim=.7;for(let t=.2;t<=1.2;t+=.1){const fl=G.floorAt(p.x+p.nx*t,p.z+p.nz*t);if(fl!==null&&fl>top-1.6){lim=t-.4;break;}}
        for(let t=.05;t<=.8;t+=.1){const fl=G.floorAt(p.x-p.nx*t,p.z-p.nz*t);if(fl!==null&&fl>=top-.2)return 0;}
        if(lim<.3)return 0;p.ov=lim;return 1;});
      let st=elig.findIndex(e=>!e);if(st<0)st=0;
      const runs=[];let cur=null;
      for(let q=0;q<=n;q++){const i=(st+q)%n;if(q<n&&elig[i])(cur=cur||[]).push(i);else if(cur){runs.push(cur);cur=null;}}
      const pieces=[],recs=[];
      runs.forEach(run=>{
        /* 沿这一段按 6 cm 重采样(位置、法线、圆角、伸出、往里可占的深度) */
        const ss=[0];for(let k=1;k<run.length;k++){const a=pts[run[k-1]],b=pts[run[k]];ss.push(ss[k-1]+Math.hypot(b.x-a.x,b.z-a.z));}
        const Lr=ss[ss.length-1];if(Lr<.45)return;
        const at=s=>{let k=1;while(k<run.length-1&&ss[k]<s)k++;const a=pts[run[k-1]],b=pts[run[k]],t=Math.max(0,Math.min(1,(s-ss[k-1])/((ss[k]-ss[k-1])||1)));
          const nx=a.nx+(b.nx-a.nx)*t,nz=a.nz+(b.nz-a.nz)*t,l=Math.hypot(nx,nz);
          return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,nx:nx/l,nz:nz/l,R:a.R+(b.R-a.R)*t,fin:Math.min(a.fin,b.fin),ov:a.ov+(b.ov-a.ov)*t,s:a.s+t*(b.s-a.s)};};
        const np=Math.max(1,Math.round(Lr/1.12)),pl=Lr/np;
        for(let k=0;k<np;k++){
          const b0=k*pl+.035,b1=(k+1)*pl-.035,len=b1-b0,ns=Math.max(6,Math.round(len/.06)),rings=[];
          for(let q=0;q<=ns;q++){const sv=b0+len*q/ns,p=at(sv),d=Math.min(sv-b0,b1-sv),tp=Math.sqrt(Math.min(1,d/.26));
            const ph=p.s*3.1+li*1.7,ov=Math.min(p.ov,.66)*(.93+.07*Math.sin(ph)),R=p.R,inn=-Math.min(.9,Math.max(.25,p.fin-.08));
            const dr=.07*Math.sin(Math.PI*(sv-b0)/len);                // 每块中段往下垂
            const vs=u=>(u<=-R?0:-R+Math.sqrt(Math.max(0,R*R-(u+R)**2)))-.06;
            const vc=-Math.min(R,.45)-.02,uc=(vc<=-R?0:-R+Math.sqrt(Math.max(0,R*R-(R+vc)**2)))-.04;
            const bump=.025*Math.sin(p.s*4.3+li)+.018*Math.sin(p.s*9.1+2*li),nb=.02*Math.sin(p.s*6.7+li*3);
            /* 截面:下缘从崖里往外越走越低,最低点在外沿里侧;外沿圆卷下来;顶面从崖顶往外沿一路弯下去 */
            const prof=[[inn+.04,-.1],[inn*.62,vs(inn*.62)],[inn*.3,vs(inn*.3)],[uc,vc],
              [ov*.4,-.19+nb-dr*.4],[ov-.2,-.26+nb-dr*.8],[ov-.08,-.33-dr],
              [ov+.01,-.28-dr],[ov+.04,-.17-dr*.7],[ov+.01,-.05-dr*.35],
              [ov-.13,.06+bump*.4],[ov*.48,.14+bump],[ov*.1,.18+bump],[-.12,.18+bump*.6],[inn*.5,.13],[inn*.8,.07],[inn,-.02]];
            /* 两头收进崖里(锚点在崖体内),块与块之间露出一道缝 */
            rings.push({p,sv,ov,dr,pr:prof.map(([u,v])=>[-.3+(u+.3)*tp,-.32+(v+.32)*tp]),tp});}
          const mid=rings[Math.floor(ns/2)].p,cx=mid.x+mid.nx*.35,cz=mid.z+mid.nz*.35;
          const pg=new THREE.Group();pg.position.set(cx-g.position.x,top-g.position.y,cz-g.position.z);g.add(pg);
          const ox=cx,oy=top,oz=cz,M=rings[0].pr.length,P=[],I=[];
          rings.forEach(({p,pr})=>pr.forEach(([u,v])=>P.push(p.x+p.nx*u-ox,top+v-oy,p.z+p.nz*u-oz)));
          for(let r=0;r<ns;r++)for(let j=0;j<M;j++){const a=r*M+j,b=r*M+(j+1)%M,cc=a+M,d=b+M;I.push(a,b,cc,b,d,cc);}
          const bg=new THREE.BufferGeometry();bg.setAttribute('position',new THREE.Float32BufferAttribute(P,3));bg.setIndex(I);bg.computeVertexNormals();
          const body=new THREE.Mesh(bg,corniceMat);body.castShadow=body.receiveShadow=true;body.userData.k='corniceBody';pg.add(body);
          rings.forEach(r=>{if(r.p.nz>.3&&r.sv>b0+.14&&r.sv<b1-.14)recs.push({pg,p:r.p,ov:r.ov,dr:r.dr,ox,oz});});
          pg.userData={k:'cornicePiece',base:pg.position.clone(),len,mesh:body,icicles:null,layer:li,cliff:g.userData.from,
            normal:new THREE.Vector3(mid.nx,0,mid.nz),world:new THREE.Vector3(cx,top,cz)};
          pieces.push(pg);cornices.push(pg);
        }});
      /* 冰挂:瀑布口左右两侧各 3–4 根,离口 0.15–0.9 m,挂在外沿最低点下面 */
      if(gl!=null){const want=ICN[li]||6,per=new Map();
        for(let k=0;k<want;k++){const j=Math.floor(k/2),tx=k%2?gr+.15+j*.27+rnd()*.1:gl-.15-j*.27-rnd()*.1;
          let best=null,bd=.22;recs.forEach(r=>{const d=Math.abs(r.p.x-tx);if(d<bd){bd=d;best=r;}});if(!best)continue;
          const {p,ov,dr,ox,oz,pg}=best,h=.3+Math.pow(rnd(),1.1)*.6,r=.07+rnd()*.05,u=ov-.09;
          const geo=icGeo.clone();geo.scale(r,h,r);geo.translate(p.x+p.nx*u-ox,-.33-dr+.05-h/2,p.z+p.nz*u-oz);
          if(!per.has(pg))per.set(pg,[]);per.get(pg).push(geo);}
        per.forEach((ig,pg)=>{const ice=new THREE.Mesh(mergeGeos(ig),icicleMat);ig.forEach(q=>q.dispose());ice.castShadow=false;ice.receiveShadow=true;
          ice.userData.k='icicle';pg.add(ice);pg.userData.icicles=ice;pg.userData.icicleCount=ig.length;});}
      g.userData.pieces=pieces;
    });

    /* ---------- 4 云团:岛沿/雪原接缝、崖脚雪包、近处云海、远处一圈、三层积云 ---------- */
    const cloudM=keep(new THREE.MeshStandardMaterial({color:0xFFFFFF,roughness:1,emissive:col(SHADE),emissiveIntensity:EMS+.05}));rimify(cloudM,0xFFEFD8,.38,2.4);
    const isHill=i=>!i.walk&&/^H/.test(i.id);
    function blocked(x,y,z,r,ry){
      const smp=[[0,0]];for(const f of [.5,.85])for(let k=0;k<8;k++){const a=k/8*6.283;smp.push([Math.cos(a)*r*f,Math.sin(a)*r*f]);}
      for(const [dx,dz] of smp){const fl=G.floorAt(x+dx,z+dz);if(fl===null)continue;
        const d=Math.hypot(dx,dz)/r,tp=y+ry*r*Math.sqrt(Math.max(0,1-d*d));if(tp>fl-.03)return true;}
      return false;}
    const keepOut=[];
    const KO={L1:1.6,L2:1.0,L3:1.0,L4:1.05,L5:1.35,L6:1.35,L7:1.05};
    for(const id in KO)if(LM[id]&&LM[id].x!=null)keepOut.push([LM[id].x,LM[id].z,KO[id]]);
    if(LM.L8){const b=LM.L8;for(let s=0;s<=1;s+=.1)keepOut.push([b.ax+(b.bx-b.ax)*s,b.az+(b.bz-b.az)*s,.9]);}
    L.lamps.forEach(d=>keepOut.push([d.x,d.z,.35]));
    L.trees.forEach(t=>keepOut.push([t.x,t.z,.3]));
    const fallBox=byK('fall').map(o=>{o.geometry.computeBoundingBox();return o.geometry.boundingBox.clone().expandByScalar(.4);});
    const inFall=(x,z,r)=>fallBox.some(b=>x>b.min.x-r*.6&&x<b.max.x+r*.6&&z>b.min.z-r*.6&&z<b.max.z+r*.6);
    const inPool=(x,z,r)=>RPOOLS.some(q=>inRect(q,x,z,r*.6))||CPOOLS.some(q=>Math.hypot(x-q.x,z-q.z)<q.r+.3+r*.6);
    const clear=(x,z,r)=>!keepOut.some(([kx,kz,kr])=>Math.hypot(x-kx,z-kz)<kr+r*.6)&&!inFall(x,z,r)&&!inPool(x,z,r)
      &&lakeSD(x,z)>r*.55&&streamD(x,z)>r*.55;
    const near=[],low=[],far=[],cum=[],cumF=[];
    const push=(list,x,y,z,r,ry,sh)=>list.push([x,y,z,r,ry,Math.max(0,Math.min(1,sh+(rnd()-.5)*.05))]);
    function put(list,x,y,z,r,sh,ry){ry=ry||(.78+rnd()*.14);
      if(W.hillAt(x,z)>y+r*ry)return false;
      if(blocked(x,y,z,r,ry)||!clear(x,z,r))return false;
      push(list,x,y,z,r,ry,sh);return true;}
    const inCliff=(x,z,m)=>CLIFFS.some(c=>inRect(c,x,z,m));
    /* 4a 可走雪地(圆柱岛)沿口一圈软雪包,把硬边揉圆 */
    for(const i of L.islands){if(isHill(i))continue;
      const n=Math.round(2*Math.PI*i.r/.62),a0=rnd()*6.283;
      for(let q=0;q<n;q++){const a=a0+q/n*6.283+(rnd()-.5)*.25,r=.42+rnd()*.3,R=i.r+.05-r*.25,x=i.x+Math.cos(a)*R,z=i.z+Math.sin(a)*R;
        if(onPath(x,z).d<BW+r*.5||inCliff(x,z,.3))continue;
        put(near,x,i.top-r*.62,z,r,1,.72);
        if(rnd()<.6){const r2=r*(1.1+rnd()*.3),R2=i.r+r2*.35;put(low,i.x+Math.cos(a+.08)*R2,i.top-r2*1.2,i.z+Math.sin(a+.08)*R2,r2,.95,.75);}}
    }
    /* 4b 雪原和云海的接缝:高度场贴着 0 的那一圈 */
    for(let x=-16;x<=22;x+=.85)for(let z=-34;z<=8;z+=.85){
      const px=x+(rnd()-.5)*.6,pz=z+(rnd()-.5)*.6,h=W.hillAt(px,pz);if(h<-.25||h>.15)continue;
      if(L.islands.some(i=>!isHill(i)&&Math.hypot(px-i.x,pz-i.z)<i.r-.2)||inCliff(px,pz,.3)||onPath(px,pz).d<BW+.4)continue;
      const r=.5+rnd()*.55;put(low,px,Math.max(0,h)-r*.32,pz,r,.97,.7);}
    /* 4c 崖脚雪包:每座崖正面、西面、东面脚下 5–6 团半埋;顶层(K3)右墙另放 5–6 团 */
    for(const c of CLIFFS){const D=CL[c.id];if(!D)continue;
      const f=FALLS.find(q=>q.from===c.id),cand=[];
      D.pts.forEach((p,i)=>{if(i%5)return;if(p.nz<-.3)return;
        const pri=p.nz>.5?0:p.nx<0?1:2;cand.push({p,pri,right:c.id==='K3'&&(p.nx>.5||(p.nz>.5&&p.x>13.3))});});
      cand.sort((a,b)=>a.pri-b.pri||rnd()-.5);
      let nA=0,nB=0;
      for(const {p,right} of cand){if(right?nB>=6:nA>=6)continue;
        if(f&&p.nz>.3&&Math.abs(p.x-f.x)<f.w/2+.75)continue;
        const r=(right?.6:.45)+rnd()*.3,x=p.x+p.nx*r*.45,z=p.z+p.nz*r*.45,y=p.fy-r*.28;
        if(onPath(x,z).d<BW+r*.4)continue;
        if(put(near,x,y,z,r,.98,.7)){if(right)nB++;else nA++;
          if(rnd()<.7)put(near,x+p.nz*r*.9*(rnd()<.5?1:-1),p.fy-r*.4,z-p.nx*r*.9,r*.7,.95,.72);}}
    }
    /* 4d 左塔楼脚下崖边一团雪(塔楼本身转一个角度,旋梯不再伸出崖外) */
    if(LM.L2){const m=LM.L2;put(near,m.x-.62,m.y-.18,m.z+.15,.42,1,.7);put(near,m.x-.55,m.y-.22,m.z-.55,.36,.97,.7);}
    /* 4g 栈道东面长墙(r2):原来是一节一节的直墙,每个折点一道竖缝。外面贴一层连续雪壳(法线顺着走,折点缝看不出),
       竖缝只在隔一个折点处留一道浅凹、上下截一段且高度错开;中段两道软雪台(外鼓 0.3–0.4 m、分段错落);墙脚 8–10 个雪包 */
    let wallMesh=null;const wallInfo={grooves:0,mounds:0,cols:0,rows:0};
    {const S=[0];for(let i=1;i<N.length;i++)S.push(S[i-1]+Math.hypot(N[i][0]-N[i-1][0],N[i][1]-N[i-1][1]));
      const SFN=L.path.stairs_from_node!=null?L.path.stairs_from_node:N.length,I1=Math.min(22,SFN-1);
      const at=s=>{let i=0;while(i<N.length-2&&S[i+1]<s)i++;const A=N[i],B=N[i+1],t=Math.max(0,Math.min(1,(s-S[i])/(S[i+1]-S[i])));
        return {x:A[0]+(B[0]-A[0])*t,z:A[1]+(B[1]-A[1])*t,y:A[2]+(B[2]-A[2])*t};};
      const segD=(x,z,ax,az,bx,bz)=>{const dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));return Math.hypot(x-ax-t*dx,z-az-t*dz);};
      const BR=LM.L8,U0=BW+.03,DS=.15;
      const col0=s=>{const a=at(s-.65),b=at(s+.65),tl=Math.hypot(b.x-a.x,b.z-a.z)||1,tx=(b.x-a.x)/tl,tz=(b.z-a.z)/tl,nx=-tz,nz=tx,p=at(s);
        let ox=p.x+nx*U0,oz=p.z+nz*U0;for(let k=0;k<12;k++){const d=onPath(ox,oz).d;if(d>=U0-.002)break;ox+=nx*(U0-d+.004);oz+=nz*(U0-d+.004);}
        return {s,x:ox,z:oz,y:p.y,nx,nz};};
      /* 起点:离拱桥够远(桥头接在 S2 东边) */
      let sA=S[2]-.6;while(BR&&sA<S[4]){const c=col0(sA);if(segD(c.x,c.z,BR.ax,BR.az,BR.bx,BR.bz)>(BR.w||1.1)/2+.35)break;sA+=.05;}
      const sB=S[I1]-.15,NC=Math.max(2,Math.round((sB-sA)/DS)+1),cols=[];
      for(let c=0;c<NC;c++){const q=col0(sA+(sB-sA)*c/(NC-1)),fx=q.x+q.nx*.45,fz=q.z+q.nz*.45;
        q.g=lakeSD(fx,fz)<.3?(LAKE.water!=null?LAKE.water:.5):W.surfW(fx,fz);q.cl=inCliff(q.x+q.nx*1.4,q.z+q.nz*1.4,.1)?0:1;cols.push(q);}
      /* 地面高、雪台遮罩沿路抹平(±0.6 m) */
      const sm=(k,R)=>cols.map((_,c)=>{let a=0,n=0;for(let j=Math.max(0,c-R);j<=Math.min(NC-1,c+R);j++){a+=cols[j][k];n++;}return a/n;});
      const gS=sm('g',3),clS=sm('cl',4);
      /* 两道雪台:分段(约 2.6 m 一段)错开高度,外鼓 0.3–0.4 m */
      const P=2.6,NB=Math.ceil((sB-sA)/P)+2,LG=[0,1].map(k=>({f:[.34,.62][k],st:Array.from({length:NB},()=>(rnd()-.5)*.13),amp:Array.from({length:NB},()=>.3+rnd()*.1)}));
      const blk=(arr,s)=>{const q=(s-sA)/P+(arr===LG[1].st||arr===LG[1].amp?.45:0),j=Math.floor(q),f=q-j,a=arr[Math.max(0,Math.min(NB-1,j))],b=arr[Math.max(0,Math.min(NB-1,j+1))];return a+(b-a)*sstep(.62,1,f);};
      /* 竖缝:隔一个折点留一道,只截一段高度,上下错开 */
      const GR=[];for(let i=3;i<I1;i+=2){if(S[i]<sA+.5||S[i]>sB-.5)continue;const a=.04+rnd()*.32;GR.push({s:S[i],a,b:Math.min(.93,a+.3+rnd()*.35)});}
      wallInfo.grooves=GR.length;
      const GW=lin(0x9DB8E4).map((v,i)=>v/lin(0xB8CDEE)[i]);
      const NR=64,pos=[],clr=[],idx=[];
      cols.forEach((q,c)=>{const g=gS[c],yT=q.y-.44,yB=g-.25,H=Math.max(0,yT-g);
        const endT=sstep(0,.8,q.s-sA)*sstep(0,.8,sB-q.s),lm=clS[c]*sstep(1.0,1.6,H)*endT;
        for(let r=0;r<=NR;r++){
          if(r===0){pos.push(q.x+q.nx*(-.09),q.y-.27,q.z+q.nz*(-.09));clr.push(1,1,1);continue;}
          const y=yT-(yT-yB)*(r-1)/(NR-1),hg=y-g;
          let u=.18*(1-sstep(0,.6,hg));
          for(const Lk of LG){const hc=g+H*(Lk.f+blk(Lk.st,q.s)),dy=y-hc,sg=dy>0?.1:.22;u+=blk(Lk.amp,q.s)*lm*Math.exp(-dy*dy/(2*sg*sg));}
          let gw=0;for(const G2 of GR){const ds=q.s-G2.s;if(Math.abs(ds)>.3)continue;const fr=H>0?(y-g)/H:0;
            gw=Math.max(gw,Math.exp(-ds*ds/(2*.07*.07))*sstep(G2.a-.05,G2.a+.03,fr)*(1-sstep(G2.b-.03,G2.b+.05,fr)));}
          u-=.07*gw*(1-Math.min(1,u/.15));
          u+=(.025*Math.sin(q.s*2.1+y*1.3)+.015*Math.sin(q.s*5.3-y*2.7))*sstep(0,.3,yT-y);
          const uu=u*endT-.09*(1-endT);
          pos.push(q.x+q.nx*uu,y,q.z+q.nz*uu);clr.push(...GW.map(v=>1+(v-1)*gw*.9));}
      });
      const R1=NR+1;for(let c=0;c<NC-1;c++)for(let r=0;r<NR;r++){const a=c*R1+r,b=(c+1)*R1+r,d=a+1,e=b+1;idx.push(a,d,b,b,d,e);}
      const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
      geo.setAttribute('color',new THREE.Float32BufferAttribute(clr,3));geo.setIndex(idx);geo.computeVertexNormals();
      const wallM=keep(new THREE.MeshStandardMaterial({color:SNOW,vertexColors:true,roughness:1,metalness:0,emissive:col(SHADE),emissiveIntensity:EMS}));rimify(wallM,0xFFEFD8,.3,2.4);
      wallMesh=new THREE.Mesh(geo,wallM);wallMesh.castShadow=true;wallMesh.receiveShadow=true;wallMesh.userData.k='bankWall';scene.add(wallMesh);
      wallInfo.cols=NC;wallInfo.rows=R1;wallInfo.sA=+sA.toFixed(2);wallInfo.sB=+sB.toFixed(2);
      /* 墙脚雪包 8–10 个 */
      const want=9;for(let k=0;k<want*2&&wallInfo.mounds<10;k++){const f=(k%want+.5+(rnd()-.5)*.5)/want,c=Math.round(f*(NC-1)),q=cols[c],H=q.y-.44-gS[c];
        if(H<.5)continue;const r=.42+rnd()*.22,x=q.x+q.nx*(.2+r*.35),z=q.z+q.nz*(.2+r*.35);
        if(lakeSD(x,z)<r*.3)continue;if(put(near,x,gS[c]-r*.3,z,r,.98,.68))wallInfo.mounds++;}
    }
    /* r2:右前景大松 T11 挪到画左缘外(拱桥机位看不到);原位置的碰撞圈不动,用一堆雪包盖住 */
    const T11X=3.75,T11Z=2.1;
    {const t=L.trees.find(q=>q.id==='T11');if(t){const y=W.surfW(t.x,t.z);
      push(near,t.x,y-.2,t.z,.55,.78,.98);push(near,t.x+.42,y-.22,t.z+.18,.36,.72,.96);push(near,t.x-.3,y-.2,t.z+.3,.3,.72,.96);}}
    /* 4e 近处云海:场景外 14–40 m 一层贴水面的云团;远处 45–75 m 一圈大团 */
    const nearOK=(x,z,r)=>!L.islands.some(q=>!isHill(q)&&Math.hypot(x-q.x,z-q.z)<q.r+r*.4)&&W.hillAt(x,z)<-.3&&onPath(x,z).d>BW+r*.6
      &&!inCliff(x,z,r*.6+.3)&&lakeSD(x,z)>r*.8&&streamD(x,z)>r*.8;
    for(let k=0;k<130;k++){const a=rnd()*6.283,d=14+Math.sqrt(rnd())*28,x=C.x+Math.cos(a)*d,z=C.z+Math.sin(a)*d,r=(.9+Math.pow(rnd(),1.6)*2.2)*.6;   // r2:缩到 60%、数量减半
      if(!nearOK(x,z,r))continue;push(far,x,-r*.5+rnd()*.15,z,r,.55+rnd()*.2,.96);}
    for(let k=0;k<120;k++){const a=rnd()*6.283,d=45+Math.pow(rnd(),.8)*30,x=C.x+Math.cos(a)*d,z=C.z+Math.sin(a)*d,r=2+Math.pow(rnd(),1.4)*4.5;
      push(far,x,-r*.42,z,r,.5+rnd()*.2,.94);}
    /* 4f 积云(r2):球数减半、单球放大 1.5 倍;底排压在云海面上(海面把底切平),再融进一层雾带 #E6F1FC(不透明度 0.6) */
    const bandTex=canvasTex(256,64,(x,w,h)=>{const g=x.createLinearGradient(0,0,0,h);
      g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(.4,'rgba(255,255,255,1)');g.addColorStop(.75,'rgba(255,255,255,1)');g.addColorStop(1,'rgba(255,255,255,0)');
      x.fillStyle=g;x.fillRect(0,0,w,h);x.globalCompositeOperation='destination-in';
      const g2=x.createLinearGradient(0,0,w,0);g2.addColorStop(0,'rgba(0,0,0,0)');g2.addColorStop(.2,'rgba(0,0,0,1)');g2.addColorStop(.8,'rgba(0,0,0,1)');g2.addColorStop(1,'rgba(0,0,0,0)');
      x.fillStyle=g2;x.fillRect(0,0,w,h);});
    const fogM=keep(new THREE.SpriteMaterial({map:bandTex,color:0xE6F1FC,transparent:true,opacity:.6,depthWrite:false,fog:true}));
    const fogBands=[];
    function bank(cx,cz,len,ang,top,n){
      /* 一朵积云=底下一排压扁的宽团(一半埋进云海,底是平的)+一层贴着穹顶包络的大团;两头低、中间高,前后也有厚度 */
      const tx=Math.cos(ang),tz=Math.sin(ang),nx=-tz,nz=tx,H=top,dep=Math.max(H*.9,len*.22),list=Math.hypot(cx-C.x,cz-C.z)>60?cumF:cum;
      const nb=Math.max(2,Math.ceil(n/2));
      for(let j=0;j<nb;j++){const u=(j+.5)/nb*2-1,r=H*.36*1.5*(.9+rnd()*.25)*(1-.3*u*u);
        push(list,cx+tx*u*len/2+(rnd()-.5)*r*.3,H*.02,cz+tz*u*len/2+(rnd()-.5)*r*.3,r,.42,.84+rnd()*.04);}
      for(let k=0;k<Math.round(n*2.5);k++){const u=rnd()*2-1,v=rnd()*2-1,e=1-u*u;
        const r=H*(.13+.15*rnd())*(.65+.35*e)*1.5,hh=H*Math.pow(e,.55)*(1-.4*v*v),y=Math.max(hh-r*.85,r*.25);
        push(list,cx+tx*u*len/2+nx*v*dep*.4,y,cz+tz*u*len/2+nz*v*dep*.4,r,.78+.18*rnd(),.86+.14*Math.min(1,y/H+.15));}
      const dx=C.x-cx,dz=C.z-cz,dl=Math.hypot(dx,dz)||1,sp=new THREE.Sprite(fogM);
      sp.position.set(cx+dx/dl*dep*.55,H*.2,cz+dz/dl*dep*.55);sp.scale.set(len*1.3,H*.55,1);sp.renderOrder=2;sp.userData.k='cloudFog';scene.add(sp);fogBands.push(sp);}
    bank(-17,-28,20,.45,6.5,9);     // 雪村左后
    bank(-3,-36,14,.08,4.5,7);      // 山肩后面(星门左边,不挡星门)
    bank(24,-25,16,1.35,8.5,8);     // 崖右边
    bank(22,-8,9,1.45,3.5,5);       // 右前,湖东雪原后面
    bank(17,-43,10,0,3.2,5);        // 星门后面,压低
    for(let k=0;k<8;k++){const a=-Math.PI/2+(k/7-.5)*3.0+(rnd()-.5)*.2,d=85+rnd()*25;
      bank(C.x+Math.cos(a)*d,C.z+Math.sin(a)*d,30+rnd()*12,a+Math.PI/2,9+rnd()*5,8);}
    const camKeep=Object.values(L.cams||{}).map(c=>c[0]);
    const nearCam=([x,y,z,r])=>camKeep.some(([cx,cy,cz])=>Math.hypot(x-cx,y-cy,z-cz)<r+1.1);
    for(const list of [near,low,far,cum,cumF])for(let k=list.length-1;k>=0;k--)if(nearCam(list[k]))list.splice(k,1);
    {const hi=new THREE.SphereGeometry(1,22,15),lo=new THREE.SphereGeometry(1,14,10),m4=new THREE.Matrix4(),q4=new THREE.Quaternion(),cc=new THREE.Color(),UP=new THREE.Vector3(0,1,0);
      const HC=col(HOR),SC=col(SHADE);
      W.puffs=[];
      for(const [list,geo,cast,isFar] of [[near,hi,true,0],[low,hi,false,0],[far,lo,false,1],[cum,hi,false,1],[cumF,lo,false,1]]){if(!list.length)continue;
        const im=new THREE.InstancedMesh(geo,cloudM,list.length);im.castShadow=cast;im.receiveShadow=!isFar;
        list.forEach(([x,y,z,r,ry,sh],k)=>{q4.setFromAxisAngle(UP,rnd()*6.283);
          im.setMatrixAt(k,m4.compose(new THREE.Vector3(x,y,z),q4,new THREE.Vector3(r,r*ry,r)));
          const v=Math.max(0,Math.min(1,(sh-.84)/.16));cc.copy(SC).lerp(new THREE.Color(1,1,1),.55+.45*v);
          if(isFar){const fd=Math.min(1,Math.max(0,(Math.hypot(x-C.x,z-C.z)-20)/90))*.45;cc.lerp(HC,fd);}
          im.setColorAt(k,cc);});
        im.instanceMatrix.needsUpdate=true;if(im.instanceColor)im.instanceColor.needsUpdate=true;im.userData.k='puffs';im.frustumCulled=false;scene.add(im);W.puffs.push(im);}
      W.puffCount=near.length+low.length+far.length+cum.length+cumF.length;}
    /* 地平线一圈雾带 */
    {const band=new THREE.Mesh(new THREE.CylinderGeometry(150,150,16,96,1,true),new THREE.ShaderMaterial({
        transparent:true,depthWrite:false,fog:false,side:THREE.BackSide,uniforms:{hor:{value:col(HOR)},warm:{value:col(WARM)},sunD:skyU.sunD,glow:skyU.glow},
        vertexShader:`varying vec3 vP;varying float vY;void main(){vP=position;vY=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`uniform vec3 hor,warm,sunD;uniform float glow;varying vec3 vP;varying float vY;
          void main(){vec3 d=normalize(vec3(vP.x,0.,vP.z));float s=max(dot(d,normalize(vec3(sunD.x,0.,sunD.z))),0.);
            vec3 c=mix(hor,warm,pow(s,6.)*.4*glow);float a=(1.-smoothstep(.12,1.,vY))*.75;
            gl_FragColor=vec4(c,a);
            #include <colorspace_fragment>
          }`}));
      band.position.set(C.x,4,C.z);band.renderOrder=-4;band.frustumCulled=false;band.userData.k='fogBand';scene.add(band);}

    /* ---------- 木栈道(#E3C9A0)、白石台阶 ---------- */
    const PW=L.path.width,BOARD=.26,SBL=.34;
    function planks(base,stairs,edges,grain){
      return canvasTex(512,512,(x,w,h)=>{const nb=4,bh=h/nb;
        for(let b=0;b<nb;b++){const dv=Math.round((rnd()-.5)*12),tone=base.map(v=>Math.min(255,v+dv));
          x.fillStyle=`rgb(${tone})`;x.fillRect(0,b*bh,w,bh);
          for(let k=0;k<18;k++){x.strokeStyle=`rgba(${grain},${.03+rnd()*.06})`;x.lineWidth=1+rnd()*2;
            const y=b*bh+4+rnd()*(bh-8);x.beginPath();x.moveTo(0,y);x.bezierCurveTo(w*.3,y+(rnd()-.5)*6,w*.7,y+(rnd()-.5)*6,w,y+(rnd()-.5)*4);x.stroke();}
          if(stairs){const g=x.createLinearGradient(0,b*bh,0,(b+1)*bh);g.addColorStop(0,'rgba(255,255,255,.35)');g.addColorStop(.8,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(120,130,160,.22)');x.fillStyle=g;x.fillRect(0,b*bh,w,bh);}
          x.fillStyle=stairs?'rgba(150,160,185,.4)':'rgba(150,112,72,.45)';x.fillRect(0,(b+1)*bh-4,w,4);
          x.fillStyle='rgba(255,255,255,.25)';x.fillRect(0,b*bh,w,2);
        }
        if(edges!==false){const e=PW/2*w/2;
          for(const [x0,x1] of [[w/2-e,w/2-e+14],[w/2+e-14,w/2+e]]){x.fillStyle='rgba(205,168,118,.95)';x.fillRect(x0,0,x1-x0,h);x.fillStyle='rgba(255,244,220,.45)';x.fillRect(x0,0,3,h);}}
      });
    }
    const deckTex=planks([227,201,160],false,true,'160,118,72'),stairTex=planks([242,238,230],true,false,'170,170,185');
    deckTex.repeat.set(1/2,1/(BOARD*4));deckTex.offset.set(.5,0);stairTex.repeat.set(1/2,1/(SBL*4));stairTex.offset.set(.5,0);
    MAT.deck.map=deckTex;MAT.deck.color.set(0xFFFFFF);MAT.deck.roughness=.78;MAT.deck.emissive=col(0x3A2A18);MAT.deck.emissiveIntensity=.06;MAT.deck.needsUpdate=true;
    MAT.stair.map=stairTex;MAT.stair.color.set(0xFFFFFF);MAT.stair.roughness=.7;MAT.stair.emissive=col(SHADE);MAT.stair.emissiveIntensity=.08;MAT.stair.needsUpdate=true;
    [...byK('step'),...byK('stair')].forEach(o=>{if(o.geometry.type!=='BoxGeometry')return;
      const g=o.geometry,p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv,dep=g.parameters.depth;
      const BL=o.userData.k==='stair'?SBL:BOARD,k0=Math.floor(rnd()*4);
      for(let v=0;v<p.count;v++){const x=p.getX(v),y=p.getY(v),z=p.getZ(v),ny=n.getY(v);
        if(ny>.5)uv.setXY(v,x,(-z/dep+.5)*BL*.96+BL*.02+k0*BL);
        else if(ny<-.5)uv.setXY(v,x,k0*BL+BL*.5);
        else uv.setXY(v,Math.abs(n.getX(v))>.5?z*.3:x,k0*BL+BL*.5+y*.05);}
      uv.needsUpdate=true;});
    MAT.wood.color.set(0xE3C9A0);MAT.wood.roughness=.8;MAT.wood.emissive=col(0x3A2A18);MAT.wood.emissiveIntensity=.08;
    MAT.trunk.color.set(0xD9BE94);MAT.trunk.roughness=.85;MAT.trunk.emissive=col(0x4A3826);MAT.trunk.emissiveIntensity=.12;rimify(MAT.trunk,0xFFF0D8,.2);
    MAT.grid.color.set(0x8A6A48);

    /* ---------- 5 踏点:黑子加厚加高(顶 12 cm)、清漆高光;脚下一圈淡蓝软影 ---------- */
    const padW=keep(new THREE.MeshPhysicalMaterial({color:0xFBFAF6,roughness:.3,clearcoat:.7,clearcoatRoughness:.2,envMapIntensity:.6}));
    const padB=keep(new THREE.MeshPhysicalMaterial({color:0x272B35,roughness:.2,clearcoat:1,clearcoatRoughness:.05,envMapIntensity:1.4}));
    const aoTex=canvasTex(128,128,(x,w)=>{const g=x.createRadialGradient(64,64,0,64,64,64);
      g.addColorStop(.6,'rgba(255,255,255,1)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,w,w);},false);
    const aoM=keep(new THREE.MeshBasicMaterial({map:aoTex,color:0x5A6E9A,transparent:true,opacity:.26,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
    const hlM=keep(new THREE.MeshBasicMaterial({map:glowTex,color:0xC8DAF6,transparent:true,opacity:.55,blending:THREE.AdditiveBlending,depthWrite:false}));
    byK('pad').forEach(o=>{const p=o.userData.pad;if(!p)return;const black=p.color==='black',kk=black?1.3:1.1;o.material=black?padB:padW;
      const a=o.geometry.attributes.position;
      for(let i=0;i<a.count;i++){const x=a.getX(i),z=a.getZ(i),b=G.padAt(x,z,p);a.setY(i,b+(a.getY(i)-b)*kk);}
      a.needsUpdate=true;o.geometry.computeVertexNormals();
      const y=G.padAt(p.x,p.z,p);
      const ao=new THREE.Mesh(new THREE.RingGeometry(p.r+.12,p.r*1.55,40).rotateX(-Math.PI/2),aoM);ao.position.set(p.x,y+.004,p.z);ao.renderOrder=1;ao.userData.k='padAO';scene.add(ao);
      if(black){const h=new THREE.Mesh(new THREE.CircleGeometry(p.r*.42,24).rotateX(-Math.PI/2),hlM);h.position.set(p.x-p.r*.2,y+.125,p.z+p.r*.05);h.scale.z=.65;h.userData.k='padHL';scene.add(h);}});

    /* ---------- 水:冰湖 #BFE6F5、中心 #9FD4EC、一层淡反光;台池同色;瀑布、小溪往下流 ---------- */
    const iceTex=canvasTex(256,256,(x,w,h)=>{const g=x.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);
      g.addColorStop(0,'#9FD4EC');g.addColorStop(.55,'#ADDCF0');g.addColorStop(.85,'#BFE6F5');g.addColorStop(1,'#C9EAF7');x.fillStyle=g;x.fillRect(0,0,w,h);
      x.globalCompositeOperation='lighter';
      for(let k=0;k<14;k++){const y=rnd()*h,len=w*(.15+rnd()*.35),x0=rnd()*w;x.strokeStyle=`rgba(255,255,255,${.04+rnd()*.06})`;x.lineWidth=2+rnd()*5;
        x.beginPath();x.moveTo(x0,y);x.lineTo(x0+len,y-len*.18);x.stroke();}});
    iceTex.wrapS=iceTex.wrapT=THREE.ClampToEdgeWrapping;
    const iceMat=keep(new THREE.MeshPhysicalMaterial({color:0xFFFFFF,map:iceTex,roughness:.16,clearcoat:.8,clearcoatRoughness:.12,envMapIntensity:1.1,
      emissive:0x4A8EB8,emissiveMap:iceTex,emissiveIntensity:.08}));
    const poolMat=iceMat;
    if(W.iceLake){const g=W.iceLake.geometry,p=g.attributes.position,uv=g.attributes.uv||new THREE.BufferAttribute(new Float32Array(p.count*2),2);
      g.computeBoundingBox();const b=g.boundingBox;
      for(let i=0;i<p.count;i++)uv.setXY(i,(p.getX(i)-b.min.x)/(b.max.x-b.min.x),(p.getZ(i)-b.min.z)/(b.max.z-b.min.z));
      g.setAttribute('uv',uv);uv.needsUpdate=true;W.iceLake.material=iceMat;}
    W.parts.pools.forEach(o=>{if(o!==W.iceLake)o.material=poolMat;});
    /* 冰湖岸一圈压扁的雪唇:盖住高度场 0.18 m 网格在岸线上的锯齿;溪口、瀑布落水处断开 */
    if(LP&&LAKE){const fb=W.falls.map(f=>f.userData.bot).filter(Boolean),runs=[];let cur=[];
      LP.forEach(([x,z])=>{const ok=streamD(x,z)>.45&&!fb.some(b=>Math.hypot(x-b[0],z-b[2])<1.05);
        if(ok)cur.push(new THREE.Vector3(x,0,z));else if(cur.length){runs.push(cur);cur=[];}});
      if(cur.length){if(runs.length&&streamD(LP[0][0],LP[0][1])>.45&&!fb.some(b=>Math.hypot(LP[0][0]-b[0],LP[0][1]-b[2])<1.05))runs[0]=cur.concat(runs[0]);else runs.push(cur);}
      const closed=runs.length===1&&runs[0].length===LP.length;
      runs.forEach(r=>{if(r.length<3)return;const cv=new THREE.CatmullRomCurve3(r,closed,'centripetal');
        const g=new THREE.TubeGeometry(cv,Math.max(8,r.length*3),.22,10,closed);
        const o=new THREE.Mesh(g,MAT.snow);o.position.y=LAKE.water+.03;o.scale.y=.45;o.castShadow=false;o.receiveShadow=true;o.userData.k='lakeLip';scene.add(o);});}

    /* r2:瀑布、小溪 #BFE3F7,白水纹画到四成面积;瀑布底一团白雾 */
    let fallWhite=0;
    const fallTex=canvasTex(64,256,(x,w,h)=>{x.fillStyle='#BFE3F7';x.fillRect(0,0,w,h);
      const cov=()=>{const d=x.getImageData(0,0,w,h).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i]>230)n++;return n/(w*h);};
      for(let it=0;it<40&&(fallWhite=cov())<.4;it++)for(let k=0;k<12;k++){x.fillStyle=`rgba(255,255,255,${.75+rnd()*.25})`;
        const px=rnd()*w,y0=rnd()*h,ww=1.5+rnd()*3,hh=18+rnd()*60;x.fillRect(px,y0,ww,hh);x.fillRect(px,y0-h,ww,hh);x.fillRect(px-w,y0,ww,hh);}
      fallWhite=cov();});
    fallTex.repeat.set(2,1.2);
    const fallMat=keep(new THREE.MeshStandardMaterial({color:0xFFFFFF,map:fallTex,emissive:0x8CC8EC,emissiveMap:fallTex,emissiveIntensity:.14,
      transparent:true,opacity:.94,side:THREE.DoubleSide,depthWrite:false,roughness:.2}));
    W.falls.forEach(o=>o.material=fallMat);
    const streamTex=fallTex.clone();streamTex.needsUpdate=true;streamTex.repeat.set(1,.8);
    const streamMat=keep(new THREE.MeshStandardMaterial({color:0xFFFFFF,map:streamTex,emissive:0x8CC8EC,emissiveMap:streamTex,emissiveIntensity:.14,
      transparent:true,opacity:.92,side:THREE.DoubleSide,depthWrite:false,roughness:.18,polygonOffset:true,polygonOffsetFactor:-1}));
    if(W.parts.stream)W.parts.stream.material=streamMat;
    const mistTex=canvasTex(128,128,(x,w,h)=>{const g=x.createRadialGradient(64,70,0,64,70,62);
      g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.45,'rgba(255,255,255,.75)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,w,h);});
    const fallMist=[];
    W.falls.forEach(f=>{const b=f.userData.bot;if(!b)return;
      [[2.7,1.5,.45,.58,0],[1.7,1.15,1.0,.42,.25]].forEach(([sw,sh,dy,op,dx],j)=>{
        const m=new THREE.Sprite(keep(new THREE.SpriteMaterial({map:mistTex,color:0xFFFFFF,transparent:true,opacity:op,depthWrite:false,fog:true})));
        m.scale.set(sw,sh,1);m.position.set(b[0]+(j?dx*(f.userData.id==='L14'?-1:1):0),b[1]+dy,b[2]+.12);m.renderOrder=3;m.userData={k:'fallMist',op,sw,sh,ph:rnd()*6.28};scene.add(m);fallMist.push(m);});});
    ticks.push(now=>{fallTex.offset.y=-now*.0006;streamTex.offset.y=-now*.0005;
      fallMist.forEach(m=>{const u=m.userData,k=1+.05*Math.sin(now*.0011+u.ph);m.scale.set(u.sw*k,u.sh*k,1);});});
    const foamM=keep(new THREE.MeshStandardMaterial({color:0xF6FCFF,emissive:0x9AD4EE,emissiveIntensity:.25,roughness:.9,transparent:true,opacity:.92}));
    byK('splash').forEach(o=>{o.material=foamM;});
    {const seen=new Set();byK('splash').forEach(o=>{const key=Math.round(o.position.x*2)+','+Math.round(o.position.z);if(seen.has(key))return;seen.add(key);
      const h=halo(0xEAF7FF,1.3,.12,true);h.position.set(o.position.x,o.position.y+.3,o.position.z);scene.add(h);});}

    /* ---------- 5 盆景松:S 形树干(#D9BE94)、根部外撇、2–3 根斜枝、枝头一团团扁雪冠;右前景 T11 放大,T8 在中瀑布落水处,藏掉 ---------- */
    const padM=keep(new THREE.MeshStandardMaterial({color:SNOW,roughness:1,emissive:col(SHADE),emissiveIntensity:.14}));rimify(padM,0xFFEFD8,.42,2.4);
    function taper(curve,r0,r1,seg,rad,flare){
      const fr=curve.computeFrenetFrames(seg,false),P=[],I=[];
      for(let i=0;i<=seg;i++){const t=i/seg,p=curve.getPointAt(t),Nn=fr.normals[i],B=fr.binormals[i];
        let r=r0+(r1-r0)*Math.pow(t,.8);if(flare)r*=1+flare*Math.pow(Math.max(0,1-t*5),2);
        for(let k=0;k<rad;k++){const a=k/rad*Math.PI*2,ca=Math.cos(a),sa=Math.sin(a);P.push(p.x+(Nn.x*ca+B.x*sa)*r,p.y+(Nn.y*ca+B.y*sa)*r,p.z+(Nn.z*ca+B.z*sa)*r);}}
      for(let i=0;i<seg;i++)for(let k=0;k<rad;k++){const a=i*rad+k,b=i*rad+(k+1)%rad,c=a+rad,d=b+rad;I.push(a,b,c,b,d,c);}
      const tp=curve.getPointAt(1),ti=P.length/3;P.push(tp.x,tp.y,tp.z);for(let k=0;k<rad;k++)I.push(seg*rad+k,seg*rad+(k+1)%rad,ti);
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();return g;}
    const PADG=new THREE.SphereGeometry(1,18,10),EDGEG=new THREE.SphereGeometry(1,10,7);
    const pineWoodM=keep(new THREE.MeshStandardMaterial({color:0xC9A983,roughness:.85,emissive:0x4A3826,emissiveIntensity:.12}));rimify(pineWoodM,0xFFF0D8,.2);   // r2:松树干 #C9A983(栈道柱子等仍用 MAT.trunk)
    const V=(x,y,z)=>new THREE.Vector3(x,y,z);
    W.parts.trees.forEach(g=>{const t=L.trees.find(q=>q.id===g.userData.id);if(!t)return;
      for(const ch of [...g.children])g.remove(ch);
      if(t.id==='T8'){g.visible=false;return;}
      const big=t.id==='T11',sc=big?1.3:1,h=t.h*sc,w=t.w*sc,rot=rnd()*Math.PI*2,cr=Math.cos(rot),sr=Math.sin(rot);
      const R=(x,y,z)=>V(x*cr-z*sr,y,x*sr+z*cr);
      const trunk=new THREE.CatmullRomCurve3([R(0,-.1,0),R(w*.1,h*.2,w*.02),R(-w*.07,h*.42,-w*.03),R(w*.09,h*.62,w*.03),R(w*.02,h*.78,0)]);
      if(big){const nx=T11X,nz=T11Z;g.position.set(nx,g.position.y+W.surfW(nx,nz)-W.surfW(t.x,t.z),nz);}   // r2:挪出拱桥机位(画左缘外)
      const tr0=Math.min(.2,.085*w)*.55,wood=[taper(trunk,tr0,tr0*.32,22,10,.9)],pads=[];
      const padAt=(p,rp,flat)=>{const m4=new THREE.Matrix4(),q4=new THREE.Quaternion().setFromAxisAngle(V(0,1,0),rnd()*6.283);
        const add=(x,y,z,r,sy)=>{const gg=PADG.clone();gg.applyMatrix4(m4.compose(V(x,y,z),q4,V(r*1.12,r*sy,r*.92)));pads.push(gg);};
        add(p.x,p.y,p.z,rp,flat);
        for(let k=0;k<3;k++){const a=rnd()*6.283,d=rp*(.55+rnd()*.2);add(p.x+Math.cos(a)*d,p.y+rp*flat*.35,p.z+Math.sin(a)*d,rp*(.5+rnd()*.15),flat*1.25);}
        add(p.x,p.y-rp*flat*.45,p.z,rp*.82,flat*.6);
        /* r2:边缘鼓一圈小团 */
        const ne=5+Math.floor(rnd()*3),e0=rnd()*6.283;for(let k=0;k<ne;k++){const a=e0+k/ne*6.283+(rnd()-.5)*.4,d=rp*(.86+rnd()*.14),r=rp*(.22+rnd()*.08);
          const gg=EDGEG.clone();gg.applyMatrix4(m4.compose(V(p.x+Math.cos(a)*d*1.12,p.y+rp*flat*(-.15+rnd()*.3),p.z+Math.sin(a)*d*.92),q4,V(r,r*.8,r)));pads.push(gg);}};
      const tip=trunk.getPointAt(1);padAt(V(tip.x,tip.y+h*.06,tip.z),w*.25,.84);   // r2:每片加厚一倍
      const nb=big?3:2+Math.round(rnd());
      for(let k=0;k<nb;k++){const tb=.46+k*.13+rnd()*.05,s0=trunk.getPointAt(tb),a=rot+k*2.2+(rnd()-.5)*.6,lb=w*(.3+rnd()*.12)*(big?1.05:1);
        const e=V(s0.x+Math.cos(a)*lb,s0.y+lb*.32,s0.z+Math.sin(a)*lb),m=V(s0.x+Math.cos(a)*lb*.5,s0.y+lb*.02,s0.z+Math.sin(a)*lb*.5);
        wood.push(taper(new THREE.CatmullRomCurve3([s0,m,e]),tr0*(.62-tb*.4),tr0*.2,10,7,0));
        padAt(V(e.x,e.y+w*.05,e.z),w*(.17+rnd()*.05)*(k===0?1.1:1),.88);}
      const wm=new THREE.Mesh(mergeGeos(wood),pineWoodM),pm2=new THREE.Mesh(mergeGeos(pads),padM);
      wood.forEach(q=>q.dispose());pads.forEach(q=>q.dispose());
      for(const [o,k] of [[wm,'trunk'],[pm2,'canopySnow']]){o.castShadow=o.receiveShadow=true;o.userData.k=k;g.add(o);}
    });

    /* 左塔楼:转 -50°,让旋梯的缺口朝崖外(原来最上面几级伸出崖边 0.13 m) */
    scene.traverse(o=>{if(o.userData.k==='tower'&&o.userData.id==='L2')o.rotation.y=-50.6*RAD;});

    /* ---------- 发光:只有灯笼、窗、门、星门(星门最亮) ---------- */
    /* r2:灯笼、门窗、灯塔顶统一 #FFD98A 自发光;星门仍最亮 */
    const GLOW=0xFFD98A;
    MAT.lamp.color.set(0xFFF1CC);MAT.lamp.emissive.set(GLOW);
    /* r2 高光:灯笼芯直接出 #FFD98A(不走色调映射),外加半径 0.4 m 光晕 */
    const lampM=keep(new THREE.MeshStandardMaterial({color:0x000000,emissive:GLOW,emissiveIntensity:1,roughness:1,metalness:0,toneMapped:false}));
    byK('lampLight').forEach(o=>o.material=lampM);
    MAT.window.color.set(0xFFEFC8);MAT.window.emissive.set(GLOW);MAT.window.emissiveIntensity=1.0;
    MAT.star.color.set(0xFFEFC0);MAT.star.emissive.set(GLOW);MAT.star.emissiveIntensity=2.4;
    const gateMat=MAT.door;gateMat.color.set(0xFFF1CC);gateMat.emissive.set(GLOW);gateMat.emissiveIntensity=2.2;
    const lampPos=[],wp=new THREE.Vector3();
    scene.updateMatrixWorld(true);
    W.parts.lampLights.forEach(o=>{o.getWorldPosition(wp);const h=halo(GLOW,.8,.3,true);h.position.copy(wp);h.userData.k='lampHalo';scene.add(h);lampPos.push(wp.clone());});
    const pl=[0,1,2].map(()=>{const l=new THREE.PointLight(GLOW,.5,2.6,1.6);scene.add(l);return l;});
    ticks.push((now,cam,P)=>{if(!P)return;const me=P.pos();
      const nr=lampPos.map((p,i)=>[(p.x-me[0])**2+(p.z-me[2])**2,i]).sort((a,b)=>a[0]-b[0]);
      pl.forEach((l,k)=>{const q=nr[k]?lampPos[nr[k][1]]:null;l.visible=!!q;if(q)l.position.copy(q);});});
    let gateLight=null,doorLight=null,starHalo=null,gateHalo=null;
    {const dg=W.parts.doors[0];if(dg&&dg.parent){const p=new THREE.Vector3(0,dg.position.y,.7);dg.parent.localToWorld(p);
      gateLight=new THREE.PointLight(GLOW,3,7,1.5);gateLight.position.copy(p);scene.add(gateLight);doorLight=gateLight;
      const q=new THREE.Vector3(0,dg.position.y,.1);dg.parent.localToWorld(q);gateHalo=halo(GLOW,2.6,.32,true);gateHalo.position.copy(q);scene.add(gateHalo);}}
    {const s=W.parts.stars[0];if(s){s.getWorldPosition(wp);starHalo=halo(GLOW,1.5,.45,true);starHalo.position.copy(wp);scene.add(starHalo);}}
    const winHalos=[];W.parts.windows.forEach(o=>{if(!o.parent||o.parent.userData.k!=='igloo')return;o.getWorldPosition(wp);const h=halo(GLOW,.42,.16,true);h.position.copy(wp);scene.add(h);winHalos.push(h);});

    /* 兔子:暗面提亮一点,别在白雪里变成一块灰 */
    let dressed=false;
    ticks.push((now,cam,P)=>{if(dressed||!P||!P.state.ready)return;dressed=true;
      P.wrap.traverse(o=>{if(o.isMesh)[].concat(o.material).forEach(m=>{if(m.emissive){m.emissive.set(0x2A2C30);if(m.map)m.emissiveMap=m.map;m.needsUpdate=true;}});});});

    ticks.push(now=>{skyU.t.value=now/1000;});
    function tick(now,cam,P){for(const f of ticks)f(now,cam,P);}
    return {tick,skyU,rimU,seaU,sun:W.sun,hemi:W.hemi,fill,env,halo,glowTex,puffs:W.puffs,cloudM,
      cornices,corniceGroups:W.cornices,corniceMat,icicleMat,cliffMat:cliffM,fallMat,streamMat,iceMat,poolMat,foamM,
      gateMat,gateLight,doorLight,gateHalo,starMat:MAT.star,starHalo,lampM,lampPos,windowMat:MAT.window,winHalos,padM,
      falls:W.falls,iceLake:W.iceLake,lights:{sunDir:sunDirL,exposure:1},
      wallMesh,wallInfo,fallMist,fallWhite,fogBands,domeM,pineWoodM,glow:GLOW};
  }
  (root.V2=root.V2||{}).w02skin=skin;
})(typeof window!=='undefined'?window:globalThis);
