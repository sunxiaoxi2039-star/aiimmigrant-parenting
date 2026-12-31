/* 新路线 兔子＋走路＋镜头(世界 v2 公共)。普通 <script>;入口页传 THREE、GLTFLoader 等进来:
   const P=V2.player({THREE,scene,camera,ground,loadBunny(cb)})  →  {tick(now,dt), setCam(name), pos(), teleport(x,z), input}
   兔子每帧只问 ground.step / heightAt 要脚底高度:不会穿地、不会悬空、不会走进海。
   镜头:follow ＝横屏照原画反解机位、竖屏照签字的 T4 机位,方向跟着栈道切线走(不跟兔子乱转);其余是固定机位,截图和宣传用。 */
(function(root){
  function make(o){
    const {THREE,scene,camera}=o,G=o.ground,L=G.L;
    const BUNNY_H=L.camera_concept.bunny_height||1;
    const SPEED=2.2;   // 米/秒
    /* wrap＝走路朝向;turn＝停下回头时额外转身(只管画面,不改走路方向);inner＝模型自身朝向修正 */
    const wrap=new THREE.Group(),turn=new THREE.Group(),inner=new THREE.Group();inner.rotation.y=-Math.PI/2;turn.add(inner);wrap.add(turn);scene.add(wrap);
    /* 占位兔:GLB 没到之前先放一个白色胶囊,1 m 高 */
    const ph=new THREE.Mesh(new THREE.CapsuleGeometry(.26,.45,6,12),new THREE.MeshStandardMaterial({color:0xFFFFFF}));
    ph.position.y=.5;ph.castShadow=true;wrap.add(ph);
    const S={x:L.spawn.x,z:L.spawn.z,y:G.heightAt(L.spawn.x,L.spawn.z),yaw:Math.PI,moving:false,mixer:null,act:{},mode:'idle'};
    wrap.rotation.y=S.yaw;   // 朝 -z(往远处)
    o.loadBunny&&o.loadBunny((gltf,clips)=>{
      const g=gltf.scene;
      if(root.BunnyTail)try{root.BunnyTail.applyTail(g,THREE,{mode:'game'});}catch(e){}
      const box=new THREE.Box3().setFromObject(g),h=box.max.y-box.min.y,sc=BUNNY_H/h;
      g.scale.setScalar(sc);g.position.set(-(box.min.x+box.max.x)/2*sc,-box.min.y*sc,-(box.min.z+box.max.z)/2*sc);
      g.traverse(m=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=true;}});
      inner.add(g);wrap.remove(ph);
      if(clips.idle){
        S.mixer=new THREE.AnimationMixer(g);
        S.addClip=(k,c)=>{const a=S.mixer.clipAction(c);if(k==='jump'){a.setLoop(THREE.LoopOnce);a.clampWhenFinished=true;}S.act[k]=a;};
        for(const k in clips)S.addClip(k,clips[k]);
        S.act.idle.play();
        S.mixer.addEventListener('finished',e=>{if(e.action===S.act.jump){S.act.jump.fadeOut(.2);(S.act[S.mode]||S.act.idle).reset().fadeIn(.2).play();}});
      }
      S.bones={spine:g.getObjectByName('Spine02'),neck:g.getObjectByName('NeckTwist02'),head:g.getObjectByName('Head')};
      S.ready=true;
    });
    function loco(mode){
      if(!S.mixer||S.mode===mode||!S.act[mode])return;
      const from=S.act[S.mode];S.mode=mode;S.act[mode].reset().fadeIn(.2).play();if(from)from.fadeOut(.2);
    }
    /* 跳:真的离地一下(只是画面上抬,走路判定和镜头都还按脚底算,所以跳不出栈道、镜头不跟着颠) */
    const JUMP_H=.55,JUMP_T=.62;S.jt=-1;
    function jump(){if(S.jt>=0)return;S.jt=0;if(S.act.jump){S.act.jump.reset().fadeIn(.1).play();}}

    /* 输入:键盘 WASD/方向键,触屏左下摇杆(入口页写 input.x/z,-1~1;z 负＝往前) */
    const input={x:0,z:0},keys={};
    addEventListener('keydown',e=>{keys[e.code]=1;if(e.code==='Space')jump();});
    addEventListener('keyup',e=>{keys[e.code]=0;});

    /* 镜头 */
    const RAD=Math.PI/180;
    let camName='follow',camYaw=null;
    const camPos=new THREE.Vector3(),camLook=new THREE.Vector3();
    function railDir(s){   // 前后 2~4 m 的切线平均,拐弯时镜头慢慢转过去
      let tx=0,tz=0;for(const d of [-2,-1,0,1,2,3,4]){const p=G.railPoint(s+d);tx+=p.tx;tz+=p.tz;}
      const l=Math.hypot(tx,tz)||1;return [tx/l,tz/l];
    }
    function followRig(dt){
      const portrait=innerHeight>innerWidth,C=portrait?L.camera_portrait:L.camera_concept;
      if(camera.fov!==C.vfov){camera.fov=C.vfov;camera.updateProjectionMatrix();}
      const r=G.railAt(S.x,S.z),[dx,dz]=railDir(r.s),want=Math.atan2(dx,dz);
      if(camYaw===null)camYaw=want;
      let d=want-camYaw;d=Math.atan2(Math.sin(d),Math.cos(d));camYaw+=d*Math.min(1,dt*2.5);
      const fx=Math.sin(camYaw),fz=Math.cos(camYaw),p=C.pitch_deg*RAD;
      const tgt=new THREE.Vector3(S.x-fx*C.behind_bunny,S.y+C.above_bunny,S.z-fz*C.behind_bunny);
      const ty=S.y+C.above_bunny;   // 镜头高度跟脚底,但不追得太急,上台阶时不抖
      camPos.lerp(tgt,dt<0?1:Math.min(1,dt*4));
      camera.position.copy(camPos);
      camLook.set(camPos.x+fx*Math.cos(p),camPos.y-Math.sin(p),camPos.z+fz*Math.cos(p));
      camera.lookAt(camLook);
    }
    /* 固定机位:[位置, 看向, 竖直视角] */
    /* cam_dx:原画相机相对兔子的横向偏移(w04 −0.19,不写就是它);L.cams 可按关覆盖 top/three4/low 等固定机位 */
    const C0=L.camera_concept,sp=L.spawn,p0=C0.pitch_deg*RAD,cdx=C0.cam_dx!=null?C0.cam_dx:-.19;
    const FIXED=Object.assign({
      concept:[[sp.x+cdx,sp.y+C0.above_bunny,sp.z+C0.behind_bunny],[sp.x+cdx,sp.y+C0.above_bunny-Math.sin(p0),sp.z+C0.behind_bunny-Math.cos(p0)],C0.vfov],
      top:[[5,62,-12.5],[5,0,-13],40],
      three4:[[24,17,9],[4,2,-14],45],
      low:[[1.2,.9,3.2],[6,4.2,-22],55],
      close:null   // 特写:兔子正面 2.4 m,随兔子
    },L.cams||{});
    function setCam(name){camName=name;camYaw=null;camPos.set(0,0,0);camPos.copy(camera.position);
      if(name==='follow')followRig(-1);}
    function camTick(dt){
      if(camName==='follow')return followRig(dt);
      if(camName==='close'){
        const f=wrap.rotation.y,fx=Math.sin(f),fz=Math.cos(f);
        camera.fov=40;camera.updateProjectionMatrix();
        camera.position.set(S.x+fx*2.4+fz*.6,S.y+.95,S.z+fz*2.4-fx*.6);camera.lookAt(S.x,S.y+.5,S.z);return;
      }
      const c=FIXED[camName];if(!c)return;
      if(camera.fov!==c[2]){camera.fov=c[2];camera.updateProjectionMatrix();}
      camera.position.set(...c[0]);camera.lookAt(...c[1]);
    }

    /* 停下 1 秒多:原地一跳转身,回头看镜头(就是看玩家),歪着头懵懵的,隔两三秒换边歪、抖一下;一推摇杆马上转回去走。
       身子转 8 成,剩下的脖子和头补;骨骼是在动画播完之后再叠一层,不改 GLB。 */
    const LK={t:0,w:0,on:false,rel:null,side:1,tilt:0,flipAt:0,shake:-1,hop:-1};
    const _q=new THREE.Quaternion(),_qp=new THREE.Quaternion(),_qi=new THREE.Quaternion(),_ax=new THREE.Vector3(),UP=new THREE.Vector3(0,1,0);
    function rotW(b,ax,ang){   // 绕世界轴转骨骼:local' = parentW⁻¹·R·parentW·local
      if(!b||!ang)return;_q.setFromAxisAngle(ax,ang);b.parent.getWorldQuaternion(_qp);_qi.copy(_qp).invert();
      b.quaternion.premultiply(_qi.multiply(_q).multiply(_qp));
    }
    const backOut=x=>{const c=1.4,y=x-1;return 1+(c+1)*y*y*y+c*y*y;};
    /* 头顶冒个小「？」:第一次歪头和每次换边时冒一下,1.7 秒淡掉(手机上兔子小,光靠歪头看不太出懵) */
    let qs=null;
    if(typeof document!=='undefined'){
      const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');
      x.font='900 100px "Arial Rounded MT Bold","Hiragino Maru Gothic ProN",system-ui,sans-serif';x.textAlign='center';x.textBaseline='middle';
      x.lineJoin='round';x.lineWidth=16;x.strokeStyle='#4F5FA8';x.strokeText('?',64,70);x.fillStyle='#FFF8EC';x.fillText('?',64,70);
      const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
      qs=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthWrite:false,fog:false}));qs.visible=false;qs.renderOrder=5;scene.add(qs);
    }
    LK.q=-1;
    function qTick(dt,hop){
      if(!qs)return;
      if(LK.q<0||LK.w<.5){qs.visible=false;return;}
      LK.q+=dt;const q=LK.q;if(q>1.7){LK.q=-1;qs.visible=false;return;}
      _ax.setFromMatrixColumn(camera.matrixWorld,0);
      const k=-LK.side*.26,s=.36*Math.max(0,backOut(Math.min(1,q/.22)));
      qs.position.set(S.x+_ax.x*k,S.y+hop+BUNNY_H*1.1+q*.1,S.z+_ax.z*k);qs.scale.setScalar(s);
      qs.material.opacity=q<1.25?1:1-(q-1.25)/.45;qs.visible=true;
    }
    function lookState(dt){
      const still=!S.moving&&S.jt<0&&S.ready;
      LK.t=still?LK.t+dt:0;
      const on=LK.t>1.1;
      if(on&&!LK.on){LK.hop=0;LK.flipAt=LK.t+1.6+Math.random();LK.side=Math.random()<.5?1:-1;}
      LK.on=on;
      LK.w+=((on?1:0)-LK.w)*Math.min(1,dt*(on?4.5:12));
      if(LK.w<.002){LK.w=0;LK.rel=null;LK.tilt=0;LK.q=-1;turn.rotation.y=0;if(qs)qs.visible=false;return 0;}
      /* 兔子→镜头的相对角,逐帧解卷:镜头正好在背后时也不会左右来回翻 */
      let r=Math.atan2(camera.position.x-S.x,camera.position.z-S.z)-wrap.rotation.y;r=Math.atan2(Math.sin(r),Math.cos(r));
      if(LK.rel===null)LK.rel=r;else{let d=r-LK.rel;d=Math.atan2(Math.sin(d),Math.cos(d));LK.rel+=d;}
      const E=on?backOut(LK.w):LK.w;
      turn.rotation.y=LK.rel*.8*E;
      /* 歪头:转过来以后才歪;到点换边,换的时候抖一下 */
      if(on&&LK.t>LK.flipAt){LK.side=-LK.side;LK.flipAt=LK.t+2.2+Math.random()*1.4;LK.shake=0;LK.q=0;}
      if(on&&LK.t-dt<=1.45&&LK.t>1.45)LK.q=0;
      const want=on&&LK.t>1.45?LK.side*.36:0;
      LK.tilt+=(want-LK.tilt)*Math.min(1,dt*7);
      if(LK.shake>=0){LK.shake+=dt;if(LK.shake>.45)LK.shake=-1;}
      let h=0;if(LK.hop>=0){LK.hop+=dt;const u=LK.hop/.32;if(u>=1)LK.hop=-1;else h=.12*4*u*(1-u);}
      qTick(dt,h);
      return h;
    }
    function lookBones(){
      const B=S.bones;if(!B||!S.mixer||LK.w<=0)return;
      const E=LK.on?backOut(LK.w):LK.w,rest=LK.rel*.2*E;
      rotW(B.neck,UP,rest*.45);rotW(B.head,UP,rest*.55);
      const F=wrap.rotation.y+turn.rotation.y+rest,fx=Math.sin(F),fz=Math.cos(F);
      const sh=LK.shake>=0?Math.sin(LK.shake*40)*.07*(1-LK.shake/.45):0;
      _ax.set(fx,0,fz);rotW(B.neck,_ax,(LK.tilt*.3)*LK.w);rotW(B.head,_ax,(LK.tilt*.7+sh)*LK.w);
      _ax.set(fz,0,-fx);rotW(B.spine,_ax,-.05*LK.w);rotW(B.head,_ax,.1*LK.w);   // 身子微微后仰、头往前探
    }

    function teleport(x,z){const h=G.heightAt(x,z);if(h===null)return false;S.x=x;S.z=z;S.y=h;camYaw=null;camPos.set(x,h+5,z+8);return true;}
    /* 玩线加:顶在栈道边上走不动时,左右偏 20°、40°、65°、85° 试,挑顺着路往前走得最远的那一下滑过去。
       五岁孩子推摇杆推不准;原来只要方向斜一点就卡在拐弯处不动(试过:雪地和花园一直往前推会停在三分之一处)。 */
    function nudge(r,sx,sz){
      const len=Math.hypot(sx,sz);
      if(((r[0]-S.x)*sx+(r[1]-S.z)*sz)/len>.5*len)return r;   // 照推的方向走得动,就别插手
      const rail=G.railAt(S.x,S.z),ahead=Math.sign(sx*rail.tx+sz*rail.tz)||1,tx=rail.tx*ahead,tz=rail.tz*ahead;
      const along=q=>(q[0]-S.x)*tx+(q[1]-S.z)*tz;
      let best=r,score=Math.max(along(r),.3*len);
      for(const a of [.35,.7,1.13,1.48])for(const side of [a,-a]){
        const c=Math.cos(side),s=Math.sin(side),q=G.step(S.x,S.z,S.y,sx*c-sz*s,sx*s+sz*c);
        if(along(q)>score){best=q;score=along(q);}
      }
      return best;
    }
    /* 玩线加:招招手。举起右胳膊左右晃两秒多,叠在动画上面(动画每帧会把骨头摆回去,不会越转越歪) */
    S.wv=-1;
    function wave(){S.wv=0;}
    function waveBones(dt){
      if(S.wv<0||!S.mixer)return;
      S.wv+=dt;if(S.wv>2.4){S.wv=-1;return;}
      const g=inner.children[0];if(!g)return;
      const up=g.getObjectByName('R_Upperarm'),fore=g.getObjectByName('R_Forearm');
      const F=wrap.rotation.y+turn.rotation.y,fx=Math.sin(F),fz=Math.cos(F),ease=Math.min(1,S.wv/.25,(2.4-S.wv)/.35);
      _ax.set(fx,0,fz);
      rotW(up,_ax,-2.1*ease);wrap.updateMatrixWorld(true);
      rotW(fore,_ax,(-.3+Math.sin(S.wv*13)*.75)*ease);
    }
    function tick(now,dt){
      let ix=input.x+(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0);
      let iz=input.z+(keys.KeyS||keys.ArrowDown?1:0)-(keys.KeyW||keys.ArrowUp?1:0);
      const il=Math.hypot(ix,iz);if(il>1){ix/=il;iz/=il;}
      S.moving=il>.08;
      if(S.moving){
        /* 输入相对镜头:往前＝镜头看的方向 */
        const cy=camName==='follow'&&camYaw!==null?camYaw:Math.atan2(camLook.x-camera.position.x,camLook.z-camera.position.z)||Math.PI;
        const fx=Math.sin(cy),fz=Math.cos(cy);
        let mx=(-iz)*fx+ix*(-fz),mz=(-iz)*fz+ix*fx;   // 右＝(-fz,fx)
        const dist=SPEED*Math.min(il,1)*dt,n=Math.max(1,Math.ceil(dist/.1)),sx=mx*dist/n,sz=mz*dist/n;
        for(let k=0;k<n;k++){const r=nudge(G.step(S.x,S.z,S.y,sx,sz),sx,sz);S.x=r[0];S.z=r[1];S.y=r[2];}
        const want=Math.atan2(mx,mz);let d=want-wrap.rotation.y;d=Math.atan2(Math.sin(d),Math.cos(d));
        wrap.rotation.y+=d*Math.min(1,dt*10);
      }
      loco(S.moving?'walk':'idle');
      let hop=0;if(S.jt>=0){S.jt+=dt;const u=S.jt/JUMP_T;if(u>=1)S.jt=-1;else hop=4*JUMP_H*u*(1-u);}
      hop+=lookState(dt);
      wrap.position.set(S.x,S.y+hop,S.z);
      if(S.mixer)S.mixer.update(dt);
      lookBones();
      waveBones(dt);
      camTick(dt);
    }
    S.look=LK;
    return {tick,setCam,teleport,input,jump,wave,pos:()=>[S.x,S.y,S.z],hop:()=>wrap.position.y-S.y,state:S,cam:()=>camName,wrap};
  }
  root.V2=root.V2||{};root.V2.player=make;
})(typeof window!=='undefined'?window:globalThis);
