// 参数曲面按远近绘制，山体静止时只更新上层的旗帜和气球。
(() => {
  const canvas = document.getElementById('ridge');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const sky = canvas.closest('.sky');
  const base = document.createElement('canvas');
  base.className = 'landscape';
  const land = base.getContext('2d');
  if (!land) return;
  canvas.before(base);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const {sin,cos,exp,PI,min,max,round} = Math;
  const clamp = (v,a,b) => max(a,min(v,b));
  const bell = x => exp(-x*x);
  const peak = (x,z,u,v,w,d,h) => h * bell((x-u)/w) * bell((z-v)/d);
  const light = ['#1226a4','#1d43ec','#537cff','#acc6ff','#deebff','#ffffff'];
  const night = ['#0b1232','#0f216a','#183db0','#2856e7','#6089ff','#b5d6ff'];
  let scene, started=false;
  function enableScene() {
    if(started || small) return;
    started=true;
    import('/trail-blazer/site/js/bricks.js').then(({makeBricks})=>{
      scene=makeBricks(canvas.parentElement);
      if(scene) reset();
    }).catch(()=>{ scene=null; });
  }
  let dark, small, aspect, visible = false, frame = 0, previous = 0, time = 0;
  let yaw = 0, pitch = 0, targetX = 0, targetY = 0, drag, lift = 0, near = 0;
  function height(x,z) {
    const p = x + sin(10*z-3)*33 + sin(23*z-7)*9;
    const mass = peak(p,z,535,.30,116,.265,209)
      + peak(p,z,667,.26,83,.19,60)
      + peak(x,z,294,.38,125,.24,105)
      + peak(x,z,840,.24,138,.24,163)
      + peak(x,z,158,.72,134,.24,113)
      + peak(p,z,468,.77,164,.19,90)
      + peak(p,z,751,.66,145,.20,148)
      + peak(x,z,940,.84,152,.23,160);
    const ridges = sin(p*.063+z*5)*.048 + sin(p*.126-z*8)*.022 + sin(p*.224+z*7)*.009;
    return mass*(1+ridges) + 7*cos(.03*x-6*z) + 6*sin(.047*x+z*9);
  }
  // 一行对应一条山体等深线。预计算切线、侧光与空气透视。
  const rows = [];
  const shades = colors => Array.from({length:101},(_,step)=>{
    const i=min(4,Math.floor(step/20));
    const [a,b]=[colors[i],colors[i+1]].map(color=>parseInt(color.slice(1),16));
    return 'rgb('+[16,8,0].map(n=>round(((a>>n)&255)*(1-step/20+i)+((b>>n)&255)*(step/20-i))).join(',')+')';
  });
  const dayPalette=shades(light), nightPalette=shades(night);
  let tip;
  for (let i=0; i<=92; i++) {
    const z = i/92, scale = 1+(z-.30)*.49;
    const row = {z, points:[]};
    for (let x=-260; x<=1200; x+=4) {
      const h = height(x,z);
      const dx = (height(x+3,z)-height(x-3,z))/6;
      const dz = (height(x,z+.01)-height(x,z-.01))/10;
      const sun = (.53+.84*dx-.19*dz)/Math.hypot(1,dx,dz);
      const tone = clamp(.43+sun*.55+h*.0014-z*.23,0,1);
      const point = {x:510+(x-510)*scale,y:259+164*z-h*scale,tone};
      if (!tip || point.y<tip.y) tip = {...point,z};
      row.points.push(point);
    }
    rows.push(row);
  }
  // 视线横移时，前景和远景朝相反方向移动。
  const shift = z => (z-.49)*yaw*55;
  const rise = z => (z-.49)*pitch*24;
  function routePoint(x,z) {
    const scale = 1+(z-.3)*.49;
    return [510+(x-510)*scale+shift(z),259+164*z-height(x,z)*scale+rise(z)];
  }
  function circle(c,x,y,r,fill) {
    c.beginPath(); c.arc(x,y,r,0,2*PI); c.fillStyle = fill; c.fill();
  }
  function landscape() {
    const c = land;
    c.clearRect(0,0,920,340);
    c.lineJoin = 'round';
    const palette = dark ? nightPalette : dayPalette;
    // 远方两道淡色山脊
    for (let n=0;n<2;n++) {
      c.beginPath();
      for (let x=-5;x<=930;x+=3) {
        const u=x+yaw*(33-14*n);
        const y=245+20*n-peak(u,0,222+94*n,0,94,1,85)-peak(u,0,738+62*n,0,152,1,139)
          -11*sin(u*.041+n*3)-4*cos(u*.094)-2*sin(u*.23);
        c.lineTo(x,y-pitch*7);
      }
      c.lineTo(930,350); c.lineTo(0,350);
      c.fillStyle = (dark?['#1c284d','#20387c']:['#dfe9ff','#cbdcff'])[n]; c.fill();
    }
    for (const {points,z} of rows) {
      const ox=shift(z), oy=rise(z);
      const fill = c.createLinearGradient(0,0,920,0);
      c.beginPath();
      for (let i=0; i<points.length; i++) {
        const {x,y,tone}=points[i];
        const px=x+ox;
        c.lineTo(px,y+oy);
        if (px < -14 || px > 934) continue;
        if (i%3===0) fill.addColorStop(clamp(px/920,0,1),palette[round(tone*100)]);
      }
      // 只铺到下一条等深线下方，避免重复填满视口。
      for (let i=points.length-1; i>=0; i-=4) {
        const p=points[i];
        c.lineTo(p.x+ox,p.y+oy+38);
      }
      c.fillStyle = fill; c.fill();
      c.beginPath();
      for(const p of points) if(p.x+ox>-14 && p.x+ox<934) c.lineTo(p.x+ox,p.y+oy);
      c.strokeStyle = dark?'rgba(142,185,255,.60)':'rgba(30,65,222,.70)';
      c.lineWidth = small ? 1.5 : .97;
      c.stroke();
    }
    const summit=[tip.x+shift(tip.z),tip.y+rise(tip.z)];
    const stops = [[235,.85],[265,.68],[319,.56],[376,.456],[462,.466],[526,.438],[497,.402]].map(([x,z])=>routePoint(x,z));
    stops.push(summit);
    const path = new Path2D();
    path.moveTo(-20,360);
    let [x0,y0]=[0,360];
    for (const [x,y] of stops.slice(0,5)) {
      const mid = x0+(x-x0)*.52;
      path.bezierCurveTo(mid,y0,mid,y,x,y);
      x0=x; y0=y;
    }
    // 山顶的折返路用连续切线，避免转弯处出现尖角。
    const [bend,pass]=stops.slice(5);
    path.bezierCurveTo(x0+24,y0,bend[0],bend[1]+13,...bend);
    path.bezierCurveTo(bend[0],bend[1]-16,pass[0],pass[1]+12,...pass);
    path.bezierCurveTo(pass[0],pass[1]-12,summit[0]-3,summit[1]+11,...summit);
    c.lineWidth=small?9:5; c.strokeStyle='#fff'; c.stroke(path);
    c.setLineDash([6,5]); c.strokeStyle='#18234d'; c.lineWidth=small?4:2.2; c.stroke(path); c.setLineDash([]);
    for (const i of [2,4,7]) {
      const [x,y] = stops[i];
      circle(c,x,y,small?10:7,'#fff');
      circle(c,x,y,small?7:5,'#1a2758');
      circle(c,x,y,small?4:3,i===7?'#ff5a27':'white');
    }
  }
  function emblem(c,x,y,r) {
    c.beginPath();
    c.moveTo(x,y-r);
    for (let i=0;i<4;i++) {
      const a = i*PI/2;
      c.quadraticCurveTo(x+.12*r*(sin(a)+cos(a)),y+.12*r*(sin(a)-cos(a)),x+r*cos(a),y+r*sin(a));
    }
    c.fillStyle='white'; c.fill();
  }
  function flag(t) {
    ctx.save();
    ctx.translate(tip.x+shift(tip.z),tip.y+rise(tip.z)-5);
    const scale=min(1.06,(tip.y-11)/58);
    ctx.scale(scale*clamp(aspect,.73,1.14),scale);
    ctx.fillStyle=dark?'#b8cdf8':'#152044'; ctx.fillRect(-1.4,-55,2.8,55);
    circle(ctx,0,-56,2.5,ctx.fillStyle);
    const wave = x => 3.3*sin(x*.112-t*2.7)*(x/56+.45);
    const silk = ctx.createLinearGradient(0,0,56,0);
    ['#ff4a12','#ff7f3c','#ff531a','#dc3218','#ff692f'].forEach((color,i)=>silk.addColorStop(i/4,color));
    ctx.beginPath();
    for(let x=1;x<=57;x++) ctx.lineTo(x,-54+wave(x));
    for(let x=57;x>=1;x--) ctx.lineTo(x,-24+wave(x));
    ctx.fillStyle=silk; ctx.fill();
    emblem(ctx,20,-39+wave(20),10.5);
    ctx.restore();
  }
  function balloon(t) {
    ctx.save();
    ctx.translate(808-16*yaw+sin(t*.65)*4,78-10*pitch+sin(t*1.1)*5);
    ctx.scale(clamp(aspect,.67,1.14),1);
    ctx.scale(.68,.68);
    ctx.rotate(.09+sin(t)*.045);
    ctx.lineWidth=1.4; ctx.strokeStyle=dark?'#a6bef7':'#172659';
    ctx.stroke(new Path2D('M-8 22L-5 37M8 22L5 37'));
    ctx.fillStyle='#142050'; ctx.fillRect(-6,35,12,9);
    ctx.fillStyle='#ff662d'; ctx.fillRect(-6,35,12,5);
    const envelope = new Path2D('M0 -39 C-30 -39 -39 -9 -23 11 L-9 29 H9 L23 11 C39 -9 30 -39 0 -39Z');
    const shade=ctx.createRadialGradient(-13,-26,0,0,-7,37);
    ['#86baff','#365fff','#1941ed','#102b9d'].forEach((v,i)=>shade.addColorStop(i/3,v));
    ctx.fillStyle=shade; ctx.fill(envelope);
    ctx.fillStyle='#f3f7ff';
    for(let i=0;i<2;i++) {
      ctx.scale(-1,1);
      ctx.fill(new Path2D('M2 -39 Q36 -34 9 28 H6 Q22 -36 2 -39'));
    }
    emblem(ctx,0,-10,13);
    ctx.restore();
  }
  // 三块积木共用斜投影和光源。光标靠近时，上层两件的底面对齐底座凸点。
  const plastics=[
    ['#a2c8ff','#587fff','#2c55ff','#173ed6','#0e218d'],
    ['#fff7b2','#ffdb58','#ffbb10','#f59b06','#d06910'],
    ['#ffd5ad','#ff996b','#ff6733','#ec3c0a','#af2916']
  ];
  function brick(col,row,paint,angle,h) {
    const [shine,top,face,edge,shade]=plastics[paint];
    const pitch=.445;
    const a=cos(angle)*39, b=sin(angle)*39;
    const project=(x,y)=>[x*a-y*b,(x*b+y*a)*pitch];
    const p=project(0,0),q=project(col,0),r=project(col,row),s=project(0,row);
    const down=([x,y])=>[x,y+h];
    function plane(points,from,to,start,end) {
      const g=ctx.createLinearGradient(...start,...end);
      g.addColorStop(0,from);g.addColorStop(1,to);
      ctx.fillStyle=g;
      ctx.strokeStyle=g;
      ctx.beginPath();
      for(const [x,y] of points) ctx.lineTo(x,y);
      ctx.closePath();ctx.lineJoin='round';ctx.lineWidth=5;
      ctx.stroke();ctx.fill();
    }
    plane([s,r,down(r),down(s)],face,edge,s,down(r));
    plane([q,r,down(r),down(q)],edge,shade,q,down(r));
    plane([p,q,r,s],top,face,p,r);
    ctx.lineWidth=1.45;ctx.strokeStyle=shine;
    ctx.beginPath();ctx.moveTo(...p);ctx.lineTo(...s);ctx.lineTo(...r);ctx.stroke();
    if(!paint) {
      ctx.save();
      ctx.translate(s[0]+a,s[1]+b*pitch+h/2);
      ctx.transform(a/39,b/39*pitch,0,1,0,0);
      emblem(ctx,0,0,13);
      ctx.restore();
    }
    for(let y=.5;y<row;y++) for(let x=.5;x<col;x++) {
      const [u,v]=project(x,y);
      const fill=ctx.createLinearGradient(u-12,v,u+12,v);
      [edge,top,face,edge].forEach((c,i)=>fill.addColorStop(i/3,c));
      ctx.fillStyle='#23164332';
      ctx.beginPath();ctx.ellipse(u+2,v+2,12,5.4,0,0,PI*2);ctx.fill();
      ctx.fillStyle=fill;
      ctx.beginPath();ctx.ellipse(u,v,11,5,0,0,PI*2);ctx.fill();
      ctx.fillRect(u-11,v-7,22,7);
      ctx.fillStyle=top;ctx.strokeStyle=shine;ctx.lineWidth=1;
      ctx.beginPath();ctx.ellipse(u,v-7,11,5,0,0,PI*2);ctx.fill();ctx.stroke();
    }
  }
  function assembly(t) {
    const spread=1-lift;
    const angle=.59+.15*sin(t*.8)+yaw*.24;
    const a=cos(angle)*39,b=sin(angle)*39;
    ctx.save();
    ctx.translate(259-yaw*18,84+lift*22-pitch*9+sin(t*1.45)*4);
    ctx.scale(clamp(aspect,.68,1.06),1);
    brick(2,2,0,angle,39);
    ctx.save();
    ctx.translate(-85*spread,70*spread-37*lift);
    ctx.rotate(-.23*spread);
    brick(2,1,1,angle+.4*spread,32);
    ctx.restore();
    ctx.save();
    ctx.translate((a-b)*lift+(101+sin(t)*6)*spread,(-40+.445*(a+b))*lift+(-33+cos(t*1.6)*5)*spread);
    ctx.rotate(.28*spread);
    brick(1,1,2,angle,35);
    ctx.restore();
    ctx.restore();
  }
  function render(now) {
    frame=0;
    const dt=min(.05,(now-previous)/1000);
    if (!reduce.matches && !drag && yaw===targetX && pitch===targetY && lift===near && dt<.031) {
      schedule(); return;
    }
    previous=now;
    const ease=1-exp(-dt*(drag?15:7));
    const approach = (v,to)=>reduce.matches?0:Math.abs(v-to)<.003?to:v+(to-v)*ease;
    const x=approach(yaw,targetX), y=approach(pitch,targetY);
    if(x!==yaw || y!==pitch) {
      yaw=x; pitch=y; landscape();
    }
    lift=approach(lift,near);
    if(!reduce.matches) time+=dt;
    ctx.clearRect(0,0,920,340);
    flag(time);
    if(!small) {
      if(!scene?.draw(time,lift,yaw,pitch)) assembly(time);
      balloon(time);
    }
    ctx.save();
    ctx.translate(661-yaw*20,86-pitch*9);
    ctx.strokeStyle=dark?'#afc5ff':'#203267'; ctx.lineWidth=2; ctx.lineCap='round';
    for(const [x,y,s] of [[0,12,1],[32,-2,.7],[51,14,.5]]) {
      const wing=5+sin(time*2.7+x)*1.7;
      ctx.beginPath();ctx.moveTo(x-10*s,y-wing*s);
      ctx.quadraticCurveTo(x-s*3,y-wing*s,x,y);
      ctx.quadraticCurveTo(x+s*3,y-wing*s,x+10*s,y-wing*s);
      ctx.stroke();
    }
    ctx.restore();
    schedule();
  }
  function schedule() {
    if (!frame && visible && !document.hidden && !reduce.matches) frame=requestAnimationFrame(render);
  }
  function reset() {
    const box=canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    dark=document.documentElement.dataset.theme==='dark';
    small=box.width<410 || box.height<158;
    if(scene) {
      canvas.parentElement.querySelector('.brick-scene').style.display=small?'none':'';
      if(!small) scene.size();
    } else enableScene();
    aspect=box.height*920/(box.width*340);
    const d=min(devicePixelRatio,2,2400/box.width);
    for(const layer of [canvas,base]) {
      layer.width=round(box.width*d);
      layer.height=round(box.height*d);
      layer.getContext('2d').setTransform(layer.width/920,0,0,layer.height/340,0,0);
    }
    if (frame) cancelAnimationFrame(frame);
    previous=-100;
    landscape(); render(performance.now());
  }
  function rest() { targetX=targetY=near=0; }
  sky.addEventListener('pointermove',e=>{
    if (reduce.matches || (drag ? drag.id!==e.pointerId : e.pointerType==='touch')) return;
    const box=canvas.getBoundingClientRect();
    const u=(e.clientX-box.left)/box.width, v=(e.clientY-box.top)/box.height;
    targetX=clamp(drag?drag.x+(u-drag.u)*7:1.1*u-.55,-1.9,1.9);
    targetY=clamp(drag?drag.y+(v-drag.v)*5:v-.5,-1.3,1.3);
    near=clamp(2.3-Math.hypot(u-.30,v*.42-.14)*12,0,1);
  });
  canvas.addEventListener('pointerdown',e=>{
    if (reduce.matches || e.button!==0 || drag) return;
    const box=canvas.getBoundingClientRect();
    drag={id:e.pointerId,x:yaw,y:pitch,u:e.offsetX/box.width,v:e.offsetY/box.height};
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('lostpointercapture',e=>{
    if (e.pointerId===drag?.id) { drag=null; rest(); }
  });
  sky.addEventListener('pointerleave',()=>{ if(!drag) rest(); });
  new IntersectionObserver(([entry])=>{ visible=entry.isIntersecting; schedule(); }).observe(canvas);
  new ResizeObserver(reset).observe(canvas);
  new MutationObserver(reset).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  document.addEventListener('visibilitychange',schedule);
  reduce.addEventListener('change',()=>{ rest(); reset(); });
})();
