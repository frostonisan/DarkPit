const rect = el => ['left','top','width','height'].map(k => parseFloat(el.style[k]));
const matrix = el => {
  const m = el.transform.baseVal.consolidate()?.matrix;
  return m && [m.a,m.b,m.c,m.d,m.e,m.f];
};

// Le dessin de référence produit les poses, les courbes et les textures.
// Seul le résultat graphique part au worker. Les cases et les deux voiles
// ne sont jamais lus, capturés ou enregistrés dans la base de la carte.
export async function recordTileScene({images,decor,terrain,lavaLayer,masks,byId}) {
  const svg = decor.querySelector('#engraving');
  const definition = id => svg.getElementById(id);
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
  const cut = id => definition(id).querySelector('path').getAttribute('d');
  const base = raster(terrain);
  const lava = [...lavaLayer.children].map(el => {
    const m = new DOMMatrix(el.style.transform);
    return [m.a,m.b,m.c,m.d,m.e,m.f];
  });
  const ink = [];
  const ref = str => definition(str.slice(5,-1));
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
      const piece=definition(p.id+'-piece');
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
      const symbol=definition(attr('href').slice(1));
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
  for (const el of decor.children) {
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
  const scene={base,lava,flow:lava.length ? texture(byId('flowArt')) : null,magma:cut('magmaClip'),
    dry:cut('dryLand'),sea:cut('seaClip'),patterns,ink,back,front};
  // Les grandes planches de sprites viennent des médias, jamais du stockage.
  const sources=[];
  for (const [image,index] of textures) if (image instanceof HTMLImageElement)
    sources.push({index,src:image.src});
  const bitmaps=await Promise.all(pending);
  return {scene,bitmaps,sources};
}
