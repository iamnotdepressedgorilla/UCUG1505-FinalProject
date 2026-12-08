// Unpacks the gzip'd modules and models, links modules by blob: URLs and starts the game.
(function(){
  var P=window.UCUG_PACK||{mods:{},models:{}};
  function say(t){var p=document.getElementById('startup');if(p)p.textContent=t;}
  function unzip(b64){var bin=atob(b64),n=bin.length,u=new Uint8Array(n);for(var i=0;i<n;i++)u[i]=bin.charCodeAt(i);
    return new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();}
  if(typeof DecompressionStream==='undefined'){say('这个浏览器太旧，打不开游戏。请用最新版的 Chrome、Edge 或 Safari。');return;}
  var names=Object.keys(P.mods),text={},urls={};
  var re=/(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"])([\w-]+)\2/g;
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
