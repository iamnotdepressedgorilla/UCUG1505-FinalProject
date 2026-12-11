// Round 17: split build. Instead of one ~8.8 MB HTML, write prototype_c/play/ with two light entry pages
// (试玩.html, 新手教程.html) and a files/ folder split by function. Every code file and model is gzip'd and
// stored as base64 inside a classic <script> file, so the pages open both from a web server (githack) and
// straight from disk (file://), where ES module imports and fetch() of local files are blocked.
// files/boot.js unpacks them with DecompressionStream and links the modules through blob: URLs.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {fileURLToPath} from 'node:url';
const folder=path.dirname(fileURLToPath(import.meta.url));
const read=name=>fs.readFileSync(path.join(folder,name),'utf8');
const gz=buffer=>zlib.gzipSync(buffer,{level:9}).toString('base64');
const fix=source=>source.replace("'./exhibit-clock.mjs'","'exhibit-clock'").replace("'./colony.mjs'","'colony'").replace("'./quest-rules.mjs'","'quest-rules'");
// name → source file, grouped by what they do.
export const GROUPS={
  'lib-three':{three:'vendor/three.module.js','geometry-utils':'vendor/BufferGeometryUtils.js','gltf-loader':'vendor/GLTFLoader.js'},
  rules:{colony:'colony.mjs','exhibit-clock':'exhibit-clock.mjs','play-session':'play-session.mjs','quest-rules':'quest-rules.mjs',homography:'homography.mjs','field-boundary':'field-boundary.js'},
  world3d:{diorama:'diorama.js',lenses:'lenses.js','trail-art':'trail-art.js','installation-art':'installation-art.js'},
  ui:{'story-scenes':'story-scenes.js','visitor-art':'visitor-art.mjs','console-ui':'console.js',welcome:'welcome.js','colony-audio':'colony-audio.js',commons:'commons.js'},
  devices:{installation:'installation.js','lan-display':'lan-display.js','lan-control':'lan-control.js'},
  entry:{entry:'colony-entry.js'}
};
const MODELS={home:'ball_home',workshop:'repair_workshop',garden:'quiet_garden',monolith:'building_monolith_v08'};
const BOOT=`// Unpacks the gzip'd modules and models, links modules by blob: URLs and starts the game.
(function(){
  var P=window.UCUG_PACK||{mods:{},models:{}};
  function say(t){var p=document.getElementById('startup');if(p)p.textContent=t;}
  function unzip(b64){var bin=atob(b64),n=bin.length,u=new Uint8Array(n);for(var i=0;i<n;i++)u[i]=bin.charCodeAt(i);
    return new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();}
  if(typeof DecompressionStream==='undefined'){say('这个浏览器太旧，打不开游戏。请用最新版的 Chrome、Edge 或 Safari。');return;}
  var names=Object.keys(P.mods),text={},urls={};
  var re=/(\\bfrom\\s*|\\bimport\\s*\\(\\s*|\\bimport\\s+)(['"])([\\w-]+)\\2/g;
  function link(name){
    if(urls[name])return urls[name];
    var src=text[name].replace(re,function(m,pre,q,dep){return text[dep]!==undefined?pre+q+link(dep)+q:m;});
    return urls[name]=URL.createObjectURL(new Blob([src],{type:'text/javascript'}));
  }
  say('正在打开小球世界…');
  var dec=new TextDecoder();
  Promise.all(names.map(function(k){return unzip(P.mods[k]).then(function(b){text[k]=dec.decode(b);});}).concat(
    Object.keys(P.models).map(function(k){return unzip(P.models[k]).then(function(b){(window.UCUG_MODELS=window.UCUG_MODELS||{})[k]=b;});})
  )).then(function(){
    var s=document.createElement('script');s.type='module';s.src=link('entry');document.body.appendChild(s);
  }).catch(function(e){console.error(e);say('游戏没能打开：'+e.message);});
})();
`;
export function buildSplit(out=path.join(folder,'../play')){
  const files=path.join(out,'files');
  fs.rmSync(files,{recursive:true,force:true});fs.mkdirSync(files,{recursive:true});
  const written={};
  const write=(name,body)=>{fs.writeFileSync(path.join(files,name),body);written[name]=Buffer.byteLength(body);};
  for(const [group,mods] of Object.entries(GROUPS)){
    let body='window.UCUG_PACK=window.UCUG_PACK||{mods:{},models:{}};\n';
    for(const [name,file] of Object.entries(mods)){
      let src=read(file);
      if(name==='gltf-loader')src=src.replace('../utils/BufferGeometryUtils.js','geometry-utils');
      body+='UCUG_PACK.mods['+JSON.stringify(name)+']="'+gz(Buffer.from(fix(src)))+'";\n';
    }
    write(group+'.js',body);
  }
  for(const [kind,asset] of Object.entries(MODELS)){
    write('model-'+kind+'.js','window.UCUG_PACK=window.UCUG_PACK||{mods:{},models:{}};\nUCUG_PACK.models.'+kind+'="'+gz(fs.readFileSync(path.join(folder,'../assets/models',asset+'.glb')))+'";\n');
  }
  write('boot.js',BOOT);
  write('game.css','html,body{height:100%;margin:0;overflow:hidden;background:#eef1e6}#startup{font:16px system-ui;color:#344738;padding:2rem}\n'+read('console.css'));
  fs.copyFileSync(path.join(folder,'vendor/THREE-LICENSE.txt'),path.join(files,'THREE-LICENSE.txt'));
  const scripts=[...Object.keys(GROUPS).filter(g=>g!=='entry'),...Object.keys(MODELS).map(k=>'model-'+k),'entry','boot'];
  const page=(title,flag)=>`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><link rel="icon" href="data:,">
<script>window.UCUG_STATIC=1;${flag?'window.UCUG_TUTORIAL_ONLY=1;':''}</script>
<link rel="stylesheet" href="files/game.css"></head>
<body><p id="startup" role="status">小球世界正在苏醒…（第一次打开要等几秒）</p>
${scripts.map(s=>`<script src="files/${s}.js"></script>`).join('\n')}
</body></html>
`;
  fs.writeFileSync(path.join(out,'试玩.html'),page('小球世界 · 试玩',false));
  fs.writeFileSync(path.join(out,'新手教程.html'),page('小球世界 · 新手教程',true));
  const total=Object.values(written).reduce((a,b)=>a+b,0);
  console.log('Split build '+out+' ('+total+' bytes in files/)');
  return written;
}
if(process.argv[1]===fileURLToPath(import.meta.url))buildSplit();
