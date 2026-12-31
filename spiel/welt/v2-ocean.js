/* 新路线 夜海(世界 v2 公共):照真海做——浪真的起伏、斜看反天光、月亮那边一条碎银光带一直铺到天边、浪尖和砸水处起白沫。普通 <script>,不 import:
   const O=V2.ocean(THREE,{renderer,center,moon,key,sky:{top,mid,hor},land,caps,lamps,amp})
     →  {mesh,mat,tick(sec,camera),impact(i,x,z,t0,s,f),body(a,b,r,act),height(x,z,t)}
   浪:8 道 Gerstner 浪叠起来(浪尖尖、浪谷宽),离岛近的地方浪压小;细浪是开场算一张 256² 可平铺的坡度图,两层错开流动。
   颜色:菲涅耳(正看透出深蓝水体,斜看反天穹渐变);月光镜面随距离变粗糙,远处光带自然拉长;迎着月亮看浪尖透一点青。
   白沫四种:浪尖挤到一起处(Gerstner 雅可比)、岛边一圈、鲸鱼身子穿过水面处(body)、出水和砸水处(impact,随时间扩开再碎成蕾丝)。
   砸水还会推出一圈圈涟漪(长浪跑得快、短浪跑得慢,和真的一样一串一串往外走)。
   手机 30 帧:网格中间 0.7 m 一格、往外每格放大 7%(约 5.8 万顶点),格子装不下的短浪自动关掉;雾照场景的走,月光带在雾里留一半。 */
(function(root){
  function ocean(THREE,o){
    o=o||{};
    const C=o.center||{x:0,z:0},col=h=>new THREE.Color(h),amp=o.amp!=null?o.amp:1;

    /* 网格:中间均匀,外圈等比变稀;cell＝这一格多大 */
    const CORE=70,OUT=50,STEP=.7,GROW=1.072,ax=[0],cl=[STEP];
    for(let i=1;i<=CORE;i++){ax.push(i*STEP);cl.push(STEP);}
    for(let i=0,s=STEP;i<OUT;i++){s*=GROW;ax.push(ax[ax.length-1]+s);cl.push(s);}
    const A=[...ax.slice(1).reverse().map(v=>-v),...ax],CL=[...cl.slice(1).reverse(),...cl],n=A.length;
    const pos=new Float32Array(n*n*3),cell=new Float32Array(n*n),idx=[];
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){const k=j*n+i;pos[k*3]=C.x+A[i];pos[k*3+2]=C.z+A[j];cell[k]=Math.max(CL[i],CL[j]);}
    for(let j=0;j<n-1;j++)for(let i=0;i<n-1;i++){const a=j*n+i,b=a+1,c=a+n,d=c+1;idx.push(a,c,b,b,c,d);}
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
    geo.setAttribute('cell',new THREE.BufferAttribute(cell,1));geo.setIndex(idx);

    /* 8 道浪:[波长 m, 振幅 m, 方向偏角°];主浪往 wind 方向走,其余散开;每道陡度一样(Q·k·A＝.075,加起来不会翻卷) */
    const WAVES=[[24,.30,0],[15.5,.19,22],[10.2,.12,-31],[7.1,.08,41],[4.7,.05,-13],[3.2,.032,58],[2.2,.02,-47],[1.55,.012,16]];
    const wind=o.wind!=null?o.wind:.35,wv=[],wq=[];
    WAVES.forEach(([lam,a,deg])=>{const k=6.2832/lam,an=wind+deg*Math.PI/180;wv.push(new THREE.Vector4(Math.cos(an),Math.sin(an),k,a));wq.push(.075/(k*a));});

    /* 细浪坡度图:72 道整数波数的小浪叠出来,四边严丝合缝能平铺;R/G＝两个方向的坡度,B＝高度(给白沫做花纹) */
    const rip=(()=>{const N=256,W=[];let sd=11;const r=()=>(sd=(sd*16807)%2147483647)/2147483647;
      for(let i=0;i<72;i++){const m=2+Math.pow(r(),1.8)*30,an=(r()-.5)*2.2+.35,kx=Math.round(m*Math.cos(an)),kz=Math.round(m*Math.sin(an));
        if(kx||kz)W.push([kx,kz,Math.pow(Math.hypot(kx,kz),-1.45)*(.5+r()),r()*6.2832]);}
      const sx=new Float32Array(N*N),sz=new Float32Array(N*N),h=new Float32Array(N*N),TP=6.2832;
      for(const [kx,kz,a,p] of W){const dc=Math.cos(TP*kx/N),ds=Math.sin(TP*kx/N);   // 一行里用角度递推,不每格算三角函数
        for(let y=0;y<N;y++){let c=Math.cos(TP*kz*y/N+p),s=Math.sin(TP*kz*y/N+p);
          for(let x=0;x<N;x++){const k=y*N+x;h[k]+=a*c;sx[k]-=a*TP*kx*s;sz[k]-=a*TP*kz*s;const c2=c*dc-s*ds;s=s*dc+c*ds;c=c2;}}}
      let mx=0,mh=0;for(let k=0;k<N*N;k++){mx=Math.max(mx,Math.abs(sx[k]),Math.abs(sz[k]));mh=Math.max(mh,Math.abs(h[k]));}
      const d=new Uint8Array(N*N*4);
      for(let k=0;k<N*N;k++){d[k*4]=Math.round((sx[k]/mx*.5+.5)*255);d[k*4+1]=Math.round((sz[k]/mx*.5+.5)*255);d[k*4+2]=Math.round((h[k]/mh*.5+.5)*255);d[k*4+3]=255;}
      const t=new THREE.DataTexture(d,N,N,THREE.RGBAFormat,THREE.UnsignedByteType);
      t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;
      if(o.renderer)t.anisotropy=Math.min(8,o.renderer.capabilities.getMaxAnisotropy());t.needsUpdate=true;return t;})();

    /* 白沫花纹图:256² 可平铺。R＝泡沫网(两层 Worley 的格子边,越靠边越亮)、G＝大块浓淡、B＝小泡泡(破了就是一个个小黑洞)。
       着色时按「这里有多少沫」去切这张图:沫多＝整片白带小洞,沫少＝只剩一张网,再少＝几道丝,和真浪花散开一样 */
    const fmT=(()=>{const N=256,d=new Uint8Array(N*N*4);let sd=29;const r=()=>(sd=(sd*16807)%2147483647)/2147483647;
      const wor=n=>{const P=new Float32Array(n*n*2);for(let k=0;k<n*n*2;k++)P[k]=r();const cs=N/n,o1=new Float32Array(N*N),o2=new Float32Array(N*N);
        for(let y=0;y<N;y++)for(let x=0;x<N;x++){const cx=Math.floor(x/cs),cy=Math.floor(y/cs);let f1=9,f2=9;
          for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const gx=cx+i,gy=cy+j,k=((gy%n+n)%n)*n+((gx%n+n)%n);
            const dd=Math.hypot((gx+P[k*2])*cs-x-.5,(gy+P[k*2+1])*cs-y-.5)/cs;if(dd<f1){f2=f1;f1=dd;}else if(dd<f2)f2=dd;}
          o1[y*N+x]=f1;o2[y*N+x]=f2-f1;}return [o1,o2];};
      const vt=n=>{const g=new Float32Array(n*n);for(let k=0;k<n*n;k++)g[k]=r();return (x,y)=>{x*=n/N;y*=n/N;const xi=Math.floor(x),yi=Math.floor(y),fx=x-xi,fy=y-yi,
        ux=fx*fx*(3-2*fx),uy=fy*fy*(3-2*fy),G=(a,b)=>g[((b%n+n)%n)*n+((a%n+n)%n)],a=G(xi,yi),b=G(xi+1,yi),c=G(xi,yi+1),e=G(xi+1,yi+1);
        return a+(b-a)*ux+(c-a)*uy+(a-b-c+e)*ux*uy;};};
      const [,e1]=wor(9),[,e2]=wor(23),[a3]=wor(61),v1=vt(4),v2=vt(8),v3=vt(16);
      for(let k=0;k<N*N;k++){const x=k%N,y=(k/N)|0,lace=Math.min(1,.62*Math.exp(-e1[k]/.11)+.45*Math.exp(-e2[k]/.13));
        const blob=.5*v1(x,y)+.3*v2(x,y)+.2*v3(x,y),bub=1-Math.min(1,Math.max(0,(a3[k]-.18)/.2));
        d[k*4]=lace*255+.5|0;d[k*4+1]=blob*255+.5|0;d[k*4+2]=bub*255+.5|0;d[k*4+3]=255;}
      const t=new THREE.DataTexture(d,N,N,THREE.RGBAFormat,THREE.UnsignedByteType);
      t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;
      if(o.renderer)t.anisotropy=Math.min(8,o.renderer.capabilities.getMaxAnisotropy());t.needsUpdate=true;return t;})();

    /* 岛边距离图:中间那块均匀网格范围内,每格离最近的岛/栈道多远(0–12 m);浪离岸压小、岸边起白沫 */
    let landT=new THREE.DataTexture(new Uint8Array([255]),1,1,THREE.RedFormat,THREE.UnsignedByteType);landT.needsUpdate=true;
    const landB=new THREE.Vector4(0,0,0,0);let landOn=0;
    if((o.land&&o.land.length)||(o.caps&&o.caps.length)){
      const N=256,half=CORE*STEP,x0=C.x-half,z0=C.z-half,sz=half*2,d=new Uint8Array(N*N);
      for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=x0+(i+.5)/N*sz,z=z0+(j+.5)/N*sz;let m=12;
        for(const l of o.land||[])m=Math.min(m,Math.hypot(x-l.x,z-l.z)-l.r);
        for(const [ax1,az1,ax2,az2,hw] of o.caps||[]){const dx=ax2-ax1,dz=az2-az1,h=Math.max(0,Math.min(1,((x-ax1)*dx+(z-az1)*dz)/(dx*dx+dz*dz||1)));
          m=Math.min(m,Math.hypot(x-ax1-dx*h,z-az1-dz*h)-hw);}
        d[j*N+i]=Math.round(Math.max(0,Math.min(12,m))/12*255);}
      landT=new THREE.DataTexture(d,N,N,THREE.RedFormat,THREE.UnsignedByteType);landT.magFilter=landT.minFilter=THREE.LinearFilter;landT.needsUpdate=true;
      landB.set(x0,z0,1/sz,1/sz);landOn=1;}

    const sky=o.sky||{},lamps=(o.lamps||[]).map(p=>new THREE.Vector3(p[0],p[1],p[2])),lampP=[0,1,2,3,4,5].map(()=>new THREE.Vector3());
    const U={t:{value:0},amp:{value:amp},wv:{value:wv},wq:{value:wq},landT:{value:landT},landB:{value:landB},landOn:{value:landOn},
      imp:{value:[new THREE.Vector4(0,0,-99,0),new THREE.Vector4(0,0,-99,0)]},impF:{value:new THREE.Vector2(1,1)},bA:{value:new THREE.Vector3()},bB:{value:new THREE.Vector3()},bR:{value:new THREE.Vector2(1,0)},
      rip:{value:rip},fmT:{value:fmT},det:{value:new THREE.Vector3(.62,.42,.9)},moon:{value:(o.moon||new THREE.Vector3(0,.5,-1)).clone().normalize()},
      key:{value:(o.key||new THREE.Vector3(0,1,0)).clone().normalize()},
      top:{value:col(sky.top||0x070F33)},mid:{value:col(sky.mid||0x16245E)},hor:{value:col(sky.hor||0x3E58A0)},
      deep:{value:col(o.deep||0x0F2160)},sssC:{value:col(0x2A8296)},glintC:{value:col(0xFFF0C8)},foamC:{value:col(0xA4B2D6)},aerC:{value:col(0x1E5A78)},
      lampP:{value:lampP},lampN:{value:0},lampC:{value:col(0xFFC878)},glFar:{value:.5}};
    const SEG=`vec3 segQ(vec3 p,vec3 a,vec3 b){vec3 ba=b-a;float h=clamp(dot(p-a,ba)/max(dot(ba,ba),1e-4),0.,1.);return a+ba*h;}`;
    const mat=new THREE.ShaderMaterial({fog:true,uniforms:THREE.UniformsUtils.merge([THREE.UniformsLib.fog,{}]),
      vertexShader:`uniform float t,amp,landOn;uniform vec4 wv[8];uniform float wq[8];uniform sampler2D landT;uniform vec4 landB;
        uniform vec4 imp[2];uniform vec2 impF;uniform vec3 bA,bB;uniform vec2 bR;
        attribute float cell;
        varying vec3 vW;varying vec2 vSl;varying float vF,vH,vL;
        #include <fog_pars_vertex>
        ${SEG}
        void main(){
          vec3 P=(modelMatrix*vec4(position,1.)).xyz;vec2 x0=P.xz;
          float land=12.;
          if(landOn>.5){vec2 u=(x0-landB.xy)*landB.zw;if(u.x>0.&&u.y>0.&&u.x<1.&&u.y<1.)land=texture(landT,u).r*12.;}
          vL=land;
          float Am=amp*mix(.22,1.,smoothstep(.4,9.,land));
          vec3 d=vec3(0.);float nx=0.,nz=0.,ny=1.,jxx=1.,jzz=1.,jxz=0.;
          for(int i=0;i<8;i++){
            vec2 D=wv[i].xy;float k=wv[i].z,a=wv[i].w*Am*clamp((6.2832/(k*cell)-3.)*.5,0.,1.);   // 一个波长不到 3 格的浪关掉
            float w=sqrt(9.8*k),ph=k*dot(D,x0)-w*t+float(i)*1.913,S=sin(ph),Cs=cos(ph),q=wq[i],wa=k*a;
            d.x+=q*a*D.x*Cs;d.z+=q*a*D.y*Cs;d.y+=a*S;
            nx-=D.x*wa*Cs;nz-=D.y*wa*Cs;ny-=q*wa*S;
            jxx-=q*wa*D.x*D.x*S;jzz-=q*wa*D.y*D.y*S;jxz-=q*wa*D.x*D.y*S;}
          vec2 sl=vec2(-nx,-nz)/ny;
          vF=1.-smoothstep(.4,.66,jxx*jzz-jxz*jxz);   // 浪尖挤到一起
          for(int j=0;j<2;j++){vec4 I=imp[j];float F=j==0?impF.x:impF.y;float tau=t-I.z;
            if(I.w>0.&&tau>0.&&tau<45.){vec2 dv=x0-I.xy;float r=length(dv)+.01;vec2 dir=dv/r;float yy=0.,dr=0.;
              for(int m=0;m<3;m++){float k=m==0?.55:m==1?1.05:2.;float om=sqrt(9.8*k),fr=.5*om/k*tau;   // 波群按群速度往外走
                float env=exp(-pow((r-fr)/(2.2+fr*.45),2.))*smoothstep(0.,.6,tau)*exp(-tau*.06);
                float am=I.w*(m==0?.42:m==1?.26:.12)*env*inversesqrt(1.+r*.22)*clamp((6.2832/(k*cell)-3.)*.5,0.,1.);
                float ph=k*r-om*tau;yy+=am*cos(ph);dr-=am*k*sin(ph);}
              float g=exp(-r*r/20.),cr=-I.w*1.1*sin(tau*3.2)*exp(-tau*1.4);   // 砸下去先塌一个坑,再鼓回来
              yy+=cr*g;dr+=cr*g*(-r/10.);
              d.y+=yy*F;sl+=dir*dr*F;}}
          if(bR.y>0.){vec3 pp=vec3(x0.x,0.,x0.y),dd=pp-segQ(pp,bA,bB);float dB=length(dd)+.01,s=bR.x+1.2;   // 鲸鱼身子顶起一圈水
            float m=bR.y*.32*exp(-dB*dB/(s*s));d.y+=m;sl+=dd.xz/dB*(m*-2.*dB/(s*s));}
          vH=d.y;P+=d;vW=P;vSl=sl;
          vec4 mvPosition=viewMatrix*vec4(P,1.);gl_Position=projectionMatrix*mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader:`uniform float t,glFar;uniform vec3 moon,key,top,mid,hor,deep,sssC,glintC,foamC,aerC,lampC,det;
        uniform sampler2D rip,fmT;uniform vec4 imp[2];uniform vec2 impF;uniform vec3 bA,bB;uniform vec2 bR;uniform vec3 lampP[6];uniform int lampN;
        varying vec3 vW;varying vec2 vSl;varying float vF,vH,vL;
        #include <common>
        #include <fog_pars_fragment>
        ${SEG}
        float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
          return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
        vec3 skyC(vec3 d){float y=max(d.y,0.);vec3 c=mix(hor,mid,smoothstep(0.,.18,y));c=mix(c,top,smoothstep(.18,.75,y));
          float m=max(dot(d,moon),0.);return c+vec3(.55,.62,.85)*pow(m,24.)*.5+vec3(.3,.36,.6)*pow(m,4.)*.12;}
        float ggx(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(3.1416*d*d);}
        void main(){
          vec3 E=cameraPosition-vW;float dist=length(E);vec3 V=E/dist;vec2 p=vW.xz;
          vec4 r1=texture(rip,p*.111+vec2(.052,.018)*t),r2=texture(rip,p*.303+vec2(-.04,.083)*t);
          float n1=vn(p*.55+t*.05),n2=r1.z*.55+r2.z*.45;
          vec4 fA=texture(fmT,p*.071+vec2(.010,.004)*t),fB=texture(fmT,p*.183+vec2(-.006,.012)*t);
          float pat=(fA.r*.72+fA.g*.28-fA.b*.32)*.62+(fB.r*.72+fB.g*.28-fB.b*.32)*.38;   // 白沫花纹:网边高、泡泡低
          float cov=0.,slick=0.,aer=0.,fresh=0.;   // cov 这里有多少沫;aer 水下气泡把水照青
          for(int j=0;j<2;j++){vec4 I=imp[j];float F=j==0?impF.x:impF.y;float tau=t-I.z;
            if(I.w>0.&&tau>0.&&tau<45.){float r=length(p-I.xy),R=I.w*(3.+10.*(1.-exp(-tau/1.3)));
              float rn=r/max(R,.1)+(n1-.5)*.3+(fA.g-.5)*.35,W=F*min(I.w,1.),age=exp(-tau/6.);
              float disk=1.-smoothstep(.62,1.02,rn),ring=exp(-pow((rn-.94)/.1,2.));
              float ci=W*(disk*(.3+.62*age)+ring*.45*exp(-tau/5.))*(1.-smoothstep(22.,40.,tau));
              cov=1.-(1.-cov)*(1.-clamp(ci,0.,1.));fresh=max(fresh,W*disk*exp(-tau/2.));
              aer+=W*(1.-smoothstep(.4,1.1,rn))*exp(-tau/5.);
              slick+=W*(1.-smoothstep(R,R+5.,r))*exp(-tau/16.);}}   // 砸过的地方留一片油亮的平水
          if(bR.y>0.){vec3 pp=vec3(p.x,0.,p.y);float dB=length(pp-segQ(pp,bA,bB))-bR.x+(n2-.5)*1.2;
            float cb=bR.y*((1.-smoothstep(-.4,1.3,dB))*.88+(1.-smoothstep(.8,5.,dB))*.3);
            cov=1.-(1.-cov)*(1.-clamp(cb,0.,1.));aer+=bR.y*(1.-smoothstep(0.,4.,dB));fresh=max(fresh,bR.y*(1.-smoothstep(-.4,1.,dB)));}
          float ci=(1.-smoothstep(.25,1.5,vL+(n1-.5)*.8))*.9+(1.-smoothstep(1.2,4.5,vL))*smoothstep(.62,.85,sin(vL*2.1-t*1.2+n1*4.)*.5+.5)*.5;   // 岛边
          cov=1.-(1.-cov)*(1.-clamp(ci,0.,1.));
          cov=1.-(1.-cov)*(1.-vF*.62);   // 浪尖
          float foam=smoothstep(1.-cov-.05,1.-cov+.09,pat)*(.55+.45*cov);
          aer=clamp(aer,0.,1.);
          float fade=1./(1.+dist*.03);
          vec2 sl=vSl+((r1.xy-.5)*det.x+(r2.xy-.5)*det.y)*fade*(1.-clamp(slick,0.,1.)*.8);
          vec3 N=normalize(vec3(-sl.x,1.,-sl.y));
          float NV=max(dot(N,V),.001),F=.02+.98*pow(1.-NV,5.);
          vec3 R=reflect(-V,N);R.y=abs(R.y);
          vec3 refl=skyC(R);
          vec3 body=deep*(.55+.45*max(dot(N,key),0.));
          float back=pow(max(dot(-V,normalize(vec3(moon.x,0.,moon.z))),0.),3.);   // 迎着月亮看,浪尖透光
          body+=sssC*back*clamp(vH*1.4+.35,0.,1.)*.35;
          body+=aerC*aer*(.45+.55*max(dot(N,key),0.));   // 水下一团气泡:水变浅、发青
          vec3 c=mix(body,refl,F);
          vec3 Hm=normalize(moon+V);float NH=max(dot(N,Hm),0.),Fm=.02+.98*pow(1.-max(dot(V,Hm),0.),5.);
          vec3 spec=glintC*ggx(NH,mix(.045,.16,smoothstep(3.,120.,dist)))*Fm*(.045/max(NV,.12));   // 月光带:远处更粗糙,光带拉长
          vec3 Ns=normalize(vec3(-(sl.x+(r2.x-.5)*det.z),1.,-(sl.y+(r2.y-.5)*det.z)));
          spec+=glintC*pow(max(dot(Ns,Hm),0.),1400.)*2.5*(1.-smoothstep(12.,60.,dist))*smoothstep(.9,.985,NH);   // 光带里近处一颗颗闪点
          for(int i=0;i<6;i++){if(i>=lampN)break;vec3 Lp=lampP[i]-vW;float ld=length(Lp);vec3 Hl=normalize(Lp/ld+V);   // 灯的倒影:竖着的一道暖光
            spec+=lampC*ggx(max(dot(N,Hl),0.),.09)*(.02+.98*pow(1.-max(dot(V,Hl),0.),5.))*.5/(1.+ld*ld*.015);}
          spec*=1.-foam;
          vec3 fc=foamC*(.32+.68*max(dot(N,key),0.))*(.72+.28*pat+.3*fresh)+foamC*back*.3;
          c=mix(c+spec,fc,foam*.9);
          gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
          #if defined(USE_FOG)&&!defined(FOG_EXP2)
            float ff=smoothstep(fogNear,fogFar,vFogDepth);vec3 g=spec;gl_FragColor.rgb+=ff*glFar*pow(g/(1.+g),vec3(.4545));   // 雾里也留一半月光带,一直铺到天边
          #endif
        }`});
    Object.assign(mat.uniforms,U);
    const mesh=new THREE.Mesh(geo,mat);mesh.frustumCulled=false;mesh.renderOrder=-1;

    /* CPU 这边也能问「这里水面多高」(只算 Gerstner,不算涟漪) */
    function height(x,z,t){let y=0;for(let i=0;i<8;i++){const v=wv[i],k=v.z;y+=v.w*amp*Math.sin(k*(v.x*x+v.y*z)-Math.sqrt(9.8*k)*t+i*1.913);}return y;}
    function tick(sec,cam){U.t.value=sec;
      if(lamps.length&&cam){const cp=cam.position;lamps.sort((a,b)=>a.distanceToSquared(cp)-b.distanceToSquared(cp));   // 离镜头最近的 6 盏灯给倒影
        const k=Math.min(6,lamps.length);for(let i=0;i<k;i++)lampP[i].copy(lamps[i]);U.lampN.value=k;}}
    function impact(i,x,z,t0,s,f){U.imp.value[i].set(x,z,t0,s);U.impF.value.setComponent(i,f==null?1:f);}
    function body(a,b,r,act){U.bA.value.copy(a);U.bB.value.copy(b);U.bR.value.set(r,act);}
    return {mesh,mat,tick,impact,body,height,U};
  }
  (root.V2=root.V2||{}).ocean=ocean;
})(typeof window!=='undefined'?window:globalThis);
