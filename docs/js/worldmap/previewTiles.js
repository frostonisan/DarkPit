// Rendu expérimental de l'atelier uniquement. Le jeu garde son propre cycle de vie.
const createPreviewTiles = (map, options) => {
  const local = document.location.protocol === 'file:';
  const capable = !local && typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' &&
    typeof createImageBitmap === 'function' && !!document.createElement('canvas').getContext('bitmaprenderer');
  const enabled = capable && options.get('rendu') !== 'classique';
  const byId = id => document.getElementById(id);
  const label = document.querySelector('.brand .label');
  const link = document.createElement('a');
  link.id = 'tiles-link';
  if (capable) label.replaceChildren(link);
  function describe(seed, template) {
    if (!capable) return;
    const url = new URL(document.URL);
    url.searchParams.set('graine', seed);
    url.searchParams.set('forme', template);
    url.searchParams.set('rendu', enabled ? 'classique' : 'tuiles');
    link.href = url.href;
    const mode = document.createElement('span');
    mode.textContent = enabled ? 'Tuiles · ' : 'Classique · ';
    link.replaceChildren(mode,'Comparer');
    link.title = 'Reprendre cette même carte au jour 1 en mode ' + (enabled ? 'classique' : 'tuiles');
    link.setAttribute('aria-label',link.title);
    // Recharger la page retrouve le même tirage. Générer continue le paquet de familles.
    url.searchParams.set('rendu', enabled ? 'tuiles' : 'classique');
    history.replaceState(null, '', url);
  }
  if (!enabled) return {describe};

  const workerURL = new URL('./tilePainter.js', document.currentScript.src);
  const side = 576;
  let active;
  const masks=new WeakMap();
  function captureMask(el,field) {
    if (!active) return false;
    masks.set(el,createImageBitmap(field));
    return true;
  }
  async function record(state) {
    const {recordTileScene}=await import('./tileScene.js');
    if (active!==state) return;
    const message=await recordTileScene({images:state.images,decor:byId('decor'),
      terrain:byId('terrain'),lavaLayer:byId('lava'),masks,byId});
    if (active!==state) {
      for (const bitmap of message.bitmaps) bitmap.close();
      return;
    }
    state.worker.postMessage(message,message.bitmaps);
  }

  function layer() {
    const el=document.createElement('div');
    el.className='baked';
    return el;
  }
  function show(state) {
    if (!state.keys.every(k=>state.cache.has(k))) return;
    const {cache,keys}=state;
    if (!state.layers) {
      const tracks=byId('tracks');
      state.layers=[layer(),layer()];
      byId('decor').replaceChildren(state.layers[0],tracks,state.layers[1]);
      byId('terrain').width=byId('terrain').height=1;
      byId('lava').replaceChildren();
    }
    for (const [k,pair] of cache) if (!keys.includes(k)) for (const cv of pair) cv.remove();
    for (const key of keys) {
      const pair=cache.get(key);
      cache.delete(key);cache.set(key,pair);
      pair.forEach((canvas,i)=>{ if(!canvas.parentNode) state.layers[i].append(canvas); });
    }
    // Une seule projection. Les secteurs visibles puis les plus récents
    // ont priorité. Restituer les surfaces évincées au navigateur.
    let pixels=0;
    for (const [key,pair] of [...cache].reverse()) {
      pixels+=pair.reduce((n,cv)=>n+cv.width*cv.height,0);
      if (pixels>20e6 && !keys.includes(key)) {
        for (const cv of pair) cv.width=0;
        cache.delete(key);
      }
    }
    map.dataset.tiles=String(keys.length);
    map.dataset.bake='ready';
  }
  function move() {
    const state=active;
    if (!state?.worker || !state.view.z) return;
    const {terrain:{bounds:b},view:{x,y,z}}=state;
    const inside=map.matches('.inside-cave,.overview');
    const scale=z>1?2:z<.48 ? .5 : 1;
    const w=map.clientWidth,h=map.clientHeight;
    const x0=Math.floor(b.x0),y0=Math.floor(b.y0);
    const cols=Math.ceil((b.w+1)/side),rows=Math.ceil((b.h+1)/side);
    const left=Math.max(0,Math.floor(((-x-96)/z-x0)/side));
    const top=Math.max(0,Math.floor(((-y-96)/z-y0)/side));
    const right=Math.min(cols,Math.ceil(((w-x+96)/z-x0)/side));
    const bottom=Math.min(rows,Math.ceil(((h-y+96)/z-y0)/side));
    const signature=[left,top,right,bottom,scale,inside].join('/');
    if (signature===state.signature) return;
    state.signature=signature;
    const tasks=[];
    state.keys=[];
    for (let j=top;j<bottom;j++) for(let i=left;i<right;i++) {
      const key=[i,j,scale,+inside].join('/');
      const tx=x0+i*side,ty=y0+j*side;
      state.keys.push(key);
      if (!state.cache.has(key)) tasks.push({key,x:tx,y:ty,side,scale,inside,slot:i%6+6*(j%4),
        order:Math.hypot((tx+side/2)*z+x-w/2,(ty+side/2)*z+y-h/2)});
    }
    // Changer de face (surface, grotte ou vue générale) ne doit jamais
    // révéler la mer ni une ancienne grotte sous les nouvelles cases.
    if (tasks.length && state.inside!==inside) delete map.dataset.tiles;
    state.inside=inside;
    map.dataset.bake='busy';
    state.worker.postMessage({tasks:tasks.sort((a,b)=>a.order-b.order),id:state.id});
    if (!tasks.length && state.drawn) show(state);
  }
  async function prepare({terrain,view,images,paint,restore}) {
    active?.worker?.terminate();
    const id=[terrain.seed,map.dataset.landscape,terrain.bounds.w,terrain.bounds.h,
      map.classList.contains('portrait')].join('-');
    const state=active={id,terrain,view,images,cache:new Map()};
    map.dataset.bake='busy';
    delete map.dataset.tiles;
    delete map.dataset.cache;
    const fallback=err=>{
      if (active!==state) return;
      console.warn('Retour au rendu classique de l’atlas',err);
      active=null;state.worker?.terminate();
      paint();map.dataset.bake='fallback';
      link.textContent='Classique · secours';
    };
    try {
      await Promise.all(images.map(img=>img.decode()));
      if (active!==state) return;
      const worker=state.worker=new Worker(workerURL);
      worker.onerror=e=>fallback(e.message);
      worker.onmessage=async({data})=>{
        if (active!==state) return;
        try {
          if (data.sources) {
            const originals=await Promise.all(data.sources.map(({src})=>{
              const image=images.find(img=>img.src===src);
              if (!image) throw Error('Planche modifiée');
              return createImageBitmap(image);
            }));
            if (active===state) worker.postMessage({originals},originals);
            else originals.forEach(image=>image.close());
            return;
          }
          if (data.miss) {
            map.dataset.cache=state.drawn?'partiel':'nouveau';
            paint();
            const recorded=record(state);
            if (state.layers) {
              byId('decor').replaceChildren(state.layers[0],byId('tracks'),state.layers[1]);
              byId('terrain').width=1;
              byId('lava').replaceChildren();
            }
            state.drawn=true;
            await recorded;
            return;
          }
          if (data.error) throw Error(data.error);
          if (!state.drawn) {
            byId('decor').replaceChildren();
            restore();state.drawn=true;
            map.dataset.cache='mémoire';
          }
          const {x,y,side,key}=data.tile;
          if (state.cache.has(key) || !state.keys.includes(key)) {
            data.layers.forEach(layer=>layer.close());
            return;
          }
          const pair=data.layers.map(bitmap=>{
            const cv=document.createElement('canvas');
            cv.width=bitmap.width;cv.height=bitmap.height;
            cv.getContext('bitmaprenderer').transferFromImageBitmap(bitmap);
            Object.assign(cv.style,{left:x+'px',top:y+'px',width:side+'px',height:side+'px'});
            return cv;
          });
          state.cache.set(key,pair);
          show(state);
        } catch(e) {fallback(e);}
      };
      move();
    } catch(e) {fallback(e);}
  }
  return {describe,prepare,move,captureMask};
};
