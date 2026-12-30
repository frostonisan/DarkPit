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
  const rect = el => ['left','top','width','height'].map(k => parseFloat(el.style[k]));
  const matrix = el => {
    const m = el.transform.baseVal.consolidate()?.matrix;
    return m && [m.a,m.b,m.c,m.d,m.e,m.f];
  };

  // Le dessin de référence produit les poses, les courbes et les textures.
  // Seul le résultat graphique part au worker. Les cases et les deux voiles
  // ne sont jamais lus, capturés ou enregistrés dans la base de l'atelier.
  async function record(state) {
    const {images, worker} = state;
    const svg = byId('engraving');
    const textures = new Map(), pending = [];
    function texture(el) {
      if (!textures.has(el)) {
        const index = pending.length;
        textures.set(el,index);
        pending.push(createImageBitmap(el));
      }
      return textures.get(el);
    }
    function source(href) {
      const img = images.find(i => i.src === href);
      if (!img) throw new Error('Texture manquante : '+href);
      return texture(img);
    }
    function raster(el) { return {box:rect(el),image:texture(el)}; }
    const cut = id => byId(id).querySelector('path').getAttribute('d');
    const base = raster(byId('terrain'));
    const lava = [...byId('lava').children].map(el => {
      const m = new DOMMatrix(el.style.transform);
      return [m.a,m.b,m.c,m.d,m.e,m.f];
    });
    const ink = [];
    const ref = str => byId(str.slice(5,-1));
    const patterns = {};
    for (const p of svg.querySelectorAll('pattern')) {
      const img = p.querySelector('image');
      const motif = {w:+p.getAttribute('width'),h:+p.getAttribute('height')};
      if (img) {
        motif.image=source(img.getAttribute('href'));
        if (p.hasAttribute('viewBox')) {
          motif.basin=matrix(img);
          motif.size=+img.getAttribute('width');
        }
      } else {
        const piece=byId(p.id+'-piece');
        motif.crop=piece.getAttribute('viewBox').split(',').map(Number);
        motif.image=source(piece.querySelector('image').getAttribute('href'));
      }
      patterns[p.id]=motif;
    }
    const number=(node,attr) => Number(node.getAttribute(attr)??1);
    // Les masques PNG de l'atlas sont déjà calculés. Leurs matrices tiennent
    // compte de l'orientation. Aucun second calcul de frontière dans le worker.
    for (const el of svg.querySelectorAll('path,rect,use')) {
      if (el.closest('defs')) continue;
      const attr = name => el.getAttribute(name);
      const above = el.closest('#materials');
      const opacity=number(el,'opacity')*number(el.parentNode,'opacity');
      if (el.localName==='use') {
        const symbol=byId(attr('href').slice(1));
        const m=matrix(el), w=number(el,'width'),h=number(el,'height');
        ink.push({box:[m[4]-w/2,m[5]-h/2,w,h],flip:m[0]<0,opacity,
          image:source(symbol.querySelector('image').getAttribute('href')),
          crop:symbol.getAttribute('viewBox').split(',').map(Number),land:true});
      } else if (el.localName==='rect') {
        const mask=ref(attr('mask')).querySelector('image');
        const index=pending.length;
        pending.push(masks.get(mask));
        ink.push({box:['x','y','width','height'].map(a=>number(el,a)),mask:index,
          matrix:matrix(mask),pattern:ref(attr('fill')).id,opacity:number(el,'fill-opacity'),land:true});
      } else {
        const {x,y,width,height}=el.getBBox();
        const fill=attr('fill'),pattern=fill?.startsWith('url(') ? ref(fill).id : null;
        ink.push({box:[x,y,width,height],d:attr('d'),matrix:matrix(el),opacity,
          fill:pattern?null:fill,pattern,alpha:number(el,'fill-opacity'),multiply:el.style.mixBlendMode==='multiply',
          sea:!!el.closest('#escarpments'),land:!!above,stroke:attr('stroke'),
          line:number(el,'stroke-width'),dash:attr('stroke-dasharray')?.split(' ').map(Number)});
      }
    }
    const back=[],front=[];
    let behind=true;
    for (const el of byId('decor').children) {
      if (el===svg) continue;
      if (el.id==='tracks') { behind=false;continue; }
      const list=behind?back:front;
      if (el.localName==='canvas') list.push(raster(el));
      else if (el.localName==='div') {
        for (const cv of el.querySelectorAll('canvas')) list.push(raster(cv));
      } else {
        const has=c=>el.classList.contains(c);
        const [id,cols,rows]=has('building')?['districtArt',4,6]:has('zelen')?['zelenArt',3,3]:
          has('underbrush')?['scenery',4,4]:has('summit')?['peakArt',2,2]:
          has('stalagmite')?['calciteArt',4,4]:['reliefArt',8,8];
        const img=byId(id),w=img.naturalWidth/cols,h=img.naturalHeight/rows;
        const [a,b]=el.style.getPropertyValue('--cut').split(' ').map(parseFloat);
        const style=getComputedStyle(el);
        list.push({box:rect(el),image:texture(img),flip:el.style.scale.startsWith('-1'),
          crop:[Math.round(a*(cols-1)/100)*w,Math.round(b*(rows-1)/100)*h,w,h],
          shade:has('landform')&&!has('sand'),filter:style.filter,opacity:+style.opacity,
          cave:has('cavern')||has('stalagmite'),water:parseFloat(el.style.getPropertyValue('--waterline'))/100});
      }
    }
    const scene={base,lava,flow:texture(byId('flowArt')),magma:cut('magmaClip'),
      dry:cut('dryLand'),sea:cut('seaClip'),patterns,ink,back,front};
    // Les grandes planches de sprites viennent des médias, jamais du stockage.
    const sources=[];
    for (const [image,index] of textures) if (image instanceof HTMLImageElement)
      sources.push({index,src:image.src});
    const bitmaps=await Promise.all(pending);
    if (active!==state) { for(const bitmap of bitmaps) bitmap.close();return; }
    worker.postMessage({scene,bitmaps,sources},bitmaps);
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
