/* 新路线 行走面(世界 v2 公共,不依赖 three)。普通 <script>,node 里也能直接跑自检。
   规则照 docs/世界重建/w04-新路线/生成平面图.py,坐标同 layout.json:原点＝兔子出生点脚下,x 右,z 负＝远,y 上,海面 0。
   heightAt(x,z) 返回脚底高度,null＝不能站(海、云肩、障碍物里);兔子每帧问它要,所以从根上不会穿进地面或悬空。 */
(function(root){
  const WALK_EDGE=.4;   // 云岛边缘 0.4 m 是鼓起的云边,不让站
  const PAD_LIFT=.03;   // 踏点石面比它下面的栈道/云堤高 3 cm
  const BODY_R=.28;     // 兔子身体半径:离障碍物边缘不到这么近就算撞上

  function make(L){
    const P=L.path,N=P.nodes,HW=P.width/2,BW=P.bank_width/2;
    /* (x,z) 在中心线半宽 half 以内时的栈道高:几段都够得着就取最高的(拐角处);nearest=true 改取最近那段的(云堤用,4 m 宽会够到坡上另一段) */
    const SF=P.stairs_from_node!=null?P.stairs_from_node:N.length;
    /* path.surface='nearest'(w05 起):栈道面取最近那段的高。默认取最高的会把坡上折点一圈抬平成一级小台阶 */
    const NEAR=P.surface==='nearest';
    function onLine(x,z,half,from,nearest){
      let best=null,bd=Infinity;
      for(let i=from||0;i<N.length-1;i++){
        const [x0,z0,y0]=N[i],[x1,z1,y1]=N[i+1],dx=x1-x0,dz=z1-z0,L2=dx*dx+dz*dz;
        const t=Math.max(0,Math.min(1,((x-x0)*dx+(z-z0)*dz)/L2));
        const d=Math.hypot(x-(x0+t*dx),z-(z0+t*dz));
        if(d<=half){const y=y0+t*(y1-y0);if(nearest?d<bd:(best===null||y>best)){best=y;bd=d;}}
      }
      return best;
    }
    const bankAt=(x,z)=>onLine(x,z,BW,0,true);
    /* 踏点＝嵌在栈道/云堤里的棋子石:石面跟着下面的坡走,处处比云堤高 PAD_LIFT(斜坡上不会翘出一块台阶);
       top 只是圆心处石面高,给标签和自检用 */
    const pads=L.pads.map(p=>{
      const r=p.d/2;let b=onLine(p.x,p.z,HW,0,NEAR);if(b===null)b=bankAt(p.x,p.z);
      return {id:p.id,x:p.x,z:p.z,r,top:(b===null?0:b)+PAD_LIFT,color:p.color};
    });
    function padAt(x,z,p){let b=onLine(x,z,HW,0,NEAR);if(b===null)b=bankAt(x,z);return (b===null?p.top-PAD_LIFT:b)+PAD_LIFT;}
    /* 站在可走面上会挡路的东西(圆柱近似):星图台、观星台、高台上的柏树、可走岛上的灯 */
    const obstacles=[];
    const walkIsl=L.islands.filter(i=>i.walk);
    /* platforms(可选):人造平台,边缘不留云边;rect 用 w(x 向)×d(z 向),disc 用 r */
    const plats=(L.platforms||[]).map(q=>Object.assign({},q));
    const inPlat=(q,x,z)=>q.shape==='disc'?Math.hypot(x-q.x,z-q.z)<=q.r:Math.abs(x-q.x)<=q.w/2&&Math.abs(z-q.z)<=q.d/2;
    const onWalkIsland=(x,z)=>walkIsl.some(i=>Math.hypot(x-i.x,z-i.z)<=i.r-WALK_EDGE)||plats.some(q=>inPlat(q,x,z));
    /* 障碍物:写了 L.obstacles 就按它来(w05 起);没写沿用 w04 的规则(星图台 L1、观星台 L5) */
    if(L.obstacles)L.obstacles.forEach(o=>obstacles.push({id:o.id,x:o.x,z:o.z,r:o.r}));
    else L.landmarks.forEach(m=>{if(m.id==='L1'||m.id==='L5')obstacles.push({id:m.id,x:m.x,z:m.z,r:m.r+.05});});
    L.trees.forEach(t=>{if(onWalkIsland(t.x,t.z)||onLine(t.x,t.z,HW)!==null)obstacles.push({id:t.id,x:t.x,z:t.z,r:t.kind==='柏树'?.55:.45});});
    L.lamps.forEach(d=>{if(onWalkIsland(d.x,d.z)||onLine(d.x,d.z,HW)!==null)obstacles.push({id:d.id,x:d.x,z:d.z,r:.12});});

    /* 台阶段(stairs_from_node 起)是从高台边上切进去的一道豁口:在豁口里只认台阶,不认高台顶 */
    const stairAt=(x,z)=>SF<N.length-1?onLine(x,z,HW,SF):null;
    function floorAt(x,z){   // 只看地面,不管障碍物
      const st=stairAt(x,z);
      let best=st!==null?st:onLine(x,z,HW,0,NEAR);
      if(st===null){for(const i of walkIsl)if(Math.hypot(x-i.x,z-i.z)<=i.r-WALK_EDGE&&(best===null||i.top>best))best=i.top;
        for(const q of plats)if(inPlat(q,x,z)&&(best===null||q.top>best))best=q.top;}
      for(const p of pads)if(Math.hypot(x-p.x,z-p.z)<=p.r){const h=padAt(x,z,p);if(best===null||h>best)best=h;}
      return best;
    }
    function blockedBy(x,z,r){
      r=r==null?BODY_R:r;
      for(const o of obstacles)if(Math.hypot(x-o.x,z-o.z)<o.r+r)return o;
      return null;
    }
    function heightAt(x,z){return blockedBy(x,z,0)?null:floorAt(x,z);}
    /* 物件落脚高度:可走面优先,其次云堤、所在云岛顶,都不在就是海面 0 */
    function surf(x,z){
      let h=floorAt(x,z);if(h!==null)return h;
      h=bankAt(x,z);if(h!==null)return h;
      for(const i of L.islands)if(Math.hypot(x-i.x,z-i.z)<=i.r)return i.top;
      return 0;
    }
    /* 走一步:能走就返回新位置,不能就沿 x、z 分量各试一次(贴墙滑);台阶最多 0.35 m */
    const STEP=.35;
    function ok(x,z,y){
      const h=floorAt(x,z);if(h===null||Math.abs(h-y)>STEP)return null;
      if(blockedBy(x,z))return null;
      // 身体四周不能伸出可走面太多:四个方向 BODY_R*.6 处也要能站
      for(let k=0;k<4;k++){const a=k*Math.PI/2,hh=floorAt(x+Math.cos(a)*BODY_R*.6,z+Math.sin(a)*BODY_R*.6);if(hh===null)return null;}
      return h;
    }
    function step(x,z,y,dx,dz){
      let h=ok(x+dx,z+dz,y);if(h!==null)return [x+dx,z+dz,h];
      h=ok(x+dx,z,y);if(h!==null&&Math.abs(dx)>1e-4)return [x+dx,z,h];
      h=ok(x,z+dz,y);if(h!==null&&Math.abs(dz)>1e-4)return [x,z+dz,h];
      return [x,z,y];
    }
    /* 沿栈道的进度和切向(镜头用):返回最近中心线点 {s 弧长, tx,tz 单位切向} */
    const segLen=[];let total=0;
    for(let i=0;i<N.length-1;i++){const l=Math.hypot(N[i+1][0]-N[i][0],N[i+1][1]-N[i][1]);segLen.push(l);total+=l;}
    function railAt(x,z){
      let best=null,acc=0;
      for(let i=0;i<N.length-1;i++){
        const [x0,z0]=N[i],[x1,z1]=N[i+1],dx=x1-x0,dz=z1-z0,L2=dx*dx+dz*dz;
        const t=Math.max(0,Math.min(1,((x-x0)*dx+(z-z0)*dz)/L2));
        const d=Math.hypot(x-(x0+t*dx),z-(z0+t*dz));
        if(!best||d<best.d)best={d,s:acc+t*segLen[i],tx:dx/segLen[i],tz:dz/segLen[i]};
        acc+=segLen[i];
      }
      return best;
    }
    /* 弧长 s 处的中心线点和切向(平滑镜头时用,s 超界就夹住) */
    function railPoint(s){
      s=Math.max(0,Math.min(total,s));let acc=0;
      for(let i=0;i<N.length-1;i++){
        if(s<=acc+segLen[i]||i===N.length-2){const t=(s-acc)/segLen[i],[x0,z0,y0]=N[i],[x1,z1,y1]=N[i+1];
          return {x:x0+t*(x1-x0),z:z0+t*(z1-z0),y:y0+t*(y1-y0),tx:(x1-x0)/segLen[i],tz:(z1-z0)/segLen[i]};}
        acc+=segLen[i];
      }
    }
    return {L,PAD_LIFT,padAt,stairAt,heightAt,floorAt,bankAt,surf,blockedBy,step,railAt,railPoint,railLength:total,pads,obstacles,platforms:plats,WALK_EDGE,BODY_R,STEP};
  }
  root.V2=root.V2||{};root.V2.ground=make;
})(typeof window!=='undefined'?window:globalThis);
