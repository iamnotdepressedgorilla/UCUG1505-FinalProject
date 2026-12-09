import * as T from 'three';
import {createInputArt} from 'installation-art';
import {paintTrail} from 'trail-art';
import {TERRAIN_LAYERS} from 'diorama';
import {BODY_RADIUS,BOUNDS,beaconExposure,describeShot,furniturePassage,KINDS,MODEL_SCALE} from 'colony';

const CAMERA = {far:270, chaseDistance:4.65, chaseHeight:2.05, eye:BODY_RADIUS.ball*1.10,firstEye:BODY_RADIUS.ball*1.34, field:54,
  directorFrameRatio:.38, hold:3.4, interruptAfter:.72, maxHold:6.8, eventAge:6, dpi:1.5};
// Openings of the centered ball_home model, in the same units as the camera.
const HOME={beam:2.02*MODEL_SCALE,eaveWidth:4.54*MODEL_SCALE,eaveFront:3.77*MODEL_SCALE,
  insideWidth:4.03*MODEL_SCALE,insideBack:-4.86*MODEL_SCALE,insideFront:3.22*MODEL_SCALE};
const DISPLAY_TITLE='小球世界 · 世界展映';
const DISPLAY_CSS=`*{box-sizing:border-box}html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#092e32}
  #world-film{display:block;position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
  #print{position:absolute;inset:0 auto 25% 0;width:25%;display:grid;grid-template-rows:repeat(3,minmax(0,1fr));pointer-events:none}
  #print canvas{display:block;width:100%;height:100%;min-height:0;min-width:0}
  #print figure{position:relative;margin:0;min-height:0;min-width:0}
  #print figcaption,#closeup-caption{position:absolute;left:6px;right:6px;top:6px;bottom:auto;padding:3px 8px;border-radius:4px;
    font:12px/1.3 "Microsoft YaHei UI","PingFang SC",system-ui,sans-serif;color:#f6f2df;background:#0b2a2ccc;pointer-events:none}
  #print figcaption b{margin-right:.35em;color:#ffd98a}
  #print figcaption span{opacity:.9}
  #keepsake{position:absolute;right:14px;bottom:14px;width:23%;margin:0;border-radius:6px;overflow:hidden;background:#0b2a2c;box-shadow:0 8px 30px #0008;pointer-events:none;
    }
  #keepsake canvas{display:block;width:100%;height:auto;aspect-ratio:3/2}
  #keepsake figcaption{padding:4px 10px;font:12px/1.3 "Microsoft YaHei UI","PingFang SC",system-ui,sans-serif;color:#f6f2df;background:#0b2a2ccc}
  #keepsake figcaption b{margin-right:.4em;color:#ffd98a}
  #keepsake.big{width:52%;right:auto;bottom:auto;left:62.5%;top:50%;transform:translate(-50%,-50%)}
  #closeup-caption{top:auto;bottom:6px;right:auto;width:calc(25% - 12px);font-size:14px;line-height:1.35;color:#fff8e4}`;
// Short labels only — the three prints stay visible; a paragraph would cover them.
const PRINT_CAPTIONS={sound:['声场','现场声音'],video:['光场','桌面俯视'],life:['居民群像','每位居民一个点 · 红＝低落，绿＝开心']};
const tmp=new T.Vector3(), desired=new T.Vector3();
function renderer(canvas){
  const engine=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  engine.outputColorSpace=T.SRGBColorSpace;engine.toneMapping=T.ACESFilmicToneMapping;engine.toneMappingExposure=1.14;
  return engine;
}
// Round 17 (卡顿): adaptive resolution. The game is fill-rate bound (big windows × antialias), so when frames run
// slow the canvas renders at a lower pixel ratio, and goes back up when there is headroom. Steps change at most
// every 1.5 s so the picture never flickers between sizes.
// Round 19: the lowest step (0.7) is gone — it made the picture visibly pixelated / grainy; the 新手教程 never drops.
const QUALITY={steps:[1.5,1.25,1,.85],at:1,ema:16.7,last:0,changed:0};
export function noteFrame(now){
  const q=QUALITY,dt=q.last?now-q.last:16.7;q.last=now;
  if(dt>250)return; // a hidden tab or a pause, not a slow frame
  q.ema+= (dt-q.ema)*.08;
  if(q.ema>26&&q.at<q.steps.length-1&&now-q.changed>2000){q.at++;q.changed=now;}
  else if(q.ema<14&&q.at>0&&now-q.changed>6000){q.at--;q.changed=now;}
}
function resize(engine,w,h,win,full=false){
  const pixelRatio=Math.min(CAMERA.dpi,win.devicePixelRatio||1,QUALITY.steps[full?0:QUALITY.at]);
  if(engine.getPixelRatio()!==pixelRatio)engine.setPixelRatio(pixelRatio);
  engine.getSize(tmp);
  if(tmp.x!==w||tmp.y!==h)engine.setSize(w,h,false);
}
function perspective(fov){return new T.PerspectiveCamera(fov,1,.09,CAMERA.far);}
function aspect(cam,w,h){
  if(cam.aspect!==w/h){cam.aspect=w/h;cam.updateProjectionMatrix();}
}
// Sweep from eye level along the camera arm. Stay under the home's entrance
// beam whenever the sightline crosses its interior, including on the way out.
const OPEN_WALL=1.05;
function clearDistance(state,anchor,dx,dz,maxDistance,rise){
  let distance=maxDistance;
  for(const e of state.entities){
    if(!['home','workshop','tree','monolith'].includes(e.kind) || (e.life>0&&e.age>=e.life))continue;
    const x=e.x-anchor.x,z=e.z-anchor.z,along=x*dx+z*dz,across=x*dz-z*dx;
    const shape=KINDS[e.kind],padding=.10;
    const r=(shape.width?Math.hypot(shape.width,shape.depth)/2:e.radius)+padding;
    if(Math.abs(across)>=r)continue;
    const half=Math.sqrt(r*r-across*across),near=Math.max(0,along-half),far=Math.min(distance,along+half);
    if(far<near)continue;
    for(let t=near;t<=far;t+=.12){
      const px=anchor.x+t*dx,pz=anchor.z+t*dz;
      if(shape.width&&(Math.abs(px-e.x)>shape.width/2+padding||Math.abs(pz-e.z)>shape.depth/2+padding))continue;
      const height=anchor.y+CAMERA.eye+rise*t/maxDistance;
      // The workshop has no roof: a camera above its low walls sees in.
      if(e.kind==='workshop'&&height>OPEN_WALL)continue;
      const aboveDoor=e.kind==='home'&&height+padding>=HOME.beam&&
        Math.abs(px-e.x)<HOME.eaveWidth+padding&&pz-e.z<HOME.eaveFront+padding;
      if(aboveDoor||!furniturePassage(e,px,pz,padding)){
        distance=Math.min(distance,Math.max(.23,t-.12));break;
      }
    }
  }
  return distance;
}

// Round 19 (字糊): every name tag and head bubble is drawn as page text (DOM) over the 3D view, positioned each frame
// from its 3D sprite. Page text is always at the screen's full sharpness, whatever pixel ratio the 3D canvas drops to
// (the round-17 adaptive resolution renders the 3D at 0.7–1.5×, which is what made the sprite text blurry), and at
// any distance (no texture shrinking). The sprite keeps its place in the scene but is not drawn by WebGL.
const LABEL_SIZE={name:[.5,11,17],bubble:[.4,12.5,18],sign:[.4,12,16]};
function labelLayer(host){
  const layer=document.createElement('div');layer.className='c-labels';layer.setAttribute('aria-hidden','true');
  host.append(layer);
  const pool=new Map(),top=new T.Vector3(),base=new T.Vector3(),ndc=new T.Vector3(),scale=new T.Vector3();
  function element(sprite,info){
    let el=pool.get(sprite.uuid);
    if(!el){el=document.createElement('div');el.innerHTML='<i></i><span></span>';layer.append(el);pool.set(sprite.uuid,el);el._born=performance.now();}
    const key=info.kind+'|'+(info.tone||'')+'|'+(info.icon||'')+'|'+info.text;
    if(el._key!==key){
      el._key=key;el.className='c-label c-label-'+info.kind+(info.tone?' c-tone-'+info.tone:'');
      el.firstChild.textContent=info.icon||'';el.firstChild.hidden=!info.icon;el.lastChild.textContent=globalThis.UCUG_TR?globalThis.UCUG_TR(info.text):info.text;
      el._w=0;el._born=performance.now();el.classList.remove('c-label-in');void el.offsetWidth;el.classList.add('c-label-in');
    }
    return el;
  }
  return {
    // Collect the visible label sprites, hide them from WebGL, and place their page-text twins.
    place(sprites,camera,w,h){
      const seen=new Set(),hidden=[],stack=new Map();
      camera.updateMatrixWorld();
      for(const sprite of sprites){
        const info=sprite.material?.userData?.label;if(!info)continue;
        let shown=sprite.visible;for(let o=sprite.parent;shown&&o;o=o.parent)shown=o.visible;
        hidden.push([sprite,sprite.visible]);sprite.visible=false;
        if(!shown)continue;
        sprite.getWorldPosition(base);sprite.getWorldScale(scale);
        ndc.copy(base).project(camera);if(ndc.z>1||ndc.z<-1||Math.abs(ndc.x)>1.1||Math.abs(ndc.y)>1.1)continue;
        const x=(ndc.x+1)/2*w,y=(1-ndc.y)/2*h;
        top.copy(base);top.y+=scale.y;top.project(camera);
        const px=Math.abs((1-top.y)/2*h-y),[k,lo,hi]=LABEL_SIZE[info.kind]||LABEL_SIZE.bubble;
        const el=element(sprite,info);seen.add(sprite.uuid);
        const size=Math.round(Math.max(lo,Math.min(hi,px*k))*2)/2;
        if(el._size!==size){el._size=size;el.style.fontSize=size+'px';el._w=0;}
        if(!el._w){el.hidden=false;el._w=el.offsetWidth;el._h=el.offsetHeight;}
        el.hidden=false;
        // A head bubble sits above its ball's name tag (same parent), never on top of it.
        const pid=sprite.parent?.uuid,below=stack.get(pid),gap=info.kind==='bubble'?9:2;
        const bottom=below!==undefined?Math.min(y,below-gap):y;
        if(pid)stack.set(pid,bottom-el._h);
        el.style.transform='translate('+Math.round(x-el._w/2)+'px,'+Math.round(bottom-el._h)+'px)';
        el.style.zIndex=String(1000-Math.round(Math.min(999,ndc.z*1000)));
      }
      for(const [id,el] of pool)if(!seen.has(id)){if(!el.hidden)el.hidden=true;}
      return hidden;
    },
    dispose(){layer.remove();pool.clear();}
  };
}
export function createExplorer(host,world){
  const canvas=document.createElement('canvas');canvas.setAttribute('aria-label','世界球探索视野');
  host.prepend(canvas);
  const labels=labelLayer(host);
  Object.assign(canvas.style,{width:'100%',height:'100%',position:'absolute',inset:'0',display:'block'});
  const engine=renderer(canvas),camera=perspective(CAMERA.field),aim=new T.Vector3();
  camera.layers.enable(TERRAIN_LAYERS.exploration);
  let view={firstPerson:false,yaw:0,pitch:.18,orbit:0},idleYaw=0,arm=CAMERA.chaseDistance,orbit=0;
  // Suggested route: a line of small dots on the ground that follows the path around buildings,
  // with a soft ring where the suggested action is. A gentle wave runs along the dots toward the goal.
  const guide=new T.Group(),GUIDE={dots:90,spacing:.42,lift:.05,radius:.075};
  const dotGeometry=new T.CircleGeometry(GUIDE.radius,14);dotGeometry.rotateX(-Math.PI/2);
  // Round 19: the route dots and ring ignore the fog and draw on top, so the marker is always visible in fog.
  const dotMaterial=new T.MeshBasicMaterial({color:0xfff6d8,transparent:true,opacity:.9,depthWrite:false,fog:false});
  const ringMaterial=new T.MeshBasicMaterial({color:0xfff1c4,transparent:true,opacity:.85,side:T.DoubleSide,depthWrite:false,fog:false});
  const dots=Array.from({length:GUIDE.dots},()=>{const m=new T.Mesh(dotGeometry,dotMaterial);m.renderOrder=5;guide.add(m);return m;});
  const ring=new T.Mesh(new T.RingGeometry(.42,.5,40).rotateX(-Math.PI/2),ringMaterial);ring.renderOrder=5;guide.add(ring);
  guide.visible=false;let route=null,guideClock=0;
  function placeGuide(from,dt){
    guideClock+=dt;
    // Start the trail at the ball's drawn position, then follow the suggested waypoints.
    const points=[{x:from.x,z:from.z},...route.slice(1)];
    let segment=0,offset=.55,used=0;
    const lengths=points.slice(1).map((p,i)=>Math.hypot(p.x-points[i].x,p.z-points[i].z));
    for(const dot of dots){
      while(segment<lengths.length&&offset>lengths[segment]){offset-=lengths[segment];segment++;}
      if(segment>=lengths.length||(segment===lengths.length-1&&lengths[segment]-offset<.5)){dot.visible=false;continue;}
      const a=points[segment],b=points[segment+1],t=offset/Math.max(lengths[segment],1e-6);
      dot.visible=true;dot.position.set(a.x+(b.x-a.x)*t,GUIDE.lift,a.z+(b.z-a.z)*t);
      const wave=.75+.45*Math.max(0,Math.sin(used*.9-guideClock*5));dot.scale.setScalar(wave);
      offset+=GUIDE.spacing;used++;
    }
    const end=points.at(-1);
    ring.position.set(end.x,GUIDE.lift,end.z);
    const pulse=1+.10*Math.sin(guideClock*3.5);ring.scale.set(pulse,1,pulse);
  }
  world.scene.add(guide);
  // Opening fly-in: the camera drifts down through thick mist over the island and settles behind the
  // world ball. The fog thins as it goes. Skipping jumps straight to the normal chase view.
  let focus=null,lastFocus=null,focusBlend=0;const focusPos=new T.Vector3(),focusAim=new T.Vector3();
  let cinema=null,restView=0;const cinePos=new T.Vector3(),cineAim=new T.Vector3(),chasePos=new T.Vector3(),chaseAim=new T.Vector3(),screen=new T.Vector3();
  const CINE_PATH=[[-34,30,30],[-6,19,34],[24,12,18],[16,6.5,-6]];
  const baseFog=world.scene.fog?.density??.009;
  function cinemaPose(u,b){
    const pts=CINE_PATH.map(p=>new T.Vector3(...p));
    const curve=cinema.curve||(cinema.curve=new T.CatmullRomCurve3(pts,false,'centripetal'));
    const k=u<.5?2*u*u:1-Math.pow(-2*u+2,2)/2;
    curve.getPoint(Math.min(1,k),cinePos);
    cineAim.set(0,k,0).lerp(b,T.MathUtils.smoothstep(k,.45,.95));
  }
  // Compile every shader once while loading, so nothing hitches the first time it comes into view.
  try{world.prewarm?.(engine,camera);}catch{}
  function draw(state,dt){
    noteFrame(performance.now());
    const {clientWidth:w,clientHeight:h}=host;if(!w||!h)return;
    resize(engine,w,h,window,!!state.practice);aspect(camera,w,h);
    const b=world.orb.position,held=state.ball.possessed>0;
    if(held)idleYaw=view.yaw;
    else idleYaw+=Math.atan2(Math.sin(state.ball.heading-idleYaw),Math.cos(state.ball.heading-idleYaw))*(1-Math.exp(-dt*2));
    // The orbit offset swings only the camera around the ball (e.g. to see its face); steering keeps using yaw.
    const wanted=view.orbit||0;
    orbit+=Math.atan2(Math.sin(wanted-orbit),Math.cos(wanted-orbit))*(1-Math.exp(-Math.max(dt,1/60)*6));
    const yaw=(held?view.yaw:idleYaw)+(view.firstPerson?0:orbit), sx=Math.sin(yaw),sz=Math.cos(yaw);
    if(view.firstPerson){
      // A little above the old eye line, and the view rises and falls with every jump.
      const eye=b.y+CAMERA.firstEye+(world.hop||0);
      camera.position.set(b.x,eye,b.z);
      camera.lookAt(b.x+sx*Math.cos(view.pitch),eye+Math.sin(view.pitch),b.z+sz*Math.cos(view.pitch));
    }else{
      const tilt=(view.pitch-.18)*2.2;
      let rise=Math.max(CAMERA.eye,CAMERA.chaseHeight-tilt)-CAMERA.eye;
      let clear=clearDistance(state,b,-sx,-sz,CAMERA.chaseDistance,rise);
      // Hemmed in by walls (e.g. at the workshop bench): lift the camera over them instead of
      // pushing it into the ball, so the player still sees the ball and what it is doing.
      if(clear<CAMERA.chaseDistance*.5){
        const high=rise+3,over=clearDistance(state,b,-sx,-sz,CAMERA.chaseDistance,high);
        if(over>clear+.4){rise=high;clear=over;}
      }
      arm=clear<arm?clear:T.MathUtils.lerp(arm,clear,1-Math.exp(-dt*7));
      const distance=arm;
      camera.position.set(b.x-sx*distance,b.y+CAMERA.eye+rise*distance/CAMERA.chaseDistance,b.z-sz*distance);
      aim.set(b.x+sx*.6,b.y+CAMERA.eye+tilt*.45,b.z+sz*.6);camera.lookAt(aim);
    }
    // Resting in bed: look at the bed from the aisle inside the house rather than from behind the ball.
    const resting=state.ball.resting;
    restView+=((resting&&!view.firstPerson?1:0)-restView)*(1-Math.exp(-Math.max(dt,1/60)*3));
    if(restView>.01){
      const home=state.entities.find(e=>e.kind==='home'&&Math.abs(state.ball.x-e.x)<2.6&&Math.abs(state.ball.z-e.z)<3.4);
      if(home){
        const side=Math.sign(state.ball.x-home.x)||1;
        chasePos.copy(camera.position);
        const back=state.ball.z>home.z?-1:1;
        cinePos.set(home.x+side*.15,b.y+2.05,b.z+back*2.3);cineAim.set(b.x,b.y+.3,b.z);
        camera.position.lerpVectors(chasePos,cinePos,restView);
        chaseAim.copy(aim).lerp(cineAim,restView);camera.lookAt(chaseAim);
      }
    }
    // Tutorial camera move: glide to look at a world point (e.g. where a blind drop in the fog lands), then back.
    focusBlend+=((focus?1:0)-focusBlend)*(1-Math.exp(-Math.max(dt,1/60)*1.9));
    if(focus)lastFocus=focus;
    if(focusBlend>.005&&lastFocus){
      const f=lastFocus,k=T.MathUtils.smootherstep(focusBlend,0,1);
      camera.getWorldDirection(focusAim);chaseAim.copy(camera.position).addScaledVector(focusAim,5);chasePos.copy(camera.position);
      if(f.from)focusPos.set(f.from.x,f.from.y,f.from.z);else focusPos.set(f.x+(f.side??2.2),f.height??5.2,f.z+(f.back??5.4));
      focusAim.set(f.x,f.y??.5,f.z);
      camera.position.lerpVectors(chasePos,focusPos,k);camera.lookAt(chaseAim.lerp(focusAim,k));
      if(f.clearFog&&world.scene.fog)world.scene.fog.density=T.MathUtils.lerp(world.scene.fog.density,.03,k);
    }else if(!focus)lastFocus=null;
    if(cinema){
      // Wall-clock time, so a slow GPU still lands on schedule with the opening lines.
      cinema.t=(performance.now()-cinema.t0)/1000;const u=Math.min(1,cinema.t/cinema.dur);
      chasePos.copy(camera.position);chaseAim.copy(view.firstPerson?b:aim);
      cinemaPose(u,b);
      const land=T.MathUtils.smoothstep(u,.72,1);
      camera.position.copy(cinePos).lerp(chasePos,land);camera.lookAt(cineAim.lerp(chaseAim,land));
      if(world.scene.fog)world.scene.fog.density=T.MathUtils.lerp(.05,baseFog,T.MathUtils.smoothstep(u,0,.55));
      if(u>=1){cinema.done?.();cinema=null;if(world.scene.fog)world.scene.fog.density=baseFog;}
    }
    const family3d=!!state.ended&&state.ending?.id==='family'&&!state.cutscene;
    if(family3d){
      // Round 34: steady, warm front-facing framing of the dedicated 3D Family meadow clearing (gentle horizontal sway so all 6 happy faces + World Orb stay clearly in view!)
      const ft=performance.now()/1000,ang=Math.sin(ft*.22)*.38;
      const rad=5.35,hCam=2.05;
      camera.position.set(Math.sin(ang)*rad,hCam,Math.cos(ang)*rad+.25);
      aim.set(0,.58,-.25);camera.lookAt(aim);
      if(world.scene.fog)world.scene.fog.density=.004;
    }
    world.orb.visible=(family3d||focusBlend>.5||!view.firstPerson&&arm>BODY_RADIUS.ball*1.4)&&!world.hideOrb; // Round 20: not in a memory unless it was there
    guide.visible=!!route&&route.length>1&&!state.ended;
    if(guide.visible)placeGuide(b,dt);
    world.cullBubbles?.(camera);
    const hidden=world.labelSprites?labels.place(family3d?[]:world.labelSprites(),camera,w,h):[];
    try {engine.render(world.scene,camera);} finally {world.orb.visible=true;guide.visible=false;for(const [s,v] of hidden)s.visible=v;}
  }
  return {draw,
    info:()=>({calls:engine.info.render.calls,triangles:engine.info.render.triangles,geometries:engine.info.memory.geometries,textures:engine.info.memory.textures,programs:engine.info.programs?.length,pixelRatio:engine.getPixelRatio(),frameMs:+QUALITY.ema.toFixed(1)}),
    playCinema(seconds=11,done){cinema={t:0,t0:performance.now(),dur:seconds,done};},
    stopCinema(){if(!cinema)return;const d=cinema.done;cinema=null;if(world.scene.fog)world.scene.fog.density=baseFog;d?.();},
    get cinema(){return cinema?Math.min(1,cinema.t/cinema.dur):null;},
    focusOn(point){focus=point&&Number.isFinite(point.x)&&Number.isFinite(point.z)?{...point}:null;},
    get focused(){return focusBlend;},
    // Where the world ball is on screen (CSS pixels), for the tutorial arrow.
    ballScreen(){
      const r=host.getBoundingClientRect();screen.copy(world.orb.position);screen.y+=BODY_RADIUS.ball*2.3;screen.project(camera);
      return screen.z>1?null:{x:r.left+(screen.x+1)/2*r.width,y:r.top+(1-screen.y)/2*r.height};
    },
    // Any world point on screen (CSS pixels), for tutorial arrows at targets and residents.
    pointScreen(x,y,z){
      const r=host.getBoundingClientRect();camera.updateMatrixWorld();screen.set(x,y,z);screen.project(camera);
      return screen.z>1||Math.abs(screen.x)>1.05||Math.abs(screen.y)>1.05?null:{x:r.left+(screen.x+1)/2*r.width,y:r.top+(1-screen.y)/2*r.height};
    },
    setView(next){view={...view,...next};},setGuide(next){route=Array.isArray(next)&&next.length>1&&next.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.z))?next:null;},
    dispose(){labels.dispose();world.scene.remove(guide);dotGeometry.dispose();ring.geometry.dispose();dotMaterial.dispose();ringMaterial.dispose();engine.dispose();}};
}

function exhibitionCamera(){
  const cam=new T.OrthographicCamera(-1,1,1,-1,.1,CAMERA.far);
  cam.layers.enable(TERRAIN_LAYERS.exhibition);
  return cam;
}
function fitFilm(cam,w,h,halfHeight){
  const halfWidth=halfHeight*w/h;
  if(cam.top===halfHeight&&cam.right===halfWidth)return;
  cam.top=halfHeight;cam.bottom=-halfHeight;cam.right=halfWidth;cam.left=-halfWidth;cam.updateProjectionMatrix();
}
function fixedCamera(height){
  const cam=exhibitionCamera();
  const elevation=T.MathUtils.degToRad(42),yaw=T.MathUtils.degToRad(12);
  const direction=new T.Vector3(Math.cos(elevation)*Math.sin(yaw),Math.sin(elevation),Math.cos(elevation)*Math.cos(yaw));
  const bounds=new T.Box3(new T.Vector3(BOUNDS.minX,0,BOUNDS.minZ),new T.Vector3(BOUNDS.maxX,height,BOUNDS.maxZ));
  const center=bounds.getCenter(new T.Vector3());
  cam.position.copy(center).add(direction);cam.lookAt(center);cam.updateMatrixWorld();
  const frame=bounds.applyMatrix4(cam.matrixWorldInverse).getSize(new T.Vector3());
  return {cam,fit(w,h){
    const halfHeight=Math.max(frame.y,frame.x*h/w)*.51;
    if(cam.top===halfHeight&&cam.right===halfHeight*w/h)return;
    // Keep the entire meadow between the clipping planes, including on a tall exhibition screen.
    const depthAcrossFrame=halfHeight/Math.tan(elevation);
    const distance=Math.max(46,depthAcrossFrame+2);
    cam.position.copy(center).addScaledVector(direction,distance);
    cam.far=Math.max(CAMERA.far,distance+depthAcrossFrame+height/direction.y+2);
    fitFilm(cam,w,h,halfHeight);
  }};
}
function eventDirector(){
  const camera=exhibitionCamera(),center=new T.Vector3();
  let target=null,hold=0,clock=0,lastId=-1,cycle=0,first=true,settlement=null,roomId=null;
  let wideView=false,endingFocus=null;
  function closest(list,point){
    let choice=null,best=Infinity;
    for(const item of list){const d=Math.hypot(item.x-point.x,item.z-point.z);if(d<best){best=d;choice=item;}}
    return choice;
  }
  function pick(state,event,nearby){
    const sites=state.entities.filter(e=>!e.life||e.age<e.life);
    if(event&&['death','critical','recovery'].includes(event.kind)){
      lastId=event.id;
      target={point:event,follow:event.kind==='death'?null:event.subject,wide:false,weight:event.weight,eventId:event.id};
    }else if(wideView){
      const commons={x:0,z:0,radius:1.8};
      const subject=sites.find(e=>e.id===event?.subject);
      const place=subject||(event?closest(sites,event):nearby?closest(sites,center):[commons,...sites][cycle%(sites.length+1)])||commons;
      if(event)lastId=event.id;
      target={point:place,follow:place.id,wide:true,weight:event?.weight||0,eventId:event?.id||null};
    }else if(nearby){
      const resident=closest(state.residents,center)||state.ball;
      target={point:resident,follow:resident.id,wide:false,weight:0,eventId:null};
    }else if(event){
      lastId=event.id;
      const subject=state.residents.find(p=>p.id===event.subject)||state.entities.find(e=>e.id===event.subject);
      target={point:event,follow:subject?.id,wide:!!subject?.life||subject?.kind==='monolith',weight:event.weight,eventId:event.id};
    }else{
      const busy=state.residents.filter(p=>p.cargo||['build','salvage','repair','gather','visit','warm','service'].includes(p.activity));
      const choices=busy.length?busy:state.residents, resident=choices[cycle%Math.max(1,choices.length)];
      target={point:resident||state.ball,follow:resident?.id,wide:false,weight:0,eventId:null};
    }
    cycle++;hold=0;
  }
  function closingShot(state,dt){
    if(!endingFocus&&state.ending?.id==='extinction'){
      const last=state.deceased?.at(-1)||state.ball;
      endingFocus={x:last.x,z:last.z,size:8};
    }else if(!endingFocus){
      const live=state.entities.filter(e=>!e.life||e.age<e.life);
      const crops=live.filter(e=>e.kind==='tree'||e.kind==='garden');
      const crop=crops.reduce((most,e)=>!most||beaconExposure(state,e)>beaconExposure(state,most)?e:most,null);
      const beacon=closest(live.filter(e=>e.kind==='monolith'),crop||state.ball)||state.ball;
      const home=closest(live.filter(e=>e.kind==='home'),beacon);
      const source=state.ending?.id==='dependence'?beacon:home||state.ball;
      const neighbor=state.ending?.id==='longNight'?beacon:crop||beacon;
      const size=7+Math.hypot(source.x-neighbor.x,source.z-neighbor.z)*.75;
      endingFocus={x:(source.x+neighbor.x)/2,z:(source.z+neighbor.z)/2,size};
    }
    const {x,z,size}=endingFocus;
    // One pull back to the actual ground that figures in this ending. Let
    // the last shot rest here while the next visitor approaches the table.
    const ease=first?1:1-Math.exp(-dt*.65);
    center.lerp(tmp.set(x,.65,z),ease);
    camera.position.lerp(desired.set(x+size*.35,.65+size*.64,z+size),ease);
    camera.lookAt(center);first=false;
  }
  function update(state,dt,cover){
    if(state!==settlement){target=null;lastId=-1;first=true;settlement=state;endingFocus=null;roomId=null;}
    if(state.ended){closingShot(state,dt);return;}
    clock+=dt;hold+=dt;
    const nextWide=wideView?cover>.34:cover>.67;
    const changedView=nextWide!==wideView;
    wideView=nextWide;
    const current=state.events.filter(e=>e.round===state.round&&e.id>lastId&&state.elapsed-e.time<=CAMERA.eventAge);
    const score=e=>e.weight-(state.elapsed-e.time)*.55;
    const event=current.reduce((best,e)=>!best||score(e)>=score(best)?e:best,null);
    const interrupt=event&&hold>=CAMERA.interruptAfter&&event.weight>=Math.max(7,target?.weight||0);
    if(!target||changedView||interrupt||hold>=CAMERA.maxHold||(event&&hold>=CAMERA.hold&&event.weight>=4))
      pick(state,event,changedView&&!first);
    const point=state.residents.find(p=>p.id===target.follow)||state.entities.find(e=>e.id===target.follow)||target.point;
    const room=target.wide?null:state.entities.find(e=>e.kind==='home'&&e.age<e.life&&
      Math.abs(point.x-e.x)<HOME.insideWidth&&point.z-e.z>HOME.insideBack&&point.z-e.z<HOME.insideFront);
    const nextRoom=room?.id??null;
    const cut=first||nextRoom!==roomId||Math.hypot(point.x-center.x,point.z-center.z)>7;
    roomId=nextRoom;
    const beacon=point.kind==='monolith',warming=point.activity==='warm'&&state.entities.find(e=>e.id===point.job?.siteId);
    center.lerp(tmp.set(point.x,beacon?1.6:target.wide?1.05:.44,point.z),cut?1:1-Math.exp(-dt*6));
    const theta=warming?Math.atan2(point.x-warming.x,point.z-warming.z)+.55:
      point.kind==='home'?.24:cycle*2.39996+Math.sin(clock*.18)*.34+hold*.048;
    const size=target.wide?(point.radius||2.5):.55;
    const shotDistance=(beacon?5.9:target.wide?Math.max(3.8,size*2.1):2.80)+cover*2.8+.26*Math.cos(hold*.57);
    if(room){
      // Film the beds from the central aisle; the doorway is straight ahead in +Z.
      const aisleDistance=Math.max(.55,2.1-Math.abs(center.x-room.x));
      desired.set(room.x,.94,center.z+aisleDistance);
    }else{
      desired.set(center.x+Math.sin(theta)*shotDistance,center.y+shotDistance*.58,center.z+Math.cos(theta)*shotDistance);
    }
    camera.position.lerp(desired,cut?1:1-Math.exp(-dt*4.6));
    const horizontal=Math.hypot(camera.position.x-center.x,camera.position.z-center.z);
    camera.position.y=Math.max(camera.position.y,center.y+horizontal*.17);
    camera.lookAt(center);first=false;
  }
  function caption(state){
    if(state.ended)return state.ending?.title||'这一局已经结束';
    if(!target)return '';
    const point=state.residents.find(p=>p.id===target.follow)||state.entities.find(e=>e.id===target.follow)||target.point;
    const filmed=target.eventId&&state.events.find(e=>e.id===target.eventId);
    return describeShot(state,point,filmed&&state.elapsed-filmed.time<=CAMERA.eventAge?filmed:null);
  }
  return {camera,update,caption,fit(w,h){
    const distance=camera.position.distanceTo(center);
    const pitchSin=(camera.position.y-center.y)/distance;
    const pitchCos=Math.sqrt(Math.max(0,1-pitchSin*pitchSin));
    // From the aisle, the bottom of an orthographic film can otherwise start below the floor.
    const floorLimit=(camera.position.y-camera.near*pitchSin-.01)/Math.max(.001,pitchCos);
    fitFilm(camera,w,h,Math.min(floorLimit,Math.max(.44,distance*CAMERA.directorFrameRatio)));
  }};
}

export function createExhibition(world){
  let active=null,onFrame=()=>{};
  function connected(){
    if(!active||active.win.closed)return false;
    try{return active.engine.domElement.ownerDocument===active.win.document&&active.engine.domElement.isConnected;}
    catch{return false;}
  }
  function detach(close=false){
    if(!active)return;
    const old=active;active=null;
    old.doc.removeEventListener('dblclick',old.fullscreen);
    old.engine.dispose();old.engine.forceContextLoss();
    if(close&&old.win!==window&&!old.win.closed)old.win.close();
  }
  function open(){
    if(connected()){active.win.focus();return true;}
    detach();
    // Keep the simulation, input devices and graph in B. A can close and reconnect mid-round.
    const win=window.open('','_blank','popup=yes,width=1100,height=760');
    if(!win)return false;
    try{return mount(win);}catch(error){win.close();throw error;}
  }
  function mount(win){
    detach();
    try {
      const doc=win.document;doc.title=DISPLAY_TITLE;doc.documentElement.lang='zh-CN';
      const style=doc.createElement('style');style.textContent=DISPLAY_CSS;doc.head.append(style);
      const film=doc.createElement('canvas');film.id='world-film';
      const prints=doc.createElement('div');prints.id='print';
      const sheets={};
      for(const [key,[label,text]] of Object.entries(PRINT_CAPTIONS)){
        const figure=doc.createElement('figure'),sheet=doc.createElement('canvas'),caption=doc.createElement('figcaption');
        sheet.setAttribute('aria-label',label);caption.innerHTML='<b></b><span></span>';
        caption.firstChild.textContent=label;caption.lastChild.textContent=text;
        figure.append(sheet,caption);prints.append(figure);sheets[key]=sheet;
      }
      const closeup=doc.createElement('p');closeup.id='closeup-caption';
      const keep=doc.createElement('figure'),keepCanvas=doc.createElement('canvas'),keepCaption=doc.createElement('figcaption');
      keep.id='keepsake';keep.hidden=true;keepCanvas.width=720;keepCanvas.height=480;keepCanvas.setAttribute('aria-label','世界球的足迹画');
      keepCaption.innerHTML='<b>足迹画</b><span>世界球被人带着走过的路</span>';keep.append(keepCanvas,keepCaption);
      doc.body.replaceChildren(film,prints,closeup,keep);
      // Only a real gesture can enter fullscreen; no control covers the exhibition film.
      const fullscreen=()=>{doc.documentElement.requestFullscreen?.().catch(()=>{});};
      const engine=renderer(film);engine.setScissorTest(true);
      try{const probe=new T.PerspectiveCamera();probe.layers.enableAll();world.prewarm?.(engine,probe);}catch{}
      active={win,doc,fullscreen,engine,fixed:fixedCamera(world.overviewHeight),director:eventDirector(),art:createInputArt(sheets),artTime:0,closeup,keep,keepCanvas,keepKey:'',keepWait:9};
      doc.addEventListener('dblclick',fullscreen);
      const tick=()=>{
        if(active?.win!==win||win.closed)return;
        win.requestAnimationFrame(tick);onFrame();
      };
      win.requestAnimationFrame(tick);
      return true;
    }catch(error){detach();throw error;}
  }
  function draw(state,sample,dt){
    if(!active)return;
    if(!connected()){detach();return;}
    const {win,engine,fixed,director,art}=active;
    const w=win.innerWidth,h=win.innerHeight;
    if(!w||!h||win.document.hidden)return;
    resize(engine,w,h,win);
    const rail=Math.round(w/4),detail=Math.round(h/4),sceneWidth=w-rail;
    fixed.fit(sceneWidth,h);
    engine.setViewport(rail,0,sceneWidth,h);engine.setScissor(rail,0,sceneWidth,h);
    // The overhead display keeps the normal light haze even in fog (fog is for the world ball's own view).
    const fogNow=world.scene.fog?.density;if(world.scene.fog)world.scene.fog.density=.009;
    engine.render(world.scene,fixed.cam);
    director.update(state,dt,world.cloudCover);director.fit(rail,detail);
    engine.setViewport(0,0,rail,detail);engine.setScissor(0,0,rail,detail);
    engine.render(world.scene,director.camera);
    if(world.scene.fog&&fogNow!==undefined)world.scene.fog.density=fogNow;
    const line=director.caption(state);
    if(active.closeup.textContent!==line){active.closeup.textContent=line;active.closeup.hidden=!line;}
    // The keepsake painting: refreshed a few seconds apart while someone steers, and shown large when the round ends.
    active.keepWait+=dt;
    const walk=state.walk,walked=(walk?.pts?.length||0)>=6;
    if(active.keep.hidden===walked)active.keep.hidden=!walked;
    if(walked){
      active.keep.classList.toggle('big',!!state.ended);
      const key=[walk.seed,walk.pts.length,walk.marks.length,state.ended].join(':');
      // Painting takes a few dozen milliseconds, so while someone is walking it is refreshed only every 20 s.
      if(key!==active.keepKey&&(active.keepWait>=20||state.ended||!active.keepKey)){
        active.keepKey=key;active.keepWait=0;
        const today=new Date();
        paintTrail(active.keepCanvas,walk,{width:720,height:480,note:'第 '+(state.round||1)+' 轮',season:state.season,date:today.getFullYear()+' 年 '+(today.getMonth()+1)+' 月 '+today.getDate()+' 日'});
      }
    }
    active.artTime+=dt;
    if(active.artTime>=1/24||active.artWidth!==w||active.artHeight!==h||active.artWorld!==state){
      art(state,sample,active.artTime);active.artTime=0;active.artWidth=w;active.artHeight=h;active.artWorld=state;
    }
  }
  return {open,mount,draw,visible:()=>connected()&&!active.win.document.hidden,
    onFrame(callback){onFrame=callback;},dispose:()=>detach(true)};
}
