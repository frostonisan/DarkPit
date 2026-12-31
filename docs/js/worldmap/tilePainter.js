// Dessin commun à la campagne et à l'atelier. Chaque
// secteur contient un sol et un premier plan, sans piste ni état de jeu.
let scene, bitmaps, queue=[], busy=false, waiting=false, id;
const patterns=new Map();
const surface=(size,h=size)=>new OffscreenCanvas(size,h);
const context=canvas=>canvas.getContext('2d');
const move=(ctx,m)=>{ if(m) ctx.transform(...m); };
const applies=(item,tile)=>{
  const [x,y,w,h]=item.box;
  return x+w+8>tile.x && x-8<tile.x+tile.side && y+h+8>tile.y && y-8<tile.y+tile.side;
};
function prepare(scene) {
  for (const name of ['dry','magma','sea']) scene[name]=new Path2D(scene[name]);
  for (const item of scene.ink) if (item.d) item.d=new Path2D(item.d);
}
function texture(ctx,key) {
  if(patterns.has(key)) return patterns.get(key);
  const {w,h,image,crop}=scene.patterns[key];
  let src=bitmaps[image];
  if(crop) {
    const patch=surface(2*w,2*h),p=context(patch);
    p.translate(w,h);
    for(const a of [-1,1]) for(const b of [-1,1]) {
      p.save();p.scale(a,b);p.drawImage(src,...crop,0,0,w,h);p.restore();
    }
    src=patch;
  }
  const pattern=ctx.createPattern(src,'repeat');
  pattern.setTransform(new DOMMatrix().scale(w/src.width,h/src.height));
  patterns.set(key,pattern);
  return pattern;
}
function pose(ctx,tile) {
  ctx.scale(tile.scale,tile.scale);
  ctx.translate(-tile.x,-tile.y);
}
function picture(ctx,item) {
  const [x,y,w,h]=item.box;
  ctx.save();
  ctx.translate(x+(item.flip?w:0),y);
  if(item.flip)ctx.scale(-1,1);
  ctx.globalAlpha=item.opacity??1;
  if(item.shade) {
    ctx.save();
    ctx.translate(.51*w,.79*h);
    ctx.scale(.49*w,.16*h);
    const shade=ctx.createRadialGradient(0,0,0,0,0,1);
    shade.addColorStop(0,'#21160f88');shade.addColorStop(1,'#21160f00');
    ctx.fillStyle=shade;ctx.fillRect(-1,-1,2,2);
    ctx.restore();
  }
  if(item.filter && item.filter!=='none')ctx.filter=item.filter;
  const src=bitmaps[item.image];
  if(item.crop)ctx.drawImage(src,...item.crop,0,0,w,h);
  else ctx.drawImage(src,0,0,w,h);
  if(item.water) {
    ctx.globalAlpha=.52;
    const axis=item.water*h;
    ctx.translate(0,axis);ctx.transform(1,0,.07,-.58,0,0);
    ctx.drawImage(src,...item.crop,0,-axis,w,h);
  }
  ctx.restore();
}
function stroke(ctx,item) {
  ctx.save();
  move(ctx,item.matrix);
  if(item.pattern||item.fill) {
    ctx.globalAlpha=item.opacity*item.alpha;
    if(item.multiply)ctx.globalCompositeOperation='multiply';
    const p=scene.patterns[item.pattern];
    if(p?.basin) {
      const [x,y,w,h]=item.box;
      ctx.clip(item.d,'evenodd');ctx.translate(x,y);ctx.scale(w,h);
      move(ctx,p.basin);ctx.drawImage(bitmaps[p.image],-p.size/2,-p.size/2,p.size,p.size);
    } else {
      ctx.fillStyle=item.pattern ? texture(ctx,item.pattern):item.fill;
      ctx.fill(item.d,'evenodd');
    }
  }
  if(item.stroke) {
    ctx.globalAlpha=item.opacity;
    ctx.lineWidth=item.line;ctx.strokeStyle=item.stroke;
    if(item.dash)ctx.setLineDash(item.dash);
    ctx.stroke(item.d);
  }
  ctx.restore();
}
// Un seul petit tampon de fondu par résolution, hors des canevas publiés.
let scratch;
function material(ctx,item,tile) {
  const n=ctx.canvas.width;
  if(scratch?.width!==n) scratch=surface(n);
  const s=context(scratch);
  s.clearRect(0,0,n,n);s.save();pose(s,tile);
  s.fillStyle=texture(s,item.pattern);
  s.fillRect(...item.box);
  s.globalCompositeOperation='destination-in';
  move(s,item.matrix);
  s.drawImage(bitmaps[item.mask],0,0);
  s.restore();
  ctx.save();ctx.resetTransform();ctx.globalAlpha=item.opacity;
  ctx.drawImage(scratch,0,0);ctx.restore();
}
function ground(ctx,tile) {
  if(scene.lava.length) {
    ctx.save();ctx.clip(scene.magma,'evenodd');
    for(const m of scene.lava) {
      ctx.save();move(ctx,m);
      ctx.drawImage(bitmaps[scene.flow],0,0,1002,1002);
      ctx.fillStyle='#39170e23';ctx.fillRect(0,0,1002,1002);ctx.restore();
    }
    ctx.restore();
  }
  picture(ctx,scene.base);
  ctx.lineJoin=ctx.lineCap='round';
  let clip;
  for(const item of scene.ink) {
    if(!applies(item,tile))continue;
    const next=item.land ? scene.dry:item.sea ? scene.sea:null;
    if(next!==clip) {
      if(clip)ctx.restore();
      if(next){ctx.save();ctx.clip(next,'evenodd');}
      clip=next;
    }
    if(item.mask!==undefined)material(ctx,item,tile);
    else if(item.d)stroke(ctx,item);
    else picture(ctx,item);
  }
  if(clip)ctx.restore();
}
function paint(tile,front) {
  const canvas=surface(tile.side*tile.scale),ctx=context(canvas);
  ctx.imageSmoothingQuality='medium';
  pose(ctx,tile);
  if(!front)ground(ctx,tile);
  for(const item of front?scene.front:scene.back) {
    if((!item.cave || tile.inside) && applies(item,tile))picture(ctx,item);
  }
  return canvas;
}

// Une seule projection persistante pour le laboratoire. Une révision
// différente invalide les images après modification du dessin ou des médias.
// Aucun stockage en mode classique. Une erreur de quota ne bloque pas la carte.
const revision='3/';
let databaseReady;
function openCache(campaign) {
  return new Promise(resolve=>{
    try {
      const req=indexedDB.open(campaign?'darkpit-map-tiles':'darkpit-index17-tiles',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('tiles');
      req.onerror=req.onblocked=()=>resolve(null);
      req.onsuccess=()=>resolve(req.result);
    } catch {resolve(null);}
  });
}
async function store(key,content) {
  const database=await databaseReady;
  if(!database)return;
  return new Promise(resolve=>{
    try {
      const tx=database.transaction('tiles',content?'readwrite':'readonly');
      const table=tx.objectStore('tiles');
      const req=content?table.put(content,key):table.get(key);
      tx.oncomplete=()=>resolve(req.result);
      tx.onabort=tx.onerror=()=>resolve();
    } catch {resolve();}
  });
}
let source, replay, current, saved=0;
// 24 secteurs au plus. Les coordonnées restent dans la valeur du slot
// pour ne pas accumuler d'anciennes parties et de variantes de zoom.
async function read(tile, campaign=false) {
  const value=await store(tile.slot);
  if(value?.id!==id || value.key!==tile.key)return;
  try {
    const images=await Promise.all(value.images.map(blob=>createImageBitmap(blob)));
    if(images.length===2 && images.every(i=>i.width===tile.side*tile.scale && i.height===i.width))
      return campaign ? {key:tile.key,layers:images,images:value.images}:images;
    for(const image of images)image.close();
  }
  catch {return;}
}
async function save(tile,canvases,campaign=false) {
  if(!campaign && !await databaseReady)return;
  const images=await Promise.all(canvases.map(c=>c.convertToBlob({type:'image/png'})));
  // Les mêmes PNG servent à la session, y compris sans IndexedDB.
  if(campaign)postMessage({key:tile.key,images});
  await store(tile.slot,{images,id,key:tile.key});
}
// Conserver aussi les tracés de la projection, pour pouvoir s'écarter du
// premier écran après F5 sans redessiner le continent sur le fil principal.
// Les planches déjà livrées en JPG et PNG sont exclues de ce second lot.
async function saveSource() {
  const data=source;
  source=null;
  if(!data)return;
  const rasters=bitmaps.slice();
  for(const entry of data.sources)rasters[entry.index]=null;
  const pixels=rasters.reduce((n,img)=>img?n+img.width*img.height:n,0);
  if(pixels>36e6)return;
  if(await store('projection',{...data,id,rasters})) await store('current',id);
}
async function pump() {
  if(busy||waiting)return;
  busy=true;
  try {
    while(queue.length) {
      current=queue.shift();
      const tile=current;
      let layers=tile.scale===1 ? await read(tile):null;
      if(!layers) {
        if(!scene) {
          queue.unshift(tile);waiting=true;
          const previous=await store('current')===id ? await store('projection'):null;
          if(previous?.id===id) {
            replay=previous;
            postMessage({sources:previous.sources});
          } else postMessage({miss:true});
          return;
        }
        const canvases=[paint(tile,false),paint(tile,true)];
        if(tile.scale===1 && saved++<24) {
          // La publication n'attend pas l'encodage ni l'écriture sur disque.
          layers=await Promise.all(canvases.map(c=>createImageBitmap(c)));
          postMessage({tile,layers},layers);
          current=null;
          save(tile,canvases).catch(()=>{});
          continue;
        }
        layers=canvases.map(c=>c.transferToImageBitmap());
      }
      postMessage({tile,layers},layers);
      current=null;
    }
    if(source)await saveSource();
  } catch(e) {postMessage({error:e.message});}
  finally {
    busy=false;
    if(queue.length && !waiting) pump();
  }
}
// Dans la campagne, chaque lot est limité aux secteurs explorés à l'écran.
// Le décor entier n'est jamais sérialisé. Renvoyer les manques en une fois
// pour que l'atlas puisse limiter le lavis et ses masques à ces secteurs.
async function campaignBatch(data) {
  if(data.tasks) {
    id=revision+data.id;
    const hits=[],missing=[];
    await Promise.all(data.tasks.map(async tile=>{
      const hit=await read(tile,true);
      if(hit) hits.push(hit);
      else missing.push(tile);
    }));
    queue=missing;
    postMessage({hits},hits.flatMap(hit=>hit.layers));
    if(!missing.length)postMessage({finished:true});
    return;
  }
  scene=data.scene;
  bitmaps=data.bitmaps;
  prepare(scene);
  const writes=[];
  for(const tile of queue) {
    const canvases=[paint(tile,false),paint(tile,true)];
    const layers=await Promise.all(canvases.map(c=>createImageBitmap(c)));
    postMessage({key:tile.key,layers},layers);
    writes.push({tile,canvases});
  }
  for(const b of bitmaps)b.close();
  scene=bitmaps=scratch=null;
  patterns.clear();
  // L'écran est complet avant l'encodage. Ne pas lancer tous les PNG
  // simultanément sur un appareil à mémoire limitée.
  while(writes.length) {
    await Promise.all(writes.splice(0,3).map(({tile,canvases})=>save(tile,canvases,true).catch(()=>{})));
  }
  postMessage({finished:true});
}
self.onmessage=({data})=>{
  databaseReady??=openCache(data.campaign);
  if(data.campaign) {
    campaignBatch(data).catch(e=>postMessage({error:e.message}));
    return;
  }
  if(data.scene) {
    source={scene:structuredClone(data.scene),sources:data.sources};
    scene=data.scene;bitmaps=data.bitmaps;prepare(scene);waiting=false;
  } else if(data.originals) {
    scene=replay.scene;bitmaps=replay.rasters;
    replay.sources.forEach(({index},i)=>{bitmaps[index]=data.originals[i];});
    replay=null;prepare(scene);waiting=false;
  } else {
    queue=data.tasks.filter(tile=>waiting||tile.key!==current?.key);
    id=revision+data.id;
  }
  pump();
};
