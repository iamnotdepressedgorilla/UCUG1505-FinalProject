import * as T from 'three';
import {GLTFLoader} from 'gltf-loader';
import {mergeGeometries} from 'geometry-utils';
import {createCommons,SUPPLIES} from 'commons';
import {addFieldBoundary} from 'field-boundary';
import {BACKGROUND_FALLOUT,BEACON_RADIUS,BODY_RADIUS,BOUNDS,KINDS,MODEL_SCALE,RESIDENT_RADIUS,TICK_SECONDS,TRACE_LIFE,beaconExposure,previousPose,PASTS,warmRing,fogStrengthAt} from 'colony';
import {PACE,worldTime} from 'exhibit-clock';

// Distances use the colony's ground units.
const LAND = {width:24,depth:20,edgeSegments:132,meadowSpan:128};
// Layer 0 holds the shared residents, facilities, vegetation and lights.
export const TERRAIN_LAYERS = {exploration:1, exhibition:2};
const PALETTE = {meadow: 0xb6c582, loam: 0xba9069, sand: 0xdec4a0,
  grass: 0x759757, gold: 0xe8ae53, foliage: 0x578768, darkLeaf: 0x386e56, fruit: 0xf0ab66,
  bark: 0x98744f, ink: 0x303c36, eye: 0x263932, orb: 0xdaf5cb, pearl: 0xffefcf};
const SKY={autumn:new T.Color(0xe3dfcd),winter:new T.Color(0xc4d4de),night:new T.Color(0x586c82)};
const TINTS = [0xf3ce98,0xefab94,0xb2d39c,0xc6bcdd,0x9fd1c8,0xf6d479,0xdcacbe,0xc3cddf];
// The original furnishings were authored for a .92-diameter resident. All three
// buildings, including their furniture and openings, use one colony conversion.
const ARCH={
  house:{floor:.12, padTop:.44, padX:2.75, padRows:[2.11,.26,-1.59,-3.44], halfPad:.73,
    halfWidth:4.6, backWall:-5.39, rampStart:4.19, rampEnd:5.39},
  shop:{floor:.15,halfWidth:3.55,halfDepth:3.0525, benchX:-.45,benchZ:-1.67},
  garden:{floor:.14,halfWidth:3.7,halfDepth:3.2}
};
const MOTION={rigRadius:.55,turnRate:14,snapLimit:6.4,eyeOpen:.067};
const unit = new T.Vector3();
const TAU=Math.PI*2;
const clamp01=n=>Math.max(0,Math.min(1,n));
const ease=(rate,dt)=>1-Math.exp(-rate*dt);
const angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const matCache = new Map();
function clay(color) {
  if (!matCache.has(color)) matCache.set(color,new T.MeshStandardMaterial({color,roughness:.87}));
  return matCache.get(color);
}
const geo = {
  sphere:new T.SphereGeometry(1,16,12), egg:new T.IcosahedronGeometry(1,1),
  stone:new T.DodecahedronGeometry(1), rod:new T.CylinderGeometry(.8,1,1,8),
  leaf:new T.IcosahedronGeometry(1), circle:new T.CircleGeometry(1,24),
  belt:new T.TorusGeometry(1,.045,7,48), cube:new T.BoxGeometry(1,1,1)
};
const bakedClay=new T.MeshStandardMaterial({vertexColors:true,roughness:.87});
// Fuse rigid pieces in local space. Sway, fruit yield, and all other independently
// moving parts keep their own transforms; adding trees does not multiply each leaf draw.
function bakeChildren(parent){
  const rigid=parent.children.filter(node=>node.isMesh);
  if(rigid.length<2)return null;
  const pieces=rigid.map(mesh=>{
    mesh.updateMatrix();
    const piece=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();
    piece.applyMatrix4(mesh.matrix);
    for(const key of Object.keys(piece.attributes))if(key!=='position'&&key!=='normal')piece.deleteAttribute(key);
    const rgb=new Float32Array(piece.attributes.position.count*3);
    for(let i=0;i<rgb.length;i+=3)mesh.material.color.toArray(rgb,i);
    piece.setAttribute('color',new T.BufferAttribute(rgb,3));
    return piece;
  });
  const geometry=mergeGeometries(pieces);
  parent.remove(...rigid);parent.add(new T.Mesh(geometry,bakedClay));return geometry;
}
function part(parent,shape,color,x,y,z,sx,sy=sx,sz=sx) {
  const mesh=new T.Mesh(geo[shape],clay(color));mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);
  parent.add(mesh);return mesh;
}
function seeded(seed) {
  return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296};
}
function identitySeed(id) {
  return Array.from(String(id)).reduce((hash,ch)=>Math.imul(hash,31)+ch.charCodeAt(0)|0,17)>>>0;
}

// A single billboard per resident stays readable from both the top view and
// the eye-level camera. Make the dense centre and broken wisps once on the CPU.
function cloudTexture(seed){
  const side=96,rgba=new Uint8Array(side*side*4),random=seeded(seed);
  const grain=Float32Array.from({length:32*32},()=>random());
  function noise(x,y){
    const ix=Math.floor(x),iy=Math.floor(y);
    const sx=T.MathUtils.smoothstep(x-ix,0,1),sy=T.MathUtils.smoothstep(y-iy,0,1);
    const sample=(i,j)=>grain[(j&31)*32+(i&31)];
    return T.MathUtils.lerp(T.MathUtils.lerp(sample(ix,iy),sample(ix+1,iy),sx),
      T.MathUtils.lerp(sample(ix,iy+1),sample(ix+1,iy+1),sx),sy);
  }
  for(let y=0;y<side;y++)for(let x=0;x<side;x++){
    const u=(x+.5)/side*2-1,v=(y+.5)/side*2-1;
    const mottling=.68*noise(3*u+7,3*v+7)+.23*noise(8*u+11,8*v+11)+.09*noise(19*u,19*v);
    const d=Math.min(Math.hypot((u+.27)*1.28,(v+.08)*1.28)+.03,
      Math.hypot(u*1.22,(v-.12)*1.34),Math.hypot((u-.28)*1.52,(v+.13)*1.72)+.09);
    const density=1-T.MathUtils.smoothstep(d-.32*(mottling-.5),.31,.89);
    const light=.90+.08*mottling+.035*v,offset=(y*side+x)*4;
    rgba[offset]=255*light;rgba[offset+1]=253*light;rgba[offset+2]=248*light;
    rgba[offset+3]=Math.round(250*density);
  }
  const map=new T.DataTexture(rgba,side,side);
  map.colorSpace=T.SRGBColorSpace;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  return map;
}

async function loadModel(base64,kind) {
  // Round 17: the split build passes an ArrayBuffer; the single-file build passes base64.
  const buffer=typeof base64==='string'?Uint8Array.from(atob(base64),c=>c.charCodeAt(0)).buffer:base64;
  const {scene}=await new GLTFLoader().parseAsync(buffer,'');
  scene.updateMatrixWorld(true);
  const parts=[],conductors=[],bounds=new T.Box3();
  // All buildings keep their authored geometry and scale. The old monument's
  // core, conduits and outlets have separate materials that can visibly lose power.
  scene.traverse(node=>{
    if (!node.isMesh) return;
    const source=node.geometry.index?node.geometry.toNonIndexed():node.geometry.clone();
    source.applyMatrix4(node.matrixWorld);
    if (!source.attributes.normal) source.computeVertexNormals();
    const colors=new Float32Array(source.attributes.position.count*3);
    const shade=node.material.color;
    for (let i=0;i<colors.length;i+=3) shade.toArray(colors,i);
    const g=new T.BufferGeometry();
    for (const key of ['position','normal']) g.setAttribute(key,source.attributes[key]);
    g.setAttribute('color',new T.BufferAttribute(colors,3));
    g.computeBoundingBox();bounds.union(g.boundingBox);
    const powered=kind==='monolith'&&/^energy_(?:core|conduit|outlet)/.test(node.material.name);
    (powered?conductors:parts).push(g);
  });
  bounds.getCenter(unit);
  function assemble(pieces){
    const mesh=mergeGeometries(pieces);
    mesh.translate(-unit.x,-bounds.min.y,-unit.z);
    return mesh.scale(MODEL_SCALE,MODEL_SCALE,MODEL_SCALE);
  }
  return {shell:assemble(parts),conductors:conductors.length?assemble(conductors):null,
    height:(bounds.max.y-bounds.min.y)*MODEL_SCALE};
}

function meadowPigment(){
  const size=512,span=LAND.meadowSpan,rand=seeded(82413);
  // Bake independent scales of mottling once. The ground and grass tufts sample
  // the same soil map; linear filtering and mipmaps keep both cameras steady.
  function noise(cells){
    const knots=Float32Array.from({length:cells*cells},rand);
    return (x,z)=>{
      const u=(x/span+4)*cells,v=(z/span+4)*cells,i=Math.floor(u),j=Math.floor(v);
      const col=i%cells,row=j%cells,right=(col+1)%cells,back=(row+1)%cells;
      const fx=u-i,fz=v-j,s=fx*fx*(3-2*fx),t=fz*fz*(3-2*fz);
      const a=knots[row*cells+col],b=knots[back*cells+col];
      return (a+(knots[row*cells+right]-a)*s)*(1-t)+(b+(knots[back*cells+right]-b)*s)*t;
    };
  }
  const broad=noise(14),grass=noise(37),soil=noise(23),crumb=noise(85),fleck=noise(171);
  const rgba=new Uint8Array(size*size*4);
  for(let row=0;row<size;row++)for(let col=0;col<size;col++){
    const x=((col+.5)/size-.5)*span,z=((row+.5)/size-.5)*span;
    const mottling=broad(x,z),grain=crumb(x,z);
    const u=x+3.2*(mottling-.5),v=z+2.6*(broad(x+28,z-5)-.5);
    const turf=.55*mottling+.35*grass(u,v)+.10*grain;
    const exposure=.61*soil(u,v)+.25*grass(u+7,v-13)+.14*grain;
    const off=(row*size+col)*4;
    rgba[off]=Math.round(255*clamp01(.5+(turf-.5)*1.45));
    rgba[off+1]=Math.round(255*T.MathUtils.smoothstep(exposure,.57,.71));
    rgba[off+2]=Math.round(255*(.58*grain+.42*fleck(u,v)));
    rgba[off+3]=Math.round(255*rand());
  }
  const map=new T.DataTexture(rgba,size,size);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  return {map,soilAt(x,z){
    const col=Math.floor((x/span+.5)*size),row=Math.floor((z/span+.5)*size);
    return rgba[(row*size+col)*4+1]/255;
  }};
}

function grassClump(){
  const verts=[],normals=[];
  const bladeMat=new T.Triangle(),normal=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
  function triangle(p,q,r){
    verts.push(...p,...q,...r);
    bladeMat.set(a.fromArray(p),b.fromArray(q),c.fromArray(r)).getNormal(normal);
    for(let i=0;i<3;i++)normals.push(normal.x,normal.y,normal.z);
  }
  for(let i=0;i<5;i++){
    const angle=i*2.4,dx=Math.cos(angle),dz=Math.sin(angle),side=.032+(i%2)*.012;
    const x=dx*.07,z=dz*.07,h=.12+(i%3)*.04,lean=.08+(i%3)*.023;
    const left=[x-dz*side,0,z+dx*side],right=[x+dz*side,0,z-dx*side];
    const ridge=[x+dx*.035,h*.55,z+dz*.035],tip=[x+dx*lean,h,z+dz*lean];
    triangle(left,ridge,tip);triangle(ridge,right,tip);triangle(left,right,ridge);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  return geometry;
}

function landscape(scene) {
  const n=LAND.edgeSegments, boundary=[];
  for(let i=0;i<n;i++){
    const a=i/n*Math.PI*2, c=Math.cos(a), s=Math.sin(a), wobble=1+.014*Math.sin(a*11)+.009*Math.cos(a*17);
    boundary.push([Math.sign(c)*Math.abs(c)**.34*LAND.width*wobble,Math.sign(s)*Math.abs(s)**.34*LAND.depth*wobble]);
  }
  function ring(scale,y,nextScale,nextY,color){
    const verts=[];
    for(let i=0;i<n;i++){
      const a=boundary[i],b=boundary[(i+1)%n];
      const xyz=(p,k,h)=>[p[0]*k,h,p[1]*k];
      verts.push(...xyz(a,scale,y),...xyz(b,scale,y),...xyz(b,nextScale,nextY),
        ...xyz(a,scale,y),...xyz(b,nextScale,nextY),...xyz(a,nextScale,nextY));
    }
    const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(verts,3));
    geometry.computeVertexNormals();const material=new T.MeshStandardMaterial({color,side:T.DoubleSide,flatShading:true});
    const edge=new T.Mesh(geometry,material);
    edge.layers.set(TERRAIN_LAYERS.exploration);scene.add(edge);
  }
  ring(1,0,1.016,-.23,PALETTE.grass);ring(1.016,-.23,1.034,-1.06,PALETTE.loam);ring(1.034,-1.06,1.10,-1.60,PALETTE.sand);
  const polygon=new T.Shape(boundary.map(([x,z])=>new T.Vector2(x,-z)));
  const ground=new T.Mesh(new T.ShapeGeometry(polygon),clay(PALETTE.meadow));
  ground.layers.set(TERRAIN_LAYERS.exploration);ground.rotation.x=-Math.PI/2;scene.add(ground);
  const pigment=meadowPigment();
  const frost={value:0},warmth={value:0},pollution={value:0};
  // All four ground materials and both displays share one spatial heat/fallout map.
  // Only the position of a beacon changes its footprint on this map.
  const resolution=128,margin=BEACON_RADIUS+KINDS.monolith.radius+1;
  const left=BOUNDS.minX-margin,near=BOUNDS.minZ-margin;
  const width=BOUNDS.maxX-BOUNDS.minX+2*margin,depth=BOUNDS.maxZ-BOUNDS.minZ+2*margin;
  const pixels=new Uint8Array(resolution*resolution);
  const reachMap=new T.DataTexture(pixels,resolution,resolution,T.RedFormat);
  reachMap.minFilter=reachMap.magFilter=T.LinearFilter;
  const fieldBounds={value:new T.Vector4(left,near,1/width,1/depth)};
  let previousLayout=null;
  // The ground and grass use the same falloff as the residents. Heat fades
  // with the warmth stored in the ground. Deposits linger until it is clean.
  function fieldMaterial(color,meadow=false){
    const material=new T.MeshStandardMaterial({color,roughness:1});
    if(meadow)material.defines.MEADOW_SURFACE=1;
    material.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{fieldFrost:frost,fieldWarmth:warmth,fieldPollution:pollution,
        fieldSources:{value:reachMap},fieldBounds,backgroundFallout:{value:BACKGROUND_FALLOUT},
        meadowPigment:{value:pigment.map},meadowSpan:{value:LAND.meadowSpan},
        walkBounds:{value:new T.Vector4(BOUNDS.minX,BOUNDS.minZ,BOUNDS.maxX,BOUNDS.maxZ)}});
      shader.vertexShader='varying vec2 vField;\n'+shader.vertexShader.replace('#include <begin_vertex>',[
        '#include <begin_vertex>',
        'vec4 fieldVertex=vec4(transformed,1.);',
        '#ifdef USE_INSTANCING',
        'fieldVertex=instanceMatrix*fieldVertex;',
        '#endif',
        'vField=(modelMatrix*fieldVertex).xz;'
      ].join('\n'));
      shader.fragmentShader='varying vec2 vField;\nuniform float fieldFrost,fieldWarmth,fieldPollution,backgroundFallout,meadowSpan;\nuniform sampler2D fieldSources,meadowPigment;\nuniform vec4 fieldBounds,walkBounds;\n'+
        shader.fragmentShader.replace('#include <color_fragment>',[
          '#include <color_fragment>',
          'vec4 pasture=texture2D(meadowPigment,vField/meadowSpan+.5);',
          'float fieldPatch=pasture.b*2.-1.;',
          '#ifdef MEADOW_SURFACE',
          'vec2 outside=max(walkBounds.xy-vField,vField-walkBounds.zw);',
          'float wild=smoothstep(0.,4.,max(outside.x,outside.y)+fieldPatch*.65);',
          'float loose=texture2D(meadowPigment,vec2(vField.x*.028+vField.y*.013,vField.y*.028-vField.x*.013)).a;',
          'float sod=smoothstep(.08,.92,pasture.r-.10*wild);',
          'vec3 turf=mix(vec3(.133,.258,.102),vec3(.410,.505,.215),sod);',
          'vec3 earth=mix(vec3(.320,.192,.103),vec3(.565,.371,.192),pasture.b);',
          'float gaps=clamp(pasture.g*(1.0-.23*wild)+(loose-.5)*.13,0.,1.);',
          'diffuseColor.rgb=mix(turf,earth,gaps)*(.952+.072*loose+.047*fieldPatch);',
          '#endif',
          'float reach=texture2D(fieldSources,(vField-fieldBounds.xy)*fieldBounds.zw).r;',
          'float dust=clamp(fieldPollution*mix(backgroundFallout,1.,reach)*(1.05+.24*fieldPatch),0.,1.);',
          'float ice=clamp((fieldFrost-.12)*1.15*(1.-.92*reach*fieldWarmth)*(1.+.22*fieldPatch),0.,1.);',
          'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.83,.86),ice*.87);',
          'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.146,.129,.111)*(.9+.18*pasture.b),dust*.88);'
        ].join('\n'));
    };
    return material;
  }
  ground.material=fieldMaterial(PALETTE.meadow,true);
  // Both exhibition lenses look onto one continuous meadow at the playable surface.
  const meadow=new T.Mesh(new T.PlaneGeometry(4096,4096),ground.material);
  meadow.layers.set(TERRAIN_LAYERS.exhibition);meadow.rotation.x=-Math.PI/2;scene.add(meadow);
  const plain=new T.Mesh(new T.PlaneGeometry(380,380),fieldMaterial(0xb0b899));
  plain.layers.set(TERRAIN_LAYERS.exploration);plain.rotation.x=-Math.PI/2;plain.position.y=-1.61;scene.add(plain);
  const rand=seeded(8143), stamp=new T.Object3D();
  const clump=grassClump(),grassMat=fieldMaterial(0xffffff);grassMat.side=T.DoubleSide;
  const pasture=[],fringe=[];
  const stalks=[0x80935d,0x92aa68,0xa6b579,0x929e66,0xb9b37c].map(c=>new T.Color(c));
  for(let i=0;i<1700;i++){
    const x=T.MathUtils.lerp(BOUNDS.minX-12,BOUNDS.maxX+12,rand());
    const z=T.MathUtils.lerp(BOUNDS.minZ-12,BOUNDS.maxZ+12,rand());
    const outside=Math.max(BOUNDS.minX-x,x-BOUNDS.maxX,BOUNDS.minZ-z,z-BOUNDS.maxZ);
    const wild=T.MathUtils.smoothstep(outside,0,4);
    if(rand()>(.52+.30*wild)*(1-.94*pigment.soilAt(x,z)))continue;
    const count=1+Math.floor(rand()*(2+wild));
    for(let j=0;j<count;j++){
      const px=x+(rand()-.5)*.52,pz=z+(rand()-.5)*.52;
      if(Math.abs(px)<1.65&&Math.abs(pz)<1.65)continue;
      const tuft={x:px,z:pz,size:(.70+.55*rand())*(1+.27*wild),angle:rand()*TAU,tint:stalks[Math.floor(rand()*stalks.length)]};
      (outside<1?pasture:fringe).push(tuft);
    }
  }
  function plant(tufts,exhibitionOnly){
    const mesh=new T.InstancedMesh(clump,grassMat,tufts.length);
    if(exhibitionOnly)mesh.layers.set(TERRAIN_LAYERS.exhibition);
    scene.add(mesh);
    return sites=>{
      let count=0;
      for(const tuft of tufts){
        if(sites.some(e=>Math.abs(tuft.x-e.x)<KINDS[e.kind].width/2+.10&&Math.abs(tuft.z-e.z)<KINDS[e.kind].depth/2+.10))continue;
        stamp.position.set(tuft.x,.005,tuft.z);stamp.rotation.set(0,tuft.angle,0);stamp.scale.setScalar(tuft.size);
        stamp.updateMatrix();mesh.setMatrixAt(count,stamp.matrix);mesh.setColorAt(count,tuft.tint);count++;
      }
      mesh.count=count;mesh.instanceMatrix.needsUpdate=true;
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
      mesh.computeBoundingSphere();
    };
  }
  const plantPasture=plant(pasture,false);
  plant(fringe,true)([]); // Beyond the playable plateau only the exhibition has a meadow.
  let clearedFootprints=null;
  // The hills enclose the plateau in the eye-level view.
  const hills=new T.InstancedMesh(geo.egg,clay(0x94b9a3),24);
  hills.layers.set(TERRAIN_LAYERS.exploration);
  for(let i=0;i<hills.count;i++){
    const a=i/hills.count*Math.PI*2,r=76+rand()*16;
    stamp.position.set(r*Math.sin(a),-6,r*Math.cos(a));stamp.rotation.set(0,a,0);
    stamp.scale.set(9+rand()*12,7+rand()*8,11);stamp.updateMatrix();hills.setMatrixAt(i,stamp.matrix);
  }
  scene.add(hills);scene.userData.hills=hills;scene.userData.ground=ground;
  return function updateField(state){
    const energy=state.energy;
    frost.value=energy.demand;warmth.value=energy.warmth;pollution.value=energy.pollution;
    const cleared=state.entities.filter(e=>KINDS[e.kind].width&&(!e.life||e.age<e.life));
    const footprints=cleared.map(e=>e.id+':'+e.x+','+e.z).join('|');
    if(clearedFootprints!==footprints){clearedFootprints=footprints;plantPasture(cleared);}
    const beacons=state.entities.filter(e=>e.kind==='monolith');
    const layout=beacons.map(e=>[e.x,e.z,e.radius].join(',')).join('|');
    if(layout===previousLayout)return;
    previousLayout=layout;
    const point={x:0,z:0};
    for(let row=0;row<resolution;row++){
      point.z=near+(row+.5)*depth/resolution;
      for(let col=0;col<resolution;col++){
        point.x=left+(col+.5)*width/resolution;
        pixels[row*resolution+col]=Math.round(255*beaconExposure(state,point,beacons));
      }
    }
    reachMap.needsUpdate=true;
  };
}

// Expression faces: a curved decal over the front of a ball, drawn once per expression on a canvas.
// The canvas maps longitude/latitude ±0.75 rad around the face (+Z), so eye and mouth spots line up with the default face.
const EMOTE_SECONDS=3.2,FACE_SPAN=.75;
const FACE_SPOT={eyeY:.433,eyeX:[.30,.70],mouthY:.592,cheekY:.575,cheekX:[.17,.83]};
const faceTextures={};
function faceTexture(kind){
  if(faceTextures[kind])return faceTextures[kind];
  const size=256,canvas=document.createElement('canvas');canvas.width=canvas.height=size;
  const c=canvas.getContext('2d'),S=v=>v*size,ink='#263932',lip='#805b50';
  c.lineCap='round';c.lineJoin='round';
  const [lx,rx]=FACE_SPOT.eyeX.map(S),ey=S(FACE_SPOT.eyeY),my=S(FACE_SPOT.mouthY),cx=S(.5);
  const blush=(alpha=.55,color='#f29a9a')=>{c.globalAlpha=alpha;c.fillStyle=color;
    for(const x of FACE_SPOT.cheekX){c.beginPath();c.ellipse(S(x),S(FACE_SPOT.cheekY),16,9,0,0,Math.PI*2);c.fill();}c.globalAlpha=1;};
  const dot=(x,y,rx_=9,ry=13)=>{c.fillStyle=ink;c.beginPath();c.ellipse(x,y,rx_,ry,0,0,Math.PI*2);c.fill();
    c.fillStyle='#fff';c.beginPath();c.arc(x-3,y-5,3.2,0,Math.PI*2);c.fill();};
  const arc=(x,y,up=true,w=13)=>{c.strokeStyle=ink;c.lineWidth=6;c.beginPath();
    if(up)c.arc(x,y+5,w,Math.PI*1.15,Math.PI*1.85);else c.arc(x,y-6,w,Math.PI*.15,Math.PI*.85);c.stroke();};
  const smile=(open=true)=>{c.fillStyle=lip;c.strokeStyle=lip;c.lineWidth=5;c.beginPath();
    if(open){c.moveTo(cx-17,my-4);c.quadraticCurveTo(cx,my+24,cx+17,my-4);c.closePath();c.fill();
      c.fillStyle='#f0a0a0';c.beginPath();c.ellipse(cx,my+7,7,4,0,0,Math.PI*2);c.fill();}
    else{c.moveTo(cx-14,my);c.quadraticCurveTo(cx,my+12,cx+14,my);c.stroke();}};
  const frown=()=>{c.strokeStyle=lip;c.lineWidth=5;c.beginPath();c.moveTo(cx-13,my+6);c.quadraticCurveTo(cx,my-6,cx+13,my+6);c.stroke();};
  // Brows: positive tilt lifts the inner ends (worried / sad), negative drops them (cross).
  const brows=(tilt,lift=0)=>{c.strokeStyle=ink;c.lineWidth=6;c.lineCap='round';
    for(const x of [lx,rx]){
      c.beginPath();c.moveTo(x-14*(x===lx?1:-1),ey-24-lift);c.lineTo(x+12*(x===lx?1:-1),ey-24-lift-tilt);c.stroke();}};
  const heart=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.moveTo(x,y+r*.9);
    c.bezierCurveTo(x-r*1.6,y-r*.2,x-r*.7,y-r*1.4,x,y-r*.45);c.bezierCurveTo(x+r*.7,y-r*1.4,x+r*1.6,y-r*.2,x,y+r*.9);c.fill();};
  switch(kind){
    case 'happy':arc(lx,ey);arc(rx,ey);smile(true);blush(.65);break;
    case 'wink':arc(lx,ey);dot(rx,ey);smile(false);blush(.55);
      c.fillStyle='#ffc94d';c.beginPath();for(let i=0;i<10;i++){const a=i*Math.PI/5,r=i%2?5:12;c.lineTo(rx+30+Math.sin(a)*r,ey-26-Math.cos(a)*r);}c.fill();break;
    case 'angry':dot(lx,ey+3,9,10);dot(rx,ey+3,9,10);brows(-9,-2);frown();blush(.5,'#ef6b5b');
      c.strokeStyle='#e0483a';c.lineWidth=5;
      for(const [dx,dy] of [[1,1],[-1,1],[1,-1],[-1,-1]]){c.beginPath();c.arc(S(.80)+dx*9,S(.22)+dy*9,7,0,Math.PI*2);c.stroke();}break;
    case 'surprised':dot(lx,ey,12,16);dot(rx,ey,12,16);brows(0,10);
      c.fillStyle=lip;c.beginPath();c.ellipse(cx,my+4,9,12,0,0,Math.PI*2);c.fill();break;
    case 'sad':dot(lx,ey+4,8,11);dot(rx,ey+4,8,11);brows(8,0);frown();
      c.fillStyle='#7cc4f0';c.beginPath();c.moveTo(rx+4,ey+16);c.quadraticCurveTo(rx+15,ey+34,rx+4,ey+38);c.quadraticCurveTo(rx-7,ey+34,rx+4,ey+16);c.fill();break;
    case 'love':heart(lx,ey,13,'#e8456b');heart(rx,ey,13,'#e8456b');smile(true);blush(.7);
      heart(S(.82),S(.2),9,'#ff7a9a');break;
  }
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
  return faceTextures[kind]=texture;
}
let faceGeometry=null;
function attachFace(v){
  faceGeometry??=new T.SphereGeometry(MOTION.rigRadius*1.012,28,18,Math.PI/2-FACE_SPAN,FACE_SPAN*2,Math.PI/2-FACE_SPAN,FACE_SPAN*2);
  const material=new T.MeshLambertMaterial({transparent:true,depthWrite:false,alphaTest:.02});
  const cap=new T.Mesh(faceGeometry,material);cap.name='表情';cap.visible=false;cap.renderOrder=2;v.face.add(cap);
  v.expression={cap,id:null,start:-Infinity,kind:null};
  return v;
}
// Shows `cue` ({kind,key}) for EMOTE_SECONDS of local animation time; returns the 0..1 progress or -1 when idle.
function showExpression(v,cue,clock,opacity=1){
  const e=v.expression;
  if(cue&&cue.key!==e.id){e.id=cue.key;e.start=clock;e.kind=cue.kind;}
  const age=clock-e.start,on=!!e.kind&&age>=0&&age<EMOTE_SECONDS&&opacity>0;
  if(on&&e.cap.material.map!==faceTexture(e.kind)){e.cap.material.map=faceTexture(e.kind);e.cap.material.needsUpdate=true;}
  e.cap.visible=on;e.cap.material.opacity=opacity;
  for(const eye of v.eyes)eye.visible=!on;v.mouth.visible=!on;
  return on?age/EMOTE_SECONDS:-1;
}
const REACTION_FACE={pet:'happy',withdraw:'sad',gift:'surprised',sound:'surprised'};

function creature(group,worldBall,tint) {
  const body=new T.Group();group.add(body);
  const skin=part(body,'sphere',tint,0,0,0,MOTION.rigRadius);
  const face=worldBall?body:new T.Group();
  if(face!==body)body.add(face);
  const eyes=[];
  for(const side of [-1,1]){
    const eye=part(face,'sphere',PALETTE.eye,side*.165,.055,.519,.042,MOTION.eyeOpen,.03);
    eyes.push(eye);
    part(face,'sphere',0xe3a591,side*.27,-.06,.455,.074,.028,.026);
  }
  const mouth=part(face,'sphere',0x805b50,0,-.072,.548,.043,.021,.017);
  if(worldBall){
    // Round 26: restore exact original Prototype C head/crown diagonal band.
    const band=part(body,'belt',0xb49152,0,.02,0,.55);band.rotation.x=1.23;band.rotation.z=.35;
    const sprout=part(body,'leaf',0x77a879,.062,.55,0,.079,.13,.05);sprout.rotation.z=-.6;
    part(body,'leaf',PALETTE.gold,-.071,.54,.015,.074,.095,.05).rotation.z=.67;
    skin.material=skin.material.clone();skin.material.emissive.setHex(0x6b5836);
  }
  return {body,face,skin,eyes,mouth};
}

function cargoPack(parent,front=false){
  const group=new T.Group();
  parent.add(group);
  if(front)group.position.set(0,-.08,.6);else group.position.set(0,.13,-.54);
  const wood=part(group,'rod',PALETTE.bark,0,-.03,0,.16,.76,.16);
  wood.rotation.z=Math.PI/2;
  const stone=part(group,'stone',0x94a8a1,0,0,0,.29,.21,.20);
  const food=part(group,'egg',PALETTE.fruit,0,.02,0,.24);
  return {group,items:{wood,stone,food}};
}
function displayCargo(pack,kind){
  pack.group.visible=Object.hasOwn(pack.items,kind);
  if(pack.group.visible)for(const [type,item] of Object.entries(pack.items))item.visible=type===kind;
}

function groundSample(out,actor,state){
  const prev=previousPose(actor);
  const interpolate=prev&&!state.ended&&Math.hypot(actor.x-prev.x,actor.z-prev.z)<MOTION.snapLimit*TICK_SECONDS;
  // Interpolate only between reached simulation positions. Sampling carry after a
  // frame stall still uses the last two fixed ticks and never predicts through a wall.
  const t=interpolate?clamp01(state.actionCarry/TICK_SECONDS):1;
  out.x=interpolate?T.MathUtils.lerp(prev.x,actor.x,t):actor.x;
  out.z=interpolate?T.MathUtils.lerp(prev.z,actor.z,t):actor.z;
  out.heading=interpolate?prev.heading+angleDelta(prev.heading,actor.heading)*t:actor.heading;
  return out;
}
function floorHeight(p,sites){
  let floor=0;
  for(const e of sites){
    if(e.life>0&&e.age>=e.life)continue;
    const x=(p.x-e.x)/MODEL_SCALE,z=(p.z-e.z)/MODEL_SCALE;
    if(e.kind==='home'){
      const h=ARCH.house;
      if(Math.abs(x)>h.halfWidth||z<h.backWall||z>h.rampEnd)continue;
      if(z>h.rampStart){
        if(Math.abs(x)<1.5)floor=Math.max(floor,h.floor*(h.rampEnd-z)/(h.rampEnd-h.rampStart));
        continue;
      }
      floor=Math.max(floor,h.floor);
      const side=Math.abs(Math.abs(x)-h.padX);
      if(side>=h.halfPad)continue;
      for(const bedZ of h.padRows){
        const edge=Math.max(side,Math.abs(z-bedZ));
        const rise=clamp01((h.halfPad-edge)/.20);
        floor=Math.max(floor,h.floor+(h.padTop-h.floor)*rise);
      }
    }else {
      const room=e.kind==='workshop'?ARCH.shop:e.kind==='garden'?ARCH.garden:null;
      if(room&&Math.abs(x)<room.halfWidth&&Math.abs(z)<room.halfDepth)
        floor=Math.max(floor,room.floor);
    }
  }
  return floor*MODEL_SCALE;
}

// One gesture with a quiet interval before and after it. This keeps the reach,
// weight transfer and release distinct even on a long job at the same spot.
function gesture(t,start,end){
  if(t<=start||t>=end)return 0;
  return Math.sin(Math.PI*(t-start)/(end-start))**2;
}
function residentPose(v,p,state,sound,clock,dt){
  const loc=groundSample(v.sample,p,state);
  const dist=Math.hypot(loc.x-v.root.position.x,loc.z-v.root.position.z);
  const travel=dt>0&&!state.ended&&dist<MOTION.snapLimit*dt?dist:0;
  const speed=dt>0?travel/dt:0,load=!!p.cargo;
  // A pace is measured on the ground. Start, stop, blocked paths and different
  // frame rates all move the character through the same fraction of a stride.
  v.gait+=travel*TAU/(v.stepLength*(load?.93:1));
  v.stride+=(clamp01(speed/1.8)-v.stride)*ease(speed>.15?5:8,dt);
  const stride=v.stride,step=(.5-.5*Math.cos(v.gait))**2;
  const rock=Math.sin(v.gait*.5)*stride;
  const breath=Math.sin(clock*v.breathRate+v.phase);
  let lift=step*stride*(load?.065:.16);
  let stretch=(step-.36)*stride*(load?.070:.11)+breath*.024+(sound?.active?sound.low*.022:0);
  let pitch=(load?-.11:.08)*stride,roll=rock*(load?.065:.12);
  let eye=1,mouth=.021;

  const j=p.job;
  const working=j&&!j.via?.length&&!state.ended&&speed<.15&&
    (j.remaining<j.duration||Math.hypot(loc.x-j.dest.x,loc.z-j.dest.z)<.32);
  if(v.job!==j){v.job=j;v.workDuration=j?.duration??j?.remaining??0;}
  let target=null;
  if(working){
    const progress=Math.max(0,v.workDuration-j.remaining)+state.actionCarry;
    const phase=(progress/v.workPeriod)%1;
    const site=j.siteId?state.entities.find(s=>s.id===j.siteId):null;
    target=j.spot||site;
    switch(j.activity){
      case 'build': case 'salvage': case 'repair':{
        const windup=gesture(phase,.03,.54),press=gesture(phase,.48,.85);
        pitch+=-.16*windup+.43*press;stretch+=.06*windup-.15*press;break;
      }
      case 'gather':{
        const reach=gesture(phase,.04,.66),tug=gesture(phase,.56,.95);
        const overhead=site?.kind==='tree'&&j.resource==='food';
        pitch+=(overhead?-.28:.36)*reach-.19*tug;stretch+=.09*reach-.10*tug;roll+=.11*tug;break;
      }
      case 'eat':{
        const bite=gesture(phase,.03,.39),chew=gesture(phase,.48,.78);
        pitch+=.12+.17*bite;mouth+=.026*bite+.014*chew;break;
      }
      case 'rest':
        target=null;stretch-=.12;roll-=.13;eye=.12;break;
      // Round 18: 'camp' is used for waiting (a story ball, a ball that follows you, a sick ball huddling) — only a
      // slight crouch, so it no longer looks flat (the user saw 奶团 squashed while waiting).
      case 'camp':
        target=null;stretch-=.05;roll-=.06;eye*=.8;break;
      case 'warm':
        // Rest beside a real outlet. The resident gradually uncurls as it recovers.
        stretch-=.13*(1-p.energy);pitch-=.12;roll+=breath*.035;eye*=.77;break;
      case 'study':
        if(site)target={x:site.x+ARCH.shop.benchX*MODEL_SCALE,z:site.z+ARCH.shop.benchZ*MODEL_SCALE};
        pitch+=.21+.11*gesture(phase,.25,.73);roll+=.06*Math.sin(phase*TAU);break;
      case 'visit':{
        let nearest=3;
        target=null;
        for(const friend of state.residents){
          const d=Math.hypot(loc.x-friend.x,loc.z-friend.z);
          if(friend!==p&&d<nearest){target=friend;nearest=d;}
        }
        if(target){const nod=gesture(phase,.14,.58);pitch+=.15*nod;mouth+=.014*nod;}
        break;
      }
      case 'service':{
        const press=gesture(phase,.08,.85);
        pitch+=.12+.25*press;stretch-=.12*press;break;
      }
      case 'deliver':pitch+=.32;stretch-=.12;break;
    }
  }
  const reaction=p.reaction;
  const noticing=!!reaction&&!state.ended&&clock<reaction.until;
  const age=noticing?Math.max(0,clock-reaction.started):0;
  if(noticing){
    target=reaction;
    const settle=gesture(age,.06,.94);
    switch(reaction.kind){
      case 'sound': case 'deadline':{
        const brace=gesture(age,0,.21),rise=gesture(age,.15,.64);
        stretch+=-.09*brace+.07*rise;lift+=.19*rise;pitch-=.16*settle;eye+=.33*settle;break;
      }
      case 'pet':stretch-=.14*settle;roll+=.21*settle;eye-=.65*settle;break;
      case 'withdraw':
        stretch-=.15*settle;pitch-=.19*settle;eye*=1-.55*settle;break;
      case 'gift':stretch+=.07*settle;pitch-=.20*settle;eye+=.22*settle;break;
    }
  }
  const heading=loc.heading??v.facing;
  let desiredBody=heading,desiredLook=heading;
  if(target&&Math.hypot(target.x-loc.x,target.z-loc.z)>.06){
    desiredLook=Math.atan2(target.x-loc.x,target.z-loc.z);
    if(noticing&&reaction.kind==='withdraw'){
      const side=angleDelta(heading,desiredLook)>=0?-1:1;
      desiredLook=heading+side*.82;
    }
    if(!noticing||age>.17){
      const offset=angleDelta(heading,desiredLook);
      const maxTurn=speed>.15?.18:Math.PI;
      desiredBody=heading+T.MathUtils.clamp(offset,-maxTurn,maxTurn);
    }
  }else if(!working&&!state.ended){
    const interval=(clock/v.glancePeriod+v.phase)%1;
    desiredLook+=v.glanceSide*.48*gesture(interval,.06,.49)*(1-stride*.7);
  }
  const turn=angleDelta(v.facing,desiredBody)*ease(5,dt);
  v.facing+=T.MathUtils.clamp(turn,-3.8*dt,3.8*dt);
  const look=T.MathUtils.clamp(angleDelta(v.facing,desiredLook),-.78,.78);
  v.face.rotation.y+=(look-v.face.rotation.y)*ease(noticing?15:7,dt);
  v.root.position.set(loc.x,floorHeight(loc,state.entities),loc.z);v.root.rotation.y=v.facing;

  // Exhaustion belongs to the individual; residents end the winter in different states.
  const fatigue=clamp01((.34-p.energy)/.34);
  stretch-=.09*fatigue;pitch+=.09*fatigue;eye*=1-.25*fatigue;
  if(p.ailing){
    const weakness=1-clamp01(p.health??1);
    lift*=1-.65*weakness;stretch-=.13+.09*weakness;roll-=.09+.11*weakness;eye*=.5-.28*weakness;
  }
  // Work ends, a load changes hands, or a visitor leaves. Ease out of the
  // previous balance without moving the feet or advancing their walk cycle.
  const blend=ease(11,dt),radius=RESIDENT_RADIUS/MOTION.rigRadius;
  // Round 18: tiredness + sickness + resting used to add up to −0.4 (a pancake). Cap the squash.
  stretch=Math.max(-.13,stretch);
  v.height+=(1+stretch-v.height)*blend;v.lift+=(lift-v.lift)*blend;
  const wide=radius/Math.sqrt(v.height);
  v.body.scale.set(wide,radius*v.height,wide);v.body.position.y=RESIDENT_RADIUS*(v.height+v.lift);
  v.body.rotation.x+=(pitch-v.body.rotation.x)*blend;v.body.rotation.z+=(roll-v.body.rotation.z)*blend;
  v.mouth.scale.y+=(mouth-v.mouth.scale.y)*blend;
  v.eyeOpen+=(eye-v.eyeOpen)*blend;
  if(v.blinkAt===null)v.blinkAt=clock+.8+v.random()*3;
  const blinkAge=clock-v.blinkAt,blinkDuration=.18;
  const eyelid=1-.92*gesture(blinkAge,0,blinkDuration);
  if(blinkAge>=blinkDuration)v.blinkAt=clock+2.7+v.random()*2.8;
  for(const pupil of v.eyes)pupil.scale.y=MOTION.eyeOpen*v.eyeOpen*eyelid;
  v.contact.scale.set(RESIDENT_RADIUS*(1-v.lift*.20),RESIDENT_RADIUS*(.80-v.lift*.16),1);
  displayCargo(v.pack,p.cargo?.kind);
}
function tree(group,rand){
  part(group,'rod',PALETTE.bark,0,.73,0,.25,1.5,.23);
  for(const s of [-1,1])part(group,'rod',PALETTE.bark,s*.29,1.36,0,.13,.85,.14).rotation.z=-s*.66;
  const leaves=new T.Group();group.add(leaves);
  for(let i=0;i<6;i++){
    const a=i*2.4,r=i===0?0:.62;
    const crown=part(leaves,'egg',i%2?PALETTE.foliage:0x78a16e,Math.cos(a)*r,1.9+(i===0?.55:rand()*.28),Math.sin(a)*r,.88,.88+rand()*.22,.86);crown.rotation.y=a;
  }
  const fruit=new T.Group();leaves.add(fruit);
  for(let i=0;i<8;i++){
    const a=i*2.4;part(fruit,'sphere',PALETTE.fruit,Math.cos(a)*1.04,1.69+rand()*.53,Math.sin(a)*1.04,.13);
  }
  const baked=[bakeChildren(group),bakeChildren(leaves),bakeChildren(fruit)];
  const leafMaterial=bakedClay.clone();
  leaves.children.find(n=>n.isMesh).material=leafMaterial;
  return {leaves,fruit,baked,leafMaterial};
}
function grazer(group){
  const body=new T.Group();group.add(body);
  part(body,'egg',0xe9c9a0,0,.52,0,.47,.40,.63);
  part(body,'egg',0x997557,0,.70,.53,.29,.28,.32);
  for(const s of [-1,1]){
    part(body,'leaf',0x8d6a50,s*.22,.99,.45,.085,.23,.09).rotation.z=-s*.3;
    part(body,'sphere',PALETTE.ink,s*.138,.75,.782,.035);
    for(const z of [-.3,.31])part(body,'rod',0x826950,s*.23,.22,z,.074,.41,.075);
  }
  return {body,baked:[bakeChildren(body)]};
}

export async function createDiorama(models){
  const scene=new T.Scene();scene.background=new T.Color(0xd3e3ce);scene.fog=new T.FogExp2(0xd3e3ce,.009);
  const hemi=new T.HemisphereLight(0xfff4d9,0xa7b99b,2.15);scene.add(hemi);
  const sun=new T.DirectionalLight(0xffe4b6,2.05);sun.position.set(-16,27,-11);scene.add(sun);
  const updateField=landscape(scene);
  addFieldBoundary(scene,BOUNDS,geo.stone,seeded(1729));
  const updateCommons=createCommons(scene);
  const templates=Object.fromEntries(await Promise.all(Object.entries(models).map(async ([kind,data])=>[kind,await loadModel(data,kind)])));
  // The fruit trees grow to 3.55 units; imported buildings keep their authored heights.
  const overviewHeight=Math.max(3.55,...Object.values(templates).map(model=>model.height));
  const modelMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.9});
  const shadowMat=new T.MeshBasicMaterial({color:0x50623c,transparent:true,opacity:.18,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
  function shadow(group,r){
    const shade=new T.Mesh(geo.circle,shadowMat);
    shade.rotation.x=-Math.PI/2;shade.position.set(.13,.018,.09);shade.scale.set(r,r*.82,1);group.add(shade);return shade;
  }
  let cloudCover=0;
  const residentShading=new Map(),contactShading=shadowMat.clone();
  function fadeWithResidents(group){
    // Round 28: every resident gets its own strictly opaque cloned materials (no shared cache, no alphaHash/transparency).
    group.traverse(mesh=>{
      if(!mesh.isMesh||!mesh.material)return;
      const material=mesh.material.clone();
      material.transparent=false;
      material.opacity=1;
      material.depthWrite=true;
      if('alphaHash' in material)material.alphaHash=false;
      mesh.material=material;
    });
  }
  const cloudMaps=[177,491,813].map(cloudTexture),mistLight=new T.Color(0xfff8e5);
  function mist(group,radius,tint,seed){
    const material=new T.SpriteMaterial({map:cloudMaps[seed%cloudMaps.length],transparent:true,depthWrite:false});
    material.color.setHex(tint).lerp(mistLight,.40);
    const sprite=new T.Sprite(material);sprite.name='加速时的雾晕';
    sprite.position.y=radius*1.07;sprite.scale.set(radius*4.45,radius*3.25,1);
    group.add(sprite);return sprite;
  }
  function updateMist(cloud,body,contact,clock,phase){
    // Round 28: residents stay 100% solid and visible; never swap to translucent mist sprite.
    cloud.visible=false;
    cloud.material.opacity=0;
    body.visible=true;contact.visible=true;
    if(cloud.visible){
      cloud.material.rotation=.105*Math.sin(clock*.58+phase);
    }
  }
  // ── Building responses: a ring of light on the ground, a beam for the monolith, and the kitchen pot ──
  const FX_COLOR={cook:0xffc86b,serve:0xfff0a0,ready:0xffd37a,tinker:0xe8c898,water:0x7fc6ff,pulse:0x7fffe0};
  const ringGeo=new T.RingGeometry(.9,1,48),beamGeo=new T.CylinderGeometry(1.5,2.1,7,28,1,true),puffGeo=new T.SphereGeometry(1,10,8);
  // Round 16 (B): 团团屋 — a warm glow on the floor inside. 供能巨碑 — while lit, its light ring stays drawn
  // and the ground inside looks a little warmer; 落灰 shows as grey flecks that thicken with pollution.
  const dustTex=(()=>{
    const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d'),rand=seeded(77);
    for(let i=0;i<900;i++){const a=rand()*TAU,r=Math.sqrt(rand())*124;g.fillStyle='rgba('+(70+rand()*30|0)+','+(66+rand()*26|0)+','+(60+rand()*22|0)+','+(.35+rand()*.45).toFixed(2)+')';
      g.beginPath();g.arc(128+Math.cos(a)*r,128+Math.sin(a)*r,.8+rand()*2.2,0,TAU);g.fill();}
    const fade=g.createRadialGradient(128,128,40,128,128,128);fade.addColorStop(0,'rgba(0,0,0,1)');fade.addColorStop(1,'rgba(0,0,0,0)');
    g.globalCompositeOperation='destination-in';g.fillStyle=fade;g.fillRect(0,0,256,256);
    return new T.CanvasTexture(c);
  })();
  function warmthAndDust(v,e,state,clock){
    if(e.kind==='home'){
      if(!v.warmFloor){
        const w=KINDS.home.width*.82,d=KINDS.home.depth*.7;
        v.warmFloor=new T.Mesh(new T.CircleGeometry(1,40),new T.MeshBasicMaterial({color:0xffa94d,transparent:true,opacity:.42,depthWrite:false,blending:T.AdditiveBlending}));
        v.warmFloor.rotation.x=-Math.PI/2;v.warmFloor.scale.set(w/2,d/2,1);v.warmFloor.position.set(0,.2,-.3);v.root.add(v.warmFloor);
      }
    }else if(e.kind==='monolith'){
      const lit=!!state.energy?.running,R0=e.radius+warmRing(state);
      if(!v.lightRing){
        v.lightRing=new T.Mesh(new T.RingGeometry(.975,1,96),new T.MeshBasicMaterial({color:0xffb347,transparent:true,opacity:.9,depthWrite:false,side:T.DoubleSide}));
        v.lightRing.rotation.x=-Math.PI/2;v.lightRing.position.y=.06;v.lightRing.scale.setScalar(R0);v.root.add(v.lightRing);
        v.warmDisc=new T.Mesh(new T.CircleGeometry(1,64),new T.MeshBasicMaterial({color:0xffb866,transparent:true,opacity:.2,depthWrite:false}));
        v.warmDisc.rotation.x=-Math.PI/2;v.warmDisc.position.y=.045;v.warmDisc.scale.setScalar(R0);v.root.add(v.warmDisc);
        v.dust=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({map:dustTex,transparent:true,opacity:0,depthWrite:false}));
        v.dust.rotation.x=-Math.PI/2;v.dust.position.y=.05;v.dust.scale.setScalar(R0*.8);v.root.add(v.dust);
      }
      v.lightRing.visible=lit;v.warmDisc.visible=lit;
      if(lit)v.lightRing.material.opacity=.65+.15*Math.sin(clock*1.8);
      const dust=state.energy?.pollution||0;
      v.dust.material.opacity=Math.min(.85,dust*1.1);
    }else if(e.kind==='garden'){
      const slow=!!state.energy?.running&&state.entities.some(m=>m.kind==='monolith'&&Math.hypot(m.x-e.x,m.z-e.z)<m.radius+warmRing(state));
      if(slow&&!v.debuff){
        const c=document.createElement('canvas');c.width=300;c.height=84;const g=c.getContext('2d');
        g.fillStyle='rgba(170,60,42,.92)';g.beginPath();if(g.roundRect)g.roundRect(4,8,292,66,14);else g.rect(4,8,292,66);g.fill();
        g.font='600 34px "PingFang SC","Noto Sans CJK SC",sans-serif';g.fillStyle='#fff6ee';g.textAlign='center';g.textBaseline='middle';
        g.fillText('落灰 · 长得慢',150,42);
        const t=new T.CanvasTexture(c);if('colorSpace' in t)t.colorSpace=T.SRGBColorSpace;
        v.debuff=new T.Sprite(new T.SpriteMaterial({map:t,transparent:true,depthWrite:false,depthTest:false}));
        v.debuff.material.userData={label:{kind:'sign',text:'落灰 · 长得慢',tone:'warn',icon:'❗'}};v.debuff.center.set(.5,0);
        v.debuff.scale.set(3.2,.9,1);v.debuff.position.set(0,2.4,0);v.debuff.renderOrder=20;v.root.add(v.debuff);
      }
      if(v.debuff)v.debuff.visible=slow;
    }
  }
  const RING_VISUAL=8;
  function buildingEffects(v,e,clock){
    if(e.fx&&e.fx.id!==v.fxId){
      v.fxId=e.fx.id;v.fxKind=e.fx.kind;v.fxStart=clock;
      if(!v.fxRing){
        v.fxRing=new T.Mesh(ringGeo,new T.MeshBasicMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending}));
        v.fxRing.rotation.x=-Math.PI/2;v.fxRing.position.y=.07;v.root.add(v.fxRing);
      }
      v.fxRing.material.color.set(FX_COLOR[v.fxKind]||0xffffff);
      if(v.fxKind==='pulse'&&!v.fxBeam){
        v.fxBeam=new T.Mesh(beamGeo,new T.MeshBasicMaterial({color:0x9ffff0,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending}));
        v.fxBeam.position.y=3.5;v.root.add(v.fxBeam);
      }
    }
    const age=v.fxStart===undefined?Infinity:clock-v.fxStart,span=v.fxKind==='pulse'?2.4:1.3;
    const live=age<span,p=live?age/span:1;
    if(v.fxRing){
      v.fxRing.visible=live;
      if(live){
        const reach=v.fxKind==='pulse'?7.2:Math.max(1.4,(e.radius||1.5)*.95);
        v.fxRing.scale.setScalar(Math.max(.2,reach*(1-(1-p)*(1-p))));
        v.fxRing.material.opacity=.85*(1-p);
      }
    }
    if(v.fxBeam){
      v.fxBeam.visible=live;
      if(live){v.fxBeam.material.opacity=.55*Math.sin(Math.PI*Math.min(1,p*1.25))*(1-p*.5);v.fxBeam.scale.set(1+p*.6,1,1+p*.6);}
    }
    if(v.channels&&live&&v.fxKind==='pulse'){
      v.channels.material.emissiveIntensity+=2.4*(1-p);
      v.channels.material.color.setScalar(1.35);
    }
    if(e.kind==='home')kitchenPot(v,e,clock);
  }
  function kitchenPot(v,e,clock){
    const pot=e.pot;
    if(!pot){if(v.pot)v.pot.group.visible=false;return;}
    if(!v.pot){
      const group=new T.Group();group.position.set(0,.14,-.41);v.root.add(group);
      const body=part(group,'rod',0x4a4540,0,.1,0,.2,.2,.2);
      const lid=part(group,'sphere',0x6b6258,0,.22,0,.19,.07,.19);
      const glow=new T.Mesh(puffGeo,new T.MeshBasicMaterial({color:0xffb347,transparent:true,opacity:.7,depthWrite:false,blending:T.AdditiveBlending}));
      glow.position.set(0,.04,0);glow.scale.set(.34,.05,.34);group.add(glow);
      const steam=[];
      for(let i=0;i<4;i++){
        const puff=new T.Mesh(puffGeo,new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,depthWrite:false}));
        group.add(puff);steam.push(puff);
      }
      const dish=new T.Mesh(puffGeo,new T.MeshBasicMaterial({color:0xffe08a,transparent:true,opacity:.9,depthWrite:false,blending:T.AdditiveBlending}));
      group.add(dish);
      v.pot={group,body,lid,glow,steam,dish};
    }
    const k=v.pot;k.group.visible=true;
    const cooking=pot.state==='cooking',burnt=pot.quality==='burnt';
    k.lid.visible=cooking;k.dish.visible=!cooking;
    k.glow.visible=true;k.glow.material.color.set(cooking?0xff8a3d:burnt?0x555555:0xffe08a);
    k.glow.material.opacity=cooking?.55+.25*Math.sin(clock*9)+.1*pot.fuel:.35;
    k.dish.material.color.set(burnt?0x6b4f3c:pot.quality==='great'?0xfff2a8:0xffd37a);
    k.dish.position.set(0,.34+.05*Math.sin(clock*3),0);k.dish.scale.setScalar(.14+(pot.quality==='great'?.05:0)+.015*Math.sin(clock*6));
    k.steam.forEach((puff,i)=>{
      const t=((clock*(cooking?.55+pot.fuel*.15:.35)+i/4)%1);
      puff.visible=true;
      puff.position.set(Math.sin(clock*1.3+i*1.7)*.07,.3+t*1.3,Math.cos(clock*1.1+i)*.06);
      puff.scale.setScalar(.05+t*.15);
      puff.material.color.set(burnt?0x3a3633:0xffffff);
      puff.material.opacity=(burnt?.55:cooking?.4:.16)*Math.sin(Math.PI*t);
    });
  }
  // ── Footprints, flowers and small things left behind by the visitor ──
  const traceViews=new Map();
  const FLOWER_HUE=[0xf48fb1,0xfff176,0xce93d8,0xff8a65];
  const DROP_COLOR={wood:PALETTE.bark,food:PALETTE.fruit,stone:0x94a8a1};
  const dropHalo=new T.MeshBasicMaterial({color:0xfff0b0,transparent:true,opacity:.35,depthWrite:false,blending:T.AdditiveBlending});
  function spawnTrace(t){
    const root=new T.Group();scene.add(root);
    root.position.set(t.x,0,t.z);root.rotation.y=t.heading||0;
    const fade=[];
    if(t.kind==='print'){
      // The original footprint: a sole and three toes.
      const material=new T.MeshBasicMaterial({color:0x5e4d3a,transparent:true,opacity:.5,depthWrite:false});
      fade.push(material);
      const sole=new T.Mesh(geo.circle,material);sole.rotation.x=-Math.PI/2;sole.scale.set(.07,.1,1);sole.position.y=.025;root.add(sole);
      for(let i=-1;i<=1;i++){
        const toe=new T.Mesh(geo.circle,material);toe.rotation.x=-Math.PI/2;toe.scale.setScalar(.026);
        toe.position.set(i*.045,.025,.125-Math.abs(i)*.022);root.add(toe);
      }
    }else if(t.kind==='flower'){
      const stem=part(root,'rod',0x5e8a4f,0,.12,0,.018,.24,.018);
      const petalMat=clay(FLOWER_HUE[(t.hue||0)%FLOWER_HUE.length]);
      for(let i=0;i<5;i++){
        const a=i/5*TAU;
        const petal=new T.Mesh(geo.sphere,petalMat);petal.scale.set(.05,.03,.05);
        petal.position.set(Math.cos(a)*.065,.26,Math.sin(a)*.065);root.add(petal);
      }
      part(root,'sphere',0xffe9a0,0,.27,0,.04,.04,.04);
    }else{
      // Something a resident dropped on the way: one piece of wood, fruit or stone, with a soft glow so it can be found.
      const res=t.res,shape=res==='food'?'egg':res==='stone'?'stone':'rod';
      const bit=part(root,shape,DROP_COLOR[res]||0xcccccc,0,.1,0,res==='wood'?.08:.11,res==='wood'?.34:.1,res==='wood'?.08:.1);
      if(res==='wood')bit.rotation.z=Math.PI/2;
      const halo=new T.Mesh(geo.circle,dropHalo);halo.rotation.x=-Math.PI/2;halo.position.y=.03;halo.scale.setScalar(.26);root.add(halo);
      return {root,bit,halo,fade,born:null};
    }
    return {root,fade,born:null};
  }
  function updateTrace(v,t,state,clock){
    v.born??=clock;
    const grow=T.MathUtils.clamp((clock-v.born)/.35,0,1),pop=1-Math.pow(1-grow,3);
    const life=1-(state.lifeElapsed-t.at)/TRACE_LIFE[t.kind],fade=T.MathUtils.clamp(life*4,0,1);
    v.root.scale.setScalar(Math.max(.01,pop*(t.kind==='print'?1:t.kind==='flower'?.8*(.35+.65*fade):.6+.4*fade)));
    for(const m of v.fade)m.opacity=(t.kind==='print'?.5:.35)*fade;
    if(t.kind==='flower')v.root.rotation.z=.08*Math.sin(clock*1.6+t.x);
    if(v.bit){v.bit.position.y=.1+.03*Math.sin(clock*2.2+t.z);v.halo.scale.setScalar(.24+.04*Math.sin(clock*3+t.x));}
  }
  const actors=new Map(), props=new Map(), props_=props; // props_: the entity map, for code where 'props' means something else
  const orb=new T.Group();scene.add(orb);
  const orbContact=shadow(orb,BODY_RADIUS.ball);orbContact.material=contactShading;
  const ball=creature(orb,true,PALETTE.orb);
  const ballPack=cargoPack(ball.body,true), handoff=cargoPack(scene), packPosition=new T.Vector3();
  fadeWithResidents(ball.body);fadeWithResidents(handoff.group);attachFace(ball);
  let jumpId=null,jumpStart=-Infinity,orbHop=0;const JUMP={time:.62,height:.95};
  const orbMist=mist(orb,BODY_RADIUS.ball,PALETTE.orb,17);
  ballPack.group.name='世界球背负的物资';handoff.group.name='正在递送的物资';
  handoff.group.scale.setScalar(BODY_RADIUS.ball/MOTION.rigRadius);
  let orbWalking=0,orbGait=0,orbBreath=0;
  const orbGround={x:0,z:0};
  function carryCargo(b,state,action,phase){
    if(action&&POP_KINDS.has(action.kind)){
      // These are shown by the pop-out flights below; the pack fills only once the item has landed.
      displayCargo(ballPack,receiving?null:b.cargo?.kind);displayCargo(handoff,null);return;
    }
    const picking=action?.kind?.startsWith('gather');
    const transferring=cloudCover<1&&phase<1&&Object.hasOwn(handoff.items,action?.resource)&&
      (picking||action.kind==='craft'||action.kind==='unload'||action.kind==='serviceFilter'||action.kind==='feedResident');
    displayCargo(ballPack,picking&&transferring?null:b.cargo?.kind);
    displayCargo(handoff,transferring?action.resource:null);
    if(!transferring)return;
    const site=state.entities.find(e=>e.id===action.targetId);
    const pallet=action.kind==='unload'?SUPPLIES[action.resource]:null;
    let x=action.x,z=action.z,y=.42;
    if(pallet){x=pallet.x;z=pallet.z;}
    if(action.kind==='feedResident'){
      const recipient=state.residents.find(p=>p.id===action.targetId);
      if(recipient){x=recipient.x;z=recipient.z;}
      y=floorHeight({x,z},state.entities)+RESIDENT_RADIUS;
    }
    if(action.kind==='serviceFilter'&&site){
      // The original south outlet sits low on the front face of the pedestal.
      x=site.x+.35*MODEL_SCALE;z=site.z+1.42*MODEL_SCALE;y=.37*MODEL_SCALE;
    }else if(action.kind==='craft'&&site){
      x=site.x+ARCH.shop.benchX*MODEL_SCALE;z=site.z+ARCH.shop.benchZ*MODEL_SCALE;y=.82;
    }else if(picking&&site?.kind==='tree'){
      const angle=Math.atan2(b.x-site.x,b.z-site.z);
      x=site.x+Math.sin(angle)*.9;z=site.z+Math.cos(angle)*.9;
      y=action.resource==='food'?1.82:.93;
    }
    ballPack.group.getWorldPosition(packPosition);
    const slide=T.MathUtils.smoothstep(phase,0,1),towardPack=picking?slide:1-slide;
    handoff.group.position.set(T.MathUtils.lerp(x,packPosition.x,towardPack),
      T.MathUtils.lerp(y,packPosition.y,towardPack)+.18*Math.sin(Math.PI*phase),
      T.MathUtils.lerp(z,packPosition.z,towardPack));
    handoff.group.rotation.y=orb.rotation.y;
  }
  // ── Things made or found pop out and fly to the world ball ──
  // Each flight is a few short legs (target functions are read every frame, so they follow the moving ball).
  const POP_KINDS=new Set(['gatherFood','gatherWood','gatherStone','tinker','waterGarden','cookServe','pickUp','pickFlower','giveFlower']);
  const popRoot=new T.Group();popRoot.name='弹出的物件';scene.add(popRoot);
  const sparkMat=new T.MeshBasicMaterial({color:0xffe27a,transparent:true,opacity:.95,depthWrite:false,blending:T.AdditiveBlending});
  const dropMat=new T.MeshBasicMaterial({color:0x8fd0ff,transparent:true,opacity:.85,depthWrite:false});
  // A small light-bulb card: the clear sign that knowledge (知识) was earned.
  const bulbTex=(()=>{
    const c=document.createElement('canvas');c.width=c.height=96;const g=c.getContext('2d');
    g.fillStyle='rgba(255,250,236,.94)';g.beginPath();g.arc(48,48,44,0,Math.PI*2);g.fill();
    g.strokeStyle='#d9b25c';g.lineWidth=3;g.stroke();
    g.fillStyle='#ffd866';g.beginPath();g.arc(48,40,19,Math.PI*.82,Math.PI*2.18);g.lineTo(56,62);g.lineTo(40,62);g.closePath();g.fill();
    g.strokeStyle='#b8862e';g.lineWidth=2.2;g.stroke();
    g.fillStyle='#8b8f96';g.fillRect(39,64,18,5);g.fillRect(41,71,14,4);
    g.strokeStyle='#e9b949';g.lineWidth=2.4;g.lineCap='round';
    for(const a of [-2.4,-1.57,-.74]){g.beginPath();g.moveTo(48+Math.cos(a)*25,40+Math.sin(a)*25);g.lineTo(48+Math.cos(a)*32,40+Math.sin(a)*32);g.stroke();}
    const t=new T.CanvasTexture(c);if('colorSpace' in t)t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;return t;
  })();
  const bulbMat=new T.SpriteMaterial({map:bulbTex,transparent:true,depthWrite:false,fog:false});
  const popPool=[],flights=[],reactions=new Map();
  let receiving=false,lastPop=null;
  function makePopItem(kind){
    const g=new T.Group();g.userData.kind=kind;
    if(kind==='wood'){const m=part(g,'rod',PALETTE.bark,0,0,0,.075,.36,.075);m.rotation.z=Math.PI/2;part(g,'rod',0xc29a6b,.181,0,0,.07,.012,.07).rotation.z=Math.PI/2;}
    else if(kind==='stone')part(g,'stone',0x94a8a1,0,0,0,.14,.1,.11);
    else if(kind==='food'){part(g,'egg',PALETTE.fruit,0,0,0,.12);part(g,'leaf',0x6f9e5c,.03,.12,0,.035,.06,.02);}
    else if(kind==='flower'){
      part(g,'rod',0x5e8a4f,0,-.07,0,.012,.14,.012);
      for(let i=0;i<5;i++){const a=i/5*TAU;const petal=part(g,'sphere',FLOWER_HUE[0],Math.cos(a)*.05,0,Math.sin(a)*.05,.04,.024,.04);petal.userData.petal=true;}
      part(g,'sphere',0xffe9a0,0,.005,0,.032);
    }else if(kind==='knowledge'){const sp=new T.Sprite(bulbMat);sp.scale.setScalar(.3);g.add(sp);}
    else{const m=new T.Mesh(geo.sphere,sparkMat);m.scale.setScalar(.07);g.add(m);}
    g.visible=false;popRoot.add(g);return g;
  }
  function popItem(kind){
    let g=popPool.find(x=>!x.visible&&x.userData.kind===kind);
    if(!g){g=makePopItem(kind);popPool.push(g);}
    g.userData.base=kind==='spark'?1:1.45;g.visible=true;g.scale.setScalar(g.userData.base);g.rotation.set(0,0,0);return g;
  }
  function tintFlower(g,hue){for(const m of g.children)if(m.userData.petal)m.material=clay(FLOWER_HUE[(hue||0)%FLOWER_HUE.length]);}
  const ballFront=new T.Vector3(),ballHead=new T.Vector3(),packAt=new T.Vector3();
  const front=()=>ballFront.set(orb.position.x+Math.sin(orb.rotation.y)*.42,orb.position.y+.62+orbHop,orb.position.z+Math.cos(orb.rotation.y)*.42);
  const head=()=>ballHead.set(orb.position.x,orb.position.y+BODY_RADIUS.ball*2.05+orbHop,orb.position.z);
  const pack=()=>{ballPack.group.getWorldPosition(packAt);return packAt;};
  const fixed=(x,y,z)=>{const v=new T.Vector3(x,y,z);return ()=>v;};
  // legs: [{to, dur, arc, grow?, shrink?, spin?}] ; the item starts at `from`.
  function fly(item,from,legs,{receive=false,end=null}={}){
    const start=from().clone();item.position.copy(start);
    flights.push({item,start,legs,leg:0,t0:null,receive,end});
    if(receive)receiving=true;
  }
  function sparks(at,count=6,color=0xffe27a){
    for(let i=0;i<count;i++){
      const g=popItem('spark'),a=i/count*TAU+Math.random()*.4,r=.35+Math.random()*.25;
      g.userData.base=.5+Math.random()*.4;g.scale.setScalar(g.userData.base);
      fly(g,at,[{to:fixed(at().x+Math.cos(a)*r,at().y+.25+Math.random()*.3,at().z+Math.sin(a)*r),dur:.38+Math.random()*.15,arc:.15,shrink:true}]);
    }
  }
  // The watering can and its stream are held in front of the ball.
  const can=new T.Group();can.name='世界球的水壶';orb.add(can);can.visible=false;
  can.position.set(.3,.6,.38);can.userData.size=1.35;
  part(can,'rod',0x6f9fb4,0,0,0,.13,.17,.13);
  part(can,'rod',0x5d8ca1,0,.03,.14,.022,.2,.022).rotation.x=1.05;
  const canHandle=part(can,'belt',0x5d8ca1,0,.05,-.1,.07);canHandle.rotation.y=Math.PI/2;
  const spout=new T.Object3D();spout.position.set(0,.1,.24);can.add(spout);
  const droplets=Array.from({length:14},()=>{const m=new T.Mesh(geo.sphere,dropMat);m.scale.set(.024,.04,.024);m.visible=false;popRoot.add(m);return m;});
  let watering=null;const spoutAt=new T.Vector3();
  // A flower the ball has picked rides on its head until it is given away.
  const crown=makePopItem('flower');popRoot.remove(crown);ball.body.add(crown);crown.position.set(.12,.6,.05);crown.scale.setScalar(1.6);crown.visible=false;
  function launchPop(action,state,clock){
    const site=state.entities.find(e=>e.id===action.targetId);
    const kind=action.kind,res=action.resource;
    if(kind.startsWith('gather')&&site){
      const angle=Math.atan2(orb.position.x-site.x,orb.position.z-site.z);
      let x=site.x,z=site.z,y=.5;
      if(site.kind==='tree'){x+=Math.sin(angle)*.85;z+=Math.cos(angle)*.85;y=res==='food'?1.8:.95;}
      else if(site.kind==='ore'){x+=Math.sin(angle)*.6;z+=Math.cos(angle)*.6;y=.65;}
      else if(site.kind==='grazer'){y=.7;}
      else if(site.kind==='garden'){x=action.x;z=action.z;y=.3;}
      reactions.set(site.id,{t0:clock,kind:site.kind});
      const from=fixed(x,y,z);
      fly(popItem(res||'food'),from,[{to:fixed(x,y+.75,z),dur:.28,arc:0,spin:4},{to:front,dur:.45,arc:.5,spin:3},{to:front,dur:.18},{to:pack,dur:.25,arc:.08,shrink:false}],{receive:true});
      sparks(from,4,0xfff3b0);
    }else if(kind==='tinker'&&site){
      const bx=site.x+ARCH.shop.benchX*MODEL_SCALE,bz=site.z+ARCH.shop.benchZ*MODEL_SCALE,bench=fixed(bx,.84,bz);
      sparks(bench,7);
      const item=popItem(res==='wood'?'wood':'knowledge');
      if(res!=='wood'){
        // Knowledge: a light-bulb card rises from the bench and hangs there a moment, so it reads clearly.
        item.userData.base=1.8;item.scale.setScalar(1.8);
        fly(item,bench,[{to:bench,dur:.35,grow:true},{to:fixed(bx,1.75,bz),dur:.45,arc:0},{to:fixed(bx,1.95,bz),dur:1.1},{to:fixed(bx,2.05,bz),dur:.3,shrink:true}]);
      }else fly(item,bench,[{to:bench,dur:.5,grow:true},{to:fixed(bx,1.55,bz),dur:.25,arc:0,spin:5},{to:front,dur:.45,arc:.4,spin:3},{to:front,dur:.3,shrink:true}]);
    }else if(kind==='waterGarden'&&site){
      watering={t0:clock,dur:2,target:new T.Vector3(action.x,.25,action.z)};
      reactions.set(site.id,{t0:clock+.9,kind:'garden'});
    }else if(kind==='cookServe'&&site){
      const pot=fixed(site.x,.55,site.z-.41);
      sparks(pot,5,0xffd37a);
      fly(popItem('food'),pot,[{to:fixed(site.x,1.3,site.z-.41),dur:.3,spin:4},{to:front,dur:.45,arc:.35},{to:front,dur:.3,shrink:true}]);
    }else if(kind==='pickUp'){
      const from=fixed(action.x,.1,action.z);
      fly(popItem(res||'wood'),from,[{to:fixed(action.x,.75,action.z),dur:.25,spin:5},{to:front,dur:.35,arc:.25},{to:pack,dur:.22}],{receive:true});
    }else if(kind==='pickFlower'){
      const g=popItem('flower');tintFlower(g,action.hue);
      fly(g,fixed(action.x,.26,action.z),[{to:fixed(action.x,.9,action.z),dur:.3,spin:3},{to:head,dur:.4,arc:.3,shrink:true}]);
    }else if(kind==='giveFlower'){
      const r=state.residents.find(p=>p.id===action.targetId);
      const g=popItem('flower');tintFlower(g,action.hue);
      const to=r?fixed(r.x,RESIDENT_RADIUS*2.1,r.z):front;
      fly(g,head,[{to,dur:.6,arc:.6,spin:2},{to,dur:.4,shrink:true}]);
      if(r)sparks(to,6,0xff9ec4);
    }
  }
  function updatePops(state,clock,dt){
    const b=state.ball,action=b.lastAction;
    const key=action?action.kind+':'+action.time+':'+action.targetId:null;
    if(key!==lastPop){
      lastPop=key;
      if(action&&POP_KINDS.has(action.kind)&&!state.ended&&state.actionElapsed-action.time<1.2)launchPop(action,state,clock);
    }
    let anyReceive=false;
    for(let i=flights.length-1;i>=0;i--){
      const f=flights[i],leg=f.legs[f.leg];
      f.t0??=clock;
      const p=Math.min(1,(clock-f.t0)/leg.dur),e=p<.5?2*p*p:1-Math.pow(-2*p+2,2)/2;
      const to=leg.to();
      f.item.position.lerpVectors(f.start,to,e);f.item.position.y+=(leg.arc||0)*4*p*(1-p);
      if(leg.spin)f.item.rotation.y+=leg.spin*dt;
      const base=f.item.userData.base||1;
      if(leg.grow)f.item.scale.setScalar(base*Math.max(.01,1-Math.pow(1-p,3)));
      if(leg.shrink)f.item.scale.setScalar(base*Math.max(.01,1-p));
      if(p>=1){
        f.start.copy(to);f.leg++;f.t0=clock;
        if(f.leg>=f.legs.length){f.item.visible=false;flights.splice(i,1);continue;}
      }
      if(f.receive)anyReceive=true;
    }
    receiving=anyReceive;
    // Watering: the can tips forward and a stream of droplets falls on the bed.
    if(watering){
      const age=clock-watering.t0,p=age/watering.dur;
      can.visible=p<1;
      if(p>=1){watering=null;for(const d of droplets)d.visible=false;}
      else{
        const tip=Math.sin(Math.PI*Math.min(1,p*1.25));can.rotation.x=.95*tip;can.scale.setScalar(can.userData.size*Math.min(1,age/.18));
        spout.getWorldPosition(spoutAt);
        droplets.forEach((d,i)=>{
          const t=((age*2.2+i/droplets.length)%1);
          d.visible=tip>.45&&p<.92;
          d.position.lerpVectors(spoutAt,watering.target,t);d.position.y=spoutAt.y+(watering.target.y-spoutAt.y)*t*t+.08*Math.sin(i*1.7);
          d.position.x+=Math.sin(i*2.3)*.06*t;d.position.z+=Math.cos(i*1.9)*.06*t;
        });
      }
    }else can.visible=false;
    crown.visible=(b.flowers||0)>0&&cloudCover<1;
    if(crown.visible&&crown.userData.hue!==b.flowerHue){crown.userData.hue=b.flowerHue;tintFlower(crown,b.flowerHue);}
  }
  // Buildings answer: the moss creature hops and wiggles, a tree shakes, the garden bounces, the ore ridge shivers.
  function siteReaction(v,e,clock){
    const r=reactions.get(e.id);if(!r)return;
    const age=clock-r.t0;if(age<0)return;
    if(age>1.3){reactions.delete(e.id);if(e.kind==='ore')v.visual.position.x=0;return;}
    const fade=1-age/1.3,w=Math.sin(age*26)*fade;
    if(e.kind==='grazer'&&v.body){v.body.position.y+=.22*Math.abs(Math.sin(age*9))*fade;v.body.rotation.z=.18*w;v.body.scale.set(1+.08*w,1-.08*w,1);}
    else if(v.leaves)v.leaves.rotation.z+=.07*w;
    else if(e.kind==='garden')v.visual.scale.y*=1+.07*Math.abs(w);
    else if(e.kind==='ore')v.visual.position.x=.03*w;
  }
  const RIM_MAT=new T.MeshBasicMaterial({color:0x8a7258,side:T.BackSide});
  function spawnResident(p){
    const root=new T.Group();root.name=p.id;scene.add(root);const contact=shadow(root,RESIDENT_RADIUS);
    contact.material=contactShading;
    root.position.set(p.x,0,p.z);
    const seed=identitySeed(p.id),tint=p.color??TINTS[seed%TINTS.length],avatar=creature(root,false,tint);
    const pack=cargoPack(avatar.body);
    fadeWithResidents(avatar.body);attachFace(avatar);
    // Round 20 (N): a thin dark outline, so a cream ball (奶团) — paler still when cold — never melts into the snow.
    if(avatar.skin){const rim=new T.Mesh(avatar.skin.geometry,RIM_MAT);rim.name='轮廓';rim.scale.setScalar(1.045);rim.renderOrder=-1;avatar.skin.add(rim);avatar.rim=rim;}
    const cloud=mist(root,RESIDENT_RADIUS,tint,seed);
    const random=seeded(Math.imul(seed,0x9e3779b1)),phase=random()*TAU;
    return {root,contact,cloud,sample:{x:p.x,z:p.z},facing:p.heading||0,stride:0,gait:phase,
      random,phase,stepLength:1.36+random()*.16,workPeriod:1.48+random()*.43,
      breathRate:1.85+random()*.52,glancePeriod:4.2+random()*2,glanceSide:random()<.5?-1:1,
      height:1,lift:0,eyeOpen:1,blinkAt:null,job:null,workDuration:0,pack,...avatar};
  }
  function spawnEntity(p){
    const root=new T.Group();scene.add(root);shadow(root,p.radius||1);
    const visual=new T.Group();root.add(visual);
    const rand=seeded(identitySeed(p.id));
    let details={};
    if(templates[p.kind]){
      const model=templates[p.kind];
      const shell=new T.Mesh(model.shell,modelMaterial.clone());visual.add(shell);details.shell=shell;
      if(model.conductors){
        const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.55,emissive:0x72c1b2});
        const channels=new T.Mesh(model.conductors,material);
        channels.name='巨碑的能量核心与四向导管';visual.add(channels);details.channels=channels;
        const filter=new T.Group();filter.name='接驳口的石质滤料';visual.add(filter);
        filter.position.set(.35*MODEL_SCALE,.25*MODEL_SCALE,1.45*MODEL_SCALE);
        for(let i=0;i<6;i++)part(filter,'stone',i%2?0xc7bba0:0xa8a28c,(i%3-1)*.11,
          .06+Math.floor(i/3)*.04,.04-Math.floor(i/3)*.08,.083,.061,.074);
        details.filter=filter;details.baked=[bakeChildren(filter)];
      }else{
        // The entire building gives way to a low pile of timbers at the end of service.
        const debris=new T.Group();visual.add(debris);
        for(let i=0;i<6;i++) part(debris,'cube',i%2?PALETTE.bark:PALETTE.sand,(rand()-.5)*1.9,.13+rand()*.16,(rand()-.5)*1.5,.28,.27,.8).rotation.y=rand()*3;
        details.debris=debris;details.baked=[bakeChildren(debris)];
      }
    } else if(p.kind==='tree') details=tree(visual,rand);
    else if(p.kind==='grazer') details=grazer(visual);
    else for(let i=0;i<7;i++){
      const a=i*2.4,r=i===0?0:.56;
      const crystal=part(visual,'stone',i%2?0x839f9d:0x9fb6ab,Math.cos(a)*r,.29,Math.sin(a)*r,.4,.45+rand()*.42,.34);
      crystal.rotation.set(rand()*.4,a,rand()*.4);
    }
    if(p.kind==='ore')details.baked=[bakeChildren(visual)];
    visual.rotation.y=templates[p.kind]?0:rand()*Math.PI*2;
    return {root,visual,sample:{x:p.x,z:p.z},...details};
  }
  function removeVisual(map,id,v){
    scene.remove(v.root);v.shell?.material.dispose();v.channels?.material.dispose();
    v.cloud?.material.dispose();v.leafMaterial?.dispose();v.fade?.forEach(m=>m.dispose());v.baked?.forEach(g=>g?.dispose());map.delete(id);
  }
  function reconcile(map,list,create,update){
    const ids=new Set();
    for(const entry of list){
      ids.add(entry.id);let v=map.get(entry.id);
      if(!v){v=create(entry);map.set(entry.id,v);}
      update(v,entry);
    }
    for(const [id,v] of map)if(!ids.has(id))removeVisual(map,id,v);
  }
  const GHOST_LIFT={home:2.3,workshop:1.9,garden:.5,tree:2.6,ore:1.4,monolith:2.6};
  const ghosts=[], ghostMat=new T.MeshStandardMaterial({color:0x49655b,emissive:0x355449,transparent:true,opacity:.48});
  function shapeGhost(slot,footprint){
    if(!footprint){slot.mesh.geometry=geo.cube;return;}
    const {cols,lines}=footprint,rows=lines.length;
    const signature=cols+'/'+lines.join(',');
    if(slot.signature===signature){slot.mesh.geometry=slot.surface;return;}
    // Emit a continuous roof and only exposed edges, including the walls of
    // openings. Adjacent occupied cells must not have internal translucent faces.
    const vertices=[],normals=[];
    const occupied=(x,z)=>x>=0&&x<cols&&z>=0&&z<rows&&(lines[z]&(1<<x))!==0;
    const top=.5,bottom=-.5;
    function quad(a,b,c,d,n){
      vertices.push(...a,...b,...c,...a,...c,...d);
      for(let i=0;i<6;i++)normals.push(...n);
    }
    for(let z=0;z<rows;z++){
      const near=z/rows-.5,far=(z+1)/rows-.5;
      for(let x=0;x<cols;x++){
        if(!occupied(x,z))continue;
        const left=x/cols-.5,right=(x+1)/cols-.5;
        if(!occupied(x-1,z)){
          let end=x+1;while(occupied(end,z))end++;
          const edge=end/cols-.5;
          quad([left,top,near],[left,top,far],[edge,top,far],[edge,top,near],[0,1,0]);
          quad([left,bottom,near],[left,bottom,far],[left,top,far],[left,top,near],[-1,0,0]);
        }
        if(!occupied(x+1,z))quad([right,bottom,far],[right,bottom,near],[right,top,near],[right,top,far],[1,0,0]);
        if(!occupied(x,z-1))quad([right,bottom,near],[left,bottom,near],[left,top,near],[right,top,near],[0,0,-1]);
        if(!occupied(x,z+1))quad([left,bottom,far],[right,bottom,far],[right,top,far],[left,top,far],[0,0,1]);
      }
    }
    const count=vertices.length/3;
    // Video frames reuse a fixed slot. Only grow buffers at capacity boundaries
    // and explicitly free the replaced GPU buffers.
    if(!slot.surface||slot.surface.getAttribute('position').count<count){
      slot.surface?.dispose();
      slot.surface=new T.BufferGeometry();
      const capacity=T.MathUtils.ceilPowerOfTwo(Math.max(count,6));
      for(const key of ['position','normal']){
        const attribute=new T.BufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage);
        slot.surface.setAttribute(key,attribute);
      }
      slot.surface.boundingSphere=new T.Sphere(new T.Vector3(),Math.sqrt(3)/2);
    }
    const position=slot.surface.getAttribute('position'),normal=slot.surface.getAttribute('normal');
    position.array.set(vertices);normal.array.set(normals);
    position.needsUpdate=true;normal.needsUpdate=true;
    slot.surface.setDrawRange(0,count);
    slot.signature=signature;slot.mesh.geometry=slot.surface;
  }
  let settlement=null,lastActionTime=0;
  function sync(state,sensors,boxes,clock,dt,rate=PACE.slow){
    const actionTime=state.actionElapsed;
    if(settlement!==state){
      for(const map of [props,actors,traceViews])for(const [id,v] of map)removeVisual(map,id,v);
      settlement=state;lastKnowledge=null;seenStrike=state.weather?.struck?state.weather.id:null;orbWalking=0;orbGait=0;orbBreath=0;orb.rotation.y=state.ball.heading||0;
      orb.position.set(state.ball.x,0,state.ball.z);
      lastActionTime=actionTime;
      if(avgNpcRig){avgNpcRig.seenDanceId=0;avgNpcRig.seenHopAt=-10;avgNpcRig.spinDone=0;avgNpcRig.spinTotal=0;avgNpcRig.hopStart=-Infinity;}
    }
    // The clock has already integrated the speed curve. Using its elapsed
    // action time also works for frames that cross a change of speed.
    const actionDt=Math.max(0,Math.min(actionTime-lastActionTime,dt*PACE.fast));
    lastActionTime=actionTime;
    // Round 19 (空的奶团): at 快 / 最快 the exhibition swaps the balls for soft clouds (cloudCover); in a 生存 / 探索
    // run that made a ball's body fade out or vanish while its name tag stayed — the "empty 奶团". Runs keep bodies.
    // Round 20 (N): no swap at all any more — not in the tutorial, not before a run, not after it ends. The swap was
    // still on outside a run (the tutorial's 速度 step, the island before a mode is chosen, after the ending).
    const cover=0;
    if(cover!==cloudCover){
      cloudCover=cover;contactShading.opacity=shadowMat.opacity*(1-cover);
    }
    updateCommons(state,actionTime,clock,cloudCover);
    const energy=state.energy;
    updateField(state);
    const solarAngle=worldTime(state.elapsed).dayFraction*TAU;
    const daylight=T.MathUtils.smoothstep(-Math.cos(solarAngle),-.36,.40);
    sun.position.set(-22*Math.sin(solarAngle),12+15*daylight,-11);
    sun.color.setHSL(.10-.025*energy.demand,.33-.16*energy.demand,.87);
    sun.intensity=.52+(1.58-.51*energy.demand)*daylight;
    hemi.intensity=1.18+.72*daylight+.16*energy.demand;
    scene.background.copy(SKY.autumn).lerp(SKY.winter,energy.demand).lerp(SKY.night,.83*(1-daylight));
    updateWeather(state,clock,dt);
    if(weatherLevel>.01){scene.background.lerp(GREY_SKY,.7*weatherLevel);sun.intensity*=1-.68*weatherLevel;hemi.intensity*=1-.34*weatherLevel;}
    // Fog: the same exponential fog, only much thicker, so nothing recompiles; lanterns let you see a bit further.
    if(fogLevel>.005){scene.background.lerp(FOG_GREY,Math.min(.9,.8*fogLevel));sun.intensity*=1-Math.min(.6,.45*fogLevel);}
    // Round 13: a much smaller clear circle (about 4 m around the ball; 6.5 m with 雾灯).
    scene.fog.density=BASE_FOG+fogLevel*(state.tech?.includes('lanterns')?.05:.095);
    if(flash>0){scene.background.lerp(FLASH,.65*flash);hemi.intensity+=2.2*flash;}
    scene.fog.color.copy(scene.background);
    knowledgePops(state);
    const sound=sensors?.audio;
    const bass=sound?.active?sound.low:0, high=sound?.active?sound.high:0;
    reconcile(props,state.entities,spawnEntity,(v,e)=>{
      const point=e.kind==='grazer'?groundSample(v.sample,e,state):e;
      v.root.position.set(point.x,0,point.z);
      const sprout=e.kind!=='monolith'&&e.age<1.4?Math.min(1,.18+e.age/1.4):1;
      v.visual.scale.setScalar(sprout);
      const planted=v.leaves||e.kind==='garden';
      const residue=planted?energy.pollution*T.MathUtils.lerp(BACKGROUND_FALLOUT,1,beaconExposure(state,e)):0;
      if(e.kind==='ore')v.visual.scale.y*=.48+.52*e.stock/e.capacity;
      if(v.channels){
        v.channels.material.emissiveIntensity=energy.running?.64+.10*Math.sin(clock*2.5):.015;
        v.channels.material.color.setScalar(energy.running?1:.36+.26*energy.warmth);
        const filter=e.filter??0;
        v.filter.visible=filter>.001;v.filter.scale.y=.22+.78*filter;
      }else if(v.shell){
        const age=e.life>0?T.MathUtils.clamp(e.age/e.life,0,1):0;
        // Use as well as age weathers a building, so a worn one looks tired before it is taken down.
        const worn=e.life>0?T.MathUtils.clamp(age+(e.wear||0),0,1):0;
        v.shell.visible=age<1;v.debris.visible=age>=1;
        v.shell.material.color.setRGB(1-worn*.20-residue*.14,1-worn*.27-residue*.26,1-worn*.33-residue*.31);
      }
      if(e.damaged?.kind==='burnt'&&v.shell)v.shell.material.color.multiplyScalar(.5);
      ruinLook(v,e,clock);
      if(e.kind==='home'||e.fx||v.fxId!==undefined)buildingEffects(v,e,clock);
      if(e.damaged||v.damage)damageLook(v,e,clock);
      warmthAndDust(v,e,state,clock);
      if(v.leaves){
        if(e.depleted){
          v.leafMaterial.color.setHex(0x8e7c58);
          v.leaves.scale.set(0.66,0.50,0.66);
          v.leaves.rotation.z=0.04;
          v.fruit.visible=false;
        }else{
          v.leafMaterial.color.setRGB(1-residue*.26,1-residue*.64,1-residue*.57);
          if(e.damaged?.kind==='burnt')v.leafMaterial.color.multiply(CHARRED);
          v.leaves.scale.set(1,1,1);
          v.leaves.rotation.z=.016*Math.sin(clock*1.55+e.x)+bass*.035;
          v.fruit.visible=e.stock>=1;
          v.fruit.scale.setScalar(.65+.35*T.MathUtils.clamp(e.stock/Math.max(1,e.capacity),0,1));
        }
      }
      if(e.depleted){
        if(e.kind==='ore'){v.visual.scale.set(0.88,0.42,0.88);}
        else if(e.kind==='garden'){v.visual.scale.set(1,0.62,1);if(v.shell)v.shell.material.color.setHex(0x8c7b5c);}
        if(!v.depletedTag){
          const txt=e.kind==='ore'?'⛏ 已采空 · 走近按 E 拆除':e.kind==='tree'?'🪵 已采空 · 走近按 E 拆除':'🧺 已采空 · 走近按 E 拆除';
          const dm=nameMat(txt);
          const sp=new T.Sprite(dm);
          sp.scale.set(0.34*(dm.userData?.aspect||4.2),0.34,1);
          sp.position.set(0,(e.kind==='tree'?2.3:1.45),0);
          v.root.add(sp);v.depletedTag=sp;
        }
        v.depletedTag.visible=!stage.group&&!familyStage?.on;
      }else{
        if(e.kind==='ore'||e.kind==='garden')v.visual.scale.set(1,1,1);
        if(v.depletedTag)v.depletedTag.visible=false;
      }
      if(e.kind==='grazer'){
        v.visual.rotation.y+=angleDelta(v.visual.rotation.y,point.heading||0)*ease(MOTION.turnRate,actionDt);
        v.body.position.y=.034*Math.abs(Math.sin(actionTime*5.2+e.z));
        v.body.rotation.z=0;v.body.scale.set(1,1,1);
      }
      if(reactions.size)siteReaction(v,e,clock);
    });
    reconcile(actors,state.residents,spawnResident,(v,p)=>{
      residentPose(v,p,state,sound,actionTime,actionDt);
      const weakness=p.ailing?1-.35*clamp01(p.health??1):0;
      v.cloud.scale.y=RESIDENT_RADIUS*3.25*(1-.30*weakness);
      v.cloud.position.y=RESIDENT_RADIUS*1.07*(1-.35*weakness);
      updateMist(v.cloud,v.body,v.contact,clock,v.phase);
      // Residents answer the world ball's face, and show their own reactions to petting, gifts and sudden sounds.
      const recent=p.emote&&state.lifeElapsed-p.emote.at<EMOTE_SECONDS;
      const reacting=!recent&&p.reaction?.until>state.actionElapsed&&REACTION_FACE[p.reaction.kind];
      showExpression(v,recent?{kind:p.emote.kind,key:'e'+p.emote.id}:reacting?{kind:reacting,key:'r'+p.reaction.started}:null,clock,1-cloudCover);
      // Occasional hops — same squash as the world ball, a little lower.
      if(p.jump&&p.jump.id!==v.jumpId){v.jumpId=p.jump.id;v.jumpStart=state.lifeElapsed-p.jump.at<JUMP.time?clock:-Infinity;}
      const hop=(clock-(v.jumpStart??-Infinity))/JUMP.time;
      if(hop>=0&&hop<1){
        v.body.position.y+=RESIDENT_RADIUS*JUMP.height*3.2*hop*(1-hop)*2;
        const squash=.14*(gesture(hop,0,.18)+gesture(hop,.82,1));
        v.body.scale.y*=1-squash;v.body.scale.x*=1+squash*.6;v.body.scale.z*=1+squash*.6;
      }
      residentFlower(v,p);
      statusBubble(v,p,state);
      nameTag(v,p,state);
      warmColdLook(v,p,state,clock);
    });
    followLines(state,clock);
    relicGlints(state,clock);
    pastVisuals(state,clock);
    const b=state.ball;
    groundSample(orbGround,b,state);
    const orbDistance=Math.hypot(orbGround.x-orb.position.x,orbGround.z-orb.position.z);
    const moved=orbDistance<MOTION.snapLimit*actionDt?orbDistance:0;
    orbGait+=moved*TAU/(BODY_RADIUS.ball*5.2);
    orbWalking+=(clamp01(moved/Math.max(.0001,actionDt*2.3))-orbWalking)*ease(6,actionDt);
    orbBreath=(orbBreath+actionDt*(1.7+.7*(1-b.mood)))%TAU;
    orb.position.set(orbGround.x,floorHeight(orbGround,state.entities),orbGround.z);
    const action=b.lastAction,actionPhase=action&&!state.ended?clamp01((actionTime-action.time)/.62):1;
    const reach=Math.sin(Math.PI*actionPhase)**2;
    let facing=orbGround.heading||0;
    if(action&&reach>.01){
      const toward=Math.atan2(action.x-b.x,action.z-b.z);
      facing+=angleDelta(facing,toward)*reach*(1-orbWalking);
    }
    orb.rotation.y+=angleDelta(orb.rotation.y,facing)*ease(7,actionDt);
    const touchAge=b.touchedAt===undefined||state.ended?Infinity:Math.max(0,actionTime-b.touchedAt);
    const vitality=clamp01(((b.energy+b.mood)/2-.22)/.63);
    const touch=touchAge<1.2?gesture(touchAge,0,1.2):0;
    const rebound=-.11*(1-.40*vitality)*gesture(touchAge,0,1.05-.65*vitality)
      +.08*vitality*gesture(touchAge,.20,1.08);
    const pulse=.025*Math.sin(orbBreath)+bass*.045+Math.sin(orbGait)*orbWalking*.055+rebound;
    const orbScale=BODY_RADIUS.ball/MOTION.rigRadius;
    ball.body.scale.set(orbScale/Math.sqrt(1+pulse),orbScale*(1+pulse),orbScale/Math.sqrt(1+pulse));
    ball.body.position.y=BODY_RADIUS.ball*(1+pulse+.12*Math.max(0,Math.sin(orbGait))*orbWalking+high*.07
      +.13*vitality*gesture(touchAge,.20,1.08));
    ball.body.rotation.x=.15*reach-(b.cargo ? .045*orbWalking : 0);
    // Jump: a quick hop with squash on take-off and landing, timed on the local animation clock.
    if(b.jump&&b.jump.id!==jumpId){jumpId=b.jump.id;jumpStart=state.lifeElapsed-b.jump.at<JUMP.time?clock:-Infinity;}
    const hop=(clock-jumpStart)/JUMP.time;
    orbHop=0;
    if(hop>=0&&hop<1){
      orbHop=BODY_RADIUS.ball*JUMP.height*4*hop*(1-hop)*2;
      ball.body.position.y+=orbHop;
      const squash=.16*(gesture(hop,0,.18)+gesture(hop,.82,1));
      ball.body.scale.y*=1-squash;ball.body.scale.x*=1+squash*.6;ball.body.scale.z*=1+squash*.6;
    }
    const recent=b.emote&&state.lifeElapsed-b.emote.at<EMOTE_SECONDS;
    const mood=showExpression(ball,recent?{kind:b.emote.kind,key:'e'+b.emote.id}:null,clock);
    if(mood>=0){
      // A little body language for each face.
      const fade=1-mood,kind=ball.expression.kind;
      if(kind==='angry')ball.body.rotation.z=.10*Math.sin(clock*34)*fade;
      else ball.body.rotation.z=0;
      if(kind==='happy'||kind==='love')ball.body.position.y+=BODY_RADIUS.ball*.18*Math.abs(Math.sin(clock*9))*fade;
      if(kind==='surprised'&&mood<.2)ball.body.position.y+=BODY_RADIUS.ball*.35*Math.sin(mood/.2*Math.PI);
      if(kind==='sad'){ball.body.scale.y*=1-.08*fade;ball.body.rotation.x+=.12*fade;}
    }else ball.body.rotation.z=0;
    restPose(b,clock,dt,state);
    launchHearts('ball',b.hearts,ball.body,BODY_RADIUS.ball,clock);
    updatePops(state,clock,dt);
    updateHearts(clock);
    carryCargo(b,state,action,actionPhase);
    if(restBlend>.5)ballPack.group.visible=false;
    updateMist(orbMist,ball.body,orbContact,clock,1.4);
    if(ball.body)ball.body.traverse(o=>{if(o.isMesh&&o.name!=='表情'&&o.material){o.material.opacity=1;o.material.transparent=false;o.material.depthWrite=true;}});
    ball.skin.material.color.setHSL(.075+.24*b.mood,.40,.72+.12*(b.energy??.7));
    ball.skin.material.emissiveIntensity=(b.possessed>0?.57:.16)+touch*.35;
    reconcile(traceViews,state.traces||[],spawnTrace,(v,t)=>updateTrace(v,t,state,clock));
    boxes.forEach((box,i)=>{
      if(!ghosts[i]){const mesh=new T.Mesh(geo.cube,ghostMat);mesh.name='桌面实时剪影';ghosts[i]={mesh};scene.add(mesh);}
      shapeGhost(ghosts[i],box.footprint);
      const silhouette=ghosts[i].mesh;silhouette.visible=true;
      const under=state.entities?.find(e=>e.kind!=='grazer'&&Math.abs(e.x-box.x)<(e.radius||1)+box.width/2-.2&&Math.abs(e.z-box.z)<(e.radius||1)+box.depth/2-.2);
      const lift=under?(GHOST_LIFT[under.kind]??1.2)+(Number.isFinite(box.remaining)?box.remaining*.45:0):0;
      silhouette.position.set(box.x,.32+lift,box.z);
      silhouette.scale.set(box.width,.58,box.depth);
    });
    for(let i=boxes.length;i<ghosts.length;i++)ghosts[i].mesh.visible=false;
    updateStage(state,clock);
    updateFamilyFinale(state,clock);
    updateAverageAndFragments(state,clock);
    updateResonancePurify(b,clock);
  }

  // ── Weather, storm damage, beds and knowledge ──
  // One line-segment draw for all rain; a few boxes for a lightning bolt; ash, smoke and standing water on
  // damaged sites. All materials are made here once and warmed with the rest below.
  const RAIN_DROPS=900,RAIN_TOP=13;
  const rainPos=new Float32Array(RAIN_DROPS*6),rainSpeed=new Float32Array(RAIN_DROPS);
  {const rnd=seeded(77);for(let i=0;i<RAIN_DROPS;i++){const x=(rnd()*2-1)*24,z=(rnd()*2-1)*20,y=rnd()*RAIN_TOP;rainPos.set([x,y,z,x+.04,y-.42,z],i*6);rainSpeed[i]=9+rnd()*4;}}
  const rainGeo=new T.BufferGeometry();rainGeo.setAttribute('position',new T.BufferAttribute(rainPos,3));
  const rainMat=new T.LineBasicMaterial({color:0xc4d2dc,transparent:true,opacity:0,depthWrite:false,fog:false});
  const rain=new T.LineSegments(rainGeo,rainMat);rain.name='雨';rain.frustumCulled=false;rain.visible=false;scene.add(rain);
  const boltMat=new T.MeshBasicMaterial({color:0xfff3cc,transparent:true,opacity:0,depthWrite:false,fog:false,blending:T.AdditiveBlending});
  const bolt=new T.Group();bolt.name='闪电';bolt.visible=false;scene.add(bolt);
  const boltSegs=Array.from({length:7},()=>{const m=new T.Mesh(geo.cube,boltMat);bolt.add(m);return m;});
  const ashMat=new T.MeshBasicMaterial({color:0x3b3631,transparent:true,opacity:.5,depthWrite:false});
  const smokeMat=new T.MeshBasicMaterial({color:0x7d7873,transparent:true,opacity:.32,depthWrite:false});
  const floodMat=new T.MeshBasicMaterial({color:0x86aec2,transparent:true,opacity:.66,depthWrite:false});
  const rippleMat=new T.MeshBasicMaterial({color:0xe8f3f8,transparent:true,opacity:.5,depthWrite:false});
  const GREY_SKY=new T.Color(0x8e979b),FLASH=new T.Color(0xf4f1e6),CHARRED=new T.Color(.34,.30,.27);
  const BOLT_UP=new T.Vector3(0,1,0),boltA=new T.Vector3(),boltB=new T.Vector3(),boltDir=new T.Vector3();
  let weatherLevel=0,fogLevel=0,flash=0,seenStrike=null,boltT0=-Infinity;
  const FOG_GREY=new T.Color(0xc9cfca),BASE_FOG=scene.fog.density;
  function strike(x,z,clock){
    boltT0=clock;flash=1;
    let px=x+(Math.random()-.5)*2,py=15,pz=z+(Math.random()-.5)*2;
    boltSegs.forEach((m,i)=>{
      const t=(i+1)/boltSegs.length,last=i===boltSegs.length-1,ny=15-13.9*t;
      const nx=last?x:x+(Math.random()-.5)*1.6*(1-t),nz=last?z:z+(Math.random()-.5)*1.6*(1-t);
      boltA.set(px,py,pz);boltB.set(nx,ny,nz);
      m.position.copy(boltA).add(boltB).multiplyScalar(.5);
      m.scale.set(.15,boltA.distanceTo(boltB),.15);
      m.quaternion.setFromUnitVectors(BOLT_UP,boltDir.copy(boltB).sub(boltA).normalize());
      px=nx;py=ny;pz=nz;
    });
    sparks(fixed(x,1.1,z),9,0xfff0b0);
  }
  function updateWeather(state,clock,dt){
    // Round 20: inside a memory there is no weather of today (the memory brings its own snow / mist).
    const memory=state.cutscene?.kind==='memory',w=memory?null:state.weather;let want=0,fogWant=0;
    if(w){const k=(state.elapsed-w.start)/Math.max(1,w.until-w.start),ramp=Math.max(0,Math.min(1,k*6,(1-k)*6));
      // Round 19: how thick depends on the mode (light in 探索, thick in 生存 困难) and on 扫雾.
      if(w.kind==='fog')fogWant=ramp*fogStrengthAt(state,state.ball);else want=(w.kind==='storm'?1:.7)*ramp;}
    weatherLevel+=(want-weatherLevel)*Math.min(1,dt*1.5);
    fogLevel+=(fogWant-fogLevel)*Math.min(1,dt*(memory?4:.8));
    rain.visible=weatherLevel>.02;
    if(rain.visible){
      rainMat.opacity=.5*weatherLevel;
      const fall=Math.min(dt,.05),count=Math.floor(RAIN_DROPS*Math.min(1,.3+weatherLevel*.8));
      rainGeo.setDrawRange(0,count*2);
      for(let i=0;i<count;i++){const o=i*6;let y=rainPos[o+1]-rainSpeed[i]*fall;if(y<0)y+=RAIN_TOP;rainPos[o+1]=y;rainPos[o+4]=y-.42;}
      rainGeo.attributes.position.needsUpdate=true;
    }
    if(w?.struck&&w.strikeX!==undefined&&seenStrike!==w.id){seenStrike=w.id;strike(w.strikeX,w.strikeZ,clock);}
    flash=Math.max(0,flash-dt*2.4);
    const age=clock-boltT0;bolt.visible=age>=0&&age<.6;
    if(bolt.visible)boltMat.opacity=(age<.08?1:Math.max(0,1-(age-.08)/.52))*(.7+.3*Math.abs(Math.sin(age*55)));
  }
  function damageLook(v,e,clock){
    const kind=e.damaged?.kind||null;
    if(!v.damage){
      const g=new T.Group();g.name='天气损坏';v.root.add(g);
      const r=Math.max(.7,(e.radius||KINDS[e.kind]?.radius||1)*.9);
      const ash=new T.Mesh(geo.circle,ashMat);ash.rotation.x=-Math.PI/2;ash.position.y=.03;ash.scale.setScalar(r);g.add(ash);
      const water=new T.Mesh(geo.circle,floodMat);water.rotation.x=-Math.PI/2;water.position.y=.22;water.scale.setScalar(r*1.15);g.add(water);
      const ripple=new T.Mesh(geo.belt,rippleMat);ripple.rotation.x=Math.PI/2;ripple.position.y=.23;g.add(ripple);
      const smoke=[0,1,2].map(()=>{const m=new T.Mesh(geo.sphere,smokeMat);g.add(m);return m;});
      v.damage={g,ash,water,ripple,smoke,r};
    }
    const d=v.damage;d.g.visible=!!kind;if(!kind)return;
    const burnt=kind==='burnt',flooded=kind==='flooded';
    d.ash.visible=burnt||kind==='smashed';for(const m of d.smoke)m.visible=burnt;d.water.visible=d.ripple.visible=flooded;
    if(burnt)d.smoke.forEach((m,i)=>{const t=(clock*.3+i/3)%1;m.position.set(Math.sin(i*2.1+clock*.4)*.25,.9+t*2.2,Math.cos(i*1.7)*.2);m.scale.setScalar(.16+.34*t);});
    else{const t=(clock*.55)%1;d.ripple.scale.setScalar(d.r*(.25+.85*t));}
  }
  // ── Status bubbles: one short, soft word over a resident who needs something (or is very happy). ──
  // One canvas texture and one sprite material per word, shared by every resident; warmed in warmKit.
  // Soft, clean status bubbles: a pale tinted cloud with a little round tail, a small drawn glyph, no hard outline.
  const BUBBLES={sick:['生病了','#c98a8a','+'],hungry:['饿了','#d8a25a','apple'],cold:['好冷','#7fa6c4','*'],sleepy:['歇着','#9a9fc0','z'],
    tired:['累了','#a7a08e','~'],sad:['难过','#9d8fb3','drop'],happy:['开心','#86b27a','heart'],ruin:['需重建 · 2 木料','#a9876a','!']};
  const bubbleMats={};
  const BUBBLE_ICON={sick:'🤒',hungry:'🍎',cold:'❄️',sleepy:'💤',tired:'😮‍💨',sad:'💧',happy:'💛',ruin:'🔨'};
  const glyph=(g,kind,x,y,tone)=>{
    g.save();g.translate(x,y);g.fillStyle=tone;g.strokeStyle=tone;g.lineWidth=5;g.lineCap='round';g.lineJoin='round';
    if(kind==='heart'){g.beginPath();g.moveTo(0,10);g.bezierCurveTo(-16,-2,-9,-15,0,-6);g.bezierCurveTo(9,-15,16,-2,0,10);g.fill();}
    else if(kind==='drop'){g.beginPath();g.moveTo(0,-13);g.quadraticCurveTo(11,2,0,11);g.quadraticCurveTo(-11,2,0,-13);g.fill();}
    else if(kind==='apple'){g.beginPath();g.arc(0,3,10,0,TAU);g.fill();g.beginPath();g.moveTo(1,-6);g.lineTo(4,-13);g.stroke();}
    else if(kind==='z'){g.font='800 24px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('z',0,1);}
    else if(kind==='*'){for(let i=0;i<3;i++){g.rotate(Math.PI/3);g.beginPath();g.moveTo(-11,0);g.lineTo(11,0);g.stroke();}}
    else if(kind==='~'){g.beginPath();g.moveTo(-11,2);g.quadraticCurveTo(-5,-8,0,2);g.quadraticCurveTo(5,12,11,2);g.stroke();}
    else{g.font='800 26px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(kind,0,1);}
    g.restore();
  };
  for(const [id,[word,tone,icon]] of Object.entries(BUBBLES)){
    const c=document.createElement('canvas'),wide=id==='ruin';c.width=wide?380:220;c.height=96;const g=c.getContext('2d');
    const w=c.width,h=c.height,top=8,bh=h-34,r=bh/2;
    const pill=()=>{g.beginPath();if(g.roundRect)g.roundRect(6,top,w-12,bh,r);else g.rect(6,top,w-12,bh);};
    const tint=new T.Color(tone).lerp(new T.Color(0xfffdf6),.84);
    g.shadowColor='rgba(40,52,44,.18)';g.shadowBlur=8;g.shadowOffsetY=2;
    g.fillStyle='#'+tint.getHexString();pill();g.fill();
    g.beginPath();g.arc(w/2-6,top+bh+9,6,0,TAU);g.fill();g.beginPath();g.arc(w/2+3,top+bh+19,3.5,0,TAU);g.fill();
    g.shadowColor='transparent';
    g.fillStyle='rgba(255,255,255,.55)';g.beginPath();if(g.roundRect)g.roundRect(18,top+5,w-36,bh*.32,bh*.16);g.fill();
    glyph(g,icon,30+8,top+bh/2,tone);
    g.font='600 30px "PingFang SC","Noto Sans CJK SC","Microsoft YaHei",sans-serif';g.textBaseline='middle';
    g.fillStyle='#'+new T.Color(tone).lerp(new T.Color(0x2c332e),.62).getHexString();
    g.fillText(word,62,top+bh/2+1);
    const t=new T.CanvasTexture(c);if('colorSpace' in t)t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;
    bubbleMats[id]=new T.SpriteMaterial({map:t,transparent:true,depthWrite:false,fog:false});
    // Round 19: drawn as crisp page text by lenses (see labelLayer); the canvas texture is only a fallback.
    bubbleMats[id].userData={aspect:w/h,label:{kind:id==='ruin'?'sign':'bubble',text:word,icon:BUBBLE_ICON[id],tone:'status-'+id}};
  }
  // Round 15: mood bubbles that show the mood value ("心情 72%") in exactly the in-game bubble style.
  // Used by the tutorial rain step so the drop is easy to read.
  function moodBubble(p){
    const pct=Math.round((p.mood??.5)*100),[word,tone,icon]=pct>=67?['开心','#86b27a','heart']:pct>=40?['心情','#d8a25a','~']:['难过','#9d8fb3','drop'];
    const id='mood-'+pct;
    if(!bubbleMats[id]){
      const text=word+' '+pct+'%',c=document.createElement('canvas');c.width=260;c.height=96;const g=c.getContext('2d');
      const w=c.width,h=c.height,top=8,bh=h-34,r=bh/2;
      const pill=()=>{g.beginPath();if(g.roundRect)g.roundRect(6,top,w-12,bh,r);else g.rect(6,top,w-12,bh);};
      const tint=new T.Color(tone).lerp(new T.Color(0xfffdf6),.84);
      g.shadowColor='rgba(40,52,44,.18)';g.shadowBlur=8;g.shadowOffsetY=2;
      g.fillStyle='#'+tint.getHexString();pill();g.fill();
      g.beginPath();g.arc(w/2-6,top+bh+9,6,0,TAU);g.fill();g.beginPath();g.arc(w/2+3,top+bh+19,3.5,0,TAU);g.fill();
      g.shadowColor='transparent';
      g.fillStyle='rgba(255,255,255,.55)';g.beginPath();if(g.roundRect)g.roundRect(18,top+5,w-36,bh*.32,bh*.16);g.fill();
      glyph(g,icon,38,top+bh/2,tone);
      g.font='600 30px "PingFang SC","Noto Sans CJK SC","Microsoft YaHei",sans-serif';g.textBaseline='middle';
      g.fillStyle='#'+new T.Color(tone).lerp(new T.Color(0x2c332e),.62).getHexString();
      g.fillText(text,62,top+bh/2+1);
      const t=new T.CanvasTexture(c);if('colorSpace' in t)t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;
      bubbleMats[id]=new T.SpriteMaterial({map:t,transparent:true,depthWrite:false,fog:false});
      bubbleMats[id].userData={aspect:w/h,label:{kind:'bubble',text,icon:pct>=67?'💛':pct>=40?'🙂':'💧',tone:'mood'}};
    }
    return id;
  }
  function statusOf(p){
    if(p.practiceRole==='indoor'||p.practiceRole==='walkout')return moodBubble(p);
    if(p.ailing)return 'sick';
    if((p.satiety??1)<.3)return 'hungry';
    if((p.chill||0)>.45)return 'cold';
    if(p.job?.activity==='rest'||p.job?.activity==='sleep')return 'sleepy';
    if((p.energy??1)<.22)return 'tired';
    if((p.mood??.5)<.3)return 'sad';
    if((p.mood??.5)>.8)return 'happy';
    return null;
  }
  // Round 14/15: a resident's status bubble shows only while it is near the world ball, on screen, and not hidden
  // behind a building, a tree or the terrain (checked with a ray from the camera in cullBubbles).
  const BUBBLE_NEAR=7,BUBBLE_HOLD=4.5;
  // Text bubbles in the same soft style (cached per text).
  // Round 18: tone 'story' = orange (剧情), 'warn' = pale red (冷 / 生病 / 迷路), default cream. Drawn at 2× for crisp text.
  const BUBBLE_TONES={story:['#f6a54a','#3b2510'],warn:['#fde2dc','#7a2a1e'],follow:['#dff0e4','#1f4d36'],plain:['#fbf6e8','#3a443c']};
  function textBubble(rawText,tone='plain'){
    const text=globalThis.UCUG_TR?globalThis.UCUG_TR(rawText):rawText;
    const id='text-'+tone+'-'+text;
    if(!bubbleMats[id]){
      const S=2,font='600 '+(30*S)+'px "PingFang SC","Noto Sans CJK SC","Microsoft YaHei",sans-serif',[bg,fg]=BUBBLE_TONES[tone]||BUBBLE_TONES.plain;
      const c=document.createElement('canvas');const g0=c.getContext('2d');
      g0.font=font;
      const w=Math.ceil(g0.measureText(text).width)+44*S;c.width=w;c.height=96*S;const g=c.getContext('2d');
      const top=8*S,bh=62*S,r=bh/2;
      g.fillStyle=bg;g.beginPath();if(g.roundRect)g.roundRect(6*S,top,w-12*S,bh,r);else g.rect(6*S,top,w-12*S,bh);g.fill();
      g.beginPath();g.arc(w/2-6*S,top+bh+9*S,6*S,0,TAU);g.fill();g.beginPath();g.arc(w/2+3*S,top+bh+19*S,3.5*S,0,TAU);g.fill();
      g.font=font;g.textBaseline='middle';g.fillStyle=fg;
      g.fillText(text,22*S,top+bh/2+S);
      const t=new T.CanvasTexture(c);if('colorSpace' in t)t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;
      bubbleMats[id]=new T.SpriteMaterial({map:t,transparent:true,depthWrite:false,fog:false});
      bubbleMats[id].userData={aspect:w/(96*S),label:{kind:'bubble',text,tone}};
    }
    return id;
  }
  function pastBubbleFor(p,state){
    const run=state.run;if(!run||!['explore','journey'].includes(run.mode)||!run.pasts)return null;
    const active=run.mode==='journey'?run.pasts.find(x=>!x.done):null;
    const entry=run.pasts.find(x=>PASTS.find(d=>d.id===x.id).who===p.name);
    if(!entry||entry.done||(run.mode==='journey'&&(!active||active.id!==entry.id||run.emergency)))return null;
    const def=PASTS.find(d=>d.id===entry.id);
    if(entry.beat===0){
      if(def.tech&&!state.tech.includes('lanterns'))return '去木工坊制作「雾灯」（2 木料 + 1 石料）';
      const short={naituan:'奶团仰头看着果树的矮枝',xiaowu:'小雾在比划一盏灯',taotao:'桃桃拨着菜圃边的土',doudou:'豆豆在木工坊门口张望',dengxin:'灯芯腿上放着一圈草',baizhi:'白芷在巨碑脚下轻轻叹气'}[def.id];
      // Round 18/24: say which key to press.
      const key=def.face==='happy'?'按 1 笑一笑':def.face==='angry'?'按 3 生气':def.face==='sad'?'按 5 难过':'按 E 说说话';
      return short+' · '+key;
    }
    if(entry.beat===1&&def.need)return def.need.text;
    return null;
  }
  // Round 17: a name tag over every resident (探索 and 生存), so the player knows who is who.
  const nameMats=new Map();
  function nameMat(rawName){
    const name=globalThis.UCUG_TR?globalThis.UCUG_TR(rawName):rawName;
    if(!nameMats.has(name)){
      // Round 18: drawn at 3× (with mipmaps + anisotropy) so the tag stays crisp up close and smooth far away (the user found them blurry).
      const S=3,c=document.createElement('canvas'),g0=c.getContext('2d'),font='700 '+(34*S)+'px "PingFang SC","Noto Sans CJK SC","Microsoft YaHei",sans-serif';
      g0.font=font;const w=Math.ceil(g0.measureText(name).width)+36*S;c.width=w;c.height=56*S;const g=c.getContext('2d');
      g.fillStyle='rgba(30,62,53,.9)';g.beginPath();if(g.roundRect)g.roundRect(2*S,4*S,w-4*S,48*S,24*S);else g.rect(2*S,4*S,w-4*S,48*S);g.fill();
      g.font=font;g.textBaseline='middle';g.textAlign='center';g.fillStyle='#fffdf0';g.fillText(name,w/2,29*S);
      const t=new T.CanvasTexture(c);if('colorSpace' in t)t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;
      const m=new T.SpriteMaterial({map:t,transparent:true,depthWrite:false,fog:false});m.userData={aspect:w/(56*S),label:{kind:'name',text:name}};nameMats.set(name,m);
    }
    return nameMats.get(name);
  }
  const NAME_NEAR=15;
  const insideHome=(p,state)=>state.entities.some(e=>e.kind==='home'&&Math.hypot(e.x-p.x,e.z-p.z)<(e.radius||2)*.8);
  function nameTag(v,p,state){
    const sight=state.weather?.kind==='fog'?(state.tech.includes('lanterns')?6.5:4):NAME_NEAR;
    const want=!state.practice&&!state.ended&&!state.cutscene&&!!p.name&&!v.inside&&Math.hypot(p.x-state.ball.x,p.z-state.ball.z)<Math.min(NAME_NEAR,sight+1);
    if(!want){if(v.nameTag)v.nameTag.visible=false;return;}
    const wantMat=nameMat(p.name);
    if(!v.nameTag){v.nameTag=new T.Sprite(wantMat);v.nameTag.center.set(.5,0);v.nameTag.renderOrder=3;v.root.add(v.nameTag);}
    if(v.nameTag.material!==wantMat){v.nameTag.material=wantMat;v.nameTag.scale.set(.24*wantMat.userData.aspect,.24,1);}
    else if(v.nameTag.scale.x===1){v.nameTag.scale.set(.24*wantMat.userData.aspect,.24,1);}
    v.nameTag.position.set(0,RESIDENT_RADIUS*2.55,0);v.nameTag.visible=!v.inside;
  }
  function statusBubble(v,p,state){
    // Round 17: a ball inside the 团团屋 is hidden by the roof — no bubble poking out of the roof in mid-air.
    v.inside=!state.practice&&insideHome(p,state);
    // The tutorial rain step keeps its one小球's mood bubble on, so the drop can be watched up close.
    const far=!state.practice&&Math.hypot(p.x-state.ball.x,p.z-state.ball.z)>BUBBLE_NEAR;
    let id=state.ended||cloudCover>=1||far?null:statusOf(p);
    const past=pastBubbleFor(p,state);
    if(past&&!state.ended&&cloudCover<1&&!far)id=textBubble(past,'story');
    // Round 18: status says what it means and what to do.
    const now=state.lifeElapsed,show=!state.ended&&cloudCover<1;
    const following=(p.escortUntil||0)>now&&p.sick&&!p.warmSpot||(p.followUntil||0)>now;
    if(show&&!far&&!state.practice&&!p.sick&&!p.warmSpot&&!v.inside&&(p.chill||0)>.7&&state.run)id=textBubble('冷 · 带我进团团屋或巨碑光圈','warn');
    if(p.frozen&&show&&Math.hypot(p.x-state.ball.x,p.z-state.ball.z)<BUBBLE_NEAR*1.8)id=textBubble(p.warmSpot?'❗ 冻僵昏睡 · 正在暖过来':'❗ 冻僵昏睡 · 快带我去暖和的地方','warn');
    else if(p.sick&&show&&!far)id=textBubble(p.warmSpot?'生病了 · 在暖和处养病':'生病了 · 护送我去暖和的地方','warn');
    // A lost ball shows a big ？ even from further away (it is lost in the fog, the bubble is how you find it).
    if((p.lostUntil||0)>now&&show&&Math.hypot(p.x-state.ball.x,p.z-state.ball.z)<BUBBLE_NEAR*1.6)id=textBubble('？ 迷路了','warn');
    // Round 20 (J): say how long it follows — until it is home (lost) or warm (sick).
    if(following&&show)id=textBubble(p.sick?'跟着你 · 到暖和的地方为止':'跟着你 · 回到家为止','follow');
    if(v.inside&&!(state.practice))id=null;
    // Round 19 (cutscene): no world bubbles while a story scene plays.
    if(state.cutscene)id=null;
    // Round 19 (头顶气泡太快): a bubble stays up at least BUBBLE_HOLD s once shown (long enough to read), and a new
    // calm text does not replace it sooner either; warnings (冷 / 生病 / 迷路 / 跟着你) still switch at once.
    const tNow=performance.now()/1000,urgentText=typeof id==='string'&&/^text-(warn|follow)/.test(id);
    if(id&&id!==v.bubbleId&&v.bubbleId&&bubbleMats[v.bubbleId]&&!urgentText&&tNow-v.bubbleAt<BUBBLE_HOLD&&!state.cutscene&&!far)id=v.bubbleId;
    else if(!id&&v.bubbleId&&bubbleMats[v.bubbleId]&&tNow-v.bubbleAt<BUBBLE_HOLD&&!state.cutscene&&!state.ended&&!far&&!v.inside)id=v.bubbleId;
    if(id&&id!==v.bubbleId){v.bubbleId=id;v.bubbleAt=tNow;}
    if(!id)v.bubbleId=null;
    v.bubbleWanted=!!id;
    v.practiceBubble=!!id&&!!state.practice&&(p.practiceRole==='indoor'||p.practiceRole==='walkout');
    if(!id){if(v.bubble)v.bubble.visible=false;return;}
    if(!v.bubble){v.bubble=new T.Sprite(bubbleMats[id]);v.bubble.center.set(.5,0);v.bubble.renderOrder=4;v.root.add(v.bubble);}
    if(v.bubble.material!==bubbleMats[id]&&v.bubble.userData.baseMat!==bubbleMats[id]){v.bubble.material=bubbleMats[id];v.bubble.userData.overMat=null;}
    // The tutorial rain step draws its mood bubble over the house (the roof emblem sits right above the doorway).
    const over=!!state.practice&&(p.practiceRole==='indoor'||p.practiceRole==='walkout');
    if(over){if(!v.bubble.userData.overMat){v.bubble.userData.overMat=bubbleMats[id].clone();v.bubble.userData.overMat.depthTest=false;}
      v.bubble.userData.baseMat=bubbleMats[id];if(v.bubble.material!==v.bubble.userData.overMat)v.bubble.material=v.bubble.userData.overMat;}
    else if(v.bubble.userData.baseMat&&v.bubble.material!==bubbleMats[id])v.bubble.material=bubbleMats[id];
    v.bubble.renderOrder=over?999:4;
    const height=.34;v.bubble.scale.set(height*bubbleMats[id].userData.aspect,height,1);
    v.bubble.position.set(0,RESIDENT_RADIUS*3.5+(v.nameTag?.visible?.12:0)+(v.flower?.visible?.18:0),0);v.bubble.visible=true;
  }
  // A building smashed by a blind drop in the fog: the house falls to a pile of timbers, a tree topples.
  function ruinLook(v,e,clock){
    const smashed=e.damaged?.kind==='smashed';
    if(!smashed&&!v.ruined)return;
    v.ruined=smashed;
    if(v.shell&&v.debris){if(smashed){v.shell.visible=false;v.debris.visible=true;}}
    else if(v.visual){v.visual.rotation.z=smashed?1.25:0;v.visual.position.y=smashed?.25:0;}
    if(smashed&&!v.ruinSign){v.ruinSign=new T.Sprite(bubbleMats.ruin);v.ruinSign.center.set(.5,0);v.ruinSign.scale.set(.38*bubbleMats.ruin.userData.aspect,.38,1);v.ruinSign.position.y=2.4;v.root.add(v.ruinSign);}
    if(v.ruinSign){v.ruinSign.visible=smashed;if(smashed)v.ruinSign.position.y=2.4+.08*Math.sin(clock*2);}
  }
  // 探索模式: a hidden keepsake glints when the world ball comes near it.
  let relicAt=0;
  function relicGlints(state,clock){
    const run=state.run;if(!run||run.mode!=='explore'||state.ended||clock-relicAt<1.1)return;
    const b=state.ball;
    for(const r of run.relics||[]){
      if(run.found.includes(r.id))continue;
      if(Math.hypot(r.x-b.x,r.z-b.z)<4.5){relicAt=clock;sparks(fixed(r.x,.35,r.z),5,0xfff2b8);break;}
    }
  }
  // A flower given to (or picked by) a resident is worn on its head, like the world ball's.
  // Round 16 (B): warmth you can see. Inside 团团屋 or in the lit monolith's ring a ball gets rosy cheeks;
  // a cold ball outside goes pale and shivers. No log needed to notice the difference.
  const blushTex=(()=>{
    const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');
    const grd=g.createRadialGradient(32,32,2,32,32,30);grd.addColorStop(0,'rgba(240,110,100,.85)');grd.addColorStop(1,'rgba(240,110,100,0)');
    g.fillStyle=grd;g.fillRect(0,0,64,64);const t=new T.CanvasTexture(c);if('colorSpace' in t)t.colorSpace=T.SRGBColorSpace;return t;
  })();
  const shiverLines=new T.Group();
  function warmColdLook(v,p,state,clock){
    const home=state.entities.find(e=>e.kind==='home'&&Math.abs(p.x-e.x)<KINDS.home.width/2&&Math.abs(p.z-e.z)<KINDS.home.depth/2-.55);
    const lit=!!state.energy?.running&&state.entities.some(e=>e.kind==='monolith'&&Math.hypot(e.x-p.x,e.z-p.z)<e.radius+BEACON_RADIUS*.45);
    const warm=!!home||lit,chill=p.chill||0;
    const cold=!warm&&chill>.3;
    if(!v.blush){
      v.blush=new T.Group();
      for(const sx of [-1,1]){const m=new T.Sprite(new T.SpriteMaterial({map:blushTex,transparent:true,depthWrite:false}));
        m.position.set(sx*RESIDENT_RADIUS*.5,RESIDENT_RADIUS*.02,RESIDENT_RADIUS*.86);m.scale.setScalar(RESIDENT_RADIUS*.62);v.blush.add(m);}
      v.face.add(v.blush);
      v.skinBase=v.skin.material.color.clone();
    }
    const want=warm?1:0;
    v.blushLevel=(v.blushLevel??0)+ (want-(v.blushLevel??0))*.08;
    v.blush.visible=v.blushLevel>.03;
    for(const m of v.blush.children)m.material.opacity=v.blushLevel;
    // Round 24: enforce full opacity + depthWrite on every solid mesh of the resident body.
    if(!stage.group&&!familyStage?.active){v.root.visible=true;v.stageHidden=false;}if(!Number.isFinite(v.height)||v.height<0.5)v.height=1;if(v.skin){v.skin.visible=true;v.skin.frustumCulled=false;if(v.skin.material){v.skin.material.side=T.FrontSide;}}if(v.rim){v.rim.visible=true;v.rim.frustumCulled=false;}if(v.body){v.body.visible=true;v.body.frustumCulled=false;v.body.traverse(o=>{if(o.isMesh&&o.name!=='表情'&&o.material){o.frustumCulled=false;if(o.material.transparent||o.material.opacity!==1||!o.material.depthWrite||o.material.colorWrite===false){o.material.opacity=1;o.material.transparent=false;o.material.depthWrite=true;o.material.depthTest=true;o.material.colorWrite=true;o.material.needsUpdate=true;}}});}
    if(state.cutscene){v.paleLevel=0;v.body.position.x=0;v.skin.material.color.copy(v.skinBase);return;}
    // Cold: pale, bluish skin and a quick small shiver.
    const pale=cold?Math.min(1,(chill-.3)/.4):0;
    v.paleLevel=(v.paleLevel??0)+(pale-(v.paleLevel??0))*.06;
    // Round 20 (N): a light ball turns less pale (it would go white on white snow).
    const light=v.skinLight??=(v.skinBase.r+v.skinBase.g+v.skinBase.b)/3>.82;
    v.skin.material.color.copy(v.skinBase).lerp(COLD_PALE,v.paleLevel*(light?.25:.55)).lerp(WARM_ROSY,v.blushLevel*.28);
    if(v.paleLevel>.05)v.body.position.x=Math.sin(clock*38+v.phase)*RESIDENT_RADIUS*.06*v.paleLevel;
    else if(v.body.position.x!==0&&Math.abs(v.body.position.x)<RESIDENT_RADIUS*.1)v.body.position.x=0;
  }
  const COLD_PALE=new T.Color(0xc9d8ea),WARM_ROSY=new T.Color(0xffb39a);
  // Round 22: lost balls stay fully opaque (no sudden-transparency bug); ？ bubble and name tag mark them.
  // Round 18: a ball that follows you (护送 / 带它回家) is tied to the world ball by a line of glowing dots,
  // and turns to face you.
  const followDots=[];const followDotGeo=new T.SphereGeometry(.07,8,6),followDotMat=new T.MeshBasicMaterial({color:0x8ee6a8,transparent:true,opacity:.85,depthWrite:false});
  function followLines(state,clock){
    const b=state.ball,now=state.lifeElapsed;let n=0;
    for(const p of state.residents){
      const on=(p.escortUntil||0)>now&&p.sick&&!p.warmSpot||(p.followUntil||0)>now;
      if(!on)continue;
      const d=Math.hypot(b.x-p.x,b.z-p.z),count=Math.min(14,Math.max(2,Math.round(d/.6)));
      for(let i=1;i<count;i++){
        let dot=followDots[n];if(!dot){dot=new T.Mesh(followDotGeo,followDotMat);dot.renderOrder=5;scene.add(dot);followDots[n]=dot;}
        const k=i/count,phase=(k*6-clock*2.4)%1;
        dot.position.set(p.x+(b.x-p.x)*k,.18+.05*Math.sin(clock*4+i),p.z+(b.z-p.z)*k);
        dot.scale.setScalar(.7+.5*Math.max(0,Math.sin(phase*Math.PI)));dot.visible=true;n++;
      }
      const v=actors.get?.(p.id);if(v?.root&&d>.3)v.root.rotation.y=Math.atan2(b.x-p.x,b.z-p.z);
    }
    for(let i=n;i<followDots.length;i++)followDots[i].visible=false;
  }
  // Round 16 (D): 信物 on the ground (visible once the earlier beats are done) and the lasting world effects.
  const keepsakes=new Map();
  function clayM(color){return new T.MeshLambertMaterial({color});}
  function makeKeepsake(id){
    const g=new T.Group();
    if(id==='naituan'){const bell=new T.Mesh(new T.ConeGeometry(.16,.26,14),clayM(0xd9a93c));bell.position.y=.14;g.add(bell);
      const top=new T.Mesh(new T.SphereGeometry(.05,8,6),clayM(0xb98a2a));top.position.y=.3;g.add(top);}
    else if(id==='xiaowu'||id==='doudou'){const base=new T.Mesh(new T.CylinderGeometry(.13,.16,.08,12),clayM(0x6b5a48));base.position.y=.04;g.add(base);
      const glass=new T.Mesh(new T.CylinderGeometry(.1,.1,.22,12),new T.MeshLambertMaterial({color:0xffe2a0,emissive:0xffb347,emissiveIntensity:id==='xiaowu'?.9:.6,transparent:true,opacity:.9}));glass.position.y=.2;g.add(glass);
      const cap=new T.Mesh(new T.ConeGeometry(.15,.1,12),clayM(0x6b5a48));cap.position.y=.36;g.add(cap);}
    else if(id==='taotao'){const seed=new T.Mesh(new T.SphereGeometry(.12,12,8),clayM(0x8a6a3c));seed.scale.set(1,.7,1.4);seed.position.y=.08;g.add(seed);
      const sprout=new T.Mesh(new T.ConeGeometry(.04,.16,6),clayM(0x7fb069));sprout.position.y=.22;g.add(sprout);}
    else if(id==='dengxin'){const brim=new T.Mesh(new T.CylinderGeometry(.42,.42,.03,24),clayM(0xe2c27a));brim.position.y=.03;g.add(brim);
      const crown=new T.Mesh(new T.CylinderGeometry(.2,.24,.16,18),clayM(0xd8b566));crown.position.y=.1;g.add(crown);
      const flower=makePopItem('flower');popRoot.remove(flower);flower.position.set(.2,.2,0);flower.scale.setScalar(1.1);g.add(flower);}
    else if(id==='baizhi'){for(const [y,r] of [[.1,.2],[.28,.15],[.42,.1]]){const st=new T.Mesh(new T.SphereGeometry(r,12,8),clayM(0xa9a59a));st.position.y=y;g.add(st);}
      const scarf=new T.Mesh(new T.TorusGeometry(.12,.035,6,16),clayM(0xc8553d));scarf.rotation.x=Math.PI/2;scarf.position.y=.35;g.add(scarf);}
    const glint=new T.Sprite(new T.SpriteMaterial({map:blushTex,color:0xfff1b0,transparent:true,opacity:.7,depthWrite:false}));
    glint.scale.setScalar(.9);glint.position.y=.3;glint.name='glint';g.add(glint);
    return g;
  }
  function pastVisuals(state,clock){
    const run=state.run,list=run&&['explore','journey'].includes(run.mode)?(run.pasts||[]):[];
    const want=new Set();
    for(const p of list){
      const def=PASTS.find(d=>d.id===p.id);
      // the 信物 lying on the ground, waiting to be picked up
      if(p.item?.shown&&!p.done){want.add('item-'+p.id);
        let v=keepsakes.get('item-'+p.id);
        if(!v){v=makeKeepsake(p.id);scene.add(v);keepsakes.set('item-'+p.id,v);}
        v.position.set(p.item.x,.02+Math.sin(clock*2)*.03,p.item.z);
        const gl=v.getObjectByName('glint');if(gl)gl.material.opacity=.45+.35*Math.sin(clock*4);
      }
      // world effect after it is found
      if(p.done){
        const key='effect-'+p.id;want.add(key);
        let v=keepsakes.get(key);
        if(!v){
          v=makeKeepsake(p.id);const gl=v.getObjectByName('glint');if(gl)v.remove(gl);
          // Round 19: on the 信物's own spot, which was chosen on clear ground (no more props inside buildings).
          const spot=p.item&&Number.isFinite(p.item.x)?p.item:(state.entities.find(e=>e.kind===def.near)||{x:0,z:0});
          if(p.id==='dengxin')v=null;else v.position.set(spot.x,0,spot.z);
          if(v){scene.add(v);keepsakes.set(key,v);}
        }
      }
    }
    // 灯芯's 草帽: worn by the world ball.
    const hat=list.some(p=>p.id==='dengxin'&&p.done);
    if(hat&&!ballHat){ballHat=makeKeepsake('dengxin');const gl=ballHat.getObjectByName('glint');if(gl)ballHat.remove(gl);
      ballHat.scale.setScalar(.8);ballHat.position.set(0,RESIDENT_RADIUS*1.55,0);ball.body.add(ballHat);}
    if(ballHat)ballHat.visible=hat;
    for(const [k,v] of keepsakes)if(!want.has(k)){scene.remove(v);keepsakes.delete(k);}
  }
  let ballHat=null;
  function residentFlower(v,p){
    const on=!!p.flower&&cloudCover<1;
    if(!on){if(v.flower)v.flower.visible=false;return;}
    if(!v.flower){v.flower=makePopItem('flower');popRoot.remove(v.flower);v.body.add(v.flower);v.flower.position.set(.12,.6,.05);v.flower.scale.setScalar(1.6);}
    v.flower.visible=true;
    if(v.flower.userData.hue!==p.flower.hue){v.flower.userData.hue=p.flower.hue;tintFlower(v.flower,p.flower.hue);}
  }
  // Resting in bed: the ball tips onto its side, breathes slowly, and little z's drift up.
  const zTex=(()=>{
    const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');
    g.font='italic 600 46px Georgia, "Times New Roman", serif';g.textAlign='center';g.textBaseline='middle';
    g.fillStyle='rgba(96,108,132,.92)';g.fillText('z',32,32);
    const t=new T.CanvasTexture(c);if('colorSpace' in t)t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;return t;
  })();
  const zzz=[0,1,2].map(()=>{const s=new T.Sprite(new T.SpriteMaterial({map:zTex,transparent:true,depthWrite:false,fog:false}));s.visible=false;scene.add(s);return s;});
  let restBlend=0;
  let restTilt=-1,restHeading=0;
  function restPose(b,clock,dt,state){
    restBlend+=((b.resting?1:0)-restBlend)*Math.min(1,dt*3);
    if(restBlend<.01){for(const s of zzz)s.visible=false;return;}
    if(b.resting){
      // The pillow is at the outer-wall end of each bed. Tipping the body by -1.3 rad around its local z puts the
      // top of the head toward local +x; pick the tilt and heading that put the head on the pillow AND the face
      // toward the side the bed camera looks in from (so the player sees the face, not the back of the head).
      const home=state.entities.find(e=>e.kind==='home'&&Math.abs(b.x-e.x)<2.6&&Math.abs(b.z-e.z)<3.4);
      if(home){
        const side=Math.sign(b.x-home.x)||1,back=b.z>home.z?-1:1;
        if(side===back){restTilt=-1;restHeading=side>0?0:Math.PI;}
        else{restTilt=1;restHeading=side>0?Math.PI:0;}
      }
    }
    const k=restBlend*restBlend*(3-2*restBlend);
    orb.rotation.y+=angleDelta(orb.rotation.y,restHeading)*k;
    ball.body.rotation.z=ball.body.rotation.z*(1-k)+1.3*restTilt*k;
    ball.body.rotation.x*=1-k;
    ball.body.position.y=ball.body.position.y*(1-k)+(BODY_RADIUS.ball*.78+.16)*k;
    ball.body.scale.y*=1+.025*Math.sin(clock*1.5)*k;
    zzz.forEach((s,i)=>{
      const t=(clock*.42+i/3)%1;s.visible=k>.6;
      s.position.set(orb.position.x+.2+.35*t,orb.position.y+BODY_RADIUS.ball*1.5+.9*t,orb.position.z+.1*Math.sin(t*6));
      s.scale.setScalar(.16+.2*t);s.material.opacity=(1-t)*Math.min(1,t*5)*k;
    });
  }
  // The workshop's glow ends in a clear light-bulb card when a study session earns knowledge.
  let lastKnowledge=null;const prevStudy=new Set();
  function knowledgePops(state){
    const k=state.resources.knowledge;
    if(lastKnowledge!==null&&k>lastKnowledge&&!state.ended){
      const site=state.entities.find(s=>s.kind==='workshop'&&prevStudy.has(s.id));
      if(site){
        const at=fixed(site.x,1.7,site.z),g=popItem('knowledge');g.userData.base=1.5;
        fly(g,at,[{to:at,dur:.35,grow:true},{to:fixed(site.x,2.7,site.z),dur:1.1,arc:0},{to:fixed(site.x,2.9,site.z),dur:.35,shrink:true}]);
        sparks(at,5,0xffe7a0);
      }
    }
    lastKnowledge=k;prevStudy.clear();
    for(const r of state.residents)if(r.job?.activity==='study'&&r.job.siteId)prevStudy.add(r.job.siteId);
  }

  // Hearts that float up after the same ball is petted several times in a row.
  // Shared canvas sprite, a small pool, no new materials at play time; warmed below.
  const HEART_TINT=[0xffffff,0xf6ebe8,0xeedcd8];
  const heartTex=(()=>{
    const c=document.createElement('canvas');c.width=c.height=64;
    const g=c.getContext('2d');
    g.translate(32,34);g.scale(1.05,1.05);
    const draw=()=>{
      g.beginPath();g.moveTo(0,18);
      g.bezierCurveTo(4,10, 22,6, 22,-4);
      g.bezierCurveTo(22,-14, 12,-20, 0,-8);
      g.bezierCurveTo(-12,-20, -22,-14, -22,-4);
      g.bezierCurveTo(-22,6, -4,10, 0,18);g.closePath();
    };
    draw();g.fillStyle='#d4a2a3';g.fill();
    g.save();g.clip();
    g.fillStyle='rgba(246,226,222,.7)';g.beginPath();g.ellipse(-8,-6,6,4.5, -.5,0,Math.PI*2);g.fill();
    g.restore();
    g.strokeStyle='rgba(166,118,120,.55)';g.lineWidth=1.4;draw();g.stroke();
    const t=new T.CanvasTexture(c);if('colorSpace' in t)t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;return t;
  })();
  const heartBase=new T.SpriteMaterial({map:heartTex,transparent:true,depthWrite:false,fog:false,opacity:1});
  const heartPool=[],heartFlights=[],heartSeen=new Map();
  const headPos=new T.Vector3();
  function takeHeart(){
    let s=heartPool.find(x=>!x.visible);
    if(!s){s=new T.Sprite(heartBase.clone());s.center.set(.5,.2);scene.add(s);heartPool.push(s);}
    return s;
  }
  function launchHearts(id,hearts,body,radius,clock){
    if(!hearts||hearts.id===heartSeen.get(id))return;
    heartSeen.set(id,hearts.id);
    body.getWorldPosition(headPos);headPos.y+=radius*1.05;
    const n=Math.min(4,hearts.count-1),grow=1+.04*Math.max(0,hearts.count-3);
    for(let i=0;i<n;i++){
      const spr=takeHeart();spr.visible=true;
      const t=hearts.count>=5?HEART_TINT[2]:i%2?HEART_TINT[1]:HEART_TINT[0];
      spr.material.color.setHex(t);
      const ang=(i+.5)/n*TAU+(hearts.id%5)*.4,spread=.16+.05*n;
      heartFlights.push({
        spr,t0:clock+.05*i,dur:1.15+.12*(i%3),
        x:headPos.x+Math.cos(ang)*spread,y:headPos.y,z:headPos.z+Math.sin(ang)*spread,
        rise:.55+.15*(i%3)+.05*n,driftX:Math.cos(ang)*.14,driftZ:Math.sin(ang)*.14,
        spin:(i%2?1:-1)*(.5+.15*i),scale:(.28+.04*(i%3))*grow
      });
    }
  }
  function updateHearts(clock){
    for(let i=heartFlights.length-1;i>=0;i--){
      const f=heartFlights[i],t=(clock-f.t0)/(f.dur*1.25);
      if(t>=1||t<-.05){f.spr.visible=false;heartFlights.splice(i,1);continue;}
      if(t<0){f.spr.visible=false;continue;}
      const lift=1-Math.pow(1-Math.min(1,t),1.35);
      const fade=t<.12?t/.12:t>.55?1-(t-.55)/.45:1;
      f.spr.visible=true;
      f.spr.position.set(f.x+f.driftX*lift,f.y+f.rise*lift,f.z+f.driftZ*lift);
      const pop=t<.18? .5+.5*Math.sin(t/.18*Math.PI/2) : 1-.12*(t-.18);
      f.spr.scale.setScalar(Math.max(.04,f.scale*pop));
      f.spr.material.rotation=f.spin*t*.35;
      f.spr.material.opacity=.78*Math.max(0,fade);
    }
  }

  // ── Shader warm-up ──
  // three.js builds a shader program the first time a new kind of material is drawn. On a real GPU that
  // can freeze the page for a tenth of a second or more, which players feel as a stutter the first time
  // a footprint appears, a face is pulled or a building answers. Build one of everything that can
  // appear later and compile it during loading, for every renderer that draws this scene.
  let kit=null;
  function warmKit(){
    if(kit)return kit;
    kit=new T.Group();kit.name='着色器预热';
    const adopt=v=>{scene.remove(v.root);kit.add(v.root);return v;};
    for(const t of [{kind:'print'},{kind:'flower',hue:1},{kind:'drop',res:'wood'},{kind:'drop',res:'food'},{kind:'drop',res:'stone'}])
      adopt(spawnTrace({id:'warm',x:0,z:0,heading:0,at:0,...t}));
    for(const kind of Object.keys(KINDS)){
      const v=adopt(spawnEntity({id:'warm-'+kind,kind,x:0,z:0,radius:KINDS[kind].radius||1}));
      if(kind==='home')buildingEffects(v,{kind,radius:1,fx:{id:-1,kind:'pulse'},pot:{state:'cooking',fuel:0,quality:'ok'}},0);
    }
    const face=creature(kit,false,TINTS[0]);fadeWithResidents(face.body);attachFace(face);
    face.expression.cap.material.map=faceTexture('happy');face.expression.cap.visible=true;
    const orbFace=new T.Group();kit.add(orbFace);const capped=attachFace({face:orbFace});
    capped.expression.cap.material.map=faceTexture('love');
    for(const kind of ['wood','stone','food','flower','spark','knowledge'])kit.add(makePopItem(kind));
    for(const m of [ashMat,smokeMat,floodMat,rippleMat]){const w=new T.Mesh(geo.circle,m);w.position.y=.5;kit.add(w);}
    const zw=new T.Sprite(zzz[0].material);zw.position.set(0,1,0);kit.add(zw);
    Object.values(bubbleMats).forEach((m,i)=>{const s=new T.Sprite(m);s.position.set(i*.3,1.4,0);kit.add(s);});
    for(let i=0;i<3;i++){const h=new T.Sprite(heartBase.clone());h.position.set(i*.2,1,0);h.scale.setScalar(.4);h.material.opacity=1;kit.add(h);}
    kit.traverse(o=>{o.visible=true;});
    return kit;
  }
  function prewarm(engine,camera){
    const group=warmKit();scene.add(group);
    // Compiling is not enough: the driver may finish the work only when a program is first used.
    // So draw everything once, hidden or not and in view or not, while the loading screen still covers it.
    const changed=[];
    scene.traverse(o=>{changed.push([o,o.visible,o.frustumCulled]);o.visible=true;o.frustumCulled=false;});
    try{engine.compile(scene,camera);engine.render(scene,camera);}catch{}
    finally{for(const [o,visible,culled] of changed){o.visible=visible;o.frustumCulled=culled;}scene.remove(group);}
    try{for(const kind of ['happy','wink','angry','surprised','sad','love'])engine.initTexture(faceTexture(kind));engine.initTexture(heartTex);engine.initTexture(bulbTex);engine.initTexture(zTex);for(const m of Object.values(bubbleMats))engine.initTexture(m.map);}catch{}
  }
  // Round 15: hide status bubbles that are off screen or hidden behind something, seen from this camera.
  const bubbleRay=new T.Raycaster(),bubbleTarget=new T.Vector3(),bubbleNdc=new T.Vector3(),bubbleDir=new T.Vector3(),bubbleHits=[],bubbleOccluders=[];
  bubbleRay.layers.enableAll();
  function cullBubbles(camera){
    if(!camera)return;
    bubbleOccluders.length=0;
    for(const v of props.values())if(v.root.visible)bubbleOccluders.push(v.root);
    for(const o of [scene.userData.hills,scene.userData.ground])if(o)bubbleOccluders.push(o);
    camera.updateMatrixWorld();
    for(const v of actors.values()){
      // Round 19: name tags are page text now (no depth test), so they share the bubble's 'hidden behind a wall' check.
      if(v.nameTag?.visible&&v.bubbleClear===false&&v.bubbleWanted)v.nameTag.visible=false;
      if(v.nameTag?.visible&&!v.bubbleWanted){
        const nowMs=performance.now();
        if(v.nameSeenAt===undefined||nowMs-v.nameSeenAt>=350){
          v.nameSeenAt=nowMs+Math.random()*60;
          v.nameTag.getWorldPosition(bubbleTarget);bubbleDir.copy(bubbleTarget).sub(camera.position);const d=bubbleDir.length();
          bubbleRay.set(camera.position,bubbleDir.normalize());bubbleRay.camera=camera;bubbleRay.near=0;bubbleRay.far=Math.max(0,d-.3);
          bubbleHits.length=0;bubbleRay.intersectObjects(bubbleOccluders,true,bubbleHits);
          v.nameClear=!bubbleHits.some(h=>h.object.visible&&!h.object.isSprite);
        }
        if(v.nameClear===false)v.nameTag.visible=false;
      }
      if(!v.bubble)continue;
      if(!v.bubbleWanted){v.bubble.visible=false;continue;}
      v.bubble.getWorldPosition(bubbleTarget);
      bubbleTarget.y+=v.bubble.scale.y*.45; // aim at the middle of the bubble, not its tail
      bubbleNdc.copy(bubbleTarget).project(camera);
      const onScreen=bubbleNdc.z<1&&bubbleNdc.z>-1&&Math.abs(bubbleNdc.x)<1.02&&Math.abs(bubbleNdc.y)<1.02;
      if(!onScreen){v.bubble.visible=false;continue;}
      if(v.practiceBubble){v.bubble.visible=true;continue;}
      // Round 17 (卡顿): the occlusion ray against the building meshes was the biggest script cost per frame.
      // Each bubble is re-checked at most every 0.3 s (staggered), and the answer is kept in between.
      const nowMs=performance.now();
      if(v.bubbleSeenAt!==undefined&&nowMs-v.bubbleSeenAt<300){v.bubble.visible=v.bubbleClear;continue;}
      v.bubbleSeenAt=nowMs+Math.random()*60;
      bubbleDir.copy(bubbleTarget).sub(camera.position);const dist=bubbleDir.length();
      bubbleRay.set(camera.position,bubbleDir.normalize());
      bubbleRay.camera=camera; // sprites (ruin signs, tags) need it; they never block a bubble anyway
      bubbleRay.near=0;bubbleRay.far=Math.max(0,dist-.35);
      bubbleHits.length=0;bubbleRay.intersectObjects(bubbleOccluders,true,bubbleHits);
      v.bubbleClear=!bubbleHits.some(h=>h.object.visible&&!h.object.isSprite);
      v.bubble.visible=v.bubbleClear;
    }
  }
  // ── Round 19: the story memory as a short 3D scene, in the engine, with the real ball models ──
  // Played once per story, after its last step (picking up the 信物), at the story's own place (state.cutscene.at,
  // on open ground in front of its building). The story ball itself acts (its real model and face), one or two
  // "memory" balls walk in, the props of that memory appear (bell, lantern, seed, lamp, straw hat, stone figure),
  // and the world ball stands a little to the side and watches. Positions only change how things are drawn; the
  // simulation is untouched, so everything is back to normal the frame the scene ends.
  // Round 20 (4): the memory is the PAST, not today. While it plays, everything of today is taken away — every
  // building and tree, the other balls, the 信物, the world ball (except where the memory says it was there) — and
  // a small old set is built for the story instead (an old hut, the old tree, the ridge, the old garden bed, the
  // old shed, the 巨碑 as it stood), with the memory's own weather (falling snow, snow on the ground, ground mist).
  // console.js sets c.beat (one beat per line of the memory text); each beat has its own slow choreography, so the
  // picture says what the line says. The screen colours (old photo, night, snow) are CSS on the canvas.
  const stage={serial:null,group:null,friends:[],props:{},t0:0,id:null,hero:null,beat:-1,bt0:0,hidden:[]};
  const stageV=new T.Vector3();
  let mistTex=null;
  function softTex(){
    if(mistTex)return mistTex;
    const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');
    const r=g.createRadialGradient(64,64,4,64,64,64);r.addColorStop(0,'rgba(255,255,255,.95)');r.addColorStop(.5,'rgba(255,255,255,.45)');r.addColorStop(1,'rgba(255,255,255,0)');
    g.fillStyle=r;g.fillRect(0,0,128,128);mistTex=new T.CanvasTexture(c);return mistTex;
  }
  function clearStage(){
    if(stage.group)scene.remove(stage.group);
    if(stage.free)scene.remove(stage.free);stage.free=null;
    stage.group=null;stage.serial=null;stage.id=null;stage.friends=[];stage.props={};stage.hero=null;stage.beat=-1;
    for(const o of stage.hidden)o.visible=true;stage.hidden=[];
    for(const v of actors.values())if(v.stageHidden){v.root.visible=true;v.stageHidden=false;}
    for(const k of keepsakes.values())k.visible=true;
    orb.visible=true;
  }
  function stageMat(color,glow=0){return new T.MeshLambertMaterial({color,emissive:glow?color:0x000000,emissiveIntensity:glow});}
  // old set pieces, simple and a little worn
  function oldHut(open){
    const g=new T.Group();
    const walls=new T.Mesh(new T.BoxGeometry(1.7,1,1.4),stageMat(0xb79f7f));walls.position.y=.5;g.add(walls);
    const roof=new T.Mesh(new T.ConeGeometry(1.35,.8,4),stageMat(0x8b6a48));roof.position.y=1.4;roof.rotation.y=Math.PI/4;g.add(roof);
    const door=new T.Mesh(new T.BoxGeometry(.42,.62,.04),stageMat(open?0x3a2a1c:0x6b4f36));door.position.set(0,.31,.71);g.add(door);
    return g;
  }
  function oldTree(){
    const g=new T.Group();
    const trunk=new T.Mesh(new T.CylinderGeometry(.13,.2,1.7,8),stageMat(0x6e5236));trunk.position.y=.85;g.add(trunk);
    for(const [x,y,z,r] of [[0,2,0,.85],[.45,1.75,.15,.6],[-.4,1.8,-.1,.62]]){const f=new T.Mesh(new T.IcosahedronGeometry(r,0),stageMat(0x6f8f55));f.position.set(x,y,z);g.add(f);}
    return g;
  }
  function snowfall(n=220){
    const pos=new Float32Array(n*3);for(let i=0;i<n;i++){pos[i*3]=(Math.random()-.5)*9;pos[i*3+1]=Math.random()*4;pos[i*3+2]=(Math.random()-.5)*7;}
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(pos,3));
    const pts=new T.Points(geo,new T.PointsMaterial({color:0xffffff,size:.07,transparent:true,opacity:.95,depthWrite:false}));pts.userData.n=n;return pts;
  }
  // Round 29: clean, silky smooth radial fog texture (zero blotchy noise) for Pip's memory stage.
  let smoothMistTex=null;
  function cleanMistTex(){
    if(smoothMistTex)return smoothMistTex;
    const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');
    const gr=g.createRadialGradient(64,64,4,64,64,62);
    gr.addColorStop(0,'rgba(242,246,245,0.62)');
    gr.addColorStop(.5,'rgba(236,242,240,0.28)');
    gr.addColorStop(1,'rgba(236,242,240,0)');
    g.fillStyle=gr;g.fillRect(0,0,128,128);
    smoothMistTex=new T.CanvasTexture(c);
    if('colorSpace' in smoothMistTex)smoothMistTex.colorSpace=T.SRGBColorSpace;
    return smoothMistTex;
  }
  function groundMist(n=10){
    const g=new T.Group(),tex=cleanMistTex();
    for(let i=0;i<n;i++){
      const m=new T.Sprite(new T.SpriteMaterial({map:tex,color:0xf0f4f2,transparent:true,opacity:.55,depthWrite:false,fog:false}));
      const a=i/n*TAU;
      const sc=1.9+(i%3)*.55;
      m.scale.set(sc*1.35,sc*.72,1);
      // Keep puffs in a perimeter ring (r >= 1.85) so they frame Pip gently without covering its face
      m.userData={a,r:1.85+(i%3)*.58,y:.32+(i%3)*.22};
      g.add(m);
    }
    return g;
  }
  // Round 30: clone the EXACT real island Monolith 3D model (templates.monolith) so Sage's memory matches the game 1:1.
  function oldMonolith(){
    const g=new T.Group();
    const model=templates.monolith;
    if(model){
      const shell=new T.Mesh(model.shell,modelMaterial.clone());g.add(shell);
      if(model.conductors){
        const cMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.55,emissive:0x72c1b2,emissiveIntensity:.65});
        const channels=new T.Mesh(model.conductors,cMat);g.add(channels);g.userData.channels=channels;
      }
      g.scale.setScalar(.85);
      return g;
    }
    const body=new T.Mesh(new T.CylinderGeometry(.68,1.02,2.85,4),stageMat(0x525a60));
    body.rotation.y=Math.PI/4;body.position.y=1.42;g.add(body);
    return g;
  }
  // Round 32: clone the EXACT real island Woodshop 3D model (templates.workshop) so Pip's memory matches the game 1:1.
  function oldWorkshop(){
    const g=new T.Group();
    const model=templates.workshop;
    if(model){
      const shell=new T.Mesh(model.shell,modelMaterial.clone());g.add(shell);
      g.scale.setScalar(.72);
      return g;
    }
    const fallback=oldHut(true);fallback.scale.set(1.2,1.1,1.05);return fallback;
  }
  function buildStage(state,c,clock){
    clearStage();
    const def=PASTS.find(d=>d.id===c.id);if(!def)return;
    const at=c.at||state.ball,an=c.at?.anchor||{x:at.x,z:at.z-1};
    let dx=at.x-an.x,dz=at.z-an.z;const L=Math.hypot(dx,dz)||1;dx/=L;dz/=L;
    const g=new T.Group();g.name='回忆舞台 · '+def.who;g.position.set(at.x,floorHeight(at,state.entities),at.z);g.rotation.y=Math.atan2(dx,dz);scene.add(g);
    // local frame: +z = toward the camera, +x = to the right; the old set stands behind (−z)
    const tints=[0xf6c3cf,0xc4daf2];
    const free=new T.Group();free.name='回忆舞台 · 演员';scene.add(free);
    const friends=tints.map(t=>{const root=new T.Group();free.add(root);shadow(root,RESIDENT_RADIUS);const a=creature(root,false,t);attachFace(a);a.root=root;root.visible=false;return a;});
    const props={};
    const add=(name,obj,x,y,z)=>{obj.position.set(x,y,z);obj.name=name;g.add(obj);props[name]=obj;return obj;};
    const snowGround=()=>{const m=add('snowGround',new T.Mesh(new T.CircleGeometry(4.5,32),new T.MeshLambertMaterial({color:0xf4f7fb,transparent:true,opacity:0,depthWrite:false})),0,.025,-.6);m.rotation.x=-Math.PI/2;return m;};
    if(def.id==='naituan'){
      add('tree',oldTree(),.2,0,-1.25);
      add('branch',new T.Mesh(new T.CylinderGeometry(.045,.06,1.3,8),stageMat(0x6e5236)),.75,1.45,-1.0).rotation.z=Math.PI/2.4;
      const bell=new T.Group();{const cord=new T.Mesh(new T.CylinderGeometry(.006,.006,.36,4),stageMat(0x5a4a3a));cord.position.y=-.18;bell.add(cord);}
      const cup=new T.Mesh(new T.ConeGeometry(.12,.2,14),stageMat(0xe0b040,.25));cup.position.y=-.44;bell.add(cup);
      add('bell',bell,1.05,1.55,-1.0);
      snowGround();add('snow',snowfall(),0,0,-.5).visible=false;
    }else if(def.id==='xiaowu'){
      for(const [x,z,r] of [[-1.2,-1.5,.7],[-.3,-1.8,.9],[.8,-1.6,.75],[1.6,-1.2,.5],[-1.9,-1,.45]]){const m=new T.Mesh(new T.DodecahedronGeometry(r),stageMat(0x8f8a80));m.scale.y=.75;add('rock'+x,m,x,r*.4,z);}
      add('stone',new T.Mesh(new T.DodecahedronGeometry(.2),stageMat(0x9a958a)),.15,.12,-.45).scale.set(1.3,.6,1);
      const lamp=makeKeepsake('xiaowu');lamp.remove(lamp.getObjectByName('glint'));lamp.scale.setScalar(1.5);add('lamp',lamp,.15,.22,-.45);
      add('light',new T.PointLight(0xffb347,0,8,1.5),.15,.9,-.35);
      snowGround();add('snow',snowfall(140),0,0,-.5).visible=false;
    }else if(def.id==='taotao'){
      // Round 32: organic rounded loamy garden soil patch (no blocky box) + visible recessed planting hole + soil crumbs
      const bed=new T.Group();
      const earthMain=new T.Mesh(new T.CylinderGeometry(1.05,1.18,.12,20),stageMat(0x64472c));
      earthMain.scale.set(1.22,1,.78);earthMain.position.y=.05;bed.add(earthMain);
      for(const [ex,ez,er,ec] of [[-.52,-.12,.46,0x583e26],[.45,.08,.48,0x5a4027],[.05,-.22,.42,0x6e5033],[-.2,.24,.38,0x543a23]]){
        const lobe=new T.Mesh(new T.SphereGeometry(er,14,10,0,TAU,0,Math.PI/2),stageMat(ec));
        lobe.scale.set(1.1,.24,.92);lobe.position.set(ex,.06,ez);bed.add(lobe);
      }
      // Natural garden border pebbles so the plot reads immediately as a cozy soil patch
      for(let i=0;i<11;i++){
        const a=(i/11)*TAU+.2;
        const st=new T.Mesh(new T.DodecahedronGeometry(.09+(i%3)*.022),stageMat(i%2?0x9d9689:0x888173));
        st.scale.set(1.2,.65,1);st.position.set(Math.cos(a)*1.24,.05,Math.sin(a)*.84);st.rotation.y=a;bed.add(st);
      }
      add('bed',bed,.22,0,-.62);
      add('hut',oldHut(),-2.2,0,-2.35).rotation.y=.4;
      // Clearly visible dark planting hollow + ring of turned earth crumbs
      const hole=new T.Mesh(new T.CircleGeometry(.21,18),stageMat(0x2d1d10));
      hole.rotation.x=-Math.PI/2;add('hole',hole,.22,.125,-.42).scale.setScalar(.01);
      const soilRim=new T.Mesh(new T.TorusGeometry(.21,.05,8,18),stageMat(0x523922));
      soilRim.rotation.x=Math.PI/2;add('soilRim',soilRim,.22,.12,-.42).scale.setScalar(.01);
      add('mound',new T.Mesh(new T.SphereGeometry(.23,14,8,0,TAU,0,Math.PI/2),stageMat(0x5d4128)),.22,.115,-.42).scale.set(.01,.01,.01);
      add('seed',new T.Mesh(new T.SphereGeometry(.075,10,8),stageMat(0x9a7542)),.22,.85,-.42).visible=false;
      const sprout=new T.Group();{const stem=new T.Mesh(new T.CylinderGeometry(.024,.03,.38,6),stageMat(0x6fae5f));stem.position.y=.19;sprout.add(stem);}
      for(const sd of [-1,1]){const leaf=new T.Mesh(new T.SphereGeometry(.11,10,6),stageMat(0x8fcf74));leaf.scale.set(1,.35,.6);leaf.position.set(sd*.1,.36,0);leaf.rotation.z=-sd*.5;sprout.add(leaf);}
      add('sprout',sprout,.22,.17,-.42).scale.setScalar(.01);
      snowGround();add('snow',snowfall(),0,0,-.5);
    }else if(def.id==='doudou'){
      // Round 33: real Woodshop + petite small ground lantern resting ON THE GROUND by the doorway (no tall pole!)
      add('shed',oldWorkshop(),0,0,-2.55);
      const smallLamp=new T.Group();
      const sBase=new T.Mesh(new T.CylinderGeometry(.085,.105,.045,12),stageMat(0x5f5041));sBase.position.y=.022;smallLamp.add(sBase);
      const bGlass=new T.Mesh(new T.CylinderGeometry(.065,.065,.13,12),stageMat(0xffe2a0,.05));bGlass.position.y=.105;bGlass.name='glass';smallLamp.add(bGlass);
      const bCap=new T.Mesh(new T.ConeGeometry(.10,.06,12),stageMat(0x524538));bCap.position.y=.195;smallLamp.add(bCap);
      add('bulb',smallLamp,.84,0,-1.16);
      add('light',new T.PointLight(0xffd27a,0,9,1.4),.84,.42,-1.05);
      // Pip's newly crafted bright Fog Lantern placed on the ground in front of the Woodshop in Beat 2
      const fl=makeKeepsake('xiaowu');fl.remove(fl.getObjectByName('glint'));fl.scale.setScalar(1.05);fl.visible=false;
      add('fogLantern',fl,.55,0,-.92);
      add('mist',groundMist(12),0,0,-.4);
    }else if(def.id==='dengxin'){
      add('hut',oldHut(),.2,0,-1.9);
      const hat=makeKeepsake('dengxin');hat.remove(hat.getObjectByName('glint'));const fl=hat.children.find(o=>o.children?.length);if(fl)fl.visible=false;hat.userData.flower=fl;add('hat',hat,-.45,.08,.38);hat.scale.setScalar(.01);
      const flower=makePopItem('flower');popRoot.remove(flower);flower.visible=false;flower.scale.setScalar(1.4);add('flower',flower,0,0,0);
      // Give the visiting friend in Wick's memory a cute little cloth cap so it's clearly a fellow islander, not the World Orb
      const fCap=new T.Group();
      const fBrim=new T.Mesh(new T.CylinderGeometry(.36,.4,.06,16),stageMat(0xc78f5c));fCap.add(fBrim);
      const fTop=new T.Mesh(new T.SphereGeometry(.26,14,10,0,TAU,0,Math.PI/2),stageMat(0xd9a673));fTop.position.y=.02;fCap.add(fTop);
      fCap.position.set(0,.52,0);friends[0].body.add(fCap);
    }else if(def.id==='baizhi'){
      add('obelisk',oldMonolith(),-.75,0,-1.75);
      // Round 30: clear cold-winter vs warm-sunny contrast for Sage's memory
      snowGround();add('snow',snowfall(180),0,0,-.5).visible=false;
      const wRing=new T.Mesh(new T.CircleGeometry(2.4,36),new T.MeshBasicMaterial({color:0xffb866,transparent:true,opacity:0,depthWrite:false}));
      wRing.rotation.x=-Math.PI/2;add('warmRing',wRing,-.75,.03,-1.75);
      add('warmLight',new T.PointLight(0xffb866,0,8,1.5),-.75,1.5,-1.5);
      [[.12,.22],[.36,.16],[.54,.11]].forEach(([y,r],i)=>{const st=new T.Mesh(new T.SphereGeometry(r,14,10),stageMat(0xaaa69b));st.userData.y=y;st.visible=false;add('stone'+i,st,.35,y,-.7);});
      const scarf=new T.Mesh(new T.TorusGeometry(.13,.04,8,18),stageMat(0xc8553d));scarf.rotation.x=Math.PI/2;scarf.scale.setScalar(.01);add('scarf',scarf,.35,.46,-.7);
    }
    stage.serial=c.serial;stage.group=g;stage.free=free;stage.friends=friends;stage.props=props;stage.t0=clock;stage.id=def.id;stage.beat=-1;stage.bt0=clock;
    stage.hero=state.residents.find(r=>r.name===def.who)?.id||null;stage.sparked=new Set();
    // take today away: every building / tree / rock prop and every 信物 is hidden for the memory
    for(const v of props_.values())if(v.root?.visible){v.root.visible=false;stage.hidden.push(v.root);}
    for(const v of traceViews.values()){const o=v.root||v.group||v;if(o?.visible){o.visible=false;stage.hidden.push(o);}}
    // and the commons' piles, building timber, chips and things in flight
    for(const o of scene.children)if(/^(公仓|居民施工|工具削下|弹出的物件|正在递送)/.test(o.name||'')&&o.visible){o.visible=false;stage.hidden.push(o);}
  }
  const ss=(a,b,t)=>T.MathUtils.smoothstep(t,a,b);
  const hopY=(t,start,len=.5,h=.32)=>{const u=(t-start)/len;return u>0&&u<1?h*Math.sin(Math.PI*u):0;};
  function stagePlace(root,x,z,face){stageV.set(x,0,z);stage.group.localToWorld(stageV);root.position.copy(stageV);root.rotation.y=stage.group.rotation.y+face;}
  function stageSpark(key,x,y,z,n,color){if(stage.sparked.has(key))return;stage.sparked.add(key);stageV.set(x,y,z);stage.group.localToWorld(stageV);sparks(fixed(stageV.x,stageV.y,stageV.z),n,color);}
  function fall(pts,dt,on){
    pts.visible=on>0.01;if(!pts.visible)return;pts.material.opacity=.95*on;
    const p=pts.geometry.attributes.position;for(let i=0;i<pts.userData.n;i++){let y=p.array[i*3+1]-dt*(.55+(i%5)*.08);if(y<0)y+=4;p.array[i*3+1]=y;p.array[i*3]+=Math.sin(y*2+i)*dt*.08;}
    p.needsUpdate=true;
  }
  let stageClock=0;
  function updateStage(state,clock){
    const c=state.cutscene;
    if(!c||c.kind!=='memory'){if(stage.group)clearStage();return;}
    if(c.serial!==stage.serial)buildStage(state,c,clock);
    if(!stage.group)return;
    const dt=Math.min(.1,Math.max(0,clock-stageClock));stageClock=clock;
    const beat=c.beat??-1;
    if(beat!==stage.beat){stage.beat=beat;stage.bt0=clock;}
    const t=beat<0?0:Math.min(clock-stage.bt0,30),id=stage.id,P=stage.props;
    const hero=stage.hero?actors.get(stage.hero):null;
    const scale=hero?hero.body.scale:null,baseY=RESIDENT_RADIUS;
    // today's balls are not in the memory
    for(const [rid,v] of actors){if(rid===stage.hero)continue;if(!v.stageHidden){v.stageHidden=true;v.root.visible=false;}}
    for(const k of keepsakes.values())k.visible=false;
    for(const o of stage.hidden)o.visible=false;
    orb.visible=false;stage.orbOn=false;
    const friends=stage.friends,F=friends[0],F2=friends[1];
    for(const f of friends){if(scale)f.body.scale.copy(scale);else f.body.scale.setScalar(RESIDENT_RADIUS/MOTION.rigRadius);f.body.position.y=baseY;f.body.rotation.set(0,0,0);}
    const walk=(f,from,to,a,b,face)=>{const k=ss(a,b,t);f.root.visible=true;const x=from[0]+(to[0]-from[0])*k,z=from[1]+(to[1]-from[1])*k;
      const moving=t>a&&t<b;stagePlace(f.root,x,z,moving?Math.atan2(to[0]-from[0],to[1]-from[1]):face);if(moving)f.body.position.y+=Math.abs(Math.sin(t*7))*.05;};
    const stand=(f,x,z,face)=>{f.root.visible=true;stagePlace(f.root,x,z,face);};
    const stageFace=(v,kind)=>{
      if(!v?.expression)return;
      const e=v.expression;
      if(!kind){e.cap.visible=false;for(const eye of v.eyes)eye.visible=true;v.mouth.visible=true;return;}
      if(e.cap.material.map!==faceTexture(kind)){e.cap.material.map=faceTexture(kind);e.cap.material.needsUpdate=true;}
      e.cap.visible=true;e.cap.material.opacity=1;
      for(const eye of v.eyes)eye.visible=false;v.mouth.visible=false;
    };
    let hx=-.6,hz=0,hFace=Math.PI/2,hLift=0,hPitch=0,heroOn=true,heroExpr=null,fExpr=null,f2Expr=null;
    F.root.visible=false;F2.root.visible=false;
    const B=beat<0?0:beat;
    if(id==='naituan'){
      // 0 同伴摇铃并轻碰额头  1 同伴走远消失在雪里  2 奶团独自在树下，风吹铃响时抬头笑一下
      let ring=-1;
      P.snowGround.material.opacity=B>=1?.88*(B===1?ss(0,2.2,t):1):0;fall(P.snow,dt,B>=1?.9:0);
      if(B===0){
        stand(F,1.05,-.75,-Math.PI/2);const k=ss(.3,2.2,t);hx=-1.3+k*1.52;hz=.3-k*1.05;hFace=Math.atan2(1.05-hx,-.75-hz);
        ring=t>.4&&t<1.8?t-.4:-1;
        const bump=ss(2.4,2.9,t)-ss(3.2,3.8,t);hx+=bump*.08;stagePlace(F.root,1.05-bump*.08,-.75,-Math.PI/2);hPitch=bump*.14;
        if(t>2.85)stageSpark('bump',.64,.6,-.75,10,0xffb3c7);heroExpr=t>2.4?'happy':null;fExpr=t>2.4?'happy':null;
      }else if(B===1){
        // Round 32: unhurried emotional transition — winter arrives first, then the friend walks far away, and only afterwards does Mochi turn sad.
        hx=.1;hz=-.55;
        if(t<1.5){
          stand(F,1.05,-.75,-Math.PI*.35+ss(.6,1.5,t)*Math.PI*.6);
          hFace=Math.atan2(1.05-hx,-.75-hz);
          heroExpr=null;
        }else{
          walk(F,[1.05,-.75],[4.8,3.6],1.5,5.6,Math.PI*.25);
          const fk=ss(1.5,5.6,t);
          const fx=1.05+(4.8-1.05)*fk,fz=-.75+(3.6-(-.75))*fk;
          hFace=Math.atan2(fx-hx,fz-hz);
          if(t>5.4)F.root.visible=false;
          heroExpr=t>4.2?'sad':null;
          hPitch=.16*ss(4.2,5.4,t);
        }
      }else{
        hx=.2;hz=-.65;hFace=Math.atan2(1.05-hx,-1-hz);
        ring=t>1.2&&t<3.4?t-1.2:-1;
        hPitch=-.32*ss(1.6,2.6,t); // 明显抬头看着铃铛
        hLift=hopY(t,2.8,.65,.24);
        if(t>2.5)stageSpark('smile',.2,.9,-.65,8,0xffe9a8);heroExpr=t>2.2?'happy':null;
      }
      P.bell.rotation.z=ring>=0?.45*Math.sin(ring*11)*(1-ring/2.2):0;if(ring>=0)stageSpark('bell'+B,1.05,1.1,-1,6,0xffe27a);
    }else if(id==='xiaowu'){
      // 0 夜里怕黑、灯笼歪倒熄灭  1 同伴先一步来垫石头扶正点灯  2 灯稳稳亮着，小雾开心走近不再怕黑
      P.snowGround.material.opacity=.65;fall(P.snow,dt,.4);
      if(B===0){
        P.stone.position.y=.04;P.lamp.visible=true;P.lamp.position.y=.14;P.lamp.rotation.z=.52;
        P.light.intensity=.15;P.lamp.children.forEach(m=>{if(m.material?.emissive)m.material.emissiveIntensity=.05;});
        hx=-1.05-ss(.6,2.2,t)*.25+Math.sin(t*28)*.025;hz=.25;hFace=Math.PI*.35;hPitch=.12;heroExpr='sad';
      }else if(B===1){
        const set=ss(1.8,3.0,t),glow=ss(2.8,4.2,t);
        P.stone.position.y=.12;P.lamp.visible=true;P.lamp.position.y=.14+.08*set;P.lamp.rotation.z=.52*(1-set);
        P.light.intensity=.15+3.4*glow;P.lamp.children.forEach(m=>{if(m.material?.emissive)m.material.emissiveIntensity=.05+1.9*glow;});
        if(t<3.8)walk(F,[3.2,2.6],[.65,.1],.2,2.0,-Math.PI*.6);else walk(F,[.65,.1],[3.8,3.2],3.8,5.6,Math.PI*.3);
        hx=-1.3;hz=.25;hFace=Math.PI*.4;hPitch=0;
      }else{
        P.stone.position.y=.12;P.lamp.visible=true;P.lamp.position.y=.22;P.lamp.rotation.z=0;
        P.light.intensity=3.6;P.lamp.children.forEach(m=>{if(m.material?.emissive)m.material.emissiveIntensity=2.0;});
        const k=ss(.4,2.8,t);hx=-1.3+k*.95;hz=.25-k*.35;hFace=Math.PI*.4;
        hLift=(t<2.8?Math.abs(Math.sin(t*7))*.06:0)+hopY(t,3.1,.6,.28);
        if(t>3.0)stageSpark('warm',-.3,.6,-.1,8,0xffd27a);heroExpr='happy';
      }
    }else if(id==='taotao'){
      // Round 32: Peachy stands beside the organic soil patch (three-quarter view, never blocking the dug hollow!)
      P.snowGround.material.opacity=B<2?.88:.88*(1-ss(.3,2.8,t));fall(P.snow,dt,B<2?.85:1-ss(0,1.6,t));
      hx=-.64;hz=-.42;hFace=Math.PI*.48;
      if(B===0){
        P.hole.scale.setScalar(.01);P.soilRim.scale.setScalar(.01);P.mound.scale.set(.01,.01,.01);
        P.seed.visible=true;P.seed.position.set(-.18,.28,-.42);P.sprout.scale.setScalar(.01);
        hPitch=.24;heroExpr='sad';
      }else if(B===1){
        // 0..1.8s dig the dark hollow; 1.8..3.4s tuck seed into hole; 3.4..5.0s cover with soft soil mound
        const dig=ss(.2,1.8,t),cover=ss(3.4,4.9,t);
        P.hole.scale.setScalar(Math.max(.01,dig*(1-cover*.95)));
        P.soilRim.scale.setScalar(Math.max(.01,dig*(1-cover*.55)));
        P.mound.scale.set(Math.max(.01,cover),Math.max(.01,cover*.48),Math.max(.01,cover));
        if(t>.6&&t<1.8){hPitch=.22*Math.abs(Math.sin(t*7));if(t>1.0)stageSpark('dig',.22,.16,-.42,6,0x7d5a38);}
        else if(t>=3.4&&t<4.9){hPitch=.18*Math.max(0,Math.sin(t*6));}
        else hPitch=.14;
        const drop=ss(1.8,3.2,t);
        P.seed.visible=t<3.6;
        P.seed.position.set(-.18+drop*.40,.28+Math.sin(Math.PI*drop)*.16-drop*.18,-.42);
        if(t>3.5)stageSpark('seed',.22,.18,-.42,6,0xb98a5a);
        P.sprout.scale.setScalar(.01);
      }else{
        P.hole.scale.setScalar(.01);P.soilRim.scale.setScalar(.55);P.mound.scale.set(1,.48,1);
        P.seed.visible=false;const grow=ss(1.2,3.8,t);P.sprout.scale.setScalar(Math.max(.01,grow));
        if(t>3.2)stageSpark('sprout',.22,.46,-.42,8,0xb8f08a);
        walk(F,[3.4,2.6],[1.05,-.25],2.0,4.8,-Math.PI*.65);walk(F2,[-3.4,2.4],[-1.05,.32],2.2,5.0,Math.PI*.72);
        hLift=hopY(t,5.0,.6,.26);F.body.position.y+=hopY(t,5.1,.6,.24);F2.body.position.y+=hopY(t,5.2,.6,.24);
        heroExpr=t>2.6?'happy':null;fExpr='happy';f2Expr='happy';
      }
    }else if(id==='doudou'){
      // Round 33: 0 迷雾发抖 -> 木工坊门口地上小灯亮起  1 雾散与同伴开心走回木工坊  2 旧地灯破旧歪倒、大雾又起，豆豆独自做出雾灯点亮驱雾 -> 其他小球被灯光指引慢慢走来！
      const bGlass=P.bulb?.getObjectByName?.('glass');
      if(B===0){
        P.bulb.visible=true;P.bulb.position.set(.84,0,-1.16);P.bulb.rotation.set(0,0,0);
        P.fogLantern.visible=false;
        const glow=ss(3.6,5.4,t);
        P.light.position.set(.84,.42,-1.05);
        P.light.intensity=2.8*glow;if(bGlass?.material){bGlass.material.color.setHex(0xffe2a0);bGlass.material.emissiveIntensity=.04+1.35*glow;}
        for(const m of P.mist.children){const u=m.userData,r=u.r;m.position.set(Math.sin(u.a+clock*.1)*r,u.y,Math.cos(u.a+clock*.1)*r*.8-.2);m.material.opacity=.6;}
        const shiver=t<3.6?Math.sin(t*24)*.028:0;
        hx=-1.15+shiver;hz=.95;
        hFace=t<3.6?Math.sin(t*1.9)*.9:Math.atan2(.84-hx,-1.16-hz);
        hPitch=t<3.6?.14:0;
        heroExpr=t<3.6?'sad':'surprised';
      }else if(B===1){
        P.bulb.visible=true;P.bulb.position.set(.84,0,-1.16);P.bulb.rotation.set(0,0,0);
        P.fogLantern.visible=false;
        const open=ss(.4,4.2,t);
        P.light.position.set(.84,.42,-1.05);
        P.light.intensity=3.0;if(bGlass?.material){bGlass.material.color.setHex(0xffe2a0);bGlass.material.emissiveIntensity=1.4;}
        for(const m of P.mist.children){const u=m.userData,r=u.r+open*2.8;m.position.set(Math.sin(u.a+clock*.08)*r,u.y,Math.cos(u.a+clock*.08)*r*.8-.35);m.material.opacity=.55*(1-open*.82);}
        const k=ss(.5,4.0,t);
        hx=-1.15+k*1.35;hz=.95-k*1.55;hFace=k<1?Math.atan2(.2-(-1.15),-.6-.95):Math.PI*.15;
        if(k<1)hLift=Math.abs(Math.sin(t*6.5))*.05;else hLift=hopY(t,4.2,.65,.24);
        walk(F,[2.9,2.8],[1.1,-.15],.9,4.2,-Math.PI*.6);walk(F2,[-2.9,2.6],[-.8,-.2],1.2,4.4,Math.PI*.6);
        heroExpr='happy';fExpr='happy';f2Expr='happy';
      }else{
        // Old doorway lamp is weathered, dark & tilted aside; thick fog has rolled back in; NO friends yet!
        P.bulb.visible=true;P.bulb.position.set(1.18,.04,-1.28);P.bulb.rotation.set(.15,0,.62);
        if(bGlass?.material){bGlass.material.color.setHex(0x6b6256);bGlass.material.emissiveIntensity=0;}
        const crafted=ss(2.2,3.6,t);
        P.fogLantern.visible=t>=1.9;
        P.fogLantern.scale.setScalar(1.05*Math.max(.01,ss(1.9,2.8,t)));
        P.fogLantern.position.set(.52,.02,-.88);
        P.fogLantern.children.forEach(m=>{if(m.material?.emissive)m.material.emissiveIntensity=.2+2.3*crafted;});
        P.light.position.set(.52,.55,-.78);
        P.light.intensity=.2+4.4*crafted;
        // Thick fog covers the scene at first, then gets pushed far back once Pip lights the Fog Lantern!
        for(const m of P.mist.children){const u=m.userData,r=u.r+crafted*3.2;m.position.set(Math.sin(u.a+clock*.09)*r,u.y,Math.cos(u.a+clock*.09)*r*.8-.3);m.material.opacity=.62*(1-crafted*.88);}
        hx=-.05;hz=-.78;hFace=t<3.4?Math.atan2(.52-hx,-.88-hz):Math.PI*.15;
        if(t>.3&&t<2.2){hPitch=.15*Math.abs(Math.sin(t*9.5));if(t>.9)stageSpark('craft1',.52,.28,-.88,6,0xffd27a);if(t>1.65)stageSpark('craft2',.52,.42,-.88,6,0xffe9a8);}
        if(t>3.1)stageSpark('lantern',.52,.55,-.88,12,0xffe9a8);
        // Only AFTER Pip lights the Fog Lantern do the other little balls slowly walk in from the fog, guided by the warm glow!
        if(t>3.3){
          walk(F,[3.3,2.9],[1.22,-.18],3.3,6.0,-Math.PI*.68);
          walk(F2,[-3.3,2.7],[-.92,-.15],3.6,6.3,Math.PI*.62);
          fExpr='happy';f2Expr='happy';
          if(t>6.0)F.body.position.y+=hopY(t,6.1,.6,.22);
          if(t>6.3)F2.body.position.y+=hopY(t,6.4,.6,.22);
        }
        hLift=hopY(t,3.6,.65,.24)+(t>6.0?hopY(t,6.0,.6,.22):0);
        heroExpr=t>2.2?'happy':null;
      }
    }else if(id==='dengxin'){
      // 0 团团屋外，灯芯一圈一圈地编草帽。 1 世界球递来一朵花，灯芯把它插在帽檐上。 2 灯芯戴上草帽，笑了。
      hx=-.45;hz=0;hFace=Math.PI*.15;
      if(B===0){hPitch=.16+.08*Math.sin(t*4);P.hat.scale.setScalar(Math.max(.01,ss(.4,5,t)*.9));P.hat.rotation.y=t*.6;P.hat.position.set(-.45,.08,.38);}
      else if(B===1){P.hat.scale.setScalar(.9);P.hat.position.set(-.45,.08,.38);
        // Round 29: a fellow island ball (wearing a cute cap) brings the flower and tucks it into Wick's straw hat
        const k=ss(.3,2.4,t);walk(F,[1.9,1.5],[.85,.65],.3,2.4,-Math.PI*.75);
        const fk=ss(2.4,3.8,t);P.flower.visible=t<3.9;
        const fx=(1.9-k*1.05)*(1-fk)+(-.45)*fk,fz=(1.5-k*.85)*(1-fk)+(.38)*fk;
        P.flower.position.set(fx,.48+.18*Math.sin(Math.PI*fk)-.28*fk,fz);
        if(P.hat.userData.flower)P.hat.userData.flower.visible=t>=3.9;if(t>3.9)stageSpark('flower',-.45,.3,.38,7,0xffb3c7);hPitch=t>3.9&&t<4.6?.2:0;}
      else{if(P.hat.userData.flower)P.hat.userData.flower.visible=true;P.flower.visible=false;const on=ss(.6,2,t);P.hat.scale.setScalar(.92);
        P.hat.position.set(-.45,.08+on*(RESIDENT_RADIUS*1.52)+.18*Math.sin(Math.PI*on),.38*(1-on));hFace=Math.PI*.15+on*Math.PI*.15;
        hLift=hopY(t,2.6,.6,.32)+hopY(t,3.6,.6,.22);P.hat.position.y+=hLift;if(t>2.6)stageSpark('smile',-.45,.9,0,10,0xffe9a8);heroExpr=t>2.0?'happy':null;}
    }else if(id==='baizhi'){
      // Round 30: 0 寒冷雪天大家紧靠发光巨碑取暖 -> 天暖雪融、巨碑熄暗、大家跑开玩耍  1 暖天里独自留下的白芷失落望碑  2 堆起石头小人围上围巾
      const ch=P.obelisk?.userData?.channels;
      hx=-.35;hz=.1;hFace=Math.PI*.75;
      if(B===0){
        [0,1,2].forEach(i=>{P['stone'+i].visible=false;});P.scarf.scale.setScalar(.01);
        // Round 31: hold the snowy winter huddle around the glowing Monolith longer (0..3.2s) before melting into warm sunlight (3.2..5.0s)
        const melt=ss(3.2,5.0,t); // 0 = snowy cold winter, 1 = warm sunny day
        P.snowGround.material.opacity=.92*(1-melt);fall(P.snow,dt,.95*(1-melt));
        P.warmRing.material.opacity=.48*(1-melt);P.warmLight.intensity=3.6*(1-melt);
        if(ch)ch.material.emissiveIntensity=.9*(1-melt)+.06;
        if(t<3.2){
          stand(F,.55,-.65,-Math.PI*.65);stand(F2,-1.75,-.75,Math.PI*.55);
          heroExpr='happy';fExpr='happy';f2Expr='happy';
        }else{
          walk(F,[.55,-.65],[4.2,3.0],3.2,6.0,Math.PI*.25);walk(F2,[-1.75,-.75],[-4.2,2.8],3.4,6.2,-Math.PI*.35);
          heroExpr='surprised';fExpr='happy';f2Expr='happy';
        }
      }else if(B===1){
        [0,1,2].forEach(i=>{P['stone'+i].visible=false;});P.scarf.scale.setScalar(.01);
        P.snowGround.material.opacity=0;fall(P.snow,dt,0);P.warmRing.material.opacity=0;P.warmLight.intensity=0;
        if(ch)ch.material.emissiveIntensity=.06;
        hPitch=t<2.0?.22*ss(.2,1.5,t):-.26*ss(2.0,3.4,t);
        heroExpr='sad';
      }else{
        P.snowGround.material.opacity=0;fall(P.snow,dt,0);P.warmRing.material.opacity=0;P.warmLight.intensity=0;
        if(ch)ch.material.emissiveIntensity=.14+.12*ss(2.8,4.0,t);
        [.4,1.3,2.1].forEach((at,i)=>{const st=P['stone'+i];const k=ss(at,at+.5,t);st.visible=t>=at;st.position.y=st.userData.y+(1-k)*.65;if(t>at+.45)stageSpark('st'+i,.35,st.userData.y,-.7,3,0xd8d2c0);});
        P.scarf.scale.setScalar(t<2.7?.01:Math.max(.01,ss(2.7,3.8,t)));if(t>3.7)stageSpark('scarf',.35,.46,-.7,8,0xffb3a0);
        hLift=hopY(t,4.0,.6,.26);
        heroExpr=t>2.8?'happy':null;
      }
    }
    // Round 24: set rotation & y directly (never += hPitch, which caused hero balls to roll face-down!).
    if(hero){hero.root.visible=heroOn;stagePlace(hero.root,hx,hz,hFace);hero.body.position.y=baseY+hLift;hero.body.rotation.set(hPitch,0,0);if(hero.flower)hero.flower.visible=false;stageFace(hero,heroExpr);}
    stageFace(F,fExpr);stageFace(F2,f2Expr);
  }

  // Round 34: Dedicated, uncluttered 3D "Family" (一家人) celebration clearing — hides all real-world buildings/clutter, builds a serene cozy twilight meadow with a warm hearth, outer trees, and all 6 balls + World Orb arranged in an open front-facing arc so every happy smiling face shines clearly!
  let familyStage=null,familyLastSpark=0;
  function clearFamilyStage(){
    if(!familyStage)return;
    familyStage.group.visible=false;
    for(const o of familyStage.hidden)o.visible=true;
    familyStage.hidden.length=0;
    familyStage.active=false;
  }

  // ── Round 39: 3D Average Ball NPC (小均) faithfully matching artwork + Crisp Bubbles + Floating Fragments ──
  let avgNpcRig = null;
  const fragMeshes = new Map();

  function makeAverageSkinTexture(){
    const cv=document.createElement('canvas');cv.width=1024;cv.height=512;
    const g=cv.getContext('2d');
    // Soft luminous pastel watercolor gradient: pale mint-cream top -> aqua sides -> lavender-periwinkle belly
    const grd=g.createLinearGradient(0,0,0,512);
    grd.addColorStop(0,'#e5f5ec');
    grd.addColorStop(.48,'#d4ecea');
    grd.addColorStop(.78,'#cde3e8');
    grd.addColorStop(1,'#d2cbe4');
    g.fillStyle=grd;g.fillRect(0,0,1024,512);
    // Delicate translucent sage-green wavy watermelon stripes radiating from crown (kept clear of center face u=0.25)
    g.lineCap='round';
    for(let x=24;x<1024;x+=76){
      const distFront=Math.min(Math.abs(x-256),Math.abs(x-256-1024),Math.abs(x-256+1024));
      const faceClear=distFront<115;
      g.strokeStyle=faceClear?'rgba(130,182,144,0.12)':'rgba(124,178,138,0.34)';
      g.lineWidth=faceClear?10:15;
      g.beginPath();
      for(let y=0;y<=512;y+=16){
        // Fade out gently over lower belly on the front face
        const wx=x+Math.sin(y*.032+x*.04)*11;
        if(y===0)g.moveTo(wx,y);else g.lineTo(wx,y);
      }
      g.stroke();
    }
    // Soft clean luminous highlight over the front face so eyes, :3 mouth, and blush read super clear & kind
    const faceGlow=g.createRadialGradient(256,245,20,256,245,155);
    faceGlow.addColorStop(0,'rgba(235,248,242,0.78)');
    faceGlow.addColorStop(0.65,'rgba(226,244,239,0.42)');
    faceGlow.addColorStop(1,'rgba(226,244,239,0)');
    g.fillStyle=faceGlow;g.fillRect(80,80,352,330);
    // Gentle soft lavender watercolor tint along lower belly rim
    const low=g.createLinearGradient(0,350,0,512);
    low.addColorStop(0,'rgba(164,152,194,0)');low.addColorStop(1,'rgba(156,144,188,0.22)');
    g.fillStyle=low;g.fillRect(0,350,1024,162);
    const tex=new T.CanvasTexture(cv);if('colorSpace' in tex)tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;return tex;
  }

  const avgFaceTextures={};
  function makeAvgFaceTexture(kind){
    if(avgFaceTextures[kind])return avgFaceTextures[kind];
    // Rectangular canvas matching exact ellipsoid patch aspect ratio (phiLength*RX)/(thetaLength*RY) ≈ 1.67
    // Features are generously proportioned and positioned higher on the face to match the 2D final portrait 1:1,
    // even from 3rd-person distance, with big glossy dark eyes and zero creepy white-sclera staring.
    const W=835,H=500,U=H;
    const c=document.createElement('canvas');c.width=W;c.height=H;
    const g=c.getContext('2d');
    g.clearRect(0,0,W,H);
    g.lineCap='round';g.lineJoin='round';

    const ink='#241c1a',browCol='#4e423d',pink='#f49aa3',hatchCol='rgba(226,118,124,0.62)';
    const cx=W*0.50,lx=cx-U*0.275,rx=cx+U*0.275,ey=H*0.395,my=H*0.465;

    // 1. Generous soft watercolor peach-pink cheek blushes + delicate diagonal hatch strokes
    const drawBlush=(alpha=0.80)=>{
      g.save();
      for(const bx of [cx-U*0.385,cx+U*0.385]){
        const by=H*0.490;
        const bg=g.createRadialGradient(bx,by,U*0.015,bx,by,U*0.108);
        bg.addColorStop(0,`rgba(244,154,154,${alpha})`);
        bg.addColorStop(0.62,`rgba(244,166,166,${alpha*0.58})`);
        bg.addColorStop(1,'rgba(244,166,166,0)');
        g.fillStyle=bg;
        g.beginPath();g.ellipse(bx,by,U*0.108,U*0.076,0,0,Math.PI*2);g.fill();
        g.strokeStyle=hatchCol;g.lineWidth=3.6;g.globalAlpha=Math.min(1,alpha+0.12);
        for(const hx of [-U*0.040,-U*0.014,U*0.014,U*0.040]){
          g.beginPath();g.moveTo(bx+hx-U*0.013,by+U*0.022);g.lineTo(bx+hx+U*0.013,by-U*0.022);g.stroke();
        }
      }
      g.restore();
    };
    drawBlush(kind==='love'||kind==='shy'?0.92:0.78);

    // 2. Three delicate whiskers on each side (outside the blush)
    g.strokeStyle='#5a5450';g.lineWidth=4.2;
    for(const sx of [-1,1]){
      const wx=cx+sx*U*0.470;
      for(const [dy,endDy] of [[-U*0.040,-U*0.062],[0,0],[U*0.040,U*0.062]]){
        g.beginPath();
        g.moveTo(wx,H*0.485+dy);
        g.quadraticCurveTo(wx+sx*U*0.085,H*0.485+dy+endDy*0.35,wx+sx*U*0.165,H*0.485+dy+endDy);
        g.stroke();
      }
    }

    // 3. Delicate gentle arched eyebrows sitting cleanly above the big eyes
    g.strokeStyle=browCol;g.lineWidth=4.6;
    const browLift=kind==='surprised'?-U*0.026:0;
    for(const [bx,tilt] of [[lx,-0.14],[rx,0.14]]){
      g.beginPath();
      g.arc(bx,ey-U*0.145+browLift,U*0.044,Math.PI*1.20+tilt,Math.PI*1.80+tilt);
      g.stroke();
    }

    // 4. Big, sparkling, glossy dark espresso-black eyes (more black + brighter crisp white catchlights!)
    if(kind==='happy'){
      g.strokeStyle=ink;g.lineWidth=11.0;
      for(const ex of [lx,rx]){
        g.beginPath();g.arc(ex,ey+U*0.018,U*0.064,Math.PI*1.14,Math.PI*1.86);g.stroke();
      }
    }else if(kind==='shy'){
      g.strokeStyle=ink;g.lineWidth=10.0;
      for(const ex of [lx,rx]){
        g.beginPath();g.arc(ex,ey-U*0.012,U*0.060,Math.PI*0.15,Math.PI*0.85);g.stroke();
      }
    }else if(kind==='blink'){
      g.strokeStyle=ink;g.lineWidth=9.0;
      for(const ex of [lx,rx]){
        g.beginPath();g.moveTo(ex-U*0.062,ey);g.quadraticCurveTo(ex,ey+U*0.026,ex+U*0.062,ey);g.stroke();
      }
    }else if(kind==='surprised'){
      // Cute sparkly wide-eyed wonder — solid glossy dark eyes with extra-bright twin starlight catchlights (NEVER creepy white sclera!)
      for(const ex of [lx,rx]){
        g.fillStyle=ink;
        g.beginPath();g.ellipse(ex,ey,U*0.078,U*0.088,0,0,Math.PI*2);g.fill();
        g.fillStyle='#ffffff';
        g.beginPath();g.arc(ex-U*0.025,ey-U*0.028,U*0.030,0,Math.PI*2);g.fill();
        g.beginPath();g.arc(ex+U*0.024,ey+U*0.026,U*0.014,0,Math.PI*2);g.fill();
      }
    }else if(kind==='love'){
      for(const ex of [lx,rx]){
        g.fillStyle='#eb657e';
        const s=U*0.066;
        g.beginPath();
        g.moveTo(ex,ey+s*0.65);
        g.bezierCurveTo(ex-s*1.15,ey-s*0.15,ex-s*0.58,ey-s*1.02,ex,ey-s*0.34);
        g.bezierCurveTo(ex+s*0.58,ey-s*1.02,ex+s*1.15,ey-s*0.15,ex,ey+s*0.65);
        g.fill();
        g.fillStyle='#ffffff';g.beginPath();g.arc(ex-s*0.34,ey-s*0.34,U*0.018,0,Math.PI*2);g.fill();
      }
    }else{
      // Default big, bright, lively glossy dark eyes matching the 2D portrait's warm innocent look
      for(const ex of [lx,rx]){
        g.fillStyle=ink;
        g.beginPath();g.ellipse(ex,ey,U*0.072,U*0.082,0,0,Math.PI*2);g.fill();
        // Big luminous pure-white upper-left catchlight + crisp lower-right secondary sparkle
        g.fillStyle='#ffffff';
        g.beginPath();g.arc(ex-U*0.024,ey-U*0.026,U*0.027,0,Math.PI*2);g.fill();
        g.beginPath();g.arc(ex+U*0.022,ey+U*0.024,U*0.011,0,Math.PI*2);g.fill();
      }
    }

    // 5. Clear, generously proportioned :3 cat smile + soft pink tongue (easy to read even in 3rd-person view!)
    if(kind==='surprised'){
      g.fillStyle=pink;g.strokeStyle=ink;g.lineWidth=7.5;
      g.beginPath();g.ellipse(cx,my+U*0.016,U*0.036,U*0.044,0,0,Math.PI*2);g.fill();g.stroke();
    }else{
      const openScale=kind==='happy'?1.14:kind==='shy'?0.76:1.0;
      g.fillStyle=pink;g.strokeStyle=ink;g.lineWidth=7.0;
      g.beginPath();
      g.arc(cx,my+U*0.010,U*0.048*openScale,0.06*Math.PI,0.94*Math.PI);
      g.closePath();
      g.fill();g.stroke();
      // Crisp :3 double-curve cat lip on top
      g.strokeStyle=ink;g.lineWidth=8.2;
      g.beginPath();
      g.arc(cx-U*0.045,my-U*0.005,U*0.045,0.08*Math.PI,0.92*Math.PI);
      g.stroke();
      g.beginPath();
      g.arc(cx+U*0.045,my-U*0.005,U*0.045,0.08*Math.PI,0.92*Math.PI);
      g.stroke();
    }

    const tex=new T.CanvasTexture(c);
    if('colorSpace' in tex)tex.colorSpace=T.SRGBColorSpace;
    tex.anisotropy=8;tex.needsUpdate=true;
    return avgFaceTextures[kind]=tex;
  }

  function buildAverageNpc(){
    const root=new T.Group();root.name='平均值小球';
    const r=BODY_RADIUS.resident*1.16;
    // Soft, plump hamster/mochi dumpling proportions (RX=1.11, RY=0.96, RZ=1.00) matching the 2D final portrait 1:1
    const RX=1.11,RY=0.96,RZ=1.00;
    const body=new T.Group();body.position.y=r*RY;root.add(body);
    const skinMat=new T.MeshLambertMaterial({map:makeAverageSkinTexture(),emissive:new T.Color(0x1b2420)});
    const sphere=new T.Mesh(new T.SphereGeometry(r,40,30),skinMat);
    sphere.scale.set(RX,RY,RZ);body.add(sphere);
    // Soft warm pencil-sketch contour outline matching the 2D hand-drawn art
    const rim=new T.Mesh(sphere.geometry,new T.MeshBasicMaterial({color:0x75726d,side:T.BackSide}));
    rim.scale.set(RX+0.024,RY+0.024,RZ+0.024);rim.renderOrder=-1;body.add(rim);

    // Undistorted HiDPI curved front face shell (aspect ratio phiLength*RX / thetaLength*RY === 835/500)
    const faceGeo=new T.SphereGeometry(r*1.012,36,24,Math.PI/2-0.895,1.79,Math.PI/2-0.68,1.24);
    const faceMat=new T.MeshBasicMaterial({map:makeAvgFaceTexture('idle'),transparent:true,depthWrite:false,alphaTest:0.01});
    const faceCap=new T.Mesh(faceGeo,faceMat);
    faceCap.scale.set(RX,RY,RZ);faceCap.renderOrder=2;faceCap.name='小均表情';
    body.add(faceCap);

    // Big, round, fluffy hamster/mouse ears (soft cream-blush outer + warm rosy-pink inner)
    const earOuter=new T.MeshLambertMaterial({color:0xf5e8e6,emissive:new T.Color(0x221818)});
    const earInner=new T.MeshLambertMaterial({color:0xf3b6c0,emissive:new T.Color(0x241416)});
    const earOutline=new T.MeshBasicMaterial({color:0x7a7470,side:T.BackSide});
    const ears=[];
    for(const sx of [-1,1]){
      const eg=new T.Group();eg.position.set(sx*r*0.76,r*0.66,r*0.06);eg.rotation.z=-sx*0.36;
      const eGeo=new T.SphereGeometry(r*0.31,18,16);
      const out=new T.Mesh(eGeo,earOuter);out.scale.set(1.04,1.0,0.48);eg.add(out);
      const outRim=new T.Mesh(eGeo,earOutline);outRim.scale.set(1.11,1.07,0.54);outRim.renderOrder=-1;eg.add(outRim);
      const inn=new T.Mesh(new T.SphereGeometry(r*0.20,16,14),earInner);inn.scale.set(1.0,0.95,0.36);inn.position.z=r*0.075;eg.add(inn);
      body.add(eg);ears.push(eg);
    }

    // Puffy rounded denim-blue ribbon bow pinned neatly in front of the left ear (NO sharp cones!)
    const bowMat=new T.MeshLambertMaterial({color:0x6d8eb8,emissive:new T.Color(0x131a24)});
    const bowRimMat=new T.MeshBasicMaterial({color:0x4e5c70,side:T.BackSide});
    const bow=new T.Group();bow.position.set(-r*0.50,r*0.68,r*0.52);bow.rotation.set(0.18,0.32,0.46);bow.scale.setScalar(1.08);
    const loopGeo=new T.SphereGeometry(r*0.115,16,14);
    for(const sx of [-1,1]){
      const lp=new T.Mesh(loopGeo,bowMat);
      lp.scale.set(1.38,0.88,0.52);lp.position.set(sx*r*0.125,0,0);lp.rotation.z=-sx*0.16;bow.add(lp);
      const lpr=new T.Mesh(loopGeo,bowRimMat);
      lpr.scale.set(1.48,0.98,0.60);lpr.position.copy(lp.position);lpr.rotation.copy(lp.rotation);lpr.renderOrder=-1;bow.add(lpr);
    }
    const knotGeo=new T.SphereGeometry(r*0.075,14,12);
    const knot=new T.Mesh(knotGeo,bowMat);knot.scale.set(0.95,1.05,0.75);bow.add(knot);
    body.add(bow);

    // Delicate sage-green curly vine (left) + 2-leaf sprout + 5-petal warm orange blossom (right) on crown
    const sproutG=new T.Group();sproutG.position.set(0,r*RY*0.97,0);
    const stemMat=new T.MeshLambertMaterial({color:0x74a374,emissive:new T.Color(0x121d12)});
    const vine=new T.Mesh(new T.TorusGeometry(r*0.095,r*0.020,10,20,Math.PI*1.75),stemMat);
    vine.position.set(-r*0.11,r*0.12,0);vine.rotation.z=0.45;sproutG.add(vine);
    const vineBase=new T.Mesh(new T.CylinderGeometry(r*0.019,r*0.024,r*0.14,8),stemMat);
    vineBase.position.set(-r*0.03,r*0.05,0);vineBase.rotation.z=0.35;sproutG.add(vineBase);
    const stem=new T.Mesh(new T.CylinderGeometry(r*0.020,r*0.025,r*0.26,8),stemMat);
    stem.position.set(r*0.11,r*0.12,0);stem.rotation.z=-0.22;sproutG.add(stem);
    const leafMat=new T.MeshLambertMaterial({color:0x8ec07b,emissive:new T.Color(0x142012)});
    for(const sx of [-1,1]){
      const lf=new T.Mesh(new T.SphereGeometry(r*0.092,14,10),leafMat);
      lf.scale.set(1.45,0.48,0.65);lf.position.set(r*0.12+sx*r*0.105,r*0.16,0);lf.rotation.z=sx*0.42;sproutG.add(lf);
    }
    const flowerG=new T.Group();flowerG.position.set(r*0.17,r*0.28,0);flowerG.rotation.x=0.32;
    const petalMat=new T.MeshLambertMaterial({color:0xf5a35a,emissive:new T.Color(0x281709)});
    for(let k=0;k<5;k++){
      const ang=k*(Math.PI*2/5);
      const pt=new T.Mesh(new T.SphereGeometry(r*0.052,12,10),petalMat);
      pt.scale.set(1.15,0.72,0.82);
      pt.position.set(Math.cos(ang)*r*0.064,Math.sin(ang)*r*0.064,0);
      flowerG.add(pt);
    }
    flowerG.add(new T.Mesh(new T.SphereGeometry(r*0.040,12,10),new T.MeshLambertMaterial({color:0xffe28a,emissive:new T.Color(0x2b220d)})));
    sproutG.add(flowerG);
    body.add(sproutG);

    // Super cute smiling powder-blue plush shark hugged diagonally on lower tummy (matching 2D portrait!)
    const darkMat=new T.MeshBasicMaterial({color:0x2d2624});
    const blushMat=new T.MeshBasicMaterial({color:0xf3a0a8,transparent:true,opacity:0.86,depthWrite:false});
    const shark=new T.Group();shark.position.set(0,-r*0.41,r*0.91);shark.rotation.set(0.14,0.08,0.50);shark.scale.setScalar(1.04);
    const sharkMat=new T.MeshLambertMaterial({color:0x9dbcd2,emissive:new T.Color(0x161d24)});
    const sharkBelly=new T.MeshLambertMaterial({color:0xf6f9fc,emissive:new T.Color(0x202224)});
    const sharkRimMat=new T.MeshBasicMaterial({color:0x5f6b75,side:T.BackSide});
    const sBodyGeo=new T.SphereGeometry(r*0.22,18,16);
    const sBody=new T.Mesh(sBodyGeo,sharkMat);sBody.scale.set(1.52,0.82,0.68);shark.add(sBody);
    const sBodyRim=new T.Mesh(sBodyGeo,sharkRimMat);sBodyRim.scale.set(1.59,0.89,0.75);sBodyRim.renderOrder=-1;shark.add(sBodyRim);
    const sBel=new T.Mesh(new T.SphereGeometry(r*0.185,16,14),sharkBelly);sBel.scale.set(1.38,0.56,0.64);sBel.position.set(r*0.03,-r*0.055,r*0.045);shark.add(sBel);
    // Soft rounded dorsal fin + pectoral fin + cute forked tail lobes
    const fin=new T.Mesh(new T.SphereGeometry(r*0.095,12,10),sharkMat);fin.scale.set(0.75,1.25,0.42);fin.position.set(-r*0.03,r*0.16,0);fin.rotation.z=0.38;shark.add(fin);
    const pec=new T.Mesh(new T.SphereGeometry(r*0.075,12,10),sharkMat);pec.scale.set(0.70,1.20,0.40);pec.position.set(r*0.04,-r*0.08,r*0.12);pec.rotation.z=-1.95;shark.add(pec);
    for(const ty of [-1,1]){
      const lobe=new T.Mesh(new T.SphereGeometry(r*0.085,12,10),sharkMat);
      lobe.scale.set(1.35,0.52,0.38);lobe.position.set(-r*0.35,ty*r*0.068,0);lobe.rotation.z=ty*0.58;shark.add(lobe);
    }
    const sEye=new T.Mesh(new T.SphereGeometry(r*0.028,10,10),darkMat);sEye.position.set(r*0.21,r*0.042,r*0.132);shark.add(sEye);
    const sBlush=new T.Mesh(new T.SphereGeometry(r*0.028,10,10),blushMat);sBlush.scale.set(1.25,0.75,0.4);sBlush.position.set(r*0.175,-r*0.015,r*0.132);shark.add(sBlush);
    const sSmile=new T.Mesh(new T.TorusGeometry(r*0.048,r*0.011,6,12,Math.PI*0.75),darkMat);
    sSmile.position.set(r*0.245,r*0.005,r*0.122);sSmile.rotation.z=Math.PI*1.12;shark.add(sSmile);
    body.add(shark);

    // Two chubby pale-mint hugging arms wrapping gently around the plush shark
    const armMat=new T.MeshLambertMaterial({color:0xd0ebe5,emissive:new T.Color(0x1a2422)});
    for(const sx of [-1,1]){
      const arm=new T.Mesh(new T.SphereGeometry(r*0.125,14,12),armMat);
      arm.scale.set(1.42,0.70,0.74);arm.position.set(sx*r*0.32,-r*0.40,r*0.85);arm.rotation.set(0.10,-sx*0.42,-sx*0.20);body.add(arm);
    }
    // Two tiny rounded stubby feet peeking out cleanly at bottom-left & bottom-right
    const feet=[];
    const footMat=new T.MeshLambertMaterial({color:0xc9c6de,emissive:new T.Color(0x181720)});
    for(const sx of [-1,1]){
      const ft=new T.Mesh(new T.SphereGeometry(r*0.125,14,12),footMat);
      ft.scale.set(1.18,0.46,1.20);ft.position.set(sx*r*0.46,-r*0.89,r*0.22);body.add(ft);feet.push(ft);
    }

    // Crisp floating name label (registered in labelSprites() so lenses draws razor-sharp HTML text!)
    const lm=nameMat('小均');
    const lbl=new T.Sprite(lm);lbl.center.set(.5,0);lbl.renderOrder=3;
    lbl.scale.set(.24*(lm.userData?.aspect||2),.24,1);lbl.position.set(0,r*2.65,0);root.add(lbl);
    // Crisp speech/emote bubble sprite (also registered in labelSprites())
    const speechBubble=new T.Sprite(lm);speechBubble.center.set(.5,0);speechBubble.renderOrder=4;
    speechBubble.visible=false;speechBubble.position.set(0,r*3.55,0);root.add(speechBubble);

    shadow(root,r*1.08);
    scene.add(root);
    return {root,body,faceCap,faceMat,faceKind:'idle',shark,lbl,speechBubble,ears,sproutG,feet,r,lastX:0,lastZ:0,hopStart:-Infinity,seenHopAt:-10,seenDanceId:0,spinDone:0,spinTotal:0,lastClock:null,bubbleText:''};
  }

  // ── 共鸣暖光「净化世界」光效 (Expanding Golden Dome + Shockwaves + Light Beam + Motes) ──
  let resRig=null;
  function buildResonanceRig(){
    const g=new T.Group();g.name='共鸣暖光净化特效';g.visible=false;
    const domeMat=new T.MeshBasicMaterial({color:0xffe49a,transparent:true,opacity:0,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,fog:false});
    const dome=new T.Mesh(new T.SphereGeometry(1,32,20,0,Math.PI*2,0,Math.PI*0.52),domeMat);
    g.add(dome);
    const ring1Mat=new T.MeshBasicMaterial({color:0xfff6cf,transparent:true,opacity:0,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,fog:false});
    const ring1=new T.Mesh(new T.RingGeometry(0.84,1.0,48),ring1Mat);ring1.rotation.x=-Math.PI/2;ring1.position.y=0.06;g.add(ring1);
    const ring2Mat=new T.MeshBasicMaterial({color:0xffcf6e,transparent:true,opacity:0,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,fog:false});
    const ring2=new T.Mesh(new T.RingGeometry(0.76,0.92,48),ring2Mat);ring2.rotation.x=-Math.PI/2;ring2.position.y=0.08;g.add(ring2);
    const beamMat=new T.MeshBasicMaterial({color:0xfff1ba,transparent:true,opacity:0,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,fog:false});
    const beam=new T.Mesh(new T.CylinderGeometry(0.45,1.2,14,20,1,true),beamMat);beam.position.y=7;g.add(beam);
    const motes=[];
    const moteGeo=new T.SphereGeometry(0.11,8,6);
    for(let i=0;i<26;i++){
      const mm=new T.MeshBasicMaterial({color:i%2?0xfff6d2:0xffd878,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,fog:false});
      const m=new T.Mesh(moteGeo,mm);
      const ang=(i/26)*Math.PI*2+(i%3)*0.3;
      g.add(m);
      motes.push({mesh:m,mat:mm,ang,rad:1.6+(i%5)*1.4,spd:1.4+(i%4)*0.45,yOff:(i%6)*0.35});
    }
    scene.add(g);
    return {g,dome,domeMat,ring1,ring1Mat,ring2,ring2Mat,beam,beamMat,motes,seenFxId:-1,start:-Infinity};
  }
  function updateResonancePurify(b,clock){
    if(!b?.fx||b.fx.kind!=='pulse'){
      if(resRig&&clock-resRig.start>2.8)resRig.g.visible=false;
      return;
    }
    if(!resRig)resRig=buildResonanceRig();
    if(b.fx.id!==resRig.seenFxId){
      resRig.seenFxId=b.fx.id;
      resRig.start=clock;
      resRig.g.position.set(b.x||0,0,b.z||0);
      resRig.g.visible=true;
    }
    const age=clock-resRig.start;
    const span=2.8;
    if(age<0||age>span){resRig.g.visible=false;return;}
    const p=age/span;
    const easeOut=1-Math.pow(1-p,3);
    const fade=Math.sin(Math.min(1,p*1.15)*Math.PI)*(1-p*0.45);
    resRig.g.visible=true;
    // Expanding golden purification dome
    const dR=0.8+easeOut*17.5;
    resRig.dome.scale.set(dR,dR*0.62,dR);
    resRig.domeMat.opacity=0.28*fade;
    // Twin shockwaves
    const r1=0.6+easeOut*19.0;
    resRig.ring1.scale.setScalar(r1);
    resRig.ring1Mat.opacity=0.72*(1-p);
    const p2=Math.max(0,(age-0.25)/(span-0.25));
    const r2=0.5+(1-Math.pow(1-p2,2.5))*16.0;
    resRig.ring2.scale.setScalar(r2);
    resRig.ring2Mat.opacity=0.55*(1-p2);
    // Warm pillar of light
    const bw=0.5+Math.sin(p*Math.PI)*1.15;
    resRig.beam.scale.set(bw,1,bw);
    resRig.beamMat.opacity=0.34*(1-p);
    // Rising golden motes
    for(const m of resRig.motes){
      const mr=m.rad*(0.4+easeOut*1.65);
      m.mesh.position.set(Math.cos(m.ang+p*0.6)*mr,0.2+p*4.8+m.yOff,Math.sin(m.ang+p*0.6)*mr);
      m.mat.opacity=0.85*fade;
    }
    // Bathe the whole world in warm golden purification light during the burst
    const boost=Math.sin(Math.min(1,p)*Math.PI);
    hemi.intensity=Math.max(hemi.intensity,2.15+boost*1.15);
    sun.intensity=Math.max(sun.intensity,2.05+boost*1.05);
  }

    function makeFragmentCardMesh(){
    const g=new T.Group();
    const frame=new T.Mesh(new T.BoxGeometry(0.42,0.50,0.04),new T.MeshLambertMaterial({color:0xfffaf0}));
    frame.position.y=0.42;g.add(frame);
    const art=new T.Mesh(new T.PlaneGeometry(0.32,0.34),new T.MeshBasicMaterial({color:0x9bd3c2,side:T.DoubleSide}));
    art.position.set(0,0.44,0.024);g.add(art);
    const artBack=art.clone();artBack.position.z=-0.024;g.add(artBack);
    const halo=new T.Mesh(new T.RingGeometry(0.28,0.44,24),new T.MeshBasicMaterial({color:0xffe28a,transparent:true,opacity:.65,side:T.DoubleSide,depthWrite:false}));
    halo.rotation.x=-Math.PI/2;halo.position.y=0.04;g.add(halo);
    scene.add(g);
    return {root:g,frame,halo};
  }

  function updateAverageAndFragments(state,clock){
    const hide=!!stage.group||!!familyStage?.on||!!state.practice;
    const av=state.averageNpc;
    if(av&&!hide){
      if(!avgNpcRig)avgNpcRig=buildAverageNpc();
      const rig=avgNpcRig;
      rig.root.visible=true;
      const moved=Math.hypot((av.x||0)-rig.lastX,(av.z||0)-rig.lastZ);
      rig.lastX=av.x||0;rig.lastZ=av.z||0;
      rig.root.position.set(av.x,0,av.z);
      rig.root.rotation.y=av.heading||0;
      // Trigger big joyful hop only when colony sets av.hopAt (partial interactions)
      if((av.hopAt||-10)>rig.seenHopAt){rig.seenHopAt=av.hopAt;rig.hopStart=clock;}
      const hAge=(clock-rig.hopStart)/0.58;
      const bigHop=(hAge>=0&&hAge<1)?Math.sin(hAge*Math.PI)*0.42:0;
      const walkBob=moved>0.002?Math.abs(Math.sin(clock*7.2))*0.10:Math.abs(Math.sin(clock*2.8))*0.04;
      rig.body.position.y=rig.r+walkBob+bigHop;
      rig.body.rotation.z=Math.sin(clock*(moved>0.002?7.2:2.8))*(moved>0.002?0.065:0.03);
      if(hAge>=0&&hAge<1){
        const sq=0.12*Math.sin(hAge*Math.PI);
        rig.body.scale.set(1-sq*.5,1+sq,1-sq*.5);
      }else{
        rig.body.scale.set(1,1,1);
      }
      // Lively foot stepping & sprout/ear wiggle
      if(rig.feet?.length===2){
        const sw=moved>0.002?Math.sin(clock*7.2)*0.07:0;
        rig.feet[0].position.z=rig.r*.14+sw;rig.feet[1].position.z=rig.r*.14-sw;
      }
      if(rig.sproutG)rig.sproutG.rotation.z=Math.sin(clock*3.6)*0.11;
      // Dance spin: 1 click = 1 full 360° turn, 2 clicks = 2 full 720° turns (accumulates cleanly!)
      const stepDt=rig.lastClock===null?0:Math.max(0,Math.min(0.1,clock-rig.lastClock));
      rig.lastClock=clock;
      if((av.danceId||0)>0&&(av.danceId||0)!==rig.seenDanceId){
        const clicks=Math.max(1,(av.danceId||0)-(rig.seenDanceId||0));
        rig.seenDanceId=av.danceId;
        if(rig.spinTotal>rig.spinDone+0.001){rig.spinTotal+=clicks*Math.PI*2;}
        else{rig.spinDone=0;rig.spinTotal=clicks*Math.PI*2;}
      }
      if(rig.spinTotal>0){
        rig.spinDone+=(Math.PI*2/1.15)*stepDt;
        if(rig.spinDone>=rig.spinTotal){rig.spinDone=0;rig.spinTotal=0;rig.body.rotation.y=0;}
        else{rig.body.rotation.y=rig.spinDone;}
      }else{rig.body.rotation.y=0;}
      if(rig.shark){rig.shark.rotation.z=0.44+Math.sin(clock*(moved>0.002?6.4:3.2))*0.06;}
      // Crisp 6-state HiDPI CanvasTexture expressions (idle, blink, happy, love, surprised, shy)
      const emKind=av.emote&&av.emote.until>state.lifeElapsed?av.emote.kind:null;
      const blink=!emKind&&(clock%4.4)>4.26;
      const wantFace=emKind==='love'?'love':emKind==='happy'?'happy':emKind==='surprised'?'surprised':emKind==='shy'?'shy':blink?'blink':'idle';
      if(rig.faceMat&&rig.faceKind!==wantFace){
        rig.faceKind=wantFace;
        rig.faceMat.map=makeAvgFaceTexture(wantFace);
        rig.faceMat.needsUpdate=true;
      }
      // Hearts when petted
      if(av.hearts)launchHearts('average-npc',av.hearts,rig.body,rig.r,clock);
      // Crisp name tag & speech/emote bubble
      const showLbl=!state.ended&&!state.cutscene;
      if(rig.lbl)rig.lbl.visible=showLbl;
      let bTxt=null;
      if(showLbl){
        if(av.speech&&av.speech.until>state.lifeElapsed)bTxt=av.speech.text;
        else if(emKind==='love')bTxt='♥ 嘿嘿～';
        else if(emKind==='happy')bTxt='♪ 蹦蹦跳跳～';
        else if(emKind==='surprised')bTxt='✨ 哇～';
      }
      if(bTxt&&rig.speechBubble){
        const bid=textBubble(bTxt,'story');
        const mat=bubbleMats[bid];
        if(mat){
          rig.speechBubble.material=mat;
          const h=.34;rig.speechBubble.scale.set(h*(mat.userData?.aspect||3),h,1);
          rig.speechBubble.position.set(0,rig.r*3.55+bigHop,0);
          rig.speechBubble.visible=true;
        }
      }else if(rig.speechBubble){
        rig.speechBubble.visible=false;
      }
    }else if(avgNpcRig){
      avgNpcRig.root.visible=false;
      if(avgNpcRig.lbl)avgNpcRig.lbl.visible=false;
      if(avgNpcRig.speechBubble)avgNpcRig.speechBubble.visible=false;
    }
    const list=(!hide&&state.gallery?.worldFragments)||[];
    const aliveIds=new Set(list.map(f=>f.id));
    for(const [id,m] of fragMeshes){
      if(!aliveIds.has(id)){scene.remove(m.root);fragMeshes.delete(id);}
    }
    for(const f of list){
      let m=fragMeshes.get(f.id);
      if(!m){m=makeFragmentCardMesh();fragMeshes.set(f.id,m);}
      m.root.visible=true;
      m.root.position.set(f.x,0,f.z);
      m.frame.position.y=0.45+Math.sin(clock*2.8+f.x)*0.08;
      m.frame.rotation.y=clock*1.3+f.z;
      m.halo.material.opacity=0.45+0.25*Math.sin(clock*3.6+f.x);
    }
  }

  function updateFamilyFinale(state,clock){
    const active=!!state.ended&&state.ending?.id==='family'&&!state.cutscene;
    if(!active){if(familyStage?.active)clearFamilyStage();return;}
    if(!familyStage){
      const g=new T.Group();g.name='一家人独立结局舞台';
      // Clean soft meadow floor disc covering any terrain marks
      const lawn=new T.Mesh(new T.CircleGeometry(14,48),new T.MeshLambertMaterial({color:0x8da679}));
      lawn.rotation.x=-Math.PI/2;lawn.position.y=.02;g.add(lawn);
      // Warm amber hearth glow ring in center
      const ring=new T.Mesh(new T.CircleGeometry(3.2,44),new T.MeshBasicMaterial({color:0xffd482,transparent:true,opacity:.34,depthWrite:false}));
      ring.rotation.x=-Math.PI/2;ring.position.y=.045;g.add(ring);
      // Small cozy circle of smooth pebbles around the central warm lantern
      for(let i=0;i<12;i++){
        const a=(i/12)*TAU;
        const st=new T.Mesh(new T.DodecahedronGeometry(.11+(i%3)*.025),stageMat(i%2?0xaba496:0x958f82));
        st.scale.set(1.2,.6,1);st.position.set(Math.cos(a)*.52,.05,Math.sin(a)*.52+.72);g.add(st);
      }
      // Cozy central warm lantern sitting on the pebble hearth
      const lamp=makeKeepsake('xiaowu');lamp.remove(lamp.getObjectByName('glint'));lamp.scale.setScalar(1.25);lamp.position.set(0,.02,.72);g.add(lamp);
      const light=new T.PointLight(0xffcb78,4.6,16,1.3);light.position.set(0,1.6,.5);g.add(light);
      // Soft stylized trees far in the outer background arc for cozy silhouette depth (never blocking the balls)
      for(const [tx,tz,sc] of [[-5.6,-4.2,.95],[-2.8,-6.0,1.08],[2.9,-5.8,1.02],[5.8,-4.0,.9],[-7.0,-1.2,.85],[6.9,-1.4,.88]]){
        const tr=oldTree();tr.position.set(tx,0,tz);tr.scale.setScalar(sc);g.add(tr);
      }
      // Warm floating 3D golden fireflies
      const flies=[];
      const fGeo=new T.SphereGeometry(.048,8,6);
      const fMat=new T.MeshBasicMaterial({color:0xffeba8,transparent:true,opacity:.88});
      for(let i=0;i<36;i++){
        const m=new T.Mesh(fGeo,fMat);
        m.userData={a:(i/36)*TAU,r:1.0+(i%6)*.58,s:.32+(i%4)*.12,p:i*1.3};
        g.add(m);flies.push(m);
      }
      scene.add(g);
      familyStage={group:g,ring,light,flies,t0:clock,hidden:[],active:false};
    }
    if(!familyStage.active){
      familyStage.active=true;familyStage.t0=clock;familyStage.hidden.length=0;
      for(const v of props_.values())if(v.root?.visible){v.root.visible=false;familyStage.hidden.push(v.root);}
      for(const v of traceViews.values()){const o=v.root||v.group||v;if(o?.visible){o.visible=false;familyStage.hidden.push(o);}}
      for(const k of keepsakes.values())if(k.visible){k.visible=false;familyStage.hidden.push(k);}
      for(const o of scene.children)if(/^(公仓|居民施工|工具削下|弹出的物件|正在递送)/.test(o.name||'')&&o.visible){o.visible=false;familyStage.hidden.push(o);}
    }
    familyStage.group.visible=true;
    familyStage.group.position.set(0,0,0);
    // Keep real-world props hidden while the dedicated finale stage is active
    for(const o of familyStage.hidden)o.visible=false;
    const ft=clock-familyStage.t0;
    familyStage.light.intensity=4.2+.6*Math.sin(ft*2.3);
    familyStage.ring.material.opacity=.28+.08*Math.sin(ft*2.1);
    for(const f of familyStage.flies){
      const u=f.userData,ang=u.a+ft*u.s*.32,yy=((ft*u.s+u.p)%3.1)+.28;
      f.position.set(Math.cos(ang)*u.r,yy,Math.sin(ang)*u.r-.3);
      f.scale.setScalar(.72+.45*Math.sin(ft*3.4+u.p));
    }
    // World Orb centered warmly behind the hearth, facing the camera with a happy gentle bounce
    orb.position.set(0,0,-.55);orb.rotation.y=Math.sin(ft*.9)*.18;
    ball.body.position.y=BODY_RADIUS.ball+Math.abs(Math.sin(ft*2.8))*.11;
    // All 6 little balls arranged in an open, front-facing warm semicircle around the World Orb so EVERY happy smiling face is clearly visible!
    const list=[...actors.values()];
    const n=Math.max(1,list.length);
    const nuzzle=Math.max(0,Math.sin(ft*1.85));
    const slots=[[-2.15,.35],[-1.32,-.38],[-.68,-1.08],[.68,-1.08],[1.32,-.38],[2.15,.35]];
    list.forEach((v,i)=>{
      v.root.visible=true;
      const [sx,sz]=slots[i%slots.length];
      // Pairs gently lean slightly toward their neighbor to nuzzle/touch foreheads while staying clearly visible from the front
      const pairShift=(i%2===0?1:-1)*nuzzle*.14;
      const rx=sx+pairShift,rz=sz;
      v.root.position.set(rx,0,rz);
      // Face gently toward the warm front/center camera so every smiling face is unmistakable!
      v.root.rotation.y=Math.atan2(-rx*.45,4.2-rz)+pairShift*.5;
      const hop=Math.abs(Math.sin(ft*3.2+i*.85))*.16;
      v.body.position.y=RESIDENT_RADIUS+hop;
      v.body.rotation.set(nuzzle*.1,0,0);
      if(v.expression){
        const e=v.expression;
        if(e.cap.material.map!==faceTexture('happy')){e.cap.material.map=faceTexture('happy');e.cap.material.needsUpdate=true;}
        e.cap.visible=true;e.cap.material.opacity=1;
        for(const eye of v.eyes)eye.visible=false;v.mouth.visible=false;
      }
    });
    if(clock-familyLastSpark>1.2){
      familyLastSpark=clock;
      const pick=list[Math.floor(ft*1.3)%list.length];
      if(pick)sparks(fixed(pick.root.position.x,pick.root.position.y+.78,pick.root.position.z),8,0xffe7a8);
    }
  }
  // Round 19: every sprite that carries text, for lenses to draw as page text.
  const labelList=[];
  function labelSprites(){
    labelList.length=0;
    for(const v of actors.values()){if(v.nameTag)labelList.push(v.nameTag);if(v.bubble)labelList.push(v.bubble);}
    for(const v of props.values()){if(v.ruinSign)labelList.push(v.ruinSign);if(v.debuff)labelList.push(v.debuff);if(v.depletedTag)labelList.push(v.depletedTag);}
    if(avgNpcRig?.root?.visible){if(avgNpcRig.lbl)labelList.push(avgNpcRig.lbl);if(avgNpcRig.speechBubble)labelList.push(avgNpcRig.speechBubble);}
    return labelList;
  }
  return {get hideOrb(){return !!stage.group&&!stage.orbOn;},scene,orb,sync,overviewHeight,prewarm,cullBubbles,labelSprites,get cloudCover(){return cloudCover;},get hop(){return orbHop;}};
}

