// Le même atlas sert à la campagne et à la page d'essai ouverte en file://.
// Le propriétaire fournit les actions de jeu. Aucun calcul de combat ni
// aucune sauvegarde ne sont exécutés pendant le dessin du terrain.
const atlasDirectory = new URL('../../media/worldmap/',document.currentScript.src);
const atlasImage = file => new URL(file,atlasDirectory).href;
const atlasMarkup = `<svg width="0" height="0" style="position:absolute" aria-hidden="true">
  <defs>
    <radialGradient id="beaconGlow">
      <stop stop-color="#ffc368" stop-opacity=".36"/>
      <stop offset="1" stop-color="#fab74d" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="clearing">
      <stop offset=".54" stop-color="black"/>
      <stop offset="1" stop-color="black" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="tunnels"><path id="tunnelOpenings" clip-rule="evenodd"/></clipPath>
    <mask id="refugeMask" x="0" y="0" width="1" height="1" mask-type="luminance">
      <rect style="width:var(--game-width,100vw);height:var(--game-height,100vh)" fill="white"/>
      <g id="clearings" fill="url(#clearing)"></g>
    </mask>
    <symbol id="compass" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 0v3m0 18v3M0 12h3m18 0h3M16 7l-2.5 6.5L7 17l3-7Z"/></symbol>
    <symbol id="sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.5"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/></symbol>
    <symbol id="moon" viewBox="0 0 24 24"><path d="M20.5 14A9 9 0 0 1 10 3a9 9 0 1 0 10.5 11Z"/><path d="M17 3v6m-3-3h6"/></symbol>
    <symbol id="heart" viewBox="0 0 24 24"><path fill="currentColor" d="M12 21 3 12C-3 5 7 0 12 7c5-7 15-2 9 5Z"/></symbol>
    <symbol id="crystal" viewBox="0 0 24 24"><path d="m12 1 8 10-8 12-8-12Z"/><path d="m12 1 3 10-3 12-3-12ZM4 11h16"/></symbol>
    <symbol id="mistIcon" viewBox="0 0 24 24"><path d="M3 5h14m-9 5h14M1 15h15m-9 5h13"/></symbol>
    <symbol id="cross" viewBox="0 0 24 24"><path d="M3 3l4 1 13 16m-6-2 4-4M3 3l1 4 6 6M21 3l-4 1-3 4m7-5-1 4L4 20m2-6 4 4"/></symbol>
    <symbol id="crown" viewBox="0 0 24 24"><path d="m2 6 5 4 5-7 5 7 5-4-3 11H5ZM6 21h12"/></symbol>
    <symbol id="flame" viewBox="0 0 24 24"><path d="M12 22c-6 0-10-6-6-12l2 3c3-3 4-6 3-11 13 10 9 20 1 20Z"/><path d="M12 22c-3-2-2-5 1-8 2 4 3 6-1 8Z"/></symbol>
    <symbol id="reset" viewBox="0 0 24 24"><path d="M3 5v6h6M3 11a9 9 0 1 1 2 7"/></symbol>
    <symbol id="question" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5"/><path d="M9 9a3 3 0 1 1 5 2c-1.6 1-2 1.6-2 3m0 3h.01"/></symbol>
    <symbol id="check" viewBox="0 0 24 24"><path d="m4 12 5 5L20 6"/></symbol>
    <symbol id="lock" viewBox="0 0 24 24"><rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3"/></symbol>
    <symbol id="backtrack" viewBox="0 0 24 24"><path d="M9 4 3 10l6 6M3 10h13a5 5 0 0 1 0 10h-3"/></symbol>
    <symbol id="book" viewBox="0 0 24 24"><path d="M5 19c0-1.5 1-2 3-2h12V3H8C6 3 5 4 5 6v13c0 1 1 2 3 2h12v-4M10 8h6m-6 4h4"/></symbol>
    <symbol id="focus" viewBox="0 0 24 24"><circle cx="12" cy="12" r="7"/><path d="M12 1v6m0 10v6M1 12h6m10 0h6"/><circle cx="12" cy="12" r="1"/></symbol>
    <symbol id="plus" viewBox="0 0 24 24"><path d="M4 12h16M12 4v16"/></symbol>
    <symbol id="minus" viewBox="0 0 24 24"><path d="M4 12h16"/></symbol>
    <symbol id="eye" viewBox="0 0 24 24"><path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3.5"/></symbol>
    <symbol id="junction" viewBox="0 0 24 24"><path d="M13 3h7v18h-7M3 12h13m-5-5 5 5-5 5"/></symbol>
  </defs>
</svg>
<img hidden id="engravings" alt="">
<img hidden id="groves" alt="">
<img hidden id="scenery" data-sheet="gravures-paysage.png" alt="">
<img hidden id="towns" alt="">
<img hidden id="caverns" alt="">
<img hidden id="ramparts" alt="">
<img hidden id="wallArt" data-sheet="gravures-remparts.png" alt="">
<img hidden id="pavingArt" data-sheet="gravures-dallage.jpg" alt="">
<img hidden id="calciteArt" data-sheet="gravures-stalagmites.png" alt="">
<img hidden id="climates" alt="">
<img hidden id="districtArt" data-sheet="gravures-quartiers.png" alt="">
<img hidden id="reliefArt" data-sheet="gravures-terroirs.png" alt="">
<img hidden id="soilArt" data-sheet="gravures-sol.jpg" alt="">
<img hidden id="fringeArt" data-sheet="gravures-lisieres.png" alt="">
<img hidden id="fringeGround" data-sheet="gravures-confins-sol.jpg" alt="">
<img hidden id="beltArt" data-sheet="gravures-ecotones.png" alt="">
<img hidden id="trackArt" data-sheet="gravures-chemins.png" alt="">
<img hidden id="stoneTracks" data-sheet="gravures-pistes.png" alt="">
<img hidden id="earthTracks" data-sheet="gravures-sentiers.png" alt="">
<img hidden id="bridgeArt" data-sheet="gravures-ponts.png" alt="">
<img hidden id="northBridgeArt" data-sheet="gravures-ponts-nord.png" alt="">
<img hidden id="footbridgeArt" data-sheet="gravures-passerelles.png" alt="">
<img hidden id="viaductArt" data-sheet="gravures-viaducs.png" alt="">
<img hidden id="northViaductArt" data-sheet="gravures-viaducs-nord.png" alt="">
<img hidden id="timberArt" data-sheet="gravures-pontons.png" alt="">
<img hidden id="riverArt" data-sheet="gravures-berges.png" alt="">
<img hidden id="coastArt" data-sheet="gravures-littoral.png" alt="">
<img hidden id="fractureArt" data-sheet="gravures-fractures.png" alt="">
<img hidden id="impactArt" data-sheet="gravures-impact.jpg" alt="">
<img hidden id="seaArt" data-sheet="gravures-mer.jpg" alt="">
<img hidden id="cliffArt" data-sheet="gravures-falaise.jpg" alt="">
<img hidden id="zelenArt" data-sheet="gravures-zelen.png" alt="">
<img hidden id="peakArt" data-sheet="gravures-sommets.png" alt="">
<img hidden id="flowArt" data-sheet="coulees.jpg" alt="">
<main id="map" aria-label="Carte de campagne" tabindex="0">
  <div id="world">
    <div id="lava" aria-hidden="true"></div>
    <canvas id="terrain" aria-hidden="true"></canvas>
    <div id="decor" aria-hidden="true"></div>
    <svg id="roads" aria-hidden="true"></svg>
    <canvas id="massif" aria-hidden="true"></canvas>
    <div id="sites"></div>
  </div>
  <div id="mist" aria-hidden="true"><div id="clouds"><div id="deepFog"></div></div></div>
  <div id="survey" aria-hidden="true"><canvas id="uncharted"></canvas></div>
  <div id="landmarks">
    <svg id="memory" aria-hidden="true"></svg>
    <svg id="route-preview" aria-hidden="true"></svg>
  </div>
  <div class="overlay">
    <div class="readout"><div class="row"><svg class="icon"><use href="#mistIcon"/></svg>
      <strong id="weather"></strong><span id="forecast" aria-hidden="true"></span>
    </div><small id="sight"></small></div>
    <div class="readout"><div class="row"><svg class="icon"><use href="#cross"/></svg>
      <strong id="enemy"></strong></div><small id="enemyXP"></small></div>
  </div>
  <div class="margins" aria-hidden="true"></div>
  <div id="controls">
    <button id="neighbors" aria-controls="landmarks" aria-pressed="false" hidden>Repérer les voisins</button>
    <div class="hint">Cliquer sur une case pour l’examiner · Glisser pour déplacer · Molette pour zoomer</div>
    <div class="legend">
      <strong id="landscape"></strong>
      <svg class="icon"><use href="#compass"/></svg>Armée
      <svg class="icon"><use href="#cross"/></svg>Combat
      <b>!</b> Événement <b>?</b> Inconnu
      <svg class="icon"><use href="#check"/></svg>Conquis
      <i class="islet"></i>Enclave<i class="solitary"></i>Solitaire
    </div>
    <div class="tools">
      <button id="out" aria-label="Dézoomer"><svg class="icon"><use href="#minus"/></svg></button>
      <span id="scale"></span>
      <button id="in" aria-label="Zoomer"><svg class="icon"><use href="#plus"/></svg></button>
      <button id="center" title="Recentrer la carte" aria-label="Recentrer la carte"><svg class="icon"><use href="#focus"/></svg></button>
    </div>
  </div>
</main>
`;

const mountCampaignMap = (root, createController, viewport) => {
const footer=root.querySelector(':scope > footer');
if (footer) footer.insertAdjacentHTML('beforebegin',atlasMarkup);
else root.insertAdjacentHTML('beforeend',atlasMarkup);
const $=id=>root.querySelector('#'+id);
const map=$('map');
const routePreview=$('route-preview');
const model=createGeography(locationNest,mapSettings,siteAtlas);
const { clamp, settings, regions, extensionSheets, inkRandom, pointOnTrail, coastDistances, motifVariant, floorType, terrainGrain, belt }=model;
const game={};
let visible,reachable;
// Le laboratoire fait immédiatement son tirage complet. Le jeu ne demande
// les planches et les sols d'une région qu'à l'approche de sa lisière.
const sheets=[...root.querySelectorAll('img[data-sheet]')];
const imageStyles={reliefArt:'--features',peakArt:'--peaks',scenery:'--plants',
  zelenArt:'--willows',districtArt:'--districts',calciteArt:'--calcite',flowArt:'--magma'};
function requestSheets(ids) {
  const requested=[];
  for (const image of sheets) {
    if (ids && !ids.has(image.id)) continue;
    if (!image.src) image.src=atlasImage(image.dataset.sheet);
    requested.push(image);
  }
  return requested;
}
// Aucune écriture du fond ou des planches visibles pendant les pauses
// de drawTerrain. Les canevas et les images passent à l'écran ensemble.
function publishSheets() {
  for (const [id,style] of Object.entries(imageStyles)) {
    const layer=$(id==='flowArt'?'lava':'decor'),img=$(id);
    if (img.naturalWidth) layer.style.setProperty(style,'url("'+img.src+'")');
    else layer.style.removeProperty(style);
  }
  const sea=$('seaArt');
  if (sea.naturalWidth) {
    map.style.backgroundImage='url("'+sea.src+'")';
    map.style.backgroundBlendMode='normal';
  } else if (viewport) {
    map.style.backgroundImage='';
    map.style.backgroundBlendMode='';
  }
}
if (!viewport) requestSheets();
else if (viewport.preparation) waitForImages(requestSheets(viewport.initialSheets));
if (!viewport) map.style.setProperty('--atlas','url("'+atlasImage('worldmap.jpg')+'")');
const icon = name => '<svg class="icon" aria-hidden="true"><use href="#'+name+'"/></svg>';
// Papier des terres et fond de repli quand la mer manque à la copie locale.
function makePaper() {
  const random=inkRandom(1701);
  const tile=grainTile(random,noise=>{
    const grey=224+noise*.28+(random()-.5)*22;
    return [grey+11,grey,grey-22];
  });
  const ctx=tile.getContext('2d');
  ctx.fillStyle='#352519';
  ctx.globalAlpha=.11;
  for (let i=0;i<tile.width;i+=256) {
    ctx.fillRect(i,0,1,tile.height);ctx.fillRect(0,i,tile.width,1);
    for (let j=0;j<tile.height;j+=256) {
      ctx.fillRect(i-4,j,9,1);ctx.fillRect(i,j-4,1,9);
    }
  }
  if (!viewport) map.style.backgroundImage='url('+tile.toDataURL()+')';
  return tile;
}
function drawWaters(decor,terrain,project,grid) {
  // Un ruban orienté par liaison, en dessous des arbres et des portes.
  // La surface totale est bornée, même pour les continents très étirés.
  const layer=document.createElement('div');
  layer.id='tracks';
  const inverse=grid.inverse();
  let materials,sheets;
  const tracks=area?.tracks ?? terrain.trails.map(trail=>projectTrack(trail,terrain,project,inverse));
  const reuse=area?.batch && map.dataset.render==='tiles' && !map.classList.contains('new-terrain');
  if (area) for (const trail of terrain.trails) {
    if (!reuse || trail.ink.state==null) trail.ink.canvas=null;
  }
  const pixels=tracks.reduce((sum,t)=>sum+t.w*t.h,0);
  const density=Math.min(2,Math.sqrt(12e6/pixels));
  for (const track of tracks) {
    const {trail,w,h,top,cos,sin,points}=track;
    const scale=Math.min(density,4000/Math.max(w,h));
    const existing=trail.ink.canvas;
    // Le tracé et les ponts sont fixes. Le halo et l'accès restent pilotés
    // par drawRoutes, y compris si la piste quitte la fenêtre de la caméra.
    if (reuse && existing?.width===Math.floor(w*scale) && existing.height===Math.floor(h*scale)) {
      layer.append(existing);
      continue;
    }
    const spans=terrain.bridges.filter(b=>b.trail===trail);
    const canvas=document.createElement('canvas');
    canvas.width=Math.floor(w*scale);canvas.height=Math.floor(h*scale);
    canvas.dataset.link=trail.a.id+'-'+trail.b.id;
    canvas.dataset.bridges=spans.map(s=>s.kind).join(' ');
    const x=trail.a.x-36*cos-top*sin,y=trail.a.y-36*sin+top*cos;
    Object.assign(canvas.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px',
      transform:'matrix('+[cos,sin,-sin,cos,0,0]+')'});
    const ctx=canvas.getContext('2d');
    ctx.scale(canvas.width/w,canvas.height/h);
    // Revenir au repère de la carte pour choisir la vue du pont d'après
    // sa pente à l'écran, indépendamment de la rotation du ruban.
    ctx.transform(cos,-sin,sin,cos,36,-top);
    ctx.translate(-trail.a.x,-trail.a.y);
    ctx.lineJoin='round';ctx.lineCap='round';
    const random=inkRandom(terrain.seed^Math.imul(trail.a.id+1,331)^Math.imul(trail.b.id+1,7567));
    paintFootpath(ctx,points,spans,materials ??= trailMaterials(),random);
    for (const span of spans) paintBridge(ctx,span,project,points,sheets ??= bridgeSheets());
    trail.ink.canvas=canvas;
    canvas.hidden=trail.ink.state==null;
    canvas.className=trail.ink.state||'';
    layer.append(canvas);
  }
  decor.append(layer);
}

// Décaler un peu la terre dans la trouée laissée par les arbres. À la
// rencontre des berges, le tracé rejoint exactement l'axe du pont.
function projectTrack(trail,{cols,res,u0,v0,bank,distance,surface,belts,factor,floor,soil},project,inverse) {
  const {a,b}=trail,dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy);
  const cos=dx/length,sin=dy/length,count=Math.ceil(length/4);
  const points=[],phase=motifVariant(a)*41+b.id*1.53;
  let low=0,high=0;
  for (let k=0;k<=count;k++) {
    const t=k/count,{u,v}=pointOnTrail(trail,t);
    const col=(u-u0)*res,row=(v-v0)*res,i=Math.round(col)+cols*Math.round(row);
    const p=project(u,v),d=t*length;
    const free=floor[i]>floorType.rock ? 0:clamp((Math.min(bank[i],distance[i])-1)/5,0,1);
    const sway=free*Math.min(1,d/65,(length-d)/65)*
      (4*Math.sin(d*(.016+.005*Math.cos(phase))+phase)+1.2*Math.sin(d*.044+phase*.6)+.32*Math.sin(d*.097));
    const x=p.x-sin*sway,y=p.y+cos*sway;
    const offset=(y-a.y)*cos-(x-a.x)*sin;
    low=Math.min(low,offset);high=Math.max(high,offset);
    // Sonder la piste après son décalage. Le sol visible distingue le camp,
    // le Trône et la Citadelle et conserve le biome hôte des solitaires.
    const uCell=inverse.a*x+inverse.c*y+inverse.e,vCell=inverse.b*x+inverse.d*y+inverse.f;
    const cell=Math.round(uCell/factor)+Math.round(vCell/factor)*(cols/factor);
    const index=Math.round(uCell)+Math.round(vCell)*cols;
    const rank=floor[index]===floorType.rock ? 10:surface[cell];
    const width=(28+1.6*Math.sin(d*.034+phase)+.68*Math.sin(d*.068+phase))*(.8+.2*Math.abs(sin));
    // Dans les deux marais, les planches franchissent les creux. Les
    // portions de sol ferme restent des sentiers de tourbe entre les bois.
    const peat=(rank===6 || rank===7) && (soil[index]||0)+16*Math.cos(d*.029+phase)>9;
    points.push({x,y,width,peat,belt:rank===1 ? belts[cell]:0,rank:regions[rank] ? rank:points.at(-1)?.rank ?? a.rank});
  }
  return {trail,cos,sin,points,w:Math.ceil(length+72),top:low-36,h:Math.ceil(high-low+72)};
}

// Une seule préparation pour toutes les liaisons de la projection. Chaque
// bande est réduite à trois fois sa taille de jeu, puis libérée après le
// dessin des pistes. Aucun travail au changement de zoom ou de visibilité.
function trailMaterials() {
  const stone=$('stoneTracks'),earth=$('earthTracks'),base=$('trackArt');
  // Image, rectangle source (x, y, largeur, hauteur), longueur du motif
  // sur le chemin, largeur relative, teinte du sol, rangée de secours.
  const paths={
    homecamp: [base,  0, 38,1536,219,228,1,   .12,0],
    lande:    [earth, 0, 12,1536,170,210,1,   .10,2],
    gravel:   [base,  0,285,1536,219,207,.91, .21,1],
    village:  [earth, 0,187,1536,166,235,1.08,.07,0],
    prison:   [stone,76,193,1425,171,174,.91, .16,1],
    grotte:   [stone, 0,366,1536,163,188,.91, .15,1],
    forest:   [earth, 0,356,1536,165,204,1,   .22,0],
    marecage: [earth,147,526,1246,162,210,.88,.18,3],
    zelen:    [earth,99,697,1312,160,192,.89, .22,3],
    desert:   [earth, 0,867,1536,153,242,1.03,.10,2],
    glacier:  [stone, 0,  6,1536,185,145,1,   .04,1],
    magma:    [stone, 0,530,1536,166,180,.94, .08,1],
    citadelle:[stone, 0,699,1536,155,180,.94, .12,0],
    throne:   [stone, 0,859,1536,160,218,1,   .13,0]
  };
  function prepare({classe,wash},peat=false) {
    const [art,x,y,w,h,length,size,tint,row]=peat ? [base,0,779,1536,219,196,1,.29,3]:paths[classe] || paths.homecamp;
    const track={length,size,color:['#b5976a','#968372','#d5aa74','#917053'][row]};
    if (!art.naturalWidth && !base.naturalWidth) return track;
    if (!peat && (classe==='marecage' || classe==='zelen') && base.naturalWidth) {
      track.peat=prepare({classe,wash},true);
    }
    const tile=document.createElement('canvas'),ctx=tile.getContext('2d');
    const width=length*3,height=84;
    tile.width=width+72;tile.height=height;
    ctx.imageSmoothingQuality='high';
    if (art.naturalWidth) ctx.drawImage(art,x,y,w,h,36,0,width,height);
    else ctx.drawImage(base,0,38+row*247,1536,219,36,0,width,height);
    ctx.globalCompositeOperation='source-atop';
    ctx.globalAlpha=tint;ctx.fillStyle=wash;ctx.fillRect(36,0,width,height);
    // Garder les traces et les joints bien nets au centre. Les deux
    // accotements s'effacent plus loin dans la neige et dans le sable.
    const soft=classe==='glacier' || classe==='desert';
    const fade=ctx.createLinearGradient(0,0,0,height);
    const edge=soft ? .34:.19;
    fade.addColorStop(0,'#0000');fade.addColorStop(edge,'#000');
    fade.addColorStop(1-edge,'#000');fade.addColorStop(1,'#0000');
    ctx.globalCompositeOperation='destination-in';ctx.globalAlpha=1;
    ctx.fillStyle=fade;ctx.fillRect(0,0,tile.width,height);
    if (classe==='prison' || classe==='grotte') {
      // L'usure laisse apparaître le pavage de la cour ou le schiste
      // au bord de quelques pierres, sans effacer le milieu de la voie.
      ctx.globalCompositeOperation='destination-out';
      for (let x=36;x<width+36;x+=47) {
        const y=Math.sin(x*.47)>0 ? 0:height;
        const stain=ctx.createRadialGradient(x,y,0,x,y,23+13*Math.cos(x));
        stain.addColorStop(0,'#000b');stain.addColorStop(1,'#0000');
        ctx.fillStyle=stain;ctx.fillRect(x-36,0,72,height);
      }
    }
    // Une marge de chaque côté permet de franchir le raccord au milieu
    // d'un pas sans le tronquer ni décaler les traces suivantes.
    ctx.globalCompositeOperation='source-over';
    ctx.drawImage(tile,width,0,36,height,0,0,36,height);
    ctx.drawImage(tile,36,0,36,height,width+36,0,36,height);
    track.tile=tile;
    return track;
  }
  const materials=regions.map(region=>prepare(region));
  const gravel=prepare({classe:'gravel',wash:'#656568'});
  // Le sentier de tourbe et le gravier restent continus entre deux lieux.
  materials.belts=[null,materials[1],gravel,gravel,materials[6].peat,materials[10]];
  return materials;
}

function paintFootpath(ctx,points,spans,materials,random) {
  // La distance parcourue détermine l'espacement des pas et des dalles,
  // même dans les virages. Le pont recouvre les deux extrémités de piste.
  const line=new Path2D();
  let distance=random()*200;
  for (const [i,p] of points.entries()) {
    const t=i/(points.length-1);
    p.covered=spans.some(s=>t>s.from && t<s.to);
    const path=materials[p.rank];
    p.material=materials.belts[p.belt] ?? (p.peat && path.peat ? path.peat:path);
    if (i) distance+=Math.hypot(p.x-points[i-1].x,p.y-points[i-1].y);
    p.distance=distance;
    if (p.covered) line.moveTo(p.x,p.y);
    else line.lineTo(p.x,p.y);
  }
  ctx.lineCap='butt';
  for (const [width,color] of [[27,'#1816190a'],[21,'#19141918'],[16,'#18172024']]) {
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke(line);
  }
  ctx.lineCap='round';
  // Centrer le fondu sur le changement de sol. Ne pas emprunter la
  // matière sur l'autre rive, même pour une passerelle très courte.
  const weights=new Map();
  for (let i=1;i<points.length;i++) {
    const a=points[i-1],b=points[i];
    if (a.covered && b.covered) continue;
    const step=b.distance-a.distance;
    if (!step) continue;
    const center=(a.distance+b.distance)/2;
    weights.clear();
    let first=i;
    while (first>0 && !points[first-1].covered && center-points[first-1].distance<26) first--;
    for (let j=first;j<points.length;j++) {
      const p=points[j],weight=26-Math.abs(center-p.distance);
      if (p.covered || weight<=0) break;
      weights.set(p.material,(weights.get(p.material)||0)+weight);
    }
    ctx.save();ctx.translate(a.x,a.y);ctx.rotate(Math.atan2(b.y-a.y,b.x-a.x));
    let total=0;
    for (const [{tile,length,size,color},weight] of weights) {
      const width=a.width*size;
      total+=weight;
      ctx.globalAlpha=weight/total;
      if (tile) {
        const from=(a.distance%length)*3+36;
        ctx.drawImage(tile,from-2,0,step*3+4,tile.height,-2/3,-width/2,step+4/3,width);
      } else {
        ctx.fillStyle=color;
        ctx.fillRect(-1,-width*.32,step+2,width*.64);
      }
    }
    ctx.restore();
  }
}

// Coordonnées dans les trois planches. L'axe est le milieu de la
// chaussée aux culées, pas le milieu de l'image avec les piles.
// Les rangées suivent le même ordre : chêne, bois humide, calcaire, basalte.
const bridgeCrops=[
  {side:[5,312,166],north:[13,307,172],short:[0,80,282]},
  {side:[336,302,485],north:[325,298,471],short:[768,80,277]},
  {side:[639,309,776],north:[628,303,779],short:[0,550,721]},
  {side:[957,290,1046],north:[935,310,1080],short:[768,550,725]}
];

// Le sol à chaque culée est celui de la piste, même pour un lieu isolé
// ou une liaison qui traverse une autre région. Dans le doute, conserver
// une structure unique, indépendante du sens de parcours de la liaison.
// Chaque vue indique x, y, largeur, hauteur et axe de passage sur la planche.
// L'ordre donne la priorité entre deux rives différentes.
const palaceBridge={side:[0,1263,1024,273,1398],north:[1260,0,266,1024,1381],backup:2};
const bridgeModels={
  prison:   {side:[0,280,1024,263,402],north:[291,0,244,1024,414],backup:2},
  throne:palaceBridge,
  citadelle:palaceBridge,
  glacier:  {side:[0,12,1024,265,143],north:[20,0,268,1024,164],backup:0},
  magma:    {side:[0,1032,1024,230,1119],north:[1021,0,237,1024,1142],backup:3},
  grotte:   {side:[0,546,1024,240,647],north:[538,0,229,1024,653],backup:3},
  desert:   {side:[0,788,1024,242,899],north:[769,0,251,1024,897],backup:2},
  zelen:    {side:[628,252,626,244,380],north:[927,501,327,753,1078],timber:true,backup:1},
  marecage: {side:[0,252,626,244,377],north:[617,501,305,753,773],timber:true,backup:1},
  village:  {side:[0,16,626,234,137],north:[24,501,290,753,175],timber:true,backup:0},
  forest:   {side:[628,16,626,234,139],north:[320,501,290,753,469],timber:true,backup:0},
  lande:null,homecamp:null
};
const bridgeOrder=Object.keys(bridgeModels);

// Filtrer les petites gravures avant de les incliner pour conserver les
// chaînes et les pas sans crénelage. Les trois demi-planches temporaires
// (1,18 Mpx au total) ne vivent que pendant le dessin de cette projection.
function bridgeSheets() {
  function prepare(id) {
    const sheet=$(id);
    if (!sheet.naturalWidth) return null;
    const tile=document.createElement('canvas'),ctx=tile.getContext('2d');
    tile.width=sheet.naturalWidth/2;tile.height=sheet.naturalHeight/2;
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(sheet,0,0,tile.width,tile.height);
    if (id==='northViaductArt') {
      // Éliminer le voile pâle entre les piles sans lire les pixels en file://.
      ctx.globalCompositeOperation='destination-in';
      for (let i=0;i<3;i++) ctx.drawImage(tile,0,0);
      ctx.globalCompositeOperation='source-over';
      ctx.drawImage(tile,0,0);
    }
    return tile;
  }
  return {timber:prepare('timberArt'),side:prepare('viaductArt'),north:prepare('northViaductArt')};
}

function bridgePrint(classe,north,short,sheets) {
  const model=bridgeModels[classe];
  const art=model?.timber ? sheets.timber:north ? sheets.north:sheets.side;
  if (model && art) {
    const crop=north ? model.north:model.side;
    if (!short && (model.timber || !north)) {
      return {art:model.timber ? $('timberArt'):$('viaductArt'),crop,wood:model.timber};
    }
    return {art,crop:crop.map(n=>n/2),wood:model.timber,half:true};
  }
  // Les planches en chêne du camp et de la pinède servent aussi de
  // secours avec leurs variantes mousse, pierre et basalte.
  const backup=model?.backup ?? 0;
  const {side,north:column,short:cell}=bridgeCrops[backup];
  const crop=north ? [column[0],0,column[1],1254,column[2]]:
    short ? [cell[0],cell[1],768,420,cell[2]]:[0,side[0],1254,side[1],side[2]];
  return {art:north ? $('northBridgeArt'):short ? $('footbridgeArt'):$('bridgeArt'),crop,backup};
}

function bridgeLayout({trail,from,to,kind},project,points) {
  function at(t) {
    const p=pointOnTrail(trail,from+(to-from)*t);
    return project(p.u,p.v);
  }
  const a=at(0),b=at(1),dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy);
  if (length<1) return;
  const start=points[Math.floor(from*(points.length-1))],end=points[Math.ceil(to*(points.length-1))];
  const left=regions[start.rank].classe,right=regions[end.rank].classe;
  // La chaussée sur lave est toujours minérale. Les deux marbres du
  // palais peuvent la franchir si les deux rives ont le même dallage.
  const marble=left===right && (left==='citadelle' || left==='throne');
  const classe=kind==='basalt' && !marble ? 'magma':
    bridgeOrder.find(key=>key===left || key===right) ?? left;
  const north=Math.abs(dy)>Math.abs(dx);
  const short=length<112;
  return {at,dx,dy,length,start,end,classe,north,short,marble};
}

function paintBridge(ctx,span,project,points,sheets) {
  const layout=bridgeLayout(span,project,points);
  if (!layout) return;
  const {at,dx,dy,length,start,end,classe,north,short,marble}=layout;
  const {art,crop,wood,backup,half}=bridgePrint(classe,north,short,sheets);
  const reverse=(north ? dy:dx)<0;
  const count=short ? 2:Math.ceil(length/32);

  // L'ombre s'arrête aux berges. Les talus dessinés sur la planche
  // dépassent un peu sur la terre pour que le raccord reste naturel.
  ctx.save();
  ctx.lineCap='round';
  for (const [width,drop] of [[24,7],[19,6],[14,5]]) {
    ctx.beginPath();
    for (let k=0;k<=count;k++) {
      const p=at(.08+.84*k/count);
      ctx.lineTo(p.x+1,p.y+drop);
    }
    ctx.strokeStyle='#19171332';ctx.lineWidth=width;ctx.stroke();
  }
  if (!art.width) {
    // Conserver la traversée dans une copie locale sans la planche.
    ctx.beginPath();
    for (let k=0;k<=count;k++) {
      const p=at(k/count);
      ctx.lineTo(p.x,p.y);
    }
    ctx.strokeStyle='#382f27';ctx.lineWidth=21;ctx.stroke();
    ctx.strokeStyle=backup<2 ? '#87735c':'#766f66';
    ctx.lineWidth=17;ctx.setLineDash([5,1]);ctx.stroke();
    ctx.restore();
    return;
  }

  // Orienter les gravures sur la courbe. De profil, garder les piles
  // presque d'aplomb. Sur les fortes pentes, utiliser la vue plongeante.
  const reach=Math.max(47,length*(short && !north ? 1.24:1.13)+11);
  const point=k=>{
    const t=.5+(k/count-.5)*reach/length;
    return at(reverse ? 1-t:t);
  };
  const [sx,sy,w,h,axis]=crop;
  let scale;
  if (backup!=null) scale=north ? .146:short ? clamp(.083+length*.00049,.104,.131):.182;
  else if (north) scale=wood ? .16:.18;
  else scale=wood ? clamp(.14+length*.0004,.153,.195):clamp(.15+length*.00042,.17,.225);
  if (half) scale*=2;
  // Garder les mêmes valeurs de lumière que les sentiers sous les arbres.
  if (classe==='forest') ctx.filter='brightness(.77) saturate(.78)';
  else if (classe==='zelen' || classe==='village') ctx.filter='brightness(.83) saturate(.84)';
  else if (classe==='marecage') ctx.filter='brightness(.88) saturate(.73)';
  else if (classe==='homecamp') ctx.filter='sepia(.32) brightness(1.05)';
  for (let k=0;k<count;k++) {
    const p=point(k),q=point(k+1),x=q.x-p.x,y=q.y-p.y;
    const span=Math.hypot(x,y),u=x/span,v=y/span;
    ctx.save();
    if (north) {
      // Pour les petits ponts, raccorder les deux culées sans tasser le pavage.
      const slice=short ? h*(wood ? .36:.265):h/count,top=short ? k*(h-slice):k*slice;
      ctx.transform(v,-u,u,v,p.x,p.y);
      ctx.drawImage(art,sx,sy+top,w,slice,(sx-axis)*scale,-.45,w*scale,span+.9);
    } else {
      const slice=w/count;
      ctx.transform(u,v,-v*.37,1,p.x,p.y);
      ctx.drawImage(art,sx+k*slice,sy,slice,h,-.45,(sy-axis)*scale,span+.9,h*scale);
    }
    ctx.restore();
  }
  ctx.restore();

  // Le sable, la neige ou la tourbe débordent de chaque rive sur le
  // début du tablier. L'allée du Trône se prolonge entre les deux dorures.
  const royal=marble && classe==='throne';
  const steps=Math.ceil(reach/4);
  for (let i=0;i<steps;i++) {
    const t=(i+.5)/steps,d=Math.min(t,1-t)*reach;
    const bank=t<.5 ? start:end;
    const {tile,length:period}=bank.material;
    const fade=1-d/Math.min(32,reach*.4);
    if (!tile || (!royal && fade<=0)) continue;
    const u=.5+(i/steps-.5)*reach/length;
    const p=at(u),q=at(u+reach/(steps*length));
    const step=Math.hypot(q.x-p.x,q.y-p.y);
    const along=start.distance+(end.distance-start.distance)*u;
    const pos=36+((along%period+period)%period)*3;
    ctx.save();
    ctx.translate(p.x,p.y);
    ctx.rotate(Math.atan2(q.y-p.y,q.x-p.x));
    ctx.globalAlpha=royal ? .96:fade*(regions[bank.rank].classe===classe ? .42:.88);
    const width=north ? 22:16;
    ctx.drawImage(tile,pos,0,step*3+1,tile.height,-.15,-width/2,step+.3,width);
    ctx.restore();
  }
}

function etch(parent,tag,attributes) {
  const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for (const [k,v] of Object.entries(attributes)) node.setAttribute(k,v);
  parent.append(node);
  return node;
}
function pen(layer,d,stroke,width,attrs) {
  if (d) etch(layer,'path',{d,stroke,'stroke-width':width,...attrs});
}
function xy(x,y) {
  return Math.round(x*10)/10+' '+Math.round(y*10)/10;
}

// Marching squares. Une arête est repérée par l'indice de son premier
// sommet et son orientation. Chaque segment garde la terre à droite.
// Le tampon de raccordement sert à tous les seuils d'une seule projection.
function contoursOf(cols,rows,grid) {
  const links=new Int32Array(cols*rows*2);
  return (field,level)=>{
    const starts=[],rings=[];
    function join(a,b) { links[a]=b+1;starts.push(a); }
    for (let row=0;row<rows-1;row++) {
      const end=(row+1)*cols-1;
      for (let i=row*cols;i<end;i++) {
        const mask=(field[i]>level) | (field[i+1]>level)<<1 |
          (field[i+cols+1]>level)<<2 | (field[i+cols]>level)<<3;
        if (!mask || mask===15) continue;
        const t=i*2,r=t+3,b=t+cols*2,l=t+1;
        switch (mask) {
          case 1:join(t,l);break;
          case 2:join(r,t);break;
          case 3:join(r,l);break;
          case 4:join(b,r);break;
          case 5:join(t,l);join(b,r);break;
          case 6:join(b,t);break;
          case 7:join(b,l);break;
          case 8:join(l,b);break;
          case 9:join(t,b);break;
          case 10:join(r,t);join(l,b);break;
          case 11:join(r,b);break;
          case 12:join(l,r);break;
          case 13:join(t,r);break;
          case 14:join(l,t);break;
        }
      }
    }
    for (const start of starts) {
      if (!links[start]) continue;
      const points=[];
      let edge=start;
      while (links[edge]) {
        const i=edge>>1,vertical=edge&1,j=i+(vertical ? cols:1);
        const t=(level-field[i])/(field[j]-field[i]);
        const u=i%cols+(vertical ? 0:t),v=Math.floor(i/cols)+(vertical ? t:0);
        points.push({x:grid.a*u+grid.c*v+grid.e,y:grid.b*u+grid.d*v+grid.f,i:t<.5 ? i:j});
        const next=links[edge]-1;
        links[edge]=0;edge=next;
      }
      if (edge!==start || points.length<3) continue;
      // Amortir le crénelage sans décaler une embouchure d'une maille.
      const n=points.length;
      rings.push(points.map((p,k)=>{
        const a=points[(k+n-1)%n],b=points[(k+1)%n];
        return {x:(a.x+4*p.x+b.x)/6,y:(a.y+4*p.y+b.y)/6,i:p.i};
      }));
    }
    return rings;
  };
}

function outlines(rings) {
  return rings.map(ring=>'M'+ring.map(p=>xy(p.x,p.y)).join(' ')+'Z').join('');
}

// Des chemins locaux permettent au navigateur d'écarter les traits hors
// champ. Une limite de secteur ne coupe jamais une pierre ou un brin.
function sector(p) {
  return Math.floor(p.x/960)+','+Math.floor(p.y/960);
}
function strokesBySector(rings,visible) {
  const tiles=new Map();
  for (const ring of rings) {
    let key=sector(ring[0]),d='',drawing=false;
    for (let i=1;i<=ring.length;i++) {
      const prev=ring[i-1],p=ring[i%ring.length],next=sector(p);
      if (visible(p.i) && visible(prev.i)) {
        if (!drawing) d+='M'+xy(prev.x,prev.y);
        d+=' '+xy(p.x,p.y);
        drawing=true;
      } else drawing=false;
      if (key!==next || i===ring.length) {
        if (d) tiles.set(key,(tiles.get(key)||'')+d);
        d='';key=next;drawing=false;
      }
    }
  }
  return tiles.values();
}

function engravedPattern(defs,id,img,width,height) {
  if (!img.naturalWidth) return;
  const pattern=etch(defs,'pattern',{id,patternUnits:'userSpaceOnUse',width,height});
  etch(pattern,'image',{href:img.src,width,height,preserveAspectRatio:'none'});
  return 'url(#'+id+')';
}

// Seul le littoral conserve une tranche sous les rochers. Les dépressions
// intérieures ont leurs propres parois et ne reçoivent aucun filet d'écume.
function drawCliffs(layer,rings,texture,coast) {
  const tiles=new Map();
  for (const ring of rings) {
    for (const p of ring) p.drop=coast.heightAt(p.i);
    // Commencer au bord droit pour ne pas couper une face au milieu.
    const n=ring.length,start=ring.reduce((a,p,i)=>p.x>ring[a].x ? i:a,0);
    let first=null,top='',toe=[];
    for (let k=0;k<n;k++) {
      const a=ring[(start+k)%n],b=ring[(start+k+1)%n];
      if (a.x>b.x+.01 && (a.drop || b.drop)) {
        if (!first) { first=a;top='M'+xy(a.x,a.y);toe.push(xy(a.x,a.y+a.drop)); }
        top+=' '+xy(b.x,b.y);
        toe.push(xy(b.x,b.y+b.drop));
      } else if (first) {
        if (first.x-a.x>2) {
          const key=sector(first);
          tiles.set(key,(tiles.get(key)||'')+top+' '+toe.reverse().join(' ')+'Z');
        }
        first=null;toe=[];
      }
    }
  }
  for (const faces of tiles.values()) pen(layer,faces,'#2724219c',.68,{fill:texture||'#615448'});
}

// Une seule texture de brume fixe, distincte du brouillard de jeu.
// La trame étirée horizontalement laisse des chenaux sombres entre les nappes.
function bogWater() {
  const random=inkRandom(1707);
  return grainTile(random,noise=>{
    const fog=clamp((noise+3)/29,0,1);
    const value=52+fog*fog*(3-2*fog)*74+noise*.51+random()*11;
    return [value-4,value+8,value+14];
  });
}
function placeWillow(decor,m,tile,w) {
  // Le pied n'est pas à la même hauteur dans les trois rangées.
  const foot=[.88,.76,.685][Math.floor(tile/3)];
  const el=placeEngraving(decor,m,'zelen',tile,3,3,w,w*2/3,foot);
  el?.style.setProperty('--waterline',foot*100+'%');
}

function drawZelen(ctx,decor,svg,terrain,bank,trace,field,width,grid) {
  const {biome,influence,cols,factor,distance,soil,floor,seed}=terrain;
  const stride=cols/factor;
  const wet=biome.map((rank,i)=>Number(rank===7 && influence[i]>0));
  if (!wet.includes(1)) return;
  // Réutiliser la grille de tracé après les dernières courbes de mer.
  // Les mares épousent la zone habitée et laissent les cours d'eau libres.
  field.fill(-1);
  const random=inkRandom(seed^0x6ab7);
  for (let k=0;k<wet.length-stride-1;k++) {
    const a=wet[k],b=wet[k+1],c=wet[k+stride],d=wet[k+stride+1];
    if (!(a || b || c || d) || k%stride===stride-1) continue;
    const origin=(k%stride+Math.floor(k/stride)*cols)*factor;
    for (let y=0;y<factor;y++) for (let x=0;x<factor;x++) {
      const i=origin+x+y*cols;
      if (distance[i]<.2 || bank[i]<0 || floor[i]!==floorType.ground) continue;
      const t=x/factor,s=y/factor;
      field[i]=(1-s)*(a+(b-a)*t)+s*(c+(d-c)*t)-.43+soil[i]*.005+(random()-.5)*.24;
    }
  }
  const rings=trace(field,0),d=outlines(rings);
  if (!d) return;
  ctx.save();
  const water=ctx.createPattern(bog ??= bogWater(),'repeat');
  water.setTransform(new DOMMatrix().scale(1.7,.53));
  ctx.fillStyle=water;
  // De la vase à l'eau noire en trois lavis. Les seuils suivent le sol
  // humide, sans cerne tracé sous les roseaux ni déplacement des saules.
  ctx.globalAlpha=.28;
  ctx.fill(new Path2D(outlines(trace(field,-.21))));
  ctx.globalAlpha=.45;
  ctx.fill(new Path2D(d));
  ctx.globalAlpha=.67;
  ctx.fill(new Path2D(outlines(trace(field,.21))));
  ctx.restore();

  const swamp=etch(svg,'g',{id:'backwaters'});
  // Les petites rides restent horizontales même sur téléphone.
  let ripples='',gleams='';
  for (let k=0;k<wet.length;k++) if (wet[k]) {
    const start=(k%stride+Math.floor(k/stride)*cols)*factor;
    for (let j=0;j<5;j++) {
      const i=start+Math.floor(random()*factor)+Math.floor(random()*factor)*cols;
      if (field[i]<.25 || bank[i]<2 || distance[i]<2) continue;
      const x=grid.a*(i%cols)+grid.c*Math.floor(i/cols)+grid.e;
      const y=grid.b*(i%cols)+grid.d*Math.floor(i/cols)+grid.f;
      const r=3+random()**2*14;
      ripples+='M'+xy(x-r*.5,y)+'q'+xy(r*.6,.8)+' '+xy(r,.29);
      if (j%2) gleams+='M'+xy(x-r*.3,y-1.35)+'h'+Math.round(.66*r);
    }
  }
  pen(swamp,ripples,'#15161150',.94);
  pen(swamp,gleams,'#ddcf9f4d',.87);
  if (!$('zelenArt').naturalWidth) return;
  for (const ring of rings) {
    let gap=0;
    for (let k=0;k<ring.length;k++) {
      const p=ring[k],q=ring[(k+1)%ring.length];
      gap-=Math.hypot(p.x-q.x,p.y-q.y);
      if (gap>0 || bank[p.i]<3 || distance[p.i]<3) continue;
      const w=width*(.13+random()*.17);
      placeWillow(decor,{x:p.x,y:p.y,flip:random()<.5},random()<.46 ? 6:random()<.54 ? 8:1,w);
      gap=w*(.4+random()*.49);
    }
  }
}

// Motifs de la planche par climat. Les répétitions règlent la fréquence
// relative des plantes et des roches. La lande sauvage garde ses prairies.
const bankPlants=[
  [0,1,2], [12,14,0,9], [0,1,2,2], [11,3,11,0], [11,15,8,11],
  [8,9,9,8,1], [4,5,4,0,5], [6,7,6,6,4], [12,13,12,0], [10,10,11,10],
  [15,15,11], [11,3,8]
];

function riverStamps(rings,{bank,distance,biome,influence,cols,factor,seed},cuts) {
  const random=inkRandom(seed^0xb4a6),marks=[];
  for (const ring of rings) {
    let gap=0,last;
    for (let k=0;k<ring.length;k++) {
      const p=ring[k],i=p.i;
      if (bank[i]>.7 || distance[i]<.8 || cuts[i]<1) continue;
      const q=ring[(k+1)%ring.length],dx=q.x-p.x,dy=q.y-p.y;
      const length=Math.hypot(dx,dy);
      if (!length) continue;
      // Le contour tourne autour de la terre. Décaler la souche vers
      // l'intérieur, laisser dépasser les galets mouillés dans le courant.
      const nx=-dy/length,ny=dx/length;
      const j=Math.round((i%cols)/factor)+Math.round(Math.floor(i/cols)/factor)*cols/factor;
      const rank=biome[j]||0,marsh=rank===6 || rank===7;
      const stones=rank===8 ? 13:rank===9 ? 10:rank===10 ? 15:rank===4 ? 11:3;
      if (random()<(marsh ? .37:.52)) {
        const d=random()*7-2;
        marks.push({x:p.x+d*nx,y:p.y+d*ny,w:6+random()**2*13,tile:stones,flip:random()<.5});
        if (random()<.32) {
          const r=d+random()*11+2;
          marks.push({x:p.x+r*nx,y:p.y+r*ny,w:5+random()*9,tile:stones,flip:random()<.5});
        }
      }
      // Espacement en mailles de terrain, indépendant du zoom.
      gap--;
      if (gap>0) continue;
      const pool=rank===1 && !influence[j] ? bankPlants[0]:bankPlants[rank]||bankPlants[0];
      let tile=pool[Math.floor(random()*pool.length)];
      const size=(marsh ? 23:17)+random()**2*27;
      const d=(.045+random()*.22)*size;
      // Éviter les rangs de rochers ou de souches identiques côte à côte.
      if (last?.tile===tile && Math.hypot(last.x-p.x,last.y-p.y)<(size+last.w)*.7) {
        tile=pool.find(id=>id!==tile)??tile;
      }
      last={x:p.x+d*nx,y:p.y+d*ny,w:size,tile,flip:random()<.5};
      marks.push(last);
      gap=2+Math.floor(random()**2*(marsh ? 9:14));
    }
  }
  return marks.sort((a,b)=>a.y-b.y);
}

// Teinte du courant et des hauts-fonds par biome. Mélanger les quatre
// cases voisines au lieu de changer de couleur à la frontière d'une zone.
const streamInks=[
  [75,102,108],[68,102,103],[70,104,101],[61,83,89],[49,85,91],
  [41,63,79],[64,91,78],[65,79,68],[77,112,111],[90,135,150],
  [60,77,83],[62,84,86],[78,80,87]
];
function sampleCell(field,i,stride,t,s) {
  return (1-s)*(field[i]+t*(field[i+1]-field[i]))+
    s*(field[i+stride]+t*(field[i+stride+1]-field[i+stride]));
}

// Ombres des rives, éclats sur le courant et graviers humides. Le bruit
// est ancré dans la carte, sans discontinuité entre les secteurs adjacents.
function riverWash(ctx,{bank,cols,distance,soil,factor,biome},cuts,inv,grain) {
  const {width,height}=ctx.canvas,stride=cols/factor;
  const image=ctx.createImageData(width,height),pixels=image.data;
  const {a,b,c,d,e,f}=inv,portrait=Math.abs(b)>Math.abs(a);
  for (let y=0;y<height;y++) {
    let u=e+c*y,v=f+d*y;
    for (let x=0;x<width;x++,u+=a,v+=b) {
      const col=Math.floor(u),row=Math.floor(v),i=col+row*cols;
      if (bank[i]>3.8 || distance[i]<-2 || cuts[i]<0 || col<0 || row<0 ||
          col>=cols-factor || row>=bank.length/cols-factor) continue;
      const t=u-col,s=v-row,bed=sampleCell(bank,i,cols,t,s);
      if (bed>2.7) continue;
      const coast=sampleCell(distance,i,cols,t,s);
      const inland=clamp((coast+1.1)*.34,0,1);
      const coarse=grain(u*.61,v*.61),fine=grain(u*3.1,v*3.1),sand=grain(u*9,v*9);
      const z=bed+coarse*.94+fine*.48+sand*.22;
      if (z>2.1 || !inland) continue;
      const n=(x+y*width)*4;
      if (z>0) {
        const rank=biome[Math.round(u/factor)+Math.round(v/factor)*stride];
        const ice=rank===9,stone=rank===3 || rank===4 || rank===10 || ice;
        const light=56+clamp(z*1.6,0,1)*46+coarse*40+fine*52+sand*84+soil[i]*.42;
        pixels[n]=light+(ice ? 33:rank===8 ? 47:stone ? 0:11);
        pixels[n+1]=light+(ice ? 47:rank===8 ? 23:stone ? -3:-6);
        pixels[n+2]=light+(ice ? 51:stone ? -8:-32);
        pixels[n+3]=inland*252*(1-z/2.1)**1.6;
      } else {
        const gx=u/factor,gy=v/factor,j=Math.floor(gx)+Math.floor(gy)*stride;
        const tx=gx%1,ty=gy%1;
        const nw=streamInks[biome[j]],ne=streamInks[biome[j+1]];
        const sw=streamInks[biome[j+stride]],se=streamInks[biome[j+stride+1]];
        const shallow=clamp(1+z*.87,0,1);
        const ripple=grain((portrait ? v:u)*1.25,(portrait ? u:v)*7.3+coarse*2.7);
        const glint=Math.max(0,ripple+fine*.25-.23);
        const light=coarse*40+fine*24+sand*31+glint*326+ripple*22
          +shallow*(27-78*shallow)+grain(u*.17,v*.17)*49;
        for (let k=0;k<3;k++) {
          const tone=(1-ty)*(nw[k]+(ne[k]-nw[k])*tx)+ty*(sw[k]+(se[k]-sw[k])*tx);
          pixels[n+k]=tone+light+shallow*(k===0 ? 31:k===1 ? 12:-4);
        }
        pixels[n+3]=inland*252;
      }
    }
  }
  ctx.putImageData(image,0,0);
}

function *drawRiverbanks(decor,terrain,grid,rings,cuts) {
  const {bank,cols,distance,seed}=terrain,art=$('riverArt');
  const grain=terrainGrain(inkRandom(seed^0x9dda));
  yield* drawReliefTiles(decor,grid,'streams',8e6,art,cover=>{
    const pad=3*Math.max(grid.a,grid.b,grid.d,Math.abs(grid.c));
    for (let i=0;i<bank.length;i++) if (bank[i]<.6 && distance[i]>-2 && cuts[i]>0) {
      const u=i%cols,v=Math.floor(i/cols);
      cover(grid.a*u+grid.c*v+grid.e,grid.b*u+grid.d*v+grid.f,pad);
    }
    if (art.naturalWidth) {
      for (const m of riverStamps(rings,terrain,cuts)) cover(m.x,m.y,.61*m.w,m);
    }
  },(ctx,inv)=>riverWash(ctx,terrain,cuts,inv,grain));
}

function *drawReliefTiles(decor,grid,id,budget,art,collect,wash) {
  // Ne réserver que les secteurs touchés. Un pixel commun raccorde les
  // lits opaques. Les lavis translucides s'arrêtent au bord des tuiles.
  const tiles=new Map(),side=id==='streams' ? 144:108;
  function cover(x,y,r,mark) {
    for (let a=Math.floor((x-r)/side);a*side<=x+r;a++) {
      for (let b=Math.floor((y-r)/side);b*side<=y+r;b++) {
        const key=a+','+b;
        let tile=tiles.get(key);
        if (!tile) {
          tile={x:(a+1)*side,y:(b+1)*side,right:a*side,bottom:b*side,marks:[]};
          tiles.set(key,tile);
        }
        tile.x=Math.min(tile.x,Math.max(a*side,Math.floor(x-r)));
        tile.y=Math.min(tile.y,Math.max(b*side,Math.floor(y-r)));
        tile.right=Math.max(tile.right,Math.min((a+1)*side,Math.ceil(x+r)));
        tile.bottom=Math.max(tile.bottom,Math.min((b+1)*side,Math.ceil(y+r)));
        if (mark) tile.marks.push(mark);
      }
    }
  }
  collect(cover);
  if (!tiles.size) return;
  const layer=document.createElement('div');
  layer.id=id;
  // Même budget quel que soit le réseau. Les canevas appartiennent à cette
  // projection, remplacée à la génération et au changement d'orientation.
  const overlap=id==='streams' ? 1:0;
  let total=0;
  for (const t of tiles.values()) total+=(t.right-t.x+overlap)*(t.bottom-t.y+overlap);
  const density=Math.min(2,Math.sqrt(budget/total));
  const sw=(art.naturalWidth||art.width)/4,sh=(art.naturalHeight||art.height)/4;
  let slice=performance.now();
  for (const {x,y,right,bottom,marks} of tiles.values()) {
    const w=right-x+overlap,h=bottom-y+overlap;
    if (!w || !h || (area && !area.intersects(x,y,w,h))) continue;
    // Donner la main au sélecteur entre deux lavis sans exposer de tuile partielle.
    if (area && performance.now()-slice>16) {
      yield;
      slice=performance.now();
    }
    if (area) area.canvas(id+'-'+x+'-'+y,layer,paintTile);
    else layer.append(paintTile());
    function paintTile() {
      const canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.floor(w*density));canvas.height=Math.max(1,Math.floor(h*density));
      Object.assign(canvas.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
      const ctx=canvas.getContext('2d');
      ctx.scale(canvas.width/w,canvas.height/h);ctx.translate(-x,-y);
      wash(ctx,ctx.getTransform().multiply(grid).inverse());
      ctx.imageSmoothingQuality=id==='streams' ? 'medium':'low';
      for (const m of marks) {
        const {tile,w}=m;
        ctx.save();
        ctx.translate(m.x,m.y);
        if (m.slope) ctx.transform(1,m.slope,0,1,0,0);
        if (m.opacity) ctx.globalAlpha=m.opacity;
        if (m.flip) ctx.scale(-1,1);
        if (m.reef) {
          ctx.save();
          ctx.scale(w,w*.34);
          const shade=ctx.createRadialGradient(0,0,0,0,0,.68);
          shade.addColorStop(0,'#142d33ce');shade.addColorStop(1,'#1b494a00');
          ctx.fillStyle=shade;ctx.fillRect(-.68,-.68,1.36,1.36);
          ctx.restore();
          ctx.beginPath();
          ctx.ellipse(0,0,w*.51,w*.108,0,.23,2.52);
          ctx.strokeStyle='#c8ece6a0';ctx.lineWidth=.85;ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.ellipse(.03*w,-w*.025,w*.4,w*.11,0,0,Math.PI*2);
          ctx.fillStyle='#1a130e4f';ctx.fill();
        }
        const sheet=m.sheet||art;
        ctx.drawImage(sheet,tile%4*sw,Math.floor(tile/4)*sh,sw,sh,-w*.5,-w*.51,w,w*sh/sw);
        ctx.restore();
      }
      return canvas;
    }
  }
  decor.append(layer);
}

// 0 = plage basse, 1 = cap rocheux. Le climat règle la tendance,
// puis l'altitude et le relief local ouvrent des criques dans la côte.
const coastRelief=[.38,.22,.26,.88,.96,.93,.12,.08,.04,.86,.98,.69,.76];

function coastalProfile(terrain,grid,height,foot) {
  const {distance,biome,elevation,cols,factor,seed,bank,belts}=terrain;
  const stride=cols/factor,grain=terrainGrain(inkRandom(seed^0x7d5a));
  // Du sable à la steppe, du givre à la toundra, de la roche aux pierriers,
  // des roseaux aux prés humides et des récifs volcaniques au basalte.
  const shores=[0,1,9,4,6,10];
  const types=biome.map((rank,i)=>shores[belts[i]] || rank),slope=new Float32Array(types.length);
  const wet=new Uint8Array(types.length),cold=new Int8Array(types.length);
  // Rattacher les hauts-fonds au climat de la terre voisine, sans modifier
  // les biomes de jeu. Les îlots isolés conservent leur propre relief.
  for (let i=0;i<types.length;i++) {
    let source=i;
    if (!types[i]) {
      let best=12;
      for (let y=-3;y<=3;y++) for (let x=-3;x<=3;x++) {
        const j=i+x+y*stride,d=x*x+y*y;
        if (d>=best || !biome[j] || i%stride+x<0 || i%stride+x>=stride) continue;
        source=j;best=d;
      }
      types[i]=types[source];
    }
    wet[i]=Number(types[i]===6 || types[i]===7);
    cold[i]=types[i]===9 ? 1:types[i]===10 ? -1:0;
    const relief=clamp((elevation[source]-23)*.018,-.08,.32);
    slope[i]=(coastRelief[types[i]]??.4)+relief+grain(i%stride*.33,Math.floor(i/stride)*.33)*.84;
  }
  const vertical=grid.d>1 ? grid.d:grid.b,step=grid.d>1 ? cols:1;
  const steep=new Float32Array(distance.length);
  function heightAt(i) {
    if (distance[i]>1) return;
    return height*.12*steep[i];
  }
  // Décaler le pied des faces visibles dans le sens de l'écran. Les mêmes
  // hauteurs guident le relief, les récifs et le ressac, y compris en portrait.
  foot.set(distance);
  for (let i=0;i<distance.length;i++) {
    const z=distance[i];
    if (z>9 || z< -16) continue;
    const u=i%cols,v=Math.floor(i/cols),x=u/factor,y=v/factor;
    if (u<12 || v<12 || u>=cols-factor || v>=distance.length/cols-factor) continue;
    const base=sampleCell(slope,Math.floor(x)+Math.floor(y)*stride,stride,x%1,y%1);
    const cliff=clamp((base+grain(u*.12,v*.12)*.38-.2)*1.48,0,1);
    steep[i]=cliff*clamp((bank[i]-.24)*.51,0,1);
    if (z>1 || !steep[i]) continue;
    const drop=heightAt(i)/vertical,k=Math.floor(drop),j=i-k*step;
    const shifted=distance[j]+(distance[j-step]-distance[j])*(drop-k);
    foot[i]=Math.max(z,shifted,distance[i-Math.round(drop*.5)*step]);
  }
  return {foot,steep,types,wet,cold,heightAt,grain};
}

// Laisse de mer, sable humide et hauts-fonds. La mousse se brise sur
// les roches et s'étale en nappes plus fines sur le sable en pente douce.
function surfWash(ctx,{cols,distance,bank,factor},profile,inv) {
  const {foot,steep,wet,cold,grain}=profile;
  const {width,height}=ctx.canvas,stride=cols/factor;
  const image=ctx.createImageData(width,height),px=image.data;
  const {a,b,c,d,e,f}=inv;
  for (let y=0;y<height;y++) {
    let u=e+c*y,v=f+d*y;
    for (let x=0;x<width;x++,u+=a,v+=b) {
      const col=Math.floor(u),row=Math.floor(v),i=col+row*cols;
      if (distance[i]>7 || foot[i]<-7 || bank[i]<-.75 || i<cols || i>=distance.length-cols-1) continue;
      const s=u-col,t=v-row,cliff=sampleCell(steep,i,cols,s,t);
      const land=sampleCell(distance,i,cols,s,t);
      if (land>6-4*cliff) continue;
      const sea=sampleCell(foot,i,cols,s,t),mouth=clamp((sampleCell(bank,i,cols,s,t)+.3)*.51,0,1);
      const gx=u/factor,gy=v/factor,j=Math.floor(gx)+Math.floor(gy)*stride;
      const bog=sampleCell(wet,j,stride,gx%1,gy%1);
      const climate=sampleCell(cold,j,stride,gx%1,gy%1);
      const ice=Math.max(0,climate),ash=Math.max(0,-climate);
      const swell=grain(u*.34,v*.34),wash=grain(u*1.6,v*1.6),fleck=grain(u*6,v*6);
      const edge=sea+.72*swell+.39*wash+.19*fleck;
      const n=(x+y*width)*4;
      if (edge>.15) {
        const dry=land+1.35*swell+.67*wash+.33*fleck;
        const sand=clamp(1.13-cliff*1.35,0,1);
        const width=1.1+sand*(3.65+grain(u*.09,v*.09)*2.45);
        if (dry>width) continue;
        if (dry<-.25 && cliff>.2) {
          // Ombre humide au pied des parois. Laisser voir la roche gravée.
          px[n]=32;px[n+1]=35;px[n+2]=36;
          px[n+3]=mouth*cliff*(69+Math.max(0,1-edge)*85+wash*66);
          continue;
        }
        const light=clamp(dry*.8,0,1)*45+swell*21+wash*21+fleck*45;
        const l=light+169-102*ash-65*bog-cliff*76;
        px[n]=l;px[n+1]=l-29+44*ice+26*ash+24*bog;
        px[n+2]=l-73+96*ice+69*ash+44*bog+cliff*24;
        px[n+3]=mouth*248*clamp((width-dry)/(.45+width*.48),0,1);
      } else {
        const depth=clamp(-edge/6,0,1);
        const shallows=1-depth,light=swell*28+wash*19+fleck*29;
        const r=74+33*ice-26*ash;
        const g=142+18*ice-54*ash-26*bog;
        const b=144+30*ice-50*ash-44*bog;
        const value=light+shallows*(18-51*cliff);
        const crest=Math.max(0,1-Math.abs(edge+2.25+swell*1.8+wash*.39)*1.65);
        const lace=grain(u*.19,v*.21);
        const surf=clamp(1+edge/(1.48+cliff*1.1)+swell*.38+wash*.63+fleck*.77+crest*1.08+lace*.7,0,1);
        const foam=surf*surf*(.83-bog*.39);
        px[n]=(r+value)*(1-foam)+239*foam;
        px[n+1]=(g+value)*(1-foam)+245*foam;
        px[n+2]=(b+value)*(1-foam)+234*foam;
        px[n+3]=clamp(159*shallows*(.53+.47*mouth)+110*surf*mouth,0,255);
      }
    }
  }
  ctx.putImageData(image,0,0);
}

// Réduire chaque planche une seule fois par projection avant les petites poses.
function rockSheet(art) {
  const sheet=document.createElement('canvas');
  if (art.naturalWidth) {
    sheet.width=624;sheet.height=416;
    const ctx=sheet.getContext('2d');
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(art,0,0,sheet.width,sheet.height);
  }
  return sheet;
}

function *drawLittoral(decor,terrain,grid,rings,profile) {
  const {cols,seed,distance,factor,bank,floor}=terrain;
  const {steep,types,heightAt}=profile;
  const random=inkRandom(seed^0xc1ff),art=$('coastArt'),marks=[],inv=grid.inverse();
  const basalt=inkRandom(seed^0xba5a),up=grid.d>1 ? cols:1;
  const stride=cols/factor;
  yield* drawReliefTiles(decor,grid,'littoral',14e6,rockSheet(art),cover=>{
    const pad=Math.max(grid.a,grid.b,grid.d,Math.abs(grid.c))*5.8;
    for (const ring of rings) {
      let spacing=0,last,ledge=0;
      for (let k=0;k<ring.length;k++) {
        const p=ring[k],q=ring[(k+1)%ring.length],i=p.i;
        if (distance[i]>1) continue;
        const dx=q.x-p.x,dy=q.y-p.y,ds=Math.hypot(dx,dy);
        const drop=heightAt(i);
        cover(p.x,p.y+drop*.5,pad+drop*.5);
        if (!art.naturalWidth || bank[i]<1.4 || !ds) continue;
        // À la jonction mer/lave, prolonger le basalte de la corniche
        // jusqu'au ressac, y compris entre deux écueils très espacés.
        ledge-=ds;
        if (ledge<=0 && dx<0 && drop>8 && floor[i-3*up]===floorType.lava) {
          const w=drop*1.6+20+basalt()*16;
          marks.push({x:p.x,y:p.y+drop*.98,w,tile:5,flip:basalt()<.5});
          ledge=w*(.47+basalt()*.2);
        }
        const rank=types[Math.round((i%cols)/factor)+Math.round(Math.floor(i/cols)/factor)*stride];
        const nx=dy/ds,ny=-dx/ds,cliff=steep[i];
        const bog=rank===6 || rank===7,sand=rank===8 || rank===1;
        const shore=rank===10 ? 13:rank===9 ? 14:sand ? 12:8;
        // Grouper les écueils côté eau. Laisser libres les bouches des fleuves.
        if (random()<.125+.23*cliff) {
          const off=4+random()**3*29,w=9+random()**2*24;
          const tile=random()<.67 ? shore:random()<.52 ? 10:9;
          const x=p.x+nx*off,y=p.y+ny*off+drop*Math.max(0,ny);
          const u=Math.round(inv.a*x+inv.c*y+inv.e),v=Math.round(inv.b*x+inv.d*y+inv.f);
          const flip=random()<.5;
          if (profile.foot[u+v*cols]<-.25) marks.push({x,y,w,tile,flip,reef:true});
        }
        spacing-=ds;
        if (spacing>0) continue;
        const face=cliff>.28 && ny>.25;
        const pool=face ? rank===9 ? [6,6,3]:rank===10 ? [5,5,3]:sand ? [4,2,4]:[0,1,2,3]:
          rank===9 ? [14,10,14]:rank===10 ? [13,9,13]:bog ? [7,7,15]:cliff>.5 ? [8,9,10,11]:[shore,15,12];
        const choice=Math.floor(random()*pool.length);
        let tile=pool[choice];
        if (last===tile) tile=pool[(choice+1)%pool.length];
        const w=face ? 32+random()*34+17*cliff:18+random()*28;
        const shift=face ? 0:random()*8-5;
        marks.push({x:p.x+nx*shift,y:p.y+ny*shift+Math.max(0,ny)*drop*.88,w,tile,flip:random()<.5});
        last=tile;
        spacing=face ? w*(.45+random()*.42):w*(.9+random()*2);
      }
    }
    marks.sort((a,b)=>a.y-b.y);
    for (const m of marks) cover(m.x,m.y,m.w*(m.reef ? .7:.6),m);
  },(ctx,inv)=>surfWash(ctx,terrain,profile,inv));
}

// Les anneaux viennent du masque des dépressions et entourent aussi les
// îlots de roche. Prendre le matériau du côté creux, jamais celui de l'îlot.
function fractureKind(floor,cols,i) {
  if (floor[i]>floorType.rock) return floor[i];
  return Math.max(floor[i-1],floor[i+1],floor[i-cols],floor[i+cols]);
}

// Chaque fond épouse exactement son propre contour, même dans une grappe
// de petits impacts. La texture reste nette au zoom sans agrandir le canevas.
function drawCraterBeds(svg,defs,rings,terrain) {
  const beds=etch(svg,'g',{id:'banks'});
  const random=inkRandom(terrain.seed^0x21c3);
  const {cols,res,u0,v0,craters}=terrain,groups=new Map();
  for (const ring of rings) {
    const i=ring[0].i,kind=fractureKind(terrain.floor,cols,i);
    if (kind!==floorType.crater && kind!==floorType.lake) continue;
    // L'érosion détache parfois des éclats du bord. Associer chaque
    // fragment au cratère d'origine pour n'avoir qu'un seul centre d'impact.
    const u=u0+(i%cols)/res,v=v0+Math.floor(i/cols)/res;
    let crater,best=Infinity;
    for (const p of craters) {
      if (p.wet!==(kind===floorType.lake)) continue;
      const gap=((p.u-u)**2+(p.v-v)**2)/(p.r*p.r);
      if (gap<best) { best=gap;crater=p; }
    }
    if (!crater) continue;
    if (!groups.has(crater)) groups.set(crater,[]);
    groups.get(crater).push(ring);
  }
  for (const [{wet},group] of groups) {
    const art=$(wet ? 'seaArt':'impactArt');
    const id='basin'+beds.childElementCount;
    const attrs={d:outlines(group),'fill-rule':'evenodd',fill:wet ? '#316d70':'#99795b','fill-opacity':.23};
    if (art.naturalWidth) {
      const pattern=etch(defs,'pattern',{id,width:1,height:1,viewBox:'0 0 1 1',preserveAspectRatio:'none'});
      const turn=wet ? 0:Math.round((random()-.5)*36);
      const size=wet ? 1:1.04+random()*.15;
      etch(pattern,'image',{href:art.src,x:-size/2,y:-size/2,width:size,height:size,
        preserveAspectRatio:'none',transform:'translate(.5 .5) rotate('+turn+')'});
      attrs.fill='url(#'+id+')';
      attrs['fill-opacity']=wet ? .56:.9;
    }
    etch(beds,'path',attrs);
  }
}

// Talus effrités, ombre de la lèvre et lumière réfléchie. La distance est
// signée : positive sur la terre, négative dans le creux. Le bruit est
// échantillonné dans le monde, indépendamment du découpage en tuiles.
function fractureWash(ctx,{cols,floor,distance},cuts,inv,grain) {
  const {width,height}=ctx.canvas,{a,b,c,d,e,f}=inv,step=Math.abs(b)>Math.abs(a) ? 1:cols;
  const image=ctx.createImageData(width,height),px=image.data;
  for (let y=0;y<height;y++) {
    let u=e+c*y,v=f+d*y;
    for (let x=0;x<width;x++,u+=a,v+=b) {
      const col=Math.floor(u),row=Math.floor(v),i=col+row*cols;
      if (cuts[i]>4 || cuts[i]<-8 || distance[i]<0 || i<cols || i>=cuts.length-cols-1) continue;
      const s=u-col,t=v-row,z=sampleCell(cuts,i,cols,s,t);
      if (z>3 || z< -7) continue;
      const rock=grain(u*.57,v*.57),chip=grain(u*2.7,v*2.7),dust=grain(u*7,v*7);
      const depth=-z+rock*1.35+chip*.65+dust*.42;
      const n=(x+y*width)*4;
      const grit=rock*41+chip*55+dust*59;
      if (depth<0) {
        const l=95+grit+depth*7;
        px[n]=l;px[n+1]=l-13;px[n+2]=l-22;
        px[n+3]=clamp(1+depth*.46,0,1)*(202+grit);
        continue;
      }
      const kind=Math.max(floor[i],floor[i+1],floor[i+cols],floor[i+cols+1]);
      // La paroi la plus haute est celle que l'on voit de face.
      const face=clamp((sampleCell(cuts,i-step,cols,s,t)-sampleCell(cuts,i+step,cols,s,t))*.5,0,1);
      const toe=depth/(1.3+2.6*face+.83*rock);
      let l=54+grit*.76;
      if (kind===floorType.lava) {
        const heat=clamp(toe-.38+chip*.62,0,1);
        px[n]=l+heat*185;px[n+1]=l-6+heat*46;px[n+2]=l-5-heat*37;
        px[n+3]=255*clamp(1.74-toe,0,1);
      } else if (kind===floorType.chasm) {
        const ledge=(step===1 ? grain(u*.19,v*1.7):grain(u*1.7,v*.19))*63;
        l=(l+ledge+29)*clamp(1.2-toe*.38,0,1);
        px[n]=l+12;px[n+1]=l+14;px[n+2]=l+21;
        px[n+3]=245*clamp(1.4+z*.2,0,1);
      } else if (kind===floorType.lake) {
        const foam=clamp(1.32-toe+chip*.64,0,1);
        l=79+grit*.45+foam*48-face*71;
        px[n]=l-17;px[n+1]=l+44;px[n+2]=l+35;
        px[n+3]=214*clamp(1.3-toe*.51,0,1);
      } else {
        l+=54-42*face;
        px[n]=l;px[n+1]=l-21;px[n+2]=l-37;
        px[n+3]=203*clamp(1.25-toe*.54,0,1);
      }
      if (kind!==floorType.chasm && z< -3) px[n+3]*=clamp((5+z)*.5,0,1);
    }
  }
  ctx.putImageData(image,0,0);
}

function *drawFractures(decor,svg,defs,terrain,grid,rings,cuts) {
  const {seed,cols,factor,floor,biome}=terrain,art=$('fractureArt');
  const random=inkRandom(seed^0x1af4),grain=terrainGrain(inkRandom(seed^0x479c));
  const inv=grid.inverse(),marks=[];
  drawCraterBeds(svg,defs,rings,terrain);
  const sheet=rockSheet(art),riverArt=$('riverArt');
  const banks=riverArt.naturalWidth && terrain.craters.some(p=>p.wet) ? rockSheet(riverArt):null;
  yield* drawReliefTiles(decor,grid,'fractures',5e6,sheet,cover=>{
    const step=Math.max(grid.a,grid.b,grid.d,Math.abs(grid.c));
    for (const ring of rings) {
      let spacing=0,last;
      const n=ring.length;
      const kind=fractureKind(floor,cols,ring[0].i);
      const hot=kind===floorType.lava,dry=kind===floorType.crater;
      const deep=kind===floorType.chasm,lake=kind===floorType.lake;
      const pad=step*(deep ? 7.5:5.5);
      for (let k=0;k<n;k++) {
        const p=ring[k],q=ring[(k+1)%n],i=p.i;
        cover(p.x,p.y,pad);
        spacing-=Math.hypot(q.x-p.x,q.y-p.y);
        if (!art.naturalWidth || n<=6 || spacing>0) continue;
        // Lisser la normale sur trois segments, puis sonder le bord opposé
        // pour ne pas fermer les ramifications fines d'une faille.
        const prev=ring[(k+n-1)%n],next=ring[(k+2)%n];
        const dx=next.x-prev.x,dy=next.y-prev.y,len=Math.hypot(dx,dy);
        if (!len) continue;
        const nx=dy/len,ny=-dx/len;
        const rank=biome[Math.round((i%cols)/factor)+Math.round(Math.floor(i/cols)/factor)*cols/factor];
        let gap=5;
        for (;gap<52;gap+=8) {
          const x=p.x+nx*gap,y=p.y+ny*gap;
          const j=Math.round(inv.a*x+inv.c*y+inv.e)+cols*Math.round(inv.b*x+inv.d*y+inv.f);
          if (cuts[j]>0) break;
        }
        const face=ny>.21 && gap>13;
        const rubble=hot ? 14+Number(random()<.5):dry ? 13:12;
        const pool=hot ? [8,9,10,11]:rank===9 ? [7,7,1]:dry ? [4,5,6]:deep ? [0,1,3]:[0,1,2,3];
        let tile=pool[Math.floor(random()*pool.length)];
        if (tile===last) tile=pool[(pool.indexOf(tile)+1)%pool.length];
        if (!face && random()<(deep ? .31:.64)) tile=rubble;
        const w=Math.min(10+gap*1.27,(face ? 43:19)+random()*(face ? 35:29));
        const slope=-nx*(ny<0 ? -1:1)*.31;
        const x=p.x+nx*2,y=p.y+w*(face ? .245:.15);
        // Une seconde corniche en contrebas se perd dans l'ombre du gouffre.
        if (deep && gap>29) {
          marks.push({x:x+nx*12,y:y+ny*9+9,tile:random()<.5 ? 0:1,slope,
            w:w*1.13,flip:random()<.5,opacity:.32,back:true});
        }
        marks.push({x,y,w,tile,slope,flip:random()<.5});
        last=tile;
        spacing=w*(.35+random()*.36);
        if (lake && banks && random()<.58) {
          const plants=bankPlants[rank]||bankPlants[0];
          marks.push({x:p.x-nx*7,y:p.y-ny*7+6,w:19+random()*23,sheet:banks,
            tile:plants[Math.floor(random()*plants.length)],flip:random()<.5});
        }
        if (gap>21 && random()<.49) {
          // Les pierres détachées restent sur la terre ferme au bord du vide.
          const d=deep || lake || random()<.7 ? -4-random()**2*20:Math.min(gap*.48,10+random()*15);
          const x=p.x+d*nx,y=p.y+d*ny;
          const j=Math.round(inv.a*x+inv.c*y+inv.e)+cols*Math.round(inv.b*x+inv.d*y+inv.f);
          if (cuts[j]>0 || (d>0 && floor[j]===kind)) {
            marks.push({x,y,w:8+random()*16,tile:rubble,flip:random()<.5});
          }
        }
      }
    }
    marks.sort((a,b)=>Number(!!b.back)-Number(!!a.back)||a.y-b.y);
    for (const m of marks) cover(m.x,m.y,m.w*.72,m);
  },(ctx,inv)=>fractureWash(ctx,terrain,cuts,inv,grain));
}

// Les détails partagent la projection des lieux. Ni recalcul en déplaçant
// la caméra, ni canevas géant au zoom maximal.
function *traceTerrain(terrain,grid,height) {
  const {distance,cols,rows,bank}=terrain,cuts=model.terrainCuts(terrain);
  const trace=contoursOf(cols,rows,grid);
  const shore=new Float32Array(distance.length);
  for (let i=0;i<shore.length;i++) shore[i]=Math.min(distance[i],cuts[i]);
  const coast=trace(distance,0),rim=outlines(trace(shore,0));
  if (area) yield;
  const molten=outlines(trace(terrain.floor.map(f=>Number(f===floorType.lava)),.5));
  // Réunir le lit et la mer avant de tracer les filets. Le même seuil
  // produit des courbes plus serrées dans une rivière. Lisser seulement
  // les jonctions pour que la côte ne barre pas l'embouchure.
  for (let i=0;i<shore.length;i++) {
    const bed=bank[i]*1.87;
    shore[i]=Math.min(shore[i],bed)-Math.max(0,2-Math.abs(shore[i]-bed))**2/8;
  }
  const banks=trace(shore,0),solid=outlines(banks);
  if (area) yield;
  const profile=coastalProfile(terrain,grid,height,shore);
  return {trace,shore,coast,rim,banks,solid,profile,molten};
}

function *drawEngraving(ctx,decor,terrain,{project,grid,cuts,bank,width,height,scenes,bankAt,contours}) {
  const {distance,bounds:{x0,y0,w,h}}=terrain;
  const svg=etch(decor,'svg',{id:'engraving','aria-hidden':'true'});
  const defs=etch(svg,'defs',{});
  const soil=engravedPattern(defs,'grain',$('soilArt'),780,552);
  const rock=engravedPattern(defs,'strata',$('cliffArt'),456,240);
  const {trace,shore,coast,rim,banks,solid,profile,molten}=contours ?? (yield* traceTerrain(terrain,grid,height));
  const seaClip=etch(defs,'clipPath',{id:'seaClip'});
  etch(seaClip,'path',{d:'M'+xy(x0,y0)+'h'+w+'v'+h+'h-'+w+'Z'+rim,'clip-rule':'evenodd'});
  // La pleine mer est transparente sur le fond de carte. Limiter les
  // planches de lave placées derrière aux seules coulées du continent.
  const magmaClip=etch(defs,'clipPath',{id:'magmaClip'});
  etch(magmaClip,'path',{d:molten,'clip-rule':'evenodd'});
  if (soil) etch(svg,'path',{d:solid,fill:soil,'fill-opacity':.61,style:'mix-blend-mode:multiply'});
  if (area) yield;
  drawBiomeFloors(svg,defs,terrain,grid,solid,cuts);
  if (area) yield;
  drawStoneFloor(decor,terrain,project,grid,cuts);
  drawGround(svg,terrain,project,width,height,bank);
  drawClearings(svg,terrain.forest.glades,scenes,project,bankAt);
  if (area) yield;

  const sea=etch(svg,'g',{id:'soundings'});
  // Quelques crêtes discontinues au large du ressac.
  for (const level of [-1.6,-3.3]) {
    const rings=trace(shore,level).filter(r=>r.length>14);
    for (const d of strokesBySector(rings,i=>distance[i]<0 && bank[i]>1)) {
      pen(sea,d,'#e3f2e74a',.91,{'stroke-dasharray':'3 2 6 9 4 23 3 4 1 43'});
    }
  }
  const walls=etch(svg,'g',{id:'escarpments','clip-path':'url(#seaClip)'});
  if (!area || area.images.includes($('coastArt'))) {
    drawCliffs(walls,coast,rock,profile);
    if (area) yield;
    yield* drawLittoral(decor,terrain,grid,coast,profile);
  }
  if (area) yield;
  if (!area || area.ranks.has(7)) drawZelen(ctx,decor,svg,terrain,bank,trace,shore,width,grid);
  if (!area || area.images.includes($('fractureArt'))) yield* drawFractures(decor,svg,defs,terrain,grid,trace(cuts,0),cuts);
  if (area) yield;
  if (!area || area.images.includes($('riverArt'))) yield* drawRiverbanks(decor,terrain,grid,banks,cuts);
  if (area) yield;
  if (area?.batch) {
    // Marquer la profondeur des chemins, sans modifier ceux de la vue
    // encore à l'écran pendant que le worker assemble les deux plans.
    const slot=document.createElement('div');
    slot.id='tracks';
    decor.append(slot);
  } else drawWaters(decor,terrain,project,grid);
  return new Path2D(rim);
}

// Une découpe en coordonnées du canevas suit le niveau réel de la lave.
// La planche derrière conserve sa pleine résolution sans agrandir le continent.
function magmaLayer(ctx,grid,{cols,res}) {
  const mask=new Path2D(),tiles=new Set();
  const span=res*3.2,stride=Math.ceil(cols/span);
  function collect(u,v) {
    tiles.add(Math.floor(u/span)+Math.floor(v/span)*stride);
  }
  function paint() {
    const layer=document.createDocumentFragment();
    for (const index of tiles) {
      const col=index%stride,row=Math.floor(index/stride);
      // Raccord miroir. Un pixel de recouvrement évite un jour au zoom.
      const sx=col%2 ? -1:1,sy=row%2 ? -1:1;
      const origin=grid.transformPoint({x:(col+col%2-sx*.001)*span,y:(row+row%2-sy*.001)*span});
      const tile=document.createElement('span');
      const k=span/1000;
      tile.style.transform='matrix('+[grid.a*sx*k,grid.b*sx*k,grid.c*sy*k,grid.d*sy*k,origin.x,origin.y]+')';
      layer.append(tile);
    }
    if (area?.batch) area.lavaLayer=layer;
    else $('lava').replaceChildren(layer);
    if (!tiles.size) return;
    ctx.save();ctx.resetTransform();
    ctx.globalCompositeOperation='destination-out';
    ctx.fillStyle='#000';ctx.fill(mask);
    ctx.restore();
    // Les anciennes gravures sur papier blanc se mélangent par multiplication.
    // Les limiter à la partie opaque du terrain pour éviter un carré blanc.
    mask.rect(0,0,ctx.canvas.width,ctx.canvas.height);
  }
  function clipPaper() {
    if (!tiles.size) return;
    const transform=ctx.getTransform();
    ctx.resetTransform();ctx.clip(mask,'evenodd');ctx.setTransform(transform);
  }
  return {mask,collect,paint,clipPaper};
}

function terrainGrid({res,u0,v0},project) {
  const right=project(1/res,0),down=project(0,1/res),start=project(u0,v0);
  return new DOMMatrix([right.x,right.y,down.x,down.y,start.x,start.y]);
}

function drawCoasts(ctx,terrain,project,bank,flowArt) {
  const {distance,cols,tint,factor,soil,floor}=terrain;
  // Le canevas borné porte les lavis. Les traits fins et parois sont
  // gravés à part dans le repère des lieux, sur les mêmes distances.
  // Un champ par terrain, indépendant du cadrage et du zoom.
  const cuts=model.terrainCuts(terrain);
  const {width:w,height:h}=ctx.canvas;
  // Réutiliser une bande de pixels, sans doubler la surface de la carte.
  const image=ctx.createImageData(w,128),pixels=image.data;
  // Inverse de la projection des fiches, dans le repère de la grille.
  const transform=ctx.getTransform(),grid=terrainGrid(terrain,project);
  const lava=magmaLayer(ctx,grid,terrain);
  const textured=flowArt.naturalWidth>0;
  const {a,b,c,d,e,f}=transform.multiply(grid).inverse();
  const mist=terrainGrain(inkRandom(terrain.seed^0x7421));
  const spans=area && !area.complete ? area.pixelRows(transform,w,h):null;
  const full=[{left:0,right:w}];
  for (let y=0;y<h;y++) {
    if (spans && y%image.height===0) pixels.fill(0);
    for (const {left,right} of (spans ? spans[y] ?? []:full)) paintRow(y,left,right);
    if ((y+1)%image.height===0 || y===h-1) ctx.putImageData(image,0,y-y%image.height);
  }
  function paintRow(y,left,right) {
    let u=e+y*c+left*a,v=f+y*d+left*b,run=-1;
    for (let x=left;x<right;x++,u+=a,v+=b) {
      const col=Math.floor(u),row=Math.floor(v),t=u-col,s=v-row;
      let l=255,water=1,red=0,green=0,blue=0,hot=false,alpha=0;
      if (col>=0 && col<cols-1 && row>=0 && row<distance.length/cols-1) {
        const i=col+row*cols;
        const sea=(distance[i]*(1-t)+distance[i+1]*t)*(1-s)
          +(distance[i+cols]*(1-t)+distance[i+cols+1]*t)*s;
        // Resserrer les filets dans la rivière. Le littoral prend le
        // relais au large sans fermer l'embouchure d'un trait noir.
        const bed=bank[i]<6 ? (bank[i]*(1-t)+bank[i+1]*t)*(1-s)
          +(bank[i+cols]*(1-t)+bank[i+cols+1]*t)*s:6;
        const hollow=cuts[i]<10 ? (cuts[i]*(1-t)+cuts[i+1]*t)*(1-s)
          +(cuts[i+cols]*(1-t)+cuts[i+cols+1]*t)*s:10;
        const river=bed<4 && bed*1.38<sea && hollow>1 && floor[i]!==floorType.rock;
        let z=river ? bed*1.38:Math.min(sea,hollow);
        // Arrondir les pointes des deux rives là où les filets se rejoignent.
        if (bed<3 && sea<3) z-=Math.max(0,2-Math.abs(sea-bed*1.38))**2/8;
        if (z>0) {
          alpha=255;
          water=0;
          l=255-48/(1+sea*.35);
          if (river) l-=36*(1-bed*.25)**2;
          else if (hollow<5) l-=45*(1-hollow/5);
          const shade=(soil[i]*(1-t)+soil[i+1]*t)*(1-s)+(soil[i+cols]*(1-t)+soil[i+cols+1]*t)*s;
          l-=shade;
          const gx=u/factor,gy=v/factor,ix=Math.floor(gx),iy=Math.floor(gy);
          const stride=cols/factor*3,k=ix*3+iy*stride,fs=gx-ix,ft=gy-iy;
          const nw=(1-fs)*(1-ft),ne=fs*(1-ft),sw=(1-fs)*ft,se=fs*ft;
          red=tint[k]*nw+tint[k+3]*ne+tint[k+stride]*sw+tint[k+stride+3]*se;
          green=tint[k+1]*nw+tint[k+4]*ne+tint[k+stride+1]*sw+tint[k+stride+4]*se;
          blue=tint[k+2]*nw+tint[k+5]*ne+tint[k+stride+2]*sw+tint[k+stride+5]*se+shade*.34;
          if (floor[i]===floorType.rock) {
            l=114-shade*1.16-36*Math.max(0,1-z);
            red=0;green=26;blue=28;
          }
        } else if (z>-32 || hollow<=0) {
          alpha=255;
          const inner=hollow<=0 && sea>0;
          const kind=inner ? Math.max(floor[i],floor[i+1],floor[i+cols],floor[i+cols+1]):0;
          if (inner) {
            water=0;
            // Sous-couche continue, aussi visible sans les textures.
            const rim=1/(1-z*.48),grain=soil[i]*.66;
            if (kind===floorType.lava) {
              hot=textured && z<-.26;
              if (hot) lava.collect(u,v);
              l=232+grain*1.4-rim*146;
              green=l*.67;blue=l*.88;
            } else if (kind===floorType.chasm) {
              const cloud=mist(u*.14+v*.08,v*.28)+.53*mist(u*.44,v*.79);
              l=19+grain*.32+rim*39+cloud*19;
              red=4;blue=-8;
            } else if (kind===floorType.lake) {
              l=84+grain*.42+rim*72;red=59;green=-4;blue=-3;
            } else {
              l=151-grain*1.26-rim*60;green=26;blue=44;
            }
          } else {
            if (river && sea>0) {
              const inland=clamp(sea/6,0,1);
              l=188+15*inland;
              water=1-.07*inland;
              blue=-16-4*inland;green=-29+16*inland;
              alpha=176+79*inland;
            } else {
              // La pleine mer reste visible à sa définition native sous le
              // canevas. Un lavis translucide traduit la profondeur du fond.
              const shelf=1+sea/32;
              alpha=176*shelf*shelf;
              water=1;l=123+65*shelf;
              blue=-16;green=-29;
            }
          }
        }
      }
      if (hot && run<0) run=x;
      if (run>=0 && (!hot || x===right-1)) {
        lava.mask.rect(run,y,x-run+Number(hot),1);
        run=-1;
      }
      const i=(x+y%image.height*w)*4;
      pixels[i]=l-73*water-red;pixels[i+1]=l-52*water-green;pixels[i+2]=l-39*water-blue;pixels[i+3]=alpha;
    }
  }
  return {cuts,lava,grid};
}

// Petits traits à la plume, calculés une fois pour toute la page. Ces seize
// motifs restent disponibles même sur une copie du HTML sans le dossier media.
function makeSketches() {
  const tile=document.createElement('canvas'),random=inkRandom(1917);
  tile.width=tile.height=800;
  const pen=tile.getContext('2d');
  pen.lineCap='round';
  pen.strokeStyle='#271f18';
  function stroke(x,y,dx,dy,w=1,opacity=.75) {
    pen.globalAlpha=opacity;pen.lineWidth=w;
    pen.beginPath();pen.moveTo(x,y);pen.lineTo(x+dx,y+dy);pen.stroke();
  }
  function tree(id) {
    if (id<=17) {
      // Branches superposées, ramilles tombantes et pied visible.
      stroke(49,87,1,-80,2.4);
      for (let j=0;j<42;j++) {
        const y=76-j*1.6,sign=j%2 ? 1:-1;
        const dx=sign*y*(.21+random()*.23),dy=Math.abs(dx)*.32;
        stroke(50,y,dx,dy,1.3);
        for (let k=0;k<17;k++) {
          const t=random(),tip=(1-t)*random()*14;
          stroke(50+dx*t,y+dy*t,sign*(2+tip*.65),tip-random()*5,.6+random()*1.2,.58);
        }
      }
      return;
    }
    function branch(x,y,angle,length,depth) {
      const px=clamp(x+length*Math.sin(angle),12,88);
      const py=clamp(y-length*Math.cos(angle),12,82);
      stroke(x,y,px-x,py-y,.55+depth*depth*.17,.92);
      if (depth>0) {
        branch(px,py,angle-.18-random()*.76,length*(.59+random()*.24),depth-1);
        branch(px,py,angle+.18+random()*.76,length*(.59+random()*.24),depth-1);
      } else if (id!==20) {
        // Houppier irrégulier, éclairé à gauche.
        for (let k=0;k<16;k++) {
          const a=random()*Math.PI*2,r=Math.sqrt(random())*9;
          const dx=Math.cos(a)*r,dy=Math.sin(a)*r;
          stroke(px+dx-2,py+dy,2+random()*4,-random()*3,1+random(),dx+dy>0 ? .56:.27);
        }
      }
    }
    for (let j=-1;j<=1;j++) {
      branch(50,87,j*.17,21+random()*6,5);
      stroke(50,84,j*11,4,2);
    }
  }
  function peak(x,y,w,h) {
    for (let k=-w;k<=w;k++) {
      const frac=Math.abs(k)/w,base=y+h*frac+random()*5;
      stroke(x+k,base,Math.min(w-k,(1-frac)*9),h*(1-frac)*random(),1,k>0 ? .8:.26);
      stroke(x+k,base,1,-1,.95);
    }
  }
  function tower(x,y,w,h) {
    peak(x,y-h-w,w,w);
    for (let k=-w*.7;k<w*.7;k++)
      stroke(x+k,y-h,0,h,1,k>0 ? .84:.24);
    for (let k=7;k<h;k+=9) stroke(x-2,y-h+k,0,3,2);
  }
  for (let id=16;id<32;id++) {
    pen.setTransform(2,0,0,2,id%4*200,Math.floor((id-16)/4)*200);
    for (let k=0;k<68;k++) {
      const x=10+random()*66,y=(id===30 ? 50:86)+(random()-.5)*(id===30 ? 38:12);
      stroke(x,y,3+random()*16,random()*2-1,.7,.15+random()*.38);
    }
    if (id<=20) tree(id);
    if (id===21 || id===23) {
      for (let k=0;k<37;k++) {
        const x=25+random()*50;
        stroke(x,85,(x-50)*.45,(id===21 ? -48:-23)*random(),1.1);
      }
    }
    if (id===22 || id===24 || id===31) {
      peak(68,51,28,34);peak(45,id===22?49:12,38,id===22?36:73);
      peak(26,57,23,29);
    }
    if (id===25) {
      for (let k=0;k<13;k++) {
        pen.lineWidth=.8;pen.globalAlpha=.7-k*.048;
        pen.beginPath();pen.moveTo(6+k,57);
        pen.bezierCurveTo(44,55-k*.4,48,20+k,92-k,57+k*.35);
        pen.stroke();
        stroke(35+k,74,40-k,-12+k,.65,.38);
      }
    }
    if (id===26 || id===27 || id===29) {
      const h=id===27 ? 70 : id===26 ? 47:28;
      tower(51,80,13,h);tower(25,84,11,h*.65);tower(76,84,12,h*.75);
      tower(40,88,10,h*.45);tower(64,88,9,h*.4);
    }
    if (id===28) {
      peak(29,48,26,34);peak(67,41,26,41);
      stroke(67,41,0,-18,2);stroke(67,24,16,3,5);
    }
  }
  return tile;
}

// Largeur, hauteur projetée et opacité des sols des combats. Les zones
// sauvages gardent une teinte plus légère. La prison a sa propre maçonnerie.
const grounds={
  homecamp:[570,295,.43], lande:[396,202,.51], village:[315,166,.61],
  grotte:[322,170,.56], forest:[315,172,.55], marecage:[384,200,.42],
  zelen:[420,185,.49], desert:[460,236,.56], glacier:[520,248,.66],
  magma:[338,196,.64], citadelle:[424,222,.54], throne:[415,223,.66]
};
const groundArt=regions.map(({classe})=>{
  if (!grounds[classe]) return null;
  const img=new Image();
  img.dataset.file=new URL('../decors/'+classe+'/ground.jpg',atlasDirectory).href;
  if (!viewport) img.src=img.dataset.file;
  return img;
});

// Lisières visuelles. Mélanger les matières du sol indépendamment des
// niveaux, y compris au pied d'un lieu solitaire. Les enceintes gardent
// leur découpe de pierre. L'eau, la lave et les gouffres ont leurs berges.
const fringeTiles=[
  [3,4,5], [4,5,7], [5,4,12], [12], [13], [6,7,6,5], [8,9,8],
  [10,11,11], [3,4,3], [0,1,0], [14,2], [15,6,12], [12,15]
];

// Sur la planche de sol, éboulis, sable, humus et vase se lisent de
// gauche à droite puis de haut en bas. Chaque rencontre choisit un fond,
// sa couverture maximale et les deux motifs communs aux deux versants.
function fringeBed(a,b) {
  const has=r=>a===r || b===r;
  if (has(10)) return [0,.62,14,2];
  if (has(9) && has(8)) return [0,.82,1,2];
  if (has(9)) return [0,.61,1,2];
  if (has(6) || has(7)) return [3,.65,8,10];
  if (has(8)) return [1,.71,3,4];
  if (has(11) || has(12)) return [0,.32,12,15];
  if (has(5)) return [2,.68,6,7];
  return [1,.41,5,4];
}

// Indice de la texture des confins, opacité puis motifs de la planche.
// Les lignes froides, minérales, sèches et humides partagent des motifs
// aux endroits où les prés s'assèchent et où la neige commence à tenir.
const beltCover={
  [belt.steppe]:[1,.76,[8,9,10,11,8,7]],
  [belt.tundra]:[2,.51,[0,1,2,3,4]],
  [belt.scree]:[0,.72,[5,6,5,7]],
  [belt.fen]:[3,.68,[12,13,14,15,12]],
  [belt.basalt]:[0,.66,[5,6,6]]
};

function biomeFringes(terrain,grid,cuts,step) {
  const {surface,belts,cols,factor,soil,seed,bank,distance,res,trails,u0,v0,floor}=terrain;
  const stride=cols/factor,pitch=stride*step;
  let random=inkRandom(seed^0xfde5),scatter=inkRandom(seed^0x54a1);
  const noise=terrainGrain(random),marks=[],patches=[];
  // Traiter les écotones et les lisières, sans traverser un bras de mer.
  const exposed=new Uint8Array(surface.length);
  const natural=r=>r!==255 && r!==3 && r!==4;
  for (let i=stride+1;i<surface.length-stride-1;i++) {
    if (!natural(surface[i])) continue;
    for (const j of [i+1,i+stride]) {
      if ((!belts[i] && surface[i]===surface[j] && !belts[j]) || !natural(surface[j])) continue;
      for (let y=-1;y<=1;y++) for (let x=-1;x<=1;x++) {
        exposed[i+y*stride+x]=exposed[j+y*stride+x]=1;
      }
    }
  }
  // Réserver la piste et les têtes de pont. Même dégagement et mêmes
  // tirages en portrait et en paysage, dans les coordonnées de la carte.
  const path=new Uint8Array(surface.length*step*step);
  const unit=res*step/factor;
  for (const trail of trails) for (let j=0;j<=60;j++) {
    const {u,v}=pointOnTrail(trail,j/60);
    path[Math.round((u-u0)*unit)+Math.round((v-v0)*unit)*pitch]=1;
  }
  const gap=coastDistances(path,pitch);
  const votes=new Float32Array(regions.length);
  const mix=new Uint8Array(path.length*3);
  const tones=Array.from({length:4},()=>({
    alpha:new Uint8ClampedArray(path.length),x0:stride,y0:surface.length/stride,x1:0,y1:0
  }));
  const details=$('fringeArt').naturalWidth>0;
  const vegetation=$('beltArt').naturalWidth>0;
  const coverage=new Float32Array(tones.length);
  function deposit(k,n,col,row,alpha) {
    const tone=tones[k];
    tone.alpha[n]=Math.max(tone.alpha[n],255*alpha);
    tone.x0=Math.min(tone.x0,col);tone.y0=Math.min(tone.y0,row);
    tone.x1=Math.max(tone.x1,col+1);tone.y1=Math.max(tone.y1,row+1);
  }
  const beds=regions.map(({serial})=>regions.map(r=>fringeBed(serial,r.serial)));
  for (let i=stride*2;i<surface.length-2*stride;i++) {
    if (!exposed[i] || i%stride<2 || i%stride>=stride-2) continue;
    const col=i%stride,row=Math.floor(i/stride);
    if (area) {
      // Un tirage déterministe par cellule garantit les raccords indépendamment
      // de l'ordre de découverte et des cellules ignorées dans la fenêtre.
      if (!nearby(grid.e+grid.a*col*factor,grid.f+grid.d*row*factor,180)) continue;
      random=inkRandom(seed^0xfde5^Math.imul(i,353));
      scatter=inkRandom(seed^0x54a1^Math.imul(i,631));
    }
    for (let dy=0;dy<step;dy++) for (let dx=0;dx<step;dx++) {
      const x=col+dx/step,y=row+dy/step;
      const n=(row*step+dy)*pitch+col*step+dx;
      const j=Math.round(y*factor)*cols+Math.round(x*factor);
      const cell=Math.round(y)*stride+Math.round(x),local=surface[cell];
      if (!natural(local) || floor[j]!==floorType.ground || distance[j]<1 || bank[j]<1) continue;
      // Déformer un voisinage commun aux deux textures. Plus d'écarts
      // en rase campagne, moins à la jonction des chemins et des ponts.
      const crumple=clamp(-gap[n]/step,.16,1);
      const u=x+crumple*(noise(x*.78,y*.78)*.97+noise(x*2.7,y*2.7)*.44);
      const v=y+crumple*(noise(y*.78,x*.78)*.97+noise(y*2.7,x*2.7)*.44);
      votes.fill(0);coverage.fill(0);
      let a=-1,b=-1,total=0;
      for (let yy=Math.floor(v)-1;yy<=Math.floor(v)+2;yy++) {
        for (let xx=Math.floor(u)-1;xx<=Math.floor(u)+2;xx++) {
          const index=xx+stride*yy,r=surface[index];
          const weight=2.2-(u-xx)**2-(v-yy)**2;
          if (weight<=0 || !natural(r)) continue;
          votes[r]+=weight*weight;
          total+=weight*weight;
          if (belts[index]) {
            const [k,amount]=beltCover[belts[index]];
            coverage[k]+=weight*weight*amount;
          }
        }
      }
      for (let r=0;r<votes.length;r++) if (votes[r]) {
        if (a<0 || votes[r]>votes[a]) { b=a;a=r; }
        else if (b<0 || votes[r]>votes[b]) b=r;
      }
      const room=Math.min(bank[j],distance[j],cuts[j]);
      const dry=clamp(room/4,0,1);
      const grit=soil[j]+noise(x*5,y*5)*45;
      for (let k=0;k<coverage.length;k++) if (coverage[k])
        deposit(k,n,col,row,coverage[k]/total*dry*(1+grit*.009));
      // Colonies basses sur le sol libre. La taille dépend de la place
      // réelle entre berge et sentier, même si les deux sont très proches.
      const density=belts[cell]===belt.scree || belts[cell]===belt.basalt ? .023:.042;
      if (vegetation && belts[cell] && gap[n]<-1.6 && scatter()<density*(gap[n]>-1.2*unit ? 1:.33)) {
        const pool=beltCover[belts[cell]][2];
        const start=Math.floor(scatter()*pool.length);
        // Éviter les silhouettes jumelles. Mesurer l'écart sur la grille
        // pour conserver exactement les mêmes bouquets après rotation.
        let tile=pool[start];
        for (let k=1;k<pool.length;k++) {
          if (!patches.some(p=>p.tile===tile && (p.u-x)**2+(p.v-y)**2<(.57*res/factor)**2)) break;
          tile=pool[(start+k)%pool.length];
        }
        const size=Math.min(.23+.32*scatter(),(-gap[n]-.9)*1.62/unit,room*1.35/res);
        if (size>.12) {
          const p=grid.transformPoint({x:x*factor,y:y*factor});
          patches.push({x:p.x,y:p.y,u:x,v:y,tile,w:size*312,opacity:.81+.18*scatter(),flip:scatter()<.5});
        }
      }
      if (b<0) continue;
      const share=votes[b]/(votes[a]+votes[b]);
      const strength=4*share*(1-share);
      const [bed,opacity,first,second]=beds[a][b];
      const ink=clamp(strength*(1+grit*.016),0,1)*dry;
      deposit(bed,n,col,row,opacity*ink);
      mix[3*n]=a;mix[3*n+1]=b;mix[3*n+2]=Math.round(share*255);
      // Garder le détail le long des pistes. Quelques éclats discrets
      // suffisent sur les marbres très sombres de la citadelle et du trône.
      const detailRate=(gap[n]>-1.25*unit ? .11:.008)*(a>=11 ? .28:belts[cell] ? .32:1);
      if (!details || gap[n]>-1.6 || random()>detailRate*Math.sqrt(ink)) continue;
      const pool=fringeTiles[a];
      const tile=random()<share*.84 ? (random()<.5 ? first:second):pool[Math.floor(random()*pool.length)];
      const stone=tile===12 || tile===15;
      const size=Math.min((.14+.24*random()**1.5)*(stone ? .79:1),(-gap[n]-.8)*1.8/unit,
        Math.min(bank[j],distance[j],cuts[j])*1.15/res);
      if (size<.075) continue;
      const p=grid.transformPoint({x:x*factor,y:y*factor});
      marks.push({x:p.x,y:p.y,tile,w:size*300,opacity:(stone ? .43:.73)+.26*random(),flip:random()<.5});
    }
  }
  return {mix,tones,marks,patches};
}

// Retourner chaque morceau de sol sur ses deux côtés : les fissures et
// le grain se rejoignent même entre deux répétitions de la planche.
function fringePattern(defs,sheet,tile) {
  const id='fringe-ground-'+tile,w=236,h=136;
  const pattern=etch(defs,'pattern',{id,patternUnits:'userSpaceOnUse',width:w*2,height:h*2});
  const piece=etch(defs,'symbol',{id:id+'-piece',viewBox:[tile%2*627+4,Math.floor(tile/2)*627+4,619,619],
    preserveAspectRatio:'none',overflow:'hidden'});
  etch(piece,'image',{href:sheet.src,width:1254,height:1254});
  for (const x of [1,-1]) for (const y of [1,-1]) {
    etch(pattern,'use',{href:'#'+id+'-piece',width:w,height:h,
      transform:'translate('+w+' '+h+') scale('+x+' '+y+')'});
  }
  return 'url(#'+id+')';
}

// Un seul dessin par motif sur la feuille, réutilisé à sa résolution
// native et découpé par les mêmes berges que les textures du sol.
function drawFringeMarks(land,defs,marks,id,art) {
  if (!art.naturalWidth || !marks.length) return;
  const layer=etch(land,'g',{id});
  const w=art.naturalWidth/4,h=art.naturalHeight/4;
  for (let k=0;k<16;k++) {
    const symbol=etch(defs,'symbol',{id:id+'-'+k,viewBox:[k%4*w,Math.floor(k/4)*h,w,h],overflow:'hidden'});
    etch(symbol,'image',{href:art.src,width:4*w,height:4*h});
  }
  for (const m of marks.sort((a,b)=>a.y-b.y)) {
    if (!nearby(m.x,m.y,m.w)) continue;
    const width=m.w,height=width*h/w;
    etch(layer,'use',{href:'#'+id+'-'+m.tile,width,height,opacity:m.opacity,x:-width/2,y:-height/2,
      transform:'translate('+xy(m.x,m.y)+')'+(m.flip ? 'scale(-1 1)':'')});
  }
}

// Les masques de sol et de lisière partagent cinq échantillons par cellule.
// Seuls les fondus sont interpolés. Les images du jeu restent nettes au
// zoom et partagent la découpe des rives, des failles et de la lave.
function drawBiomeFloors(svg,defs,terrain,grid,solid,cuts) {
  const {cols,rows,factor,surface,influence,soil}=terrain;
  const edge=etch(defs,'clipPath',{id:'dryLand'});
  etch(edge,'path',{d:solid,'clip-rule':'evenodd'});
  const land=etch(svg,'g',{id:'materials','clip-path':'url(#dryLand)'});
  const sheet=$('fringeGround');
  const textured=sheet.naturalWidth || $('fringeArt').naturalWidth || $('beltArt').naturalWidth;
  const w=cols/factor,h=rows/factor,step=textured ? 5:3;
  const mask=document.createElement('canvas');
  mask.width=w*step;mask.height=h*step;
  const ctx=mask.getContext('2d');
  const field=ctx.createImageData(mask.width,mask.height);
  const matrix=grid.scale(factor/step).translate(-.5,-.5);
  const {mix,tones,marks,patches}=textured ? biomeFringes(terrain,grid,cuts,step):{};
  for (const [rank,img] of groundArt.entries()) {
    if (!img?.naturalWidth || !surface.includes(rank) || (area && !area.ranks.has(rank))) continue;
    const type=regions[rank].classe;
    const [width,height,opacity]=grounds[type];
    const fill=engravedPattern(defs,'ground-'+type,img,width,height);
    // Mélanger les quatre voisins plutôt que de découper les cellules.
    // Les aspérités suivent le même lavis que le fond de carte.
    field.data.fill(0);
    let x0=w,x1=0,y0=h,y1=0;
    function weight(i) {
      if (surface[i]!==rank) return 0;
      return influence[i] || rank===0 || rank>=11 ? 1:.33;
    }
    for (let i=0;i<surface.length-w-1;i++) {
      const a=weight(i),b=weight(i+1),c=weight(i+w),d=weight(i+w+1);
      if (!(a || b || c || d) || i%w===w-1) continue;
      const col=i%w,row=Math.floor(i/w);
      if (area && !nearby(grid.e+grid.a*col*factor,grid.f+grid.d*row*factor,100)) continue;
      x0=Math.min(x0,col);y0=Math.min(y0,row);
      x1=Math.max(x1,col+1);y1=Math.max(y1,row+1);
      for (let y=0;y<step;y++) for (let x=0;x<step;x++) {
        const s=x/step,t=y/step;
        const j=Math.round((col+s)*factor)+Math.round((row+t)*factor)*cols;
        let coverage=(1-t)*(a+(b-a)*s)+t*(c+(d-c)*s);
        const n=(col+row*mask.width)*step+x+y*mask.width;
        if (mix && mix[3*n+2]) {
          const share=mix[3*n+2]/255;
          const weight=rank===mix[3*n] ? 1-share:rank===mix[3*n+1] ? share:0;
          // Revenir progressivement au fondu initial aux limites du masque.
          coverage+=(Math.max(a,b,c,d)*weight-coverage)*.73*clamp(coverage*4,0,1);
        }
        field.data[n*4+3]=255*coverage*(.96+soil[j]*.009);
      }
    }
    if (x1) publish(land,type,fill,opacity,x0,y0,x1,y1);
  }
  if (!textured) return;
  const transitions=etch(land,'g',{id:'transitions'});
  if (sheet.naturalWidth) tones.forEach(({alpha,x0,y0,x1,y1},k)=>{
    if (!x1) return;
    field.data.fill(0);
    for (let i=0;i<alpha.length;i++) field.data[i*4+3]=alpha[i];
    publish(transitions,'verge-'+k,fringePattern(defs,sheet,k),1,x0,y0,x1,y1);
  });
  drawFringeMarks(transitions,defs,marks,'fringes',$('fringeArt'));
  drawFringeMarks(transitions,defs,patches,'ecotones',$('beltArt'));

  function publish(layer,type,fill,opacity,x0,y0,x1,y1) {
    const p=grid.transformPoint({x:x0*factor,y:y0*factor});
    const q=grid.transformPoint({x:x1*factor,y:y1*factor});
    const box={x:Math.min(p.x,q.x),y:Math.min(p.y,q.y),width:Math.abs(q.x-p.x),height:Math.abs(q.y-p.y)};
    const fade=etch(defs,'mask',{id:'fade-'+type,'mask-type':'alpha',maskUnits:'userSpaceOnUse',...box});
    const image=etch(fade,'image',{width:mask.width,height:mask.height,transform:matrix});
    // L'atelier peut lire les pixels directement, sans aller-retour par un PNG.
    if (area?.batch) area.batch.masks.set(image,createImageBitmap(field));
    else if (!controller.tiles?.captureMask?.(image,field)) {
      ctx.putImageData(field,0,0);
      image.setAttribute('href',mask.toDataURL());
    }
    etch(layer,'rect',{...box,fill,'fill-opacity':opacity,mask:'url(#fade-'+type+')'});
  }
}

// Découper la planche aux joints horizontaux. Les décalages et les largeurs
// varient par bande pour ne pas répéter les mêmes brèches en colonne.
function flagstones(art,random) {
  const tile=document.createElement('canvas');
  tile.width=1152;tile.height=960;
  const ctx=tile.getContext('2d');
  ctx.imageSmoothingQuality='high';
  const seams=[13,134,260,386,505,628,745,885,1013,1147];
  for (let y=0;y<tile.height;) {
    const rows=Math.min((tile.height-y)/60,2+Math.floor(random()*3));
    const i=Math.floor(random()*(seams.length-rows)),h=rows*60;
    const w=tile.width/(random()<.53 ? 4:3);
    const start=-Math.floor(random()*w);
    for (let x=start;x<tile.width;x+=w) {
      ctx.drawImage(art,0,seams[i],art.naturalWidth,seams[i+rows]-seams[i],x,y,w,h);
    }
    y+=h;
  }
  return tile;
}

// Le rempart donne la découpe exacte de la cour. La terre réapparaît
// dans les creux du terrain, devant les portes et à l'approche de l'eau.
function drawStoneFloor(decor,terrain,project,grid,cuts) {
  const art=$('pavingArt');
  if (!art.naturalWidth) return;
  const {enclosures,seed,distance,bank,floor,cols,soil,biome,factor}=terrain;
  const layer=document.createElement('div');
  layer.id='paving';
  const courts=prisonLayers(enclosures.rings,project,layer,4e6);
  if (!courts.size) return;
  const random=inkRandom(seed^0x136),tile=flagstones(art,random);
  const grain=terrainGrain(random),stride=cols/factor;
  for (const [ring,ctx] of courts) {
    const {width,height}=ctx.canvas;
    const {a,b,c,d,e,f}=ctx.getTransform().multiply(grid).inverse();
    const mask=ctx.createImageData(width,height),pixels=mask.data;
    for (let y=0;y<height;y++) {
      let u=e+c*y,v=f+d*y;
      for (let x=0;x<width;x++,u+=a,v+=b) {
        const col=Math.floor(u),row=Math.floor(v),i=col+row*cols;
        if (floor[i]!==floorType.ground || biome[Math.round(u/factor)+Math.round(v/factor)*stride]!==3) continue;
        const t=u-col,s=v-row;
        const edge=Math.min(sampleCell(distance,i,cols,t,s),sampleCell(bank,i,cols,t,s),sampleCell(cuts,i,cols,t,s));
        if (edge<1) continue;
        const relief=sampleCell(soil,i,cols,t,s),sand=grain(u*.26,v*.34)+.5*grain(u*1.38,v*1.72);
        const wear=clamp(.8+relief*.022+sand*1.65,0,1);
        const n=4*(y*width+x);
        pixels[n]=21;pixels[n+1]=23;pixels[n+2]=35;
        pixels[n+3]=(40+200*wear)*clamp((edge-1)*.32,0,1);
      }
    }
    ctx.putImageData(mask,0,0);
    const points=ring.path.map(p=>project(p.u,p.v));
    const court=new Path2D(outlines([points]));
    ctx.globalCompositeOperation='destination-in';
    ctx.fill(court);
    ctx.globalCompositeOperation='destination-out';
    for (const [i,p] of points.entries()) if (ring.path[i].open) {
      const fade=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,38);
      fade.addColorStop(0,'#000b');fade.addColorStop(1,'#0000');
      ctx.fillStyle=fade;ctx.fillRect(p.x-38,p.y-38,76,76);
    }
    // Projeter les rangées comme les assises des tours, légèrement de biais.
    const texture=ctx.createPattern(tile,'repeat');
    texture.setTransform(new DOMMatrix([.36,.1*(random()-.5),-.038,.143,random()*200,random()*120]));
    ctx.globalCompositeOperation='source-atop';
    ctx.imageSmoothingQuality='medium';
    ctx.globalAlpha=.8;
    ctx.fillStyle=texture;
    ctx.fill(court);
  }
  decor.append(layer);
}

// Les sols et les murs suivent les mêmes enceintes. Chaque couche se
// partage son budget entre les prisons de la projection courante.
function prisonLayers(rings,project,decor,budget) {
  const layers=new Map();
  let pixels=0,side=1;
  for (const ring of rings) {
    if (ring.rank!==3) continue;
    const points=ring.path.map(p=>project(p.u,p.v));
    const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
    const x=Math.floor(Math.min(...xs))-28,y=Math.floor(Math.min(...ys))-57;
    const w=Math.ceil(Math.max(...xs))-x+28,h=Math.ceil(Math.max(...ys))-y+36;
    pixels+=w*h;side=Math.max(side,w,h);
    if (area && !area.intersects(x,y,w,h)) continue;
    layers.set(ring,{x,y,w,h});
  }
  const scale=Math.min(2,4000/side,Math.sqrt(budget/Math.max(1,pixels)));
  for (const [ring,{x,y,w,h}] of layers) {
    const canvas=document.createElement('canvas');
    canvas.width=Math.floor(w*scale);canvas.height=Math.floor(h*scale);
    Object.assign(canvas.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
    const ctx=canvas.getContext('2d');
    ctx.scale(canvas.width/w,canvas.height/h);ctx.translate(-x,-y);
    layers.set(ring,ctx);
    decor.append(canvas);
  }
  return layers;
}

// Les planches sont partagées. Seuls le cadrage et la position appartiennent
// à chaque motif. Toute la couche est remplacée avec la projection de la carte.
function placeEngraving(decor,m,style,tile,cols,rows,w,h,anchor) {
  if (area && !area.intersects(m.x-w/2,m.y-h*anchor,w,h)) return;
  if (area?.trees && m.layer===-1 && style==='landform') {
    area.trees.push({tile,x:m.x-w/2,y:m.y-h*anchor,w,h,flip:m.flip});
    return;
  }
  const el=document.createElement('span');
  el.className=style;
  if (m.id!==undefined) el.dataset.stamp=m.id;
  el.style.setProperty('--cut',(tile%cols)*100/(cols-1)+'% '+Math.floor(tile/cols)*100/(rows-1)+'%');
  Object.assign(el.style,{left:(m.x-w/2)+'px',top:(m.y-h*anchor)+'px',width:w+'px',height:h+'px'});
  if (m.flip) el.style.scale='-1 1';
  decor.append(el);
  return el;
}

const ruinTiles={72:[12,13,19],74:[14],75:[15,18],82:[16,17],83:[16,17,18]};
function addBuilding(decor,m,unit) {
  const turret=m.id>=96 && m.id<=99;
  const variant=motifVariant(m);
  let tile;
  if (turret) tile=20+m.id-96;
  else if (m.rank===2) {
    tile=m.id-64;
    if (tile<4 && variant<.45) tile+=8;
  } else {
    // Les gravures 82 et 83 restent les rochers d'origine dans la grotte.
    const choices=ruinTiles[m.id];
    tile=choices[Math.floor(variant*choices.length)];
  }
  const size=unit*m.width*(turret ? .91:m.rank===2 ? .98:.9);
  placeEngraving(decor,m,m.rank===2 ? 'building':'building masonry',tile,4,6,size,size,turret ? .72:.55);
}

// Les identifiants du générateur restent stables. Sur la planche de huit
// colonnes, quatre groupes de seize dessins se suivent : bois, zones humides
// et sable, cavernes et climats extrêmes, puis montagnes et abords royaux.
const wildTiles={5:13,6:21,7:10,8:28,13:54,15:6,16:5,17:6,22:54,25:30,58:55,
  82:36,83:54,85:37,86:38,87:39};
function addLandform(decor,m,unit,plants,peaks,willows,calcite) {
  const {id,rank}=m;
  const w=m.width*unit;
  let tile=wildTiles[id],style='landform',cols=8;
  let aspect=m.summitAspect ?? m.aspect ?? .92,anchor=.55;
  if (willows && rank===7 && id>=88 && id<=95) {
    const variant=motifVariant(m);
    const motif=[6,1,3,5,0,variant<.48 ? 2:7,8,4][id-88];
    placeWillow(decor,m,motif,w*(id===92 || id===93 ? 1.33:1.04));
    return true;
  } else if (id>=32 && id<48) {
    // Bois côtiers, pinèdes de sable, feuillus et conifères de nuit.
    tile=rank===5 ? 12+id%4:rank===1 ? id%4:id<40 ? id-32:8+id%4;
    aspect=id<40 ? .84:.8;
  } else if (id>=48 && id<=57 && plants) {
    // La petite flore, les souches et les blocs ont déjà une planche
    // transparente. La cadrer directement, sans passer par le fond réduit.
    cols=4;tile=id-48;style+=' underbrush';aspect=.82;
  } else if (id===4) {
    tile=motifVariant(m)<.5 ? 52:53;
    // Aligner le noir de la bouche avec la découpe du chemin dans le SVG.
    anchor=tile===52 ? .6:.67;
    style+=' cavern';
  } else if (id===9 || id===14) {
    tile=(id===9 ? 48:50)+Number(motifVariant(m)<.5);
    // Un grand massif atteint plus de 900 px. Garder la même silhouette
    // au zoom ou à la rotation en se basant sur sa largeur dans le monde.
    if (peaks && m.width>=.96) { cols=2;tile-=48;style+=' summit'; }
  } else if (id===80 || id===81) {
    if (calcite) {
      // Garder les proportions du calcaire. Les bouquets les plus bas
      // dégagent le passage des portes, les grands piliers forment la crête.
      const rim=m.calcite!==undefined;
      const variant=m.calcite??Math.floor(motifVariant(m)*16);
      const size=w*(rim ? 1:.87);
      placeEngraving(decor,m,'landform stalagmite',variant,4,4,size,size,rim ? .81:.63);
      return true;
    }
    tile=32+id-80+(motifVariant(m)<.5 ? 0:2);
    if (m.layer===.5) anchor=.75;
  } else if (id>=88 && id<=95) {
    tile=16+id-88;aspect=id===92 || id===93 ? 1:.86;
  } else if (id>=120 && id<=123) tile=24+id-120;
  else if (id>=76 && id<=79) { tile=28+id-76;aspect=.97; }
  else if (id>=112 && id<=119) tile=40+id-112;
  else if (id>=128 && id<=135) { tile=56+id-128;style+=' court'; }
  if (tile===undefined) return false;
  if (id>=76 && id<=79 || id===8 || id===25) style+=' sand';
  if (id>=80 && id<=87) style+=' cavern';
  if (rank===7 && id>=88) style+=' bog';
  if (rank===6 && id>=88) style+=' jungle';
  placeEngraving(decor,m,style,tile,cols,cols,w,w*aspect,anchor);
  return true;
}

// La planche aligne quatorze créneaux entre x=85 et x=1441. Les deux
// façades alternent, la dernière bande est le chemin de ronde vu du dessus.
// Les copies latérales permettent de lire à cheval sur le raccord du motif.
function wallStrips(art) {
  if (!art.naturalWidth) return null;
  const strip=document.createElement('canvas');
  strip.width=4*224*3;strip.height=76*3;
  const ctx=strip.getContext('2d');
  ctx.imageSmoothingQuality='high';
  ctx.filter='saturate(.52) brightness(.98)';
  for (let j=0;j<4;j++) {
    const x=j*224*3;
    ctx.drawImage(art,85,j%2 ? 427:52,1356,298,x,0,224*3,53*3);
    ctx.drawImage(art,85,818,1356,164,x,54*3,224*3,22*3);
  }
  return strip;
}

// Sur une pente, les assises suivent le mur et les contreforts restent
// verticaux. Le chemin de ronde suit les deux bords taillés en biseau.
function drawCurtain(ctx,segments,strip,stones,random,buildings) {
  const height=35,half=10;
  function face(p,q,length,offset) {
    if (Math.abs(q.x-p.x)<.01) return;
    ctx.save();
    ctx.transform((q.x-p.x)/length,(q.y-p.y)/length,0,1,p.x,p.y-height);
    ctx.drawImage(strip,(offset-1)*3,16*3,(length+2)*3,37*3,-1,-1,length+2,height+2);
    ctx.restore();
  }
  // Les deux arêtes du mur partagent le même sommet à chaque virage.
  for (const {p,q,tx,ty} of segments) {
    p.out=q.into={x:-ty,y:tx};
  }
  function join(p) {
    if (p.left) return;
    const a=p.into||p.out,b=p.out||p.into;
    const k=half/Math.max(.92,1+a.x*b.x+a.y*b.y);
    p.nx=(a.x+b.x)*k;p.ny=(a.y+b.y)*k;
    p.left={x:p.x-p.nx,y:p.y-p.ny};
    p.right={x:p.x+p.nx,y:p.y+p.ny};
  }
  for (const {p,q,tx,ty,length,offset} of segments) {
    join(p);join(q);
    if (!p.into && ty<0) face(p.left,p.right,2*half,offset);
    if (!q.out && ty>0) face(q.left,q.right,2*half,offset+length);
    const edge=tx<0 ? 'left':'right';
    face(p[edge],q[edge],length,offset);
  }
  for (const {p,q,tx,ty,length,offset} of segments) {
    const dir=tx<0 ? -1:1;
    const a=(p.nx*tx+p.ny*ty)*dir,b=(q.nx*tx+q.ny*ty)*dir;
    const side=Math.abs(tx)<.62;
    ctx.save();
    ctx.transform(tx,ty,-ty*dir,tx*dir,p.x,p.y-height);
    ctx.beginPath();
    ctx.moveTo(-a-.6,-half-1);ctx.lineTo(length-b+.6,-half-1);
    ctx.lineTo(length+b+.6,half+1);ctx.lineTo(a-.6,half+1);
    ctx.closePath();ctx.clip();
    const l=Math.abs(a)+1,w=length+l+Math.abs(b)+1;
    ctx.drawImage(strip,(offset-l)*3,side ? 54*3:0,w*3,(side ? 22:19)*3,-l,-half-1,w,2*half+2);
    ctx.restore();
  }
  // Quelques blocs tombés et chaînes contre les assises. Ne rien déposer
  // aux extrémités, là où le rempart laisse passer la piste.
  if (!stones.naturalWidth) return;
  const sw=stones.naturalWidth/4,sh=stones.naturalHeight/6;
  let gap=0;
  ctx.globalAlpha=.78;
  ctx.imageSmoothingQuality='medium';
  for (const {p,q,tx,length} of segments) {
    gap-=length;
    if (gap>0 || !p.into || !q.out || Math.abs(tx)<.68) continue;
    const foot=tx<0 ? p.left:p.right;
    // Garder les escaliers, les grilles et le seuil des tours dégagés.
    if (buildings.some(m=>Math.abs(m.x-foot.x)<m.radius+12 && Math.abs(m.y-foot.y)<m.radius)) continue;
    const tile=random()<.62 ? 16:random()<.55 ? 14:17;
    const w=24+random()*19;
    ctx.drawImage(stones,tile%4*sw,Math.floor(tile/4)*sh,sw,sh,foot.x-w*.5,foot.y-w*.52,w,w);
    gap=70+random()*105;
  }
}

function drawEnclosures(ground,{enclosures,seed},project,decor,marks,width) {
  const shared=inkRandom(seed^0xb436);
  const ramparts=prisonLayers(enclosures.rings,project,decor,6e6);
  const strip=ramparts.size && wallStrips($('wallArt'));
  const buildings=marks.filter(m=>m.rank===3 || (m.id>=96 && m.id<=99))
    .map(m=>({x:m.x,y:m.y,radius:m.width*width*.4}));
  ground.save();
  for (const [index,ring] of enclosures.rings.entries()) {
    const random=area ? inkRandom(seed^0xb436^Math.imul(index,401)):shared;
    const {rank,path}=ring,ctx=ramparts.get(ring) ?? ground;
    if (area && (rank===3 && ctx===ground || rank===4 && !area.inside && !area.reveal)) continue;
    ctx.globalCompositeOperation='source-over';ctx.lineJoin='round';ctx.lineCap='round';
    const points=path.map(p=>({...project(p.u,p.v),open:p.open}));
    const rim=new Path2D(),segments=[];
    let run=random()*448;
    for (const [i,q] of points.entries()) {
      const p=points.at(i-1);
      if (p.open || q.open) continue;
      const dx=q.x-p.x,dy=q.y-p.y,length=Math.hypot(dx,dy);
      if (!length) continue;
      rim.moveTo(p.x,p.y);rim.lineTo(q.x,q.y);
      if (rank===3) {
        segments.push({p,q,length,tx:dx/length,ty:dy/length,offset:224+run%448});
        run+=length;
      }
    }
    function stroke(dy,color,width) {
      ctx.save();ctx.translate(0,dy);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke(rim);ctx.restore();
    }
    if (rank===4) {
      for (let j=5;j>=1;j--) stroke(3,'#15141c22',13+6*j);
      continue;
    }
    // Ombre projetée au sol, puis pénombre sous les pierres du parapet.
    for (let k=5;k>=1;k--) stroke(5,'#19141914',23+4*k);
    ctx.lineCap='butt';
    stroke(-35,'#302b2a',16);
    if (strip) drawCurtain(ctx,segments,strip,$('districtArt'),random,buildings);
    else {
      // Copie locale sans la planche de maçonnerie.
      for (let j=0;j<7;j++) {
        stroke(-j*5,'#373032',22);stroke(-j*5-1,j<2 ? '#645b50':'#796f63',20);
      }
      stroke(-34,'#a59886',19);stroke(-35,'#665c52',13);
      ctx.fillStyle='#93897e';
      for (const {p} of segments) ctx.fillRect(p.x-4,p.y-45,8,8);
    }
  }
  ground.restore();
}

// Petits traits par nappes sur le lavis. Les brins restent verticaux
// en portrait, les rides du sable et du givre suivent le même vent local.
function drawGround(layer,{biome,surface,influence,soil,distance,cols,res,factor,u0,v0,seed,floor},project,width,height,bank) {
  let random=inkRandom(seed^0x5ca1);
  const stride=cols/factor;
  // Regrouper les hachures par encre et par secteur, sans élément DOM
  // par brin d'herbe. La lumière accroche seulement quelques arêtes.
  const strokes=new Map();
  for (let i=0;i<biome.length;i++) {
    const rank=biome[i];
    if (area) random=inkRandom(seed^0x5ca1^Math.imul(i,401));
    if (!rank || rank===3 || random()>.72) continue;
    const textured=groundArt[surface[i]]?.naturalWidth;
    if (textured && (influence[i] || surface[i]!==rank)) continue;
    const x=Math.round((i%stride+random()-.5)*factor),y=Math.round((Math.floor(i/stride)+random()-.5)*factor);
    const k=x+y*cols;
    if (distance[k]<.17*res || soil[k]<-5 || floor[k]>floorType.rock || bank[k]<6) continue;
    const p=project(u0+x/res,v0+y/res);
    if (!nearby(p.x,p.y,width*.24)) continue;
    const stone=rank===4 || rank===10,sand=rank===8 || (rank===1 && influence[i]);
    const ice=rank===9,marsh=rank===6 || rank===7;
    if (rank===7 && influence[i]) continue;
    const slope=soil[k+1]*.012;
    const key=sector(p)+(textured ? '-wash':'');
    if (!strokes.has(key)) strokes.set(key,{textured,shadow:'',light:'',blades:'',stones:'',glaze:''});
    const tile=strokes.get(key);
    const count=3+Math.floor(random()*6);
    for (let j=0;j<count;j++) {
      const a=p.x+(random()-.5)*.19*width,b=p.y+(random()-.5)*.13*height;
      const size=(.009+random()**2*.039)*width;
      const start='M'+xy(a,b);
      const r=size*(sand ? 2.4:marsh ? 1.65:1),rise=slope*r*.6;
      const line=start+'q'+xy(r*.46,rise*.55-size*.09)+' '+xy(r,rise);
      tile.shadow+=line;
      if (ice || random()<.48) tile.light+=line;
      if (ice && j%2===0) {
        tile.glaze+=start+'l'+xy(size*.6,-size*.24)+' '+xy(size*.29,1.3)+' '+xy(size*.75,-size*.42);
      } else if ((stone && random()<.68) || random()<.09) {
        const h=size*(.24+random()*.32);
        const ridge=start+'l'+xy(size*.19,-h*.7)+' '+xy(size*.47,-h*.3);
        tile.stones+=ridge+' '+xy(size*.34,h)+'Z';
        tile.light+=ridge;
      } else if (!ice && !sand && !stone && j===0) {
        const h=(marsh ? 10:6)+random()*7;
        for (let t=-2;t<=2;t++) {
          const base='M'+xy(a+t*1.6,b+random());
          const dx=t*(2+random()*2)+1,dy=-h*(.5+random()*.68);
          const blade=base+'q'+xy(dx*.13,dy*.68)+' '+xy(dx,dy);
          tile.blades+=blade+'q'+xy(-dx*.65,-dy*.38)+' '+xy(1.7-dx,-dy)+'Z';
          if (t%2===0) tile.light+=blade;
        }
      }
    }
  }
  const hatching=etch(layer,'g',{id:'hatching'});
  const faint=etch(hatching,'g',{opacity:.18});
  for (const tile of strokes.values()) {
    const ground=tile.textured ? faint:hatching;
    pen(ground,tile.shadow,'#34261977',1.25);
    pen(ground,tile.stones,'#312a258c',1,{fill:'#6049356b'});
    pen(ground,tile.blades,'#282e1db0',.7,{fill:'#8e873cb8'});
    pen(ground,tile.light,'#ffecb88a',.91,{transform:'translate(-.65 -1)'});
    pen(ground,tile.glaze,'#f6fcffc9',1.2);
  }
}

// Tracer les roseaux et l'eau des hauts-fonds au-dessus de leur ombre.
function drawClearings(layer,glades,scenes,project,bankAt) {
  const x=project(1,0),y=project(0,1);
  for (const p of scenes) {
    if (p.rank!==6 || groundArt[6]?.naturalWidth || (p.id>=120 && p.id!==122)) continue;
    const center=project(p.u,p.v+p.width*.16);
    const scale=p.width;
    let light='',dark='';
    for (let k=0;k<3;k++) {
      let d='';
      for (let j=0;j<=16;j++) {
        const a=k*.46+(2.95-k*.71)*j/16;
        const u=Math.cos(a)*(.51+k*.085)*scale,v=Math.sin(a)*(.44+k*.1)*scale*.49;
        d+=(j ? 'L':'M')+xy(center.x+x.x*u+y.x*v,center.y+x.y*u+y.y*v);
      }
      if (k===1) dark=d;
      else light+=d;
    }
    pen(layer,light,'#f6f2c99e',1.25);
    pen(layer,dark,'#233c3699',1.7);
  }
  if (groundArt[5]?.naturalWidth) return;
  for (const {u,v,r,seed} of glades) {
    const random=inkRandom(seed);
    let grass='',ground='';
    for (let k=0;k<76*r;k++) {
      const a=random()*Math.PI*2,d=Math.sqrt(random())*r*.88;
      const x=u+Math.cos(a)*d,y=v+Math.sin(a)*d*.84;
      if (bankAt(x,y)<.07) continue;
      const p=project(x,y);
      ground+='M'+xy(p.x-6,p.y)+'h'+Math.round(6+random()*21);
      if (random()<.41) for (let j=-2;j<=2;j++) {
        grass+='M'+xy(p.x,p.y)+'l'+xy(4*j,-random()*12-4);
      }
    }
    pen(layer,ground,'#54432563',1.3);
    pen(layer,grass,'#3c482998',1.24);
  }
}

// Lavis et détails à la plume dans les coordonnées de la carte.
function drawGeology(ctx,terrain,project,scenes) {
  const x=project(1,0),y=project(0,1);
  ctx.save();
  ctx.transform(x.x,x.y,y.x,y.y,0,0);
  ctx.lineJoin='round';ctx.lineCap='round';
  function ink(points,color,width) {
    ctx.beginPath();
    for (const [u,v] of points) ctx.lineTo(u,v);
    if (width) {
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
    } else {
      ctx.fillStyle=color;ctx.fill();
    }
  }
  function wash(u,v,r,color) {
    if (area && !nearby(u*x.x,v*y.y,r*x.x)) return;
    const fill=ctx.createRadialGradient(u,v,0,u,v,r);
    fill.addColorStop(0,color);fill.addColorStop(1,color.slice(0,7)+'00');
    ctx.fillStyle=fill;ctx.fillRect(u-r,v-r,r*2,r*2);
  }
  if (terrain.whirlpool) {
    const {u,v,r,seed}=terrain.whirlpool,random=inkRandom(seed);
    ctx.save();ctx.translate(u,v);ctx.scale(r,r);
    wash(0,0,1.14,'#163d47ed');
    wash(0,0,.49,'#142933ed');
    // Lignes de courant, écume et contre-courants en arcs interrompus.
    for (let i=0;i<196;i++) {
      const start=random()*Math.PI*2,d=.08+random()**1.47*.94;
      const length=(1.34-d)*(.43+random()*2);
      const curve=[];
      for (let j=0;j<=32;j++) {
        const t=length*j/32,a=start+t,rad=d*(1-.23*t)+.012*Math.sin(7*a+d*12)+random()*.011;
        const x=rad*Math.cos(a),y=rad*Math.sin(a);
        curve.push([x,y]);
        if (d>.34 && random()<.075) ink([[x,y],[x+random()*.043,y]],'#fff9e0aa',.013);
      }
      ink(curve,i%3 ? '#132d3499':'#f4fffaae',.004+random()*.014);
    }
    wash(0,0,.28,'#0c1820ee');
    ctx.restore();
  }
  for (const range of terrain.ranges) {
    for (const p of range) wash(p.u+.08,p.v+.14,p.width*.68,'#45403946');
  }
  // Les lavis se superposent sous les groupes de rochers et les hauts-fonds.
  // L'eau du marais reste décorative et ne coupe pas les déplacements.
  for (const p of scenes) {
    if (p.rank===4) wash(p.u,p.v,p.width*.85,p.id===85 ? '#6cbcc7aa':'#102e368d');
    if (p.rank===9) wash(p.u,p.v,p.width*.82,'#a9d8e9be');
    if (p.rank===6 || p.rank===7) {
      wash(p.u,p.v,p.width*1.35,p.rank===7 ? '#444f48ab':p.id>=120 ? '#465534bd':'#648e97c7');
    }
  }
  // Un lavis continu sous les houppiers et les clairières.
  for (const p of terrain.forest.trees) {
    const color=p.rank===5 ? '#0c1027d9':p.rank===1 ? '#55402d76':p.id<40 ? '#31534374':'#6a793c77';
    wash(p.u+.025,p.v+.046,p.width*.79,color);
  }
  for (const {u,v,r,pine} of terrain.forest.glades) {
    wash(u,v,r*1.12,pine ? '#a4b59966':'#fcf2aeaa');
  }
  ctx.restore();
}

// Une seule planche teintée pour la page, aux dimensions du PNG local.
// Les nouveaux continents et les rotations réutilisent ses seize motifs.
let canopy;
function tintGroves(sheet) {
  const tile=document.createElement('canvas'),pen=tile.getContext('2d');
  tile.id='canopy';tile.width=sheet.naturalWidth;tile.height=sheet.naturalHeight;
  const w=tile.width/4,h=tile.height/4;
  pen.filter='contrast(1.13)';pen.drawImage(sheet,0,0);pen.filter='none';
  pen.globalCompositeOperation='multiply';
  const leaves=['#a2c3ad','#bfc9a1','#c4ceb1','#c8d2b7','#c7d7c6','#a1b99d','#d5d4b8','#a3c4b8',
    '#ced895','#daca8e','#bdcd98','#ceda9e','#b3c18c','#b2bf80','#dbc79b','#d6db9d'];
  for (const [i,color] of leaves.entries()) {
    const x=i%4*w,y=Math.floor(i/4)*h;
    const wash=pen.createLinearGradient(x,y,x+w*.17,y+h);
    wash.addColorStop(0,'#fdf7d8');wash.addColorStop(.4,color);
    wash.addColorStop(1,i<8?'#759382':'#968858');
    pen.fillStyle=wash;pen.fillRect(x,y,w,h);
  }
  pen.globalCompositeOperation='destination-in';pen.drawImage(sheet,0,0);
  // Deux variantes de la même planche fixe pour toute la page. Préparer
  // le bleu de nuit une fois au lieu de filtrer chaque arbre sur la carte.
  const night=document.createElement('canvas');
  night.id='nightCanopy';night.width=tile.width;night.height=tile.height;
  const moon=night.getContext('2d');
  moon.filter='grayscale(1) sepia(.76) hue-rotate(182deg) saturate(2.45) brightness(.62)';
  moon.drawImage(tile,0,0);
  return {day:tile,night};
}

let area=null;
function nearby(x,y,r=0) {
  return !area || area.intersects(x-r,y-r,2*r,2*r);
}
function terrainBounds(terrain,project) {
  const {u0,v0,res,rows,cols}=terrain;
  const corners=[u0,u0+cols/res].flatMap(u=>[v0,v0+rows/res].map(v=>project(u,v)));
  const xs=corners.map(p=>p.x),ys=corners.map(p=>p.y);
  const x0=Math.min(...xs),y0=Math.min(...ys);
  return {x0,y0,w:Math.ceil(Math.max(...xs)-x0),h:Math.ceil(Math.max(...ys)-y0)};
}
function *drawTerrain(terrain,project,width,height,contours) {
  const canvas=viewport ? document.createElement('canvas'):$('terrain');
  const sheet=$('engravings'),groves=$('groves'),scenery=$('scenery');
  const towns=$('towns'),caverns=$('caverns'),ramparts=$('ramparts'),climates=$('climates');
  const {u0,v0,res,cols,bounds:{x0,y0,w,h}}=terrain;
  const districtArt=$('districtArt'),flowArt=$('flowArt'),reliefArt=$('reliefArt');
  // Ne télécharger les six anciennes planches que pour une copie incomplète
  // du prototype. Le même mécanisme d'attente sert aussi en ouverture locale.
  const peakArt=$('peakArt'),willows=$('zelenArt'),calcite=$('calciteArt');
  const art=area ? area.images : [...sheets,...groundArt.filter(Boolean)];
  if ([reliefArt,scenery,districtArt].some(img=>img.src && img.complete && !img.naturalWidth)) {
    for (const [img,file] of [[sheet,'gravures-campagne.png'],[groves,'gravures-forets.png'],
      [towns,'gravures-bourgs.png'],[caverns,'gravures-cavernes.png'],
      [ramparts,'gravures-enceintes.png'],[climates,'gravures-climats.png']]) {
      if (!img.src) img.src=atlasImage(file);
      art.push(img);
    }
  }
  const pending=art.find(image=>!image.complete);
  if (pending) {
    if (area) {
      yield waitForImages(art);
      return yield* drawTerrain(terrain,project,width,height,contours);
    }
    pending.addEventListener('load',projectSites,{once:true});
    pending.addEventListener('error',projectSites,{once:true});
    return;
  }
  if (!reliefArt.naturalWidth && groves.naturalWidth) canopy??=tintGroves(groves);
  // Garder le pas du lavis commun à deux fenêtres voisines. Les bornes
  // sont arrondies dans le repère des pixels du continent entier.
  const scale=Math.min(1,4000/w,4000/h,Math.sqrt(9e6/(w*h)));
  const sx=Math.floor(w*scale)/w,sy=Math.floor(h*scale)/h;
  const dx=area ? Math.floor((area.left-x0)*sx):0;
  const dy=area ? Math.floor((area.top-y0)*sy):0;
  canvas.width=area ? Math.ceil((area.right-x0)*sx)-dx:Math.floor(w*scale);
  canvas.height=area ? Math.ceil((area.bottom-y0)*sy)-dy:Math.floor(h*scale);
  Object.assign(canvas.style,{left:(x0+dx/sx)+'px',top:(y0+dy/sy)+'px',
    width:canvas.width/sx+'px',height:canvas.height/sy+'px'});
  const ctx=canvas.getContext('2d');
  ctx.translate(-dx,-dy);ctx.scale(sx,sy);ctx.translate(-x0,-y0);
  const {bank}=terrain;
  const bankAt=(u,v)=>{
    const gap=bank[Math.round((u-u0)*res)+cols*Math.round((v-v0)*res)];
    return gap<6 ? gap/res:Infinity;
  };
  const {cuts,lava,grid}=drawCoasts(ctx,terrain,project,bank,flowArt);
  if (area) yield;
  // Réduire les versants et les dunes à l'approche des failles et des
  // coulées. Le lavis et la gravure partagent la même emprise.
  const scenes=[];
  for (const p of terrain.scenes) {
    if (area && (!nearby(p.u*width,p.v*height,p.width*width*1.4) ||
        p.rank===4 && !area.inside && !area.reveal)) continue;
    if (p.rank===10) { scenes.push(p);continue; }
    const gap=cuts[Math.round((p.u-u0)*res)+cols*Math.round((p.v-v0)*res)]/res;
    if (gap>=p.width*.55) scenes.push(p);
    else if (gap>.095) scenes.push({...p,width:gap*1.8});
  }
  drawGeology(ctx,terrain,project,scenes);
  const decor=document.createDocumentFragment();
  const land=yield* drawEngraving(ctx,decor,terrain,{project,grid,cuts,bank,width,height,scenes,bankAt,contours});
  ctx.save();
  ctx.clip(land);
  ctx.globalCompositeOperation='multiply';
  ctx.fillStyle=ctx.createPattern(paper,'repeat');
  ctx.fillRect(x0,y0,w,h);
  ctx.restore();
  ctx.globalCompositeOperation='source-over';
  lava.paint();
  ctx.globalCompositeOperation='multiply';
  // Accorder les ombres proches des lieux à leurs décors de combat.
  for (const n of game.nodes) {
    if (!nearby(n.x,n.y,width)) continue;
    const r=width*(n.extent==='enclave' ? .66:.95);
    const wash=ctx.createRadialGradient(n.x,n.y,0,n.x,n.y,r);
    wash.addColorStop(0,regions[n.rank].wash+'30');
    wash.addColorStop(1,regions[n.rank].wash+'00');
    ctx.fillStyle=wash;
    ctx.fillRect(n.x-r,n.y-r,2*r,2*r);
  }
  const substitutes=[28,20,29,26,24,16,20,19,25,24,31,27,27,22,24,17];
  const landscapeFallback=[18,23,13,13,21,6,13,9,14,20,31];
  const districtFallback=[29,29,2,29,29,2,29,29,54,26,22,54,8,8,25,8,
    24,14,54,22,54,50,48,54,52,54,52,52,20,20,21,51];
  const {details,entrances}=terrain.enclosures;
  const marks=terrain.marks.concat(terrain.forest.trees,scenes,details,entrances,
    reliefArt.naturalWidth ? terrain.abords:[])
    .map(m=>({layer:0,...m,...project(m.u,m.v)}));
  // Au-delà de 18 secteurs (24 Mpx maximum au zoom 2), les vignettes
  // natives évitent de conserver une canopée géante en mémoire.
  if (area && !area.batch && !area.reveal && area.tiles.length<=18) area.trees=[];
  function flushGrove() {
    if (!area?.trees) return;
    viewport.paintWoodland(area,decor,reliefArt,area.trees);
    area.trees=null;
  }
  let enclosed=false;
  // Les lieux de campagne restent lisibles au pied des grands massifs.
  for (const m of marks.sort((a,b)=>a.layer-b.layer || a.y-b.y)) {
    if (m.layer>=0 && area?.trees) flushGrove();
    if (!enclosed && m.layer>0) {
      drawEnclosures(ctx,terrain,project,decor,marks,width);
      enclosed=true;
    }
    if (area && (!nearby(m.x,m.y,m.width*width) ||
        (m.rank===4 || m.id===4 || (m.id>=80 && m.id<=87)) && !area.inside && !area.reveal)) continue;
    if (m.id>=48 && m.id<=58 && bankAt(m.u,m.v)<m.width*.18) continue;
    const marsh=m.rank===6 || m.rank===7;
    if (m.rank && m.id>=64 && m.id<96 && bankAt(m.u,m.v)<m.width*(marsh ? -.05:.36)) continue;
    if (m.id>=128 && (bankAt(m.u,m.v)<m.width*.6 ||
        cuts[Math.round((m.u-u0)*res)+cols*Math.round((m.v-v0)*res)]<m.width*res*.78)) continue;
    if (districtArt.naturalWidth && ((m.rank===2 && m.id>=64 && m.id<=71) ||
        (m.rank===3 && ruinTiles[m.id]) || (m.id>=96 && m.id<=99))) {
      addBuilding(decor,m,width);
      continue;
    }
    if (reliefArt.naturalWidth && addLandform(decor,m,width,scenery.naturalWidth,peakArt.naturalWidth,willows.naturalWidth,calcite.naturalWidth)) continue;
    // Dans une copie sans les planches PNG, garder la plantation à la
    // plume, les mêmes clairières et les mêmes ouvertures sur les chemins.
    let id=m.id;
    if (id>=112 && !climates.naturalWidth) id=[58,14,58,14,9,9,55,9,41,43,93,45][id-112];
    if (id>=96 && id<112 && !ramparts.naturalWidth) id=26;
    if (id>=64 && id<96 && !(id<80 ? towns:caverns).naturalWidth) id=districtFallback[id-64];
    if (id>=48 && id<64 && !scenery.naturalWidth) id=landscapeFallback[id-48];
    if (id>=32 && id<48 && !groves.naturalWidth) id=id<40 ? 15:7;
    if (id<16 && !sheet.naturalWidth) id=substitutes[id];
    const source=id>=112 ? climates:id>=96 ? ramparts:id>=80 ? caverns:id>=64 ? towns:id>=48 ? scenery:
      id>=32 ? (m.rank===5 ? canopy.night:canopy.day):id>=16 ? (sketches ??= makeSketches()):sheet;
    const sw=(source.naturalWidth || source.width)/4,sh=(source.naturalHeight || source.height)/4;
    const ratio=id>=48 ? (id>=61 ? .95:.74)
      : id>=32 ? (id<40 ? .84:.68):id===8 || id===30 ? .54:id===12 || id>=16 ? 1:.8;
    const w=width*m.width,h=w*(m.summitAspect ?? m.aspect ?? ratio);
    ctx.save();
    if (id<16) lava.clipPaper();
    ctx.translate(m.x,m.y-h*(m.layer===.5 ? .25:m.layer===.75 ? .135:0));ctx.globalAlpha=m.alpha;
    if (m.flip) ctx.scale(-1,1);
    if (id>=32) ctx.globalCompositeOperation='source-over';
    if (id>=48 && m.rank!==8 && !marsh && m.rank!==9) {
      // Une ombre de contact effilée relie le pied de la gravure au lavis.
      ctx.save();ctx.translate(w*.04,h*.31);ctx.scale(w*.56,h*.23);
      const shade=ctx.createRadialGradient(0,0,0,0,0,1);
      shade.addColorStop(0,'#30271686');shade.addColorStop(1,'#30271600');
      ctx.fillStyle=shade;ctx.fillRect(-1,-1,2,2);ctx.restore();
    }
    if (m.summitAspect || id===4) {
      // Détacher les cimes du premier plan sans noircir les gravures qui
      // se chevauchent. La neige se fond dans le papier au pied des pics.
      ctx.globalCompositeOperation='source-over';
      const snow=ctx.createRadialGradient(0,-h*.1,0,0,-h*.07,w*.46);
      snow.addColorStop(0,'#fffcf2');
      snow.addColorStop(.38,'#f3f6f1f9');
      snow.addColorStop(.74,'#c4d2d154');
      snow.addColorStop(1,'#c4d2d100');
      ctx.fillStyle=snow;
      ctx.fillRect(-w*.52,-h*.62,w*1.04,h*1.2);
      ctx.globalCompositeOperation='multiply';
    }
    if (m.rank===2) ctx.filter='brightness(.79) saturate(.72)';
    if (m.rank===3 || (id>=96 && id<=99)) ctx.filter='saturate(.64) brightness(.85)';
    if (m.rank===4) ctx.filter='grayscale(.52) sepia(.34) hue-rotate(134deg) brightness(.84)';
    if (m.rank===7) ctx.filter='saturate(.6) brightness(.85)';
    if (m.rank===9) ctx.filter='saturate(1.35)';
    if (m.rank===10) ctx.filter='saturate(.73) brightness(.78)';
    ctx.drawImage(source,(id%4)*sw,Math.floor(id%16/4)*sh,sw,sh,-w/2,-h/2,w,h);
    ctx.restore();
  }
  flushGrove();
  if (!enclosed) drawEnclosures(ctx,terrain,project,decor,marks,width);
  if (area?.batch) {
    yield area.batch.paint({terrain:canvas,decor,lavaLayer:area.lavaLayer,images:art,byId:$});
    return;
  }
  publishTerrain(canvas,decor,terrain,width);
}
function publishTerrain(canvas,decor,terrain,width) {
  publishSheets();
  if (viewport) {
    map.dataset.render=area.batch ? 'tiles':'classic';
    if (area.batch) map.dataset.cache=String(area.hits);
    else delete map.dataset.cache;
    canvas.id='terrain';
    canvas.setAttribute('aria-hidden','true');
    $('terrain').replaceWith(canvas);
    area.publish();
    map.classList.remove('new-terrain');
  }
  $('decor').replaceChildren(decor);
  if (!area || (!area.inside && !area.reveal && terrain.cave.points.some(p=>nearby(p.x,p.y,width)))) {
    drawMassif(terrain,width);
  } else {
    $('massif').width=$('massif').height=0;
  }
}

// Une grotte solitaire conserve le sol de son hôte. Seul un territoire de
// grotte a deux faces, dont les coordonnées et les liaisons sont communes.
function underground(n) { return n.rank===4; }
function cavePlan(terrain,project,width) {
  const {enclosures,trails}=terrain;
  const shape=new Path2D(),points=[];
  function add(p) { points.push(p);return p; }
  function room(p,r) {
    add(p);
    shape.moveTo(p.x+r,p.y);
    shape.arc(p.x,p.y,r,0,Math.PI*2);
  }
  for (const {rank,path} of enclosures.rings) if (rank===4) {
    for (const [i,{u,v}] of path.entries()) {
      const {x,y}=add(project(u,v));
      if (!i) shape.moveTo(x,y);
      else shape.lineTo(x,y);
    }
    shape.closePath();
  }
  // Les ouvertures dans les stalagmites, les côtes et les petits massifs
  // sans enceinte ne doivent jamais couper une salle ou un chemin interne.
  for (const n of game.nodes) if (underground(n)) room(n,Math.max(145,width*.51));
  const doors=enclosures.entrances.map(d=>({...d,...project(d.u,d.v)}));
  for (const trail of trails) {
    if (underground(trail.a)!==underground(trail.b)) {
      const {u,v}=trail.door ?? pointOnTrail(trail,.5);
      const p=project(u,v);
      if (!trail.door) doors.push({u,v,...p,width:.52});
      trail.threshold={...p,u,v};
      room(p,width*.18);
    }
    if (underground(trail.a) && underground(trail.b)) {
      for (let k=1;k<16;k++) {
        const {u,v}=pointOnTrail(trail,k/16);
        room(project(u,v),width*.29);
      }
    }
  }
  return {shape,points,doors};
}

// Peindre le toit une seule fois par projection dans le rectangle du massif.
// Les sommets débordent de la ligne des parois pour fondre les contreforts.
function drawMassif({cave,seed},unit) {
  const canvas=$('massif'),{shape,points,doors}=cave;
  canvas.hidden=!points.length;
  if (!points.length) { canvas.width=canvas.height=0;return; }
  const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
  const left=Math.min(...xs)-unit,top=Math.min(...ys)-unit;
  const w=Math.ceil(Math.max(...xs)+unit-left),h=Math.ceil(Math.max(...ys)+unit-top);
  const scale=Math.min(1,4000/w,4000/h,Math.sqrt(4e6/(w*h)));
  // Conserver l'origine et le tirage de la chaîne entière même quand
  // plusieurs grottes distantes partagent cette silhouette.
  const sx=Math.ceil(w*scale)/w,sy=Math.ceil(h*scale)/h;
  const dx=area ? Math.max(0,Math.floor((area.left-left)*sx)):0;
  const dy=area ? Math.max(0,Math.floor((area.top-top)*sy)):0;
  const right=area ? Math.min(w,area.right-left):w;
  const bottom=area ? Math.min(h,area.bottom-top):h;
  canvas.width=Math.max(0,Math.ceil(right*sx)-dx);
  canvas.height=Math.max(0,Math.ceil(bottom*sy)-dy);
  if (!canvas.width || !canvas.height) return;
  Object.assign(canvas.style,{left:(left+dx/sx)+'px',top:(top+dy/sy)+'px',
    width:canvas.width/sx+'px',height:canvas.height/sy+'px'});
  const ctx=canvas.getContext('2d'),random=inkRandom(seed^0xb491);
  const rock=$('peakArt'),art=$('reliefArt');
  const peaks=[];
  for (let y=top;y<top+h;y+=unit*.26) for (let x=left;x<left+w;x+=unit*.32) {
    const px=x+random()*unit*.26,py=y+random()*unit*.19;
    if (!ctx.isPointInPath(shape,px,py)) continue;
    const size=unit*(.7+random()*.72);
    peaks.push({x:px,y:py,size,tile:Math.floor(random()*4),flip:random()<.5});
  }
  ctx.translate(-dx,-dy);ctx.scale(sx,sy);ctx.translate(-left,-top);
  ctx.fillStyle='#504b43';
  ctx.fill(shape);
  ctx.lineJoin='round';
  for (const radius of [68,38,19]) {
    ctx.strokeStyle='#36322d55';ctx.lineWidth=radius;ctx.stroke(shape);
  }
  function print(sheet,cols,tile,x,y,w,h,flip,anchor) {
    const sw=sheet.naturalWidth/cols,sh=sheet.naturalHeight/cols;
    ctx.save();ctx.translate(x,y);
    if (flip) ctx.scale(-1,1);
    ctx.drawImage(sheet,tile%cols*sw,Math.floor(tile/cols)*sh,sw,sh,-w/2,-h*anchor,w,h);
    ctx.restore();
  }
  for (const {x,y,size,tile,flip} of peaks.sort((a,b)=>a.y-b.y)) {
    if (rock.naturalWidth) print(rock,2,tile,x,y,size,size*.84,flip,.59);
    else if (art.naturalWidth) print(art,8,48+tile,x,y,size,size*.84,flip,.59);
  }
  for (const door of doors) {
    const tile=motifVariant(door)<.5 ? 52:53,w=door.width*unit*1.12;
    if (art.naturalWidth) print(art,8,tile,door.x,door.y,w,w*.78,door.flip,tile===52 ? .6:.67);
  }
}

// En portrait, aligner la longueur du continent avec la hauteur de l'écran.
// Seule la projection change, les gravures restent à l'endroit.
const portrait=viewport ? {matches:false}:matchMedia('(max-width: 600px) and (orientation: portrait)');
function projectSites() {
  const narrow=portrait.matches;
  const angle=narrow ? Math.PI/2:0;
  const c=Math.cos(angle), s=Math.sin(angle);
  const width=narrow ? 266:330, height=narrow ? 280:208;
  map.classList.toggle('portrait',narrow);
  map.style.setProperty('--unit-x',width+'px');
  map.style.setProperty('--unit-y',height+'px');
  const project=(u,v)=>({x:(u*c-v*s)*width, y:(u*s+v*c)*height});
  for (const n of game.nodes) {
    const p=project(n.u,n.v);
    n.x=Math.round(p.x);
    n.y=Math.round(p.y);
  }
  for (const trail of game.terrain.trails) {
    const {a,b,c,d}=trail,p=project(c.u,c.v),q=project(d.u,d.v);
    const x=Math.min(a.x,b.x,p.x,q.x)-80,y=Math.min(a.y,b.y,p.y,q.y)-80;
    trail.ink={state:trail.ink?.state,x,y,w:Math.max(a.x,b.x,p.x,q.x)-x+80,h:Math.max(a.y,b.y,p.y,q.y)-y+80,d:`M${a.x} ${a.y} C${p.x} ${p.y} ${q.x} ${q.y} ${b.x} ${b.y}`};
  }
  game.terrain.cave=cavePlan(game.terrain,project,width);
  game.terrain.bounds=terrainBounds(game.terrain,project);
  if (viewport) {
    painter.clear();
    map.classList.add('new-terrain');
    projection={project,width,height};
  } else if (controller.tiles?.prepare) {
    // L'atelier peut réutiliser le décor. Les pistes, les seuils et le toit
    // restent ceux de la projection courante, même sur une carte mémorisée.
    const terrain=game.terrain;
    controller.tiles.prepare({terrain,view,images:[...sheets,...groundArt.filter(Boolean)],
      paint:()=>drawTerrain(terrain,project,width,height).next(),
      restore:()=>{
        const {res,u0,v0}=terrain;
        const a=project(1/res,0),b=project(0,1/res),p=project(u0,v0);
        publishSheets();
        drawWaters($('decor'),terrain,project,new DOMMatrix([a.x,a.y,b.x,b.y,p.x,p.y]));
        drawMassif(terrain,width);
      }});
  } else drawTerrain(game.terrain,project,width,height).next();
  // Interrompre seulement l'encre du chemin dans le noir de la bouche.
  // Conserver les courbes et leurs extrémités pour la navigation.
  const {x0,y0,w,h}=game.terrain.bounds;
  let clip=`M${x0} ${y0}h${w}v${h}h-${w}Z`;
  for (const door of game.terrain.enclosures.entrances) {
    const {x,y}=project(door.u,door.v),r=door.width*width*.134;
    clip+=`M${x-r} ${y}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0Z`;
  }
  $('tunnelOpenings').setAttribute('d',clip);
}

function location() { return game.nodes[game.here]; }
function litBeacon(n) { return n.kind==='beacon' && n.cleared; }
function sheltered(n) {
  if (litBeacon(n)) return true;
  for (const id of n.links) if (litBeacon(game.nodes[id])) return true;
  return false;
}
function inFog() { return game.light===0 && !sheltered(location()); }
function vision() { return Math.max(1,Math.ceil(game.light/2)); }

// Le camp partage l'horizon du premier secteur. Les solitaires gardent le
// rang de leur hôte. Une fusion peut déplacer une frontière loin du nœud
// marqué « sortie » : c'est la liaison réelle qui fait foi.
function territory(n) { return n.rank || (underground(game.nodes[1]) ? 0:game.nodes[1].rank); }
// Le seuil est une position d'observation sur une liaison existante.
// L'armée garde sa dernière case conquise tant que la suivante n'est pas prise.
function viewSite() { return game.gate?.to ?? location(); }
function focusPoint() { return game.gate?.trail.threshold ?? location(); }
function frontier(n) { return territory(n)!==territory(viewSite()); }
function passage(n) { return underground(n)!==underground(viewSite()); }

// À la frontière, seule la première destination directement reliée est
// visible. Ne jamais prolonger la vue à travers une bouche de grotte.
// Les retours, eux, suivent toujours tous les lieux conquis.
function explore(movement=false,range=vision()) {
  const fromGate=!movement && game.gate;
  const start=fromGate ? viewSite().id:game.here;
  const queue=[start],distance=new Map([[start,fromGate ? 1:0]]);
  for (const id of queue) {
    const n=game.nodes[id],d=distance.get(id);
    if (movement ? !n.cleared:d>=range || frontier(n)) continue;
    for (const next of n.links) {
      const other=game.nodes[next];
      if (distance.has(next)) continue;
      if (movement) {
        if (!other.cleared && (d>=range || !visible.has(next) || (game.gate && other!==game.gate.to))) continue;
      } else if (passage(other) || (d>0 && frontier(other))) continue;
      queue.push(next);
      distance.set(next,d+1);
    }
  }
  return distance;
}
function duration(days) { return days+(days===1?' jour':' jours'); }
function travel(n) {
  if (game.ended || !n?.cleared || n===location() || !reachable.has(n.id)) return;
  // Remonter les distances minimales, puis passer chaque nuit à son étape
  // réelle pour tenir compte des refuges traversés dans le brouillard.
  const path=[];
  let stop=n;
  while (stop!==location()) {
    path.push(stop.id);
    const previous=[...stop.links].find(id=>game.nodes[id].cleared && reachable.get(id)===reachable.get(stop.id)-1);
    stop=game.nodes[previous];
  }
  game.gate=null;
  controller.arrive(n,path);
  render(true);
}
function conquests() { return game.nodes.filter(n=>n.cleared && n.rank).length; }
// Les fiches et les cases utilisent la même vignette, y compris les
// gravures empruntées aux planches de décors pour les très grands biomes.
const siteImage=new Image();
siteImage.onerror=()=>map.classList.add('sites-missing');
siteImage.src=atlasImage(siteAtlas.file);
map.style.setProperty('--sites','url("'+siteImage.src+'")');
function placeArt(el,{tile,key,sheet}) {
  const [cols,rows]=sheet ? extensionSheets[sheet]:[siteAtlas.cols,siteAtlas.rows];
  if (sheet) el.style.setProperty('--sites','url("'+atlasImage($(sheet).dataset.sheet)+'")');
  const col=tile%cols,row=Math.floor(tile/cols);
  el.dataset.poi=key;
  el.style.setProperty('--tile',`${100*col/(cols-1)}% ${100*row/(rows-1)}% / ${cols*100}% ${rows*100}%`);
}

function drawSite(n,entry) {
  const direct=controller.canOpenDirectly?.(n);
  const active=n===location() && (!game.gate || overview);
  const locked=!direct && !reachable.has(n.id), remote=!direct && !visible.has(n.id);
  const el=document.createElement('article');
  el.className='site '+n.kind+(active?' current':n.cleared?' visited':locked?' blocked':'');
  if (direct) el.classList.add('admin-access');
  if (sheltered(n)) el.classList.add('sheltered');
  if (remote) el.classList.add('remote');
  el.dataset.id=n.id;
  const unknown=!direct && !overview && !n.cleared && n.enemyHP===100 && (locked || (!entry && (frontier(n) || inFog())));
  const name=unknown ? 'Lieu inconnu':n.name;
  el.setAttribute('aria-label',name);
  el.style.left=n.x+'px';
  el.style.top=n.y+'px';
  if (entry) el.classList.add('frontier');
  if (!direct && !overview && !entry && !active && !inFog() && !sheltered(n) && visible.get(n.id)===vision()) {
    el.classList.add('fringe');
    const p=focusPoint();
    el.style.setProperty('--toward',(Math.atan2(n.y-p.y,n.x-p.x)+Math.PI/2)+'rad');
    el.style.setProperty('--fade',game.light%2?'#0002':'#0008');
  }
  // Le symbole décrit la rencontre, indépendamment du rôle du carrefour.
  const symbol=active ? 'compass':n.cleared ? 'check':unknown ? 'unknown':n.kind==='beacon' ? 'event':'cross';
  const badge=unknown && locked ? 'lock':n.kind==='beacon' ? 'flame':n.kind==='boss' ? 'crown':
    n.cleared ? symbol:'cross';
  el.dataset.symbol=symbol;
  const mark=symbol==='unknown' ? '?':symbol==='event' ? '!':icon(symbol);
  const id='place-'+n.id, title=unknown && locked ? name:n.place.title;
  const status=active ? (sheltered(n)?'Ici · Refuge':'Vous êtes ici') :
    n.cleared && !locked ? 'Déjà visité':remote ? 'Hors de portée':locked ? 'Chemin bloqué':
    n.enemyHP<100 ? 'Ennemi '+n.enemyHP+' PV' : ['Facile','Normal','Difficile','Décisif'][n.threat];
  const kind=unknown && locked ? 'À découvrir':n.kind==='camp' ? 'Camp':n.kind==='boss' ? 'Boss final':
    n.kind==='beacon' ? 'Balise':'Combat';
  if (active) el.setAttribute('aria-current','location');
  placeArt(el,n.place);
  const family=regions[n.environment];
  if (family.pigment) el.style.setProperty('--pigment',family.pigment);
  el.dataset.rank=n.environment;
  el.dataset.classe=family.classe;
  el.dataset.combat=n.combat;
  el.dataset.extent=n.extent;
  el.dataset.step=n.step;
  el.dataset.host=n.host;
  el.dataset.bonus=n.bonus;
  const label={compass:'Position actuelle',check:'Conquis',unknown:'Inconnu',event:'Événement',cross:'Combat'}[symbol];
  el.innerHTML=`<span class="art" aria-hidden="true">${icon(badge)}</span>
  <button class="place" popovertarget="${id}" aria-label="${label} · ${name} · ${status}">
    <span class="pin" aria-hidden="true">${mark}</span>
  </button>`;
  if (active && !overview) el.insertAdjacentHTML('beforeend',`
    <svg class="army-arrow" viewBox="0 0 42 36" aria-hidden="true">
      <path d="M3 5 21 12 39 5 21 32Z" fill="#ffcc25" stroke="#382006" stroke-width="4" stroke-linejoin="round"/>
      <path d="M3 5 21 12V32Z" fill="#fff492"/>
      <path d="M3 5 21 12 39 5" fill="none" stroke="#fff9cd" stroke-width="2" stroke-linejoin="round"/>
    </svg>`);
  if (n.x<focusPoint().x) el.classList.add('west');
  controller.details(el,n,{id,active,locked,unknown,direct,name,family,badge,title,status,kind});
  return el;
}

// Brouillard de guerre fixe. L'exploration dépend des positions atteintes,
// jamais de la lumière, du survol ou du mode de contrôle « Vue complète ».
// La toile suit le monde au zoom. La projection conserve un seul masque,
// renouvelé quand la position ou les tronçons praticables changent.
function drawSurvey(roads) {
  const {cave,bounds,surface,cols,rows,factor}=game.terrain;
  const here=viewSite(),inside=underground(here);
  map.classList.toggle('inside-cave',inside);
  const origin=focusPoint();
  if (cave.surveyed===origin && cave.roads===roads) return;
  cave.surveyed=origin;
  cave.roads=roads;
  cave.known=null;
  // Le voile de la position précédente reste sur la carte en tampon.
  // Le nouveau sert immédiatement à choisir les secteurs à préparer.
  const {x0,y0,w,h}=bounds;
  const canvas=cave.survey=buffer ? $('uncharted').cloneNode(false):$('uncharted');
  const scale=Math.min(.12,1536/w,1536/h);
  canvas.width=Math.ceil(w*scale);canvas.height=Math.ceil(h*scale);
  Object.assign(canvas.style,{width:w+'px',height:h+'px'});
  // Le voile est relu en entier juste après le dessin pour choisir les secteurs.
  const ctx=canvas.getContext('2d',{willReadFrequently:!!viewport});
  ctx.fillStyle=inside ? '#000':'#0b1118';
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.scale(canvas.width/w,canvas.height/h);ctx.translate(-x0,-y0);
  ctx.globalCompositeOperation='destination-out';
  // Le voile fixe sert aussi au chargement des secteurs. Suivre la piste
  // jusque sur les ponts sans ajouter de lieu à la mémoire d'exploration.
  if (roads) {
    ctx.save();
    ctx.lineWidth=88;
    ctx.lineCap=ctx.lineJoin='round';
    ctx.filter=`blur(${10*scale}px)`;
    ctx.stroke(new Path2D(roads));
    ctx.restore();
  }
  if (inside) {
    // Estomper uniquement le contour de l'union. Un trait appliqué à
    // chaque arc des galeries assombrirait aussi les salles centrales.
    ctx.filter='blur(4px)';
    ctx.fill(cave.shape);
    return;
  }
  const {discovered,nodes}=game;
  const local=explore(false,Math.ceil(settings.maxLight/2));
  for (const id of local.keys()) if (!frontier(nodes[id])) discovered.add(id);
  // Suivre la grille réelle du sol. Le flou ne porte que sur la frange du
  // voile, pas sur les textures de la carte. La mer ouverte reste inconnue.
  const field=document.createElement('canvas');
  field.width=cols/factor;field.height=rows/factor;
  const brush=field.getContext('2d',{willReadFrequently:!!viewport}),cells=brush.createImageData(field.width,field.height);
  const {res,u0,v0}=game.terrain,step=res/factor;
  let left=field.width,top=field.height,right=0,bottom=0;
  for (const id of discovered) {
    const n=nodes[id],cx=(n.u-u0)*step,cy=(n.v-v0)*step,r=step*2.35;
    left=Math.min(left,Math.floor(cx-r)-1);top=Math.min(top,Math.floor(cy-r)-1);
    right=Math.max(right,Math.ceil(cx+r)+1);bottom=Math.max(bottom,Math.ceil(cy+r)+1);
    for (let y=Math.max(0,Math.floor(cy-r));y<Math.min(cy+r,field.height);y++) {
      for (let x=Math.max(0,Math.floor(cx-r));x<Math.min(cx+r,field.width);x++) {
        const i=x+y*field.width;
        if (surface[i]!==n.rank || (x-cx)**2+(y-cy)**2>r*r) continue;
        cells.data[i*4+3]=frontier(n) ? 190:255;
      }
    }
  }
  // Ne pas flouter la carte entière quand seule la zone du camp est
  // dégagée. Garder une cellule transparente pour l'interpolation.
  if (discovered.size) {
    left=Math.max(left,0);top=Math.max(top,0);
    const sw=Math.min(right,field.width)-left,sh=Math.min(bottom,field.height)-top;
    brush.putImageData(cells,0,0,left,top,sw,sh);
    ctx.save();
    ctx.filter='blur(8px)';
    const rotated=portrait.matches;
    const sx=(rotated?h:w)/field.width,sy=(rotated?w:h)/field.height;
    ctx.translate(rotated?x0+w:x0,y0);
    if (rotated) ctx.rotate(Math.PI/2);
    ctx.drawImage(field,left,top,sw,sh,left*sx,top*sy,sw*sx,sh*sy);
    ctx.restore();
  }
  // Dégager les lieux à cheval sur une lisière et les entrées de grotte.
  function uncover(p,r,alpha) {
    const wash=ctx.createRadialGradient(p.x,p.y,r*.36,p.x,p.y,r);
    wash.addColorStop(0,'rgba(0,0,0,'+alpha+')');wash.addColorStop(1,'transparent');
    ctx.fillStyle=wash;ctx.fillRect(p.x-r,p.y-r,2*r,2*r);
  }
  for (const id of discovered) uncover(nodes[id],285,1);
  if (game.gate) { uncover(origin,345,1);return; }
  for (const trail of game.terrain.trails) {
    const other=here===trail.a ? trail.b:here===trail.b ? trail.a:null;
    if (!other || !frontier(other)) continue;
    const target=trail.threshold ?? other;
    // Dégager le repère sans inscrire le biome voisin dans les découvertes.
    uncover(target,trail.threshold ? 385:285,1);
  }
}

// Les deux bandes suivent l'armée. Les coordonnées de génération gardent
// la même distance après un zoom, un déplacement de caméra ou une rotation.
function drawFog(shown) {
  const p=focusPoint();
  const distance=n=>Math.hypot(n.u-p.u,n.v-p.v);
  const reach=1+Math.max(game.light,sheltered(location())?3:0)*.48;
  // Une liaison exceptionnellement longue doit rester dans la bande proche.
  const far=Math.max(reach+settings.fogBand,...Array.from(visible.keys(),id=>distance(game.nodes[id])));
  $('mist').style.setProperty('--reach',reach);
  $('mist').style.setProperty('--far',far);
  const remembered=new Set();
  for (const n of game.nodes) {
    if (n.cleared && !passage(n) && !shown.has(n.id) && distance(n)<far) remembered.add(n.id);
  }
  // N'afficher ni repère ni tronçon vers un stage englouti au niveau 2.
  const paths=[], markers=[];
  for (const id of remembered) {
    const n=game.nodes[id];
    for (const next of n.links) {
      const other=game.nodes[next];
      if (passage(other) || !other.cleared || (!shown.has(next) && (!remembered.has(next) || next<id))) continue;
      const dx=other.x-n.x, dy=other.y-n.y;
      // Arrêter le trait avant la fiche d'un stage encore visible.
      const t=shown.has(next) ? 1-Math.min(52/Math.abs(dx),68/Math.abs(dy)) : 1;
      paths.push(`<path d="M${n.x} ${n.y} l${dx*t} ${dy*t}"/>`);
    }
    markers.push(`<g data-memory="${n.id}" transform="translate(${n.x} ${n.y})">
      <rect x="-16" y="-16" width="32" height="32" transform="rotate(45)" rx="2"/></g>`);
  }
  $('memory').innerHTML=paths.join('')+markers.join('');
}
function locateNeighbors(on) {
  map.classList.toggle('locating',on);
  $('neighbors').setAttribute('aria-pressed',String(on));
  $('neighbors').textContent=on?'Estomper les voisins':'Repérer les voisins';
}
// Les flèches ne sont ni des cases ni des événements. Une même arche peut
// desservir plusieurs chemins, chacun garde sa destination et son retour.
function drawPassages(shown) {
  const layer=document.createDocumentFragment(),here=location(),placed=[];
  if (overview) return layer;
  const rooms=Array.from(shown,id=>game.nodes[id]);
  for (const trail of game.terrain.trails) {
    if (!trail.threshold || (trail.a!==here && trail.b!==here) || (game.gate && game.gate.trail!==trail)) continue;
    const to=trail.a===here ? trail.b:trail.a;
    const {x,y}=trail.threshold;
    let best,cost=Infinity;
    for (const dy of [44,-42,104,-104,164,-164]) for (const dx of [0,70,-70,140,-140]) {
      const p={x:x+dx,y:y+dy};
      const score=Math.hypot(dx,dy-44);
      if (score>=cost || rooms.some(q=>Math.hypot(p.x-q.x,p.y-q.y-45)<91) ||
          placed.some(q=>Math.hypot(p.x-q.x,p.y-q.y)<78)) continue;
      best=p;cost=score;
    }
    const p=best ?? {x,y};
    placed.push(p);
    const button=document.createElement('button');
    button.className='passage'+(game.gate ? ' back':'');
    button.dataset.to=game.gate ? here.id:to.id;
    button.style.left=p.x+'px';button.style.top=p.y+'px';
    button.title=(underground(viewSite()) ? 'Sortir de la grotte':'Entrer dans la grotte')+' · Passage gratuit';
    button.setAttribute('aria-label',button.title);
    button.innerHTML=icon(game.gate ? 'backtrack':'junction');
    button.disabled=!!game.ended;
    button.onclick=e=>{
      if ((dragged && e.detail) || game.ended) return;
      game.gate=game.gate ? null:{trail,to};
      render(true);
    };
    layer.append(button);
  }
  return layer;
}
// Une seule vue locale en tampon. La caméra et les boutons sont ceux
// de l'arrivée dès la première image. Seul l'ancien voile reste en place
// le temps de dessiner les secteurs découverts à l'issue du niveau.
let buffer=null;
function finishReturn() {
  if (!buffer) return;
  buffer=null;
  map.classList.remove('return-buffer');
  const survey=game.terrain.cave.survey;
  if (survey && survey!==$('uncharted')) $('uncharted').replaceWith(survey);
  applyView();
}
// Le halo et l’aperçu au survol désignent la même étape, y compris devant
// une porte gratuite. Les trajets de plusieurs jours restent dans le menu.
function directDestination(trail) {
  if (overview || game.ended || (game.gate && game.gate.trail!==trail)) return null;
  const here=location();
  const to=trail.a===here ? trail.b:trail.b===here ? trail.a:null;
  if (!to || !here.links.has(to.id)) return null;
  return (trail.threshold && !game.gate) || reachable.get(to.id)===1 ? to:null;
}

// Une porte sépare deux tronçons d'une même courbe. L'éclaircie et les
// flèches s'arrêtent au même seuil, quel que soit le sens de la marche.
function routeSection(trail,gate) {
  const here=location(),to=trail.a===here ? trail.b:trail.a;
  const curve=document.createElementNS('http://www.w3.org/2000/svg','path');
  curve.setAttribute('d',trail.ink.d);
  const length=curve.getTotalLength();
  const point=d=>curve.getPointAtLength(trail.a===here ? d:length-d);
  let start=0,end=length;
  if (trail.threshold) {
    const distance=n=>Math.hypot(n.x-trail.threshold.x,n.y-trail.threshold.y);
    const threshold=length*distance(here)/(distance(here)+distance(to));
    if (gate) end=threshold;
    else start=threshold;
  }
  return {point,start,end};
}

function roadOpening(trail) {
  if (!trail.threshold) return trail.ink.d;
  const {point,start,end}=routeSection(trail,!game.gate);
  const steps=Math.max(1,Math.ceil((end-start)/16));
  let d='';
  for (let i=0;i<=steps;i++) {
    const {x,y}=point(start+(end-start)*i/steps);
    d+=(i?'L':'M')+x+' '+y;
  }
  return d;
}

function drawRoutes() {
  clearTouchPreview();
  clearRoutePreview();
  if (buffer && (overview || buffer.inside!==underground(viewSite()))) {
    finishReturn();
    map.classList.add('new-terrain');
  }
  $('mist').classList.remove('inspect');
  const lights=[],paths=[],clearings=[],openings=[],cards=document.createDocumentFragment();
  const nearby=document.createDocumentFragment();
  // L'accès direct de l'admin ne modifie ni la portée des routes ni les découvertes.
  const shown=new Set(visible.keys());
  for (const n of game.nodes) {
    if (overview || (sheltered(n) && !passage(n) && (!frontier(n) || n.cleared))) shown.add(n.id);
  }
  const passages=drawPassages(shown);
  if (!overview) drawFog(shown);
  else $('memory').replaceChildren();
  for (const id of shown) {
    const n=game.nodes[id];
    // Après le franchissement d'un seuil, le premier lieu est déjà dans
    // le territoire observé. Seule l'entrée choisie peut alors être jouée.
    const entry=!overview && !game.ended && visible.has(id) && reachable.get(id)===1 &&
      (game.gate ? n===game.gate.to:frontier(n));
    if (!overview && (entry || sheltered(n))) {
      const radius=litBeacon(n) ? 320:255;
      clearings.push(`<circle cx="${n.x}" cy="${n.y}" r="${radius}"/>`);
      if (litBeacon(n)) lights.push(`<circle class="halo" cx="${n.x}" cy="${n.y}" r="${radius}"/>`);
    }
    const card=drawSite(n,entry);
    if (overview) {
      cards.append(card);
    } else if (!entry && !game.light && !sheltered(n) && location().links.has(id) && !game.ended) {
      nearby.append(card);
    } else cards.append(card);
  }
  // Les mêmes règles gouvernent la piste au sol, les ponts et la vue
  // d'ensemble. Conserver les rubans lors d'un changement de portée.
  for (const trail of game.terrain.trails) {
    const {a,b,ink,threshold}=trail;
    const beacon=litBeacon(a)||litBeacon(b);
    const show=overview || (threshold ?
      (game.gate ? game.gate.trail===trail:a===location() || b===location()) :
      shown.has(a.id) && shown.has(b.id) &&
      (a===location() || b===location() || (!frontier(a) && !frontier(b))) &&
      (beacon || visible.has(a.id) && visible.has(b.id)));
    const taken=a.cleared && b.cleared;
    const open=!!threshold || a.cleared && reachable.has(b.id) || b.cleared && reachable.has(a.id);
    const style=taken ? 'taken':open ? 'open':'';
    const direct=show && directDestination(trail);
    const state=!show ? null:direct ? style+' direct':style;
    if (direct) openings.push(roadOpening(trail));
    if (ink.state!==state) {
      ink.state=state;
      if (ink.canvas) {
        ink.canvas.hidden=!show;
        ink.canvas.className=state||'';
      }
    }
    if (!show) continue;
    if (!overview && beacon && !threshold) {
      lights.push('<path class="refuge" d="'+ink.d+'"/>');
      const dx=b.x-a.x,dy=b.y-a.y;
      const angle=Math.atan2(dy,dx)*180/Math.PI;
      const middle=`translate(${a.x+dx/2} ${a.y+dy/2}) rotate(${angle})`;
      clearings.push(`<ellipse transform="${middle}" rx="${Math.hypot(dx,dy)/2+100}" ry="175"/>`);
    }
    paths.push(`<path class="trail ${state}" d="${ink.d}"/>`);
  }
  // Une même bande étroite dans les deux voiles. La brume de progression
  // conserve un léger voile sur le sol quand toute la lumière est perdue.
  const roads=openings.join(' ');
  if (roads) clearings.push(`<path d="${roads}" fill="none" stroke="black" stroke-width="76"
    stroke-linecap="round" stroke-linejoin="round" opacity=".94" style="filter:blur(9px)"/>`);
  if (!viewport || !overview) drawSurvey(roads);
  if (viewport && !overview && !game.terrain.cave.known) {
    game.terrain.cave.known=viewport.revealedSectors(game.terrain.cave.survey,game.terrain.bounds);
  }
  $('neighbors').hidden=!nearby.childElementCount;
  $('landmarks').replaceChildren($('memory'),routePreview,nearby,passages);
  $('clearings').innerHTML=clearings.join('');
  $('mist').classList.toggle('refuges',clearings.length>0);
  $('roads').innerHTML=lights.join('')+'<g clip-path="url(#tunnels)">'+paths.join('')+'</g>';
  $('sites').replaceChildren(cards);
}
function render(focus=false) {
  visible=explore();
  reachable=explore(true);
  const completed=conquests();
  $('returns').hidden=!!game.ended || !completed;
  $('biome').textContent=regions[viewSite().rank].name;
  $('weather').textContent=sheltered(location())?'Refuge de balise':
    inFog()?'Brouillard épais':['','Brouillard proche','Ciel clair','Horizon dégagé'][Math.min(3,vision())];
  $('forecast').innerHTML=Array.from({length:settings.maxLight},(_,i)=>'<i class="'+(i<game.light?'on':'')+'"></i>').join('');
  $('sight').textContent=(vision()===1?'Cases adjacentes':'Vision à '+vision()+' connexions')+
    (inFog()?' · Aucun soin passif':sheltered(location())?' · À l’abri':'');
  $('weather').title='Brume nocive · La lumière contrôle la portée et les soins. Le voile sombre cache les terres inexplorées.';
  controller.update(completed);
  map.classList.toggle('lost',inFog());
  locateNeighbors(false);
  drawRoutes();
  if (overview && focus) overview.recenter=true;
  if (focus && !overview?.fit) center();
  else paintView();
}

// Papier et brouillard utilisent le même bruit périodique avec des tirages
// indépendants. Seules les deux nappes de brume se déplacent avec le vent.
function grainTile(random,color) {
  const size=512, canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const pixels=ctx.createImageData(size,size);
  const luma=new Float32Array(size*size);
  const smooth=x=>x*x*(3-2*x);
  for (let cells=4; cells<=128; cells*=2) {
    const noise=Float32Array.from({length:cells*cells},()=>random()-.5);
    const weight=78/Math.sqrt(cells);
    for (let y=0;y<size;y++) {
      const v=y*cells/size, row=Math.floor(v), b=smooth(v-row);
      const r1=row*cells, r2=((row+1)%cells)*cells;
      for (let x=0;x<size;x++) {
        const u=x*cells/size, col=Math.floor(u), next=(col+1)%cells, a=smooth(u-col);
        const top=noise[r1+col]*(1-a)+noise[r1+next]*a;
        const bottom=noise[r2+col]*(1-a)+noise[r2+next]*a;
        luma[y*size+x]+=(top*(1-b)+bottom*b)*weight;
      }
    }
  }
  for (let i=0;i<luma.length;i++) {
    const [r,g,b]=color(luma[i]);
    pixels.data[i*4]=r; pixels.data[i*4+1]=g;
    pixels.data[i*4+2]=b; pixels.data[i*4+3]=255;
  }
  ctx.putImageData(pixels,0,0);
  return canvas;
}
function makeMist() {
  const canvas=grainTile(Math.random,noise=>{
    const grey=noise+56;
    return [grey*.85,grey+8,grey+16];
  });
  map.style.setProperty('--clouds','url('+canvas.toDataURL()+')');
}
function clearRoutePreview() {
  if (!routePreview.hasChildNodes()) return;
  routePreview.replaceChildren();
  delete routePreview.dataset.to;
}

// Une seule liaison praticable, dans le sens de la marche. Échantillonner
// la courbe déjà projetée garde les pointillés sur la piste et les ponts.
function previewRoute(target) {
  const site=target?.closest?.('.site,.passage');
  const id=site?.dataset.id ?? site?.dataset.to;
  if (id===routePreview.dataset.to) return;
  clearRoutePreview();
  if (!site || game.ended || overview || map.classList.contains('dragging')) return;
  const to=game.nodes[id],gate=site.classList.contains('passage');
  const trail=game.terrain.trails.find(t=>t.ink.state && directDestination(t)===to);
  if (!trail) return;
  let {point,start,end}=routeSection(trail,gate);
  const inset=Math.min(68,(end-start)*.28);
  start+=inset;
  end-=inset;
  // Une flèche au milieu de chaque série de points, même sur un petit pont.
  const arrows=Math.max(1,Math.round((end-start)/124));
  const stride=2*Math.max(1,Math.round((end-start)/arrows/28));
  const steps=arrows*stride;
  const marks=[];
  for (let i=0;i<=steps;i++) {
    const d=start+(end-start)*i/steps,{x,y}=point(d);
    if (i%stride===stride/2) {
      const next=point(d+1);
      const angle=Math.atan2(next.y-y,next.x-x)*180/Math.PI;
      marks.push(`<path transform="translate(${x} ${y}) rotate(${angle})" d="M10 0 -7 -8 -4 0 -7 8Z"/>`);
    } else marks.push(`<circle cx="${x}" cy="${y}" r="3.3"/>`);
  }
  routePreview.dataset.to=id;
  routePreview.innerHTML=marks.join('');
}

// L'éclaircie au survol ou au clavier ne modifie ni la portée ni le ciblage.
function inspectSite(target) {
  if (overview) return;
  previewRoute(target);
  const site=target?.closest?.('#sites .site:not(.blocked,.current,.remote,.sheltered)');
  const mist=$('mist');
  mist.classList.toggle('inspect',!!site);
  if (!site) return;
  const n=game.nodes[site.dataset.id], p=focusPoint();
  mist.style.setProperty('--dx',(n.x-p.x)+'px');
  mist.style.setProperty('--dy',(n.y-p.y)+'px');
}
// Le focus natif et le survol simulé peuvent précéder le premier clic
// tactile. Seul un appui terminé sur la même case confirme la sélection.
let touchPreview=null;
function clearTouchPreview() {
  if (!touchPreview) return;
  touchPreview.site.classList.remove('touch-selected');
  touchPreview.tip.remove();
  touchPreview=null;
  inspectSite(null);
}
map.addEventListener('pointerover',e=>{
  if (e.pointerType==='touch') return;
  clearTouchPreview();
  inspectSite(e.target);
});
map.addEventListener('pointerleave',e=>{ if (e.pointerType!=='touch') inspectSite(null); });
map.addEventListener('focusin',e=>inspectSite(e.target));
map.addEventListener('focusout',e=>{ if (!touchPreview) inspectSite(e.relatedTarget); });
root.addEventListener('keydown',clearTouchPreview);
const view={x:0,y:0,z:0};
let overview=null;
// L'inspection du jeu emprunte les symboles et les tracés de la vue du
// laboratoire. Elle n'ajoute aucune découverte et ne déplace jamais l'armée.
function inspectMap(mode) {
  const saved=overview?.saved ?? {...view};
  const complete=mode==='complete';
  overview=mode ? {saved,complete,fit:complete ? 0:.28}:null;
  map.classList.toggle('overview',!!overview);
  if (!complete) Object.assign(view,saved);
  render(complete);
}
if ($('overview')) $('overview').onclick=()=>{
  const previous=overview;
  overview=previous ? null : {saved:{...view},fit:0,recenter:false};
  map.classList.toggle('overview',!!overview);
  $('overview').setAttribute('aria-pressed',String(!!overview));
  $('overview').title=overview ? 'Revenir à la vue de l’armée' : 'Voir toute la carte sans brouillard';
  locateNeighbors(false);
  drawRoutes();
  if (previous) Object.assign(view,previous.saved);
  if (!previous || previous.recenter) center();
  else paintView();
};
function paintView() {
  controller.tiles?.move?.();
  if (viewport && root.isConnected && !suspended) {
    painter.update(viewport.sectorWindow(game.terrain,view,map,!!overview,!!overview?.complete));
    if (buffer && map.dataset.pending==='false') return finishReturn();
  }
  applyView();
}
function applyView() {
  map.querySelector('.details:popover-open')?.hidePopover();
  const {x,y,z}=view;
  const compact=!!overview && z<.48;
  map.classList.toggle('compact',compact);
  if (overview) map.style.setProperty('--road-width',Math.min(32,4/z));
  if (compact) map.style.setProperty('--pin-scale',Math.min(6,.72/z));
  else map.style.setProperty('--plate-scale',clamp(.72/z,1,1.62));
  const transform='translate('+x+'px,'+y+'px) scale('+z+')';
  $('world').style.transform=transform;
  const {x0,y0}=game.terrain.bounds;
  const left=x+x0*z,top=y+y0*z,survey=$('survey').style;
  $('uncharted').style.transform=`translate(${left}px,${top}px) scale(${z})`;
  // Couvrir aussi les marges, même si on entraîne la carte hors de l'écran.
  // Une terre déjà explorée peut sortir de l'ancienne fenêtre de rendu.
  // Cacher ses marges jusqu'au remplacement, même pendant un glissement.
  const bounds=buffer ?? game.terrain.bounds;
  const l=x+bounds.x0*z,t=y+bounds.y0*z;
  survey.setProperty('--l',(l+1)+'px');survey.setProperty('--t',(t+1)+'px');
  survey.setProperty('--r',(l+bounds.w*z-1)+'px');survey.setProperty('--b',(t+bounds.h*z-1)+'px');
  $('landmarks').style.transform=transform;
  $('clearings').setAttribute('transform',`translate(${x} ${y}) scale(${z})`);
  map.style.backgroundPosition=x+'px '+y+'px';
  map.style.backgroundSize=paper.width*z+'px';
  const p=focusPoint();
  const mist=$('mist').style;
  mist.setProperty('--z',z);
  mist.setProperty('--x',x+p.x*z+'px');
  mist.setProperty('--y',y+p.y*z+'px');
  mist.setProperty('--drift',x*.32+'px '+y*.32+'px');
  $('scale').textContent=Math.round(z*100)+' %';
}
function center() {
  const {clientWidth:w,clientHeight:h}=map;
  if (overview && (!viewport || overview.complete)) {
    const bounds=game.terrain.bounds;
    const space=Math.max(1,h-64);
    overview.fit=Math.min((w-16)/bounds.w,space/bounds.h);
    view.z=overview.fit;
    map.style.setProperty('--margin',(w-bounds.w*view.z)/2+'px');
    view.x=w/2-(bounds.x0+bounds.w/2)*view.z;
    view.y=space/2+8-(bounds.y0+bounds.h/2)*view.z;
    paintView();
    return;
  }
  const p=focusPoint();
  const margin=h<370 ? 32:h<540 ? 54:74;
  const halfW=portrait.matches ? 98:128, halfH=portrait.matches ? 105:90;
  const nearby=game.gate ? [p,viewSite()]:[p];
  for (const {a,b,threshold} of game.terrain.trails) {
    if (a===p || b===p) nearby.push(threshold ?? (a===p ? b:a));
  }
  const xs=nearby.map(n=>n.x),ys=nearby.map(n=>n.y);
  const x1=Math.min(...xs),x2=Math.max(...xs),y1=Math.min(...ys),y2=Math.max(...ys);
  // Ajuster au premier affichage seulement. Ensuite la caméra suit l'armée
  // par translation et privilégie les voisins qui tiennent à l'échelle choisie.
  if (!view.z) {
    view.z=clamp(Math.min((w-20)/(x2-x1+2*halfW),(h-2*margin)/(y2-y1+2*halfH),h/870),.28,.86);
  }
  function follow(pos,min,max,space,available=space) {
    const radius=space/(2*view.z);
    if (max-min<=2*radius) return clamp(pos,max-radius,min+radius);
    // Le bandeau apparaît après le choix du premier compagnon. Réduire
    // les marges si les voisins tiennent encore, sans changer le zoom.
    if (viewport && (max-min)*view.z<=available) return (min+max)/2;
    return pos;
  }
  view.x=w/2-follow(p.x,x1-halfW,x2+halfW,w-20)*view.z;
  view.y=h/2-follow(p.y,y1-halfH,y2+halfH,h-2*margin,h-20)*view.z;
  paintView();
}
function zoom(factor,x=map.clientWidth/2,y=map.clientHeight/2) {
  clearTouchPreview();
  const next=clamp(view.z*factor,overview?.fit ?? .28,2);
  view.x=x+(view.x-x)*next/view.z;
  view.y=y+(view.y-y)*next/view.z;
  view.z=next;
  paintView();
}
$('in').onclick=()=>zoom(1.2);
$('out').onclick=()=>zoom(1/1.2);
$('center').onclick=center;
$('neighbors').onclick=()=>{
  const reveal=!map.classList.contains('locating');
  if (reveal) center();
  locateNeighbors(reveal);
};

const point=e=>viewport ? viewport.overlayPoint(map,e.clientX,e.clientY):{x:e.clientX,y:e.clientY};
const mapRect=()=>viewport ? viewport.overlayRect(map,map):map.getBoundingClientRect();
map.addEventListener('wheel',e=>{
  e.preventDefault();
  const rect=mapRect(), {x,y}=point(e);
  zoom(Math.exp(-clamp(e.deltaY,-150,150)*.0016),x-rect.left,y-rect.top);
},{passive:false});
map.addEventListener('keydown',e=>{
  if (e.target!==map) return;
  const moves={ArrowLeft:[65,0],ArrowRight:[-65,0],ArrowUp:[0,65],ArrowDown:[0,-65]};
  if (e.key==='+' || e.key==='=') zoom(1.2);
  else if (e.key==='-') zoom(1/1.2);
  else if (e.key==='Home') center();
  else if (Object.hasOwn(moves,e.key)) {
    const [dx,dy]=moves[e.key];view.x+=dx;view.y+=dy;paintView();
  } else return;
  e.preventDefault();
});
const pointers=new Map();
let dragged=false,touchDown=false,previewedOnRelease=false;
root.addEventListener('pointerdown',e=>{
  touchDown=e.pointerType==='touch';
  previewedOnRelease=false;
  if (touchPreview && (!touchDown || pointers.size || !touchPreview.site.contains(e.target))) clearTouchPreview();
},true);
map.addEventListener('pointerdown',e=>{
  if (e.button!==0 || e.target.closest('#controls')) return;
  if (!pointers.size) dragged=false;
  pointers.set(e.pointerId,point(e));
  if (pointers.size>1) dragged=true;
});
map.addEventListener('pointermove',e=>{
  const last=pointers.get(e.pointerId);
  if (!last) return;
  const {x,y}=point(e);
  const dx=x-last.x,dy=y-last.y;
  if (!dragged && Math.hypot(dx,dy)<6) return;
  if (!map.classList.contains('dragging')) {
    clearTouchPreview();
    inspectSite(null);
  }
  dragged=true;
  map.setPointerCapture(e.pointerId);
  map.classList.add('dragging');
  if (pointers.size===2) {
    const other=Array.from(pointers.values()).find(p=>p!==last);
    const old=Math.hypot(last.x-other.x,last.y-other.y);
    const now=Math.hypot(x-other.x,y-other.y);
    const rect=mapRect();
    if (old>1) zoom(now/old,other.x-rect.left,other.y-rect.top);
  } else {
    view.x+=dx;view.y+=dy;paintView();
  }
  last.x=x;last.y=y;
});
function touchedPlace(target) {
  return target.closest('.place') ?? target.closest('.site .art')?.parentElement.querySelector('.place');
}
function previewStage(place) {
  if (!place || place.disabled) return false;
  const site=place.closest('.site'),n=game.nodes[Number(site.dataset.id)];
  if (!n.stage || (touchPreview?.site===site && touchPreview.tip.isConnected)) return false;
  clearTouchPreview();
  site.classList.add('touch-selected');
  inspectSite(site);
  touchPreview={site,tip:controller.touchInfo(site,n)};
  return true;
}
function release(e) {
  if (e.type==='pointercancel') clearTouchPreview();
  const tracked=pointers.delete(e.pointerId);
  if (!pointers.size) map.classList.remove('dragging');
  // Après un glissement, le navigateur peut omettre le clic du premier
  // appui. Montrer la fiche au lever du doigt. Si le clic arrive aussi,
  // il appartient au même geste et ne doit jamais lancer le combat.
  if (viewport && tracked && !dragged && e.type==='pointerup' && e.pointerType==='touch') {
    previewedOnRelease=previewStage(touchedPlace(e.target));
  }
}
root.addEventListener('pointerup',release);
root.addEventListener('pointercancel',release);
// La fiche reste à taille d'écran et hors du brouillard, même quand
// le lieu est au bord de la carte. Ouvrir une fiche ne déplace personne.
function inspectPlace(button) {
  const panel=button.popoverTargetElement;
  if (panel.matches(':popover-open')) return panel.hidePopover();
  panel.showPopover({source:button});
  const r=button.closest('.site').getBoundingClientRect();
  const {width:w,height:h}=panel.getBoundingClientRect();
  const bounds=map.getBoundingClientRect();
  const cx=r.left+(r.width-w)/2,cy=r.top+(r.height-h)/2;
  const top=bounds.height>h+16 ? bounds.top+8:8;
  const bottom=bounds.height>h+16 ? bounds.bottom-h-8:innerHeight-h-8;
  const left=8,right=innerWidth-w-8;
  // Ne mesurer les autres lieux qu'à l'ouverture, jamais pendant le déplacement.
  const sites=Array.from(map.querySelectorAll('.site'),p=>p.getBoundingClientRect());
  const candidates=[[cx,r.bottom+9],[cx,r.top-h-9],[r.right+9,cy],[r.left-w-9,cy]];
  let score=Infinity;
  for (const [px,py] of candidates) {
    const x=clamp(px,left,right),y=clamp(py,top,bottom);
    const overlaps=b=>x<b.right && x+w>b.left && y<b.bottom && y+h>b.top;
    const cost=(overlaps(r) ? 100:0)+sites.filter(overlaps).length;
    if (cost>=score) continue;
    score=cost;
    panel.style.left=x+'px';
    panel.style.top=y+'px';
    if (!score) break;
  }
}
map.addEventListener('click',e=>{
  if (dragged && e.detail) return e.preventDefault();
  const touch=viewport && (e.pointerType==='touch' || (!e.pointerType && e.detail && touchDown));
  const place=touch ? touchedPlace(e.target) :
    e.target.closest('.place') ?? e.target.closest('.site:is(.frontier,.admin-access) .art')?.parentElement.querySelector('.place');
  if (place) {
    e.preventDefault();
    if (!viewport) return inspectPlace(place);
    if (place.disabled) return;
    if (touch && (previewedOnRelease || previewStage(place))) return;
    const n=game.nodes[Number(place.closest('.site').dataset.id)];
    clearTouchPreview();
    return controller.activate(n);
  }
  const button=e.target.closest('button[data-act]');
  if (!button) return;
  const n=game.nodes[Number(button.closest('.site').dataset.id)];
  if (button.dataset.act==='travel') travel(n);
  else controller.battle(n,button.dataset.act);
});
let projection, suspended=false;
function waitForImages(images) {
  // complete peut être vrai alors que le navigateur a évincé les pixels
  // décodés pendant le combat. Les planches absentes gardent leur repli.
  return Promise.all(images.map(image=>image.decode().catch(()=>{})));
}
function releaseSheets(keep=new Set(),ranks=new Set()) {
  // Les textures en dehors de la fenêtre n'ont plus de propriétaire.
  // Les requêtes suivantes peuvent être satisfaites par le cache HTTP.
  for (const img of sheets) if (img.src && !keep.has(img.id)) {
    img.removeAttribute('src');
  }
  groundArt.forEach((img,rank)=>{
    if (img?.src && !ranks.has(rank)) img.removeAttribute('src');
  });
}
function clearTerrain() {
  $('decor').replaceChildren();
  $('lava').replaceChildren();
  $('terrain').replaceChildren();
  $('terrain').width=$('massif').width=0;
  delete map.dataset.render;
  delete map.dataset.cache;
  for (const trail of game.terrain.trails) trail.ink.canvas=null;
}
function extent(selection) {
  selection.left=Math.min(...selection.tiles.map(t=>t.x));
  selection.top=Math.min(...selection.tiles.map(t=>t.y));
  selection.right=Math.max(...selection.tiles.map(t=>t.x+t.w));
  selection.bottom=Math.max(...selection.tiles.map(t=>t.y+t.h));
}
// Une projection est abandonnée par l'ordonnanceur si la caméra ou la
// partie change avant la fin du décodage. Aucun dessin depuis un onload tardif.
let firstWindow=!!viewport?.preparation;
const painter=viewport?.createSectorRenderer(map,function* (selection) {
  const {project,width,height}=projection,terrain=game.terrain;
  area=selection;
  try {
    if (!area.tiles.length) {
      // Les tuiles passent dans les plans de session. Les pistes et la
      // couverture de la grotte restent en place lors d'un aller-retour.
      if (map.dataset.render==='tiles' && !map.classList.contains('new-terrain')) {
        map.dataset.cache='0';
      } else clearTerrain();
      area.publish();
      finishReturn();
      return;
    }
    extent(area);
    const assets=viewport.localMaterials(area,terrain,project,floorType);
    const live=new Set(['trackArt','earthTracks']);
    if (assets.sheets.has('seaArt') || (!overview && $('seaArt').naturalWidth)) live.add('seaArt');
    if (!area.inside && terrain.cave.points.some(p=>nearby(p.x,p.y,width))) {
      live.add('peakArt');
      live.add('reliefArt');
    }
    // La même projection donne le revêtement des chemins et la planche
    // exacte du pont. Ne pas charger ses cinq variantes par précaution.
    const {res,u0,v0}=terrain;
    const inverse=new DOMMatrix([res/width,0,0,res/height,-u0*res,-v0*res]);
    area.tracks=area.trails.map(t=>projectTrack(t,terrain,project,inverse));
    for (const {trail,points} of area.tracks) {
      if (points.some(p=>[3,4,9,10,11,12].includes(p.rank) || p.belt===5))
        live.add('stoneTracks');
      for (const span of terrain.bridges) if (span.trail===trail) {
        const layout=bridgeLayout(span,project,points);
        if (!layout) continue;
        const {classe,north,short}=layout,model=bridgeModels[classe];
        live.add(model ? model.timber ? 'timberArt':north ? 'northViaductArt':'viaductArt'
          :north ? 'northBridgeArt':short ? 'footbridgeArt':'bridgeArt');
      }
    }
    for (const n of game.nodes) if (n.place.sheet && (overview || visible.has(n.id) || sheltered(n)))
      live.add(n.place.sheet);
    const batch=area.batch;
    const preparing=firstWindow;
    area.starting=preparing;
    firstWindow=false;
    if (batch && !preparing && area.plan.tasks.length) {
      // Priorité aux éléments qui restent interactifs. Sur une fenêtre
      // déjà peinte, ne pas redécoder les textures de sol et de relief.
      requestSheets(live);
      yield batch.lookup;
    }
    if (batch && !preparing && !batch.failed && !batch.missing().length) {
      assets.sheets.clear();
      assets.ranks.clear();
    }
    for (const id of live) assets.sheets.add(id);
    area.ranks=assets.ranks;
    area.images=requestSheets(assets.sheets);
    area.images.push(siteImage);
    releaseSheets(assets.sheets,area.ranks);
    for (const rank of area.ranks) {
      const img=groundArt[rank];
      if (!img) continue;
      if (!img.src) img.src=img.dataset.file;
      area.images.push(img);
    }
    // Pour une nouvelle graine, décoder les matières locales pendant
    // l'ouverture du cache. Les retours privilégient les tuiles en cache.
    const decoded=waitForImages(area.images);
    // Ces contours dépendent seulement du relief. Les calculer pendant
    // le décodage, avec des pauses pour les interactions du sélecteur.
    const contours=preparing ? (yield* traceTerrain(terrain,terrainGrid(terrain,project),height)):null;
    yield preparing && batch ? Promise.all([decoded,batch.lookup]):decoded;
    if (batch) {
      const missing=batch.missing();
      area.hits=area.tiles.length-missing.length;
      if (area.images.some(img=>!img.naturalWidth) && missing.length) {
        // Ne pas mémoriser une planche de secours en cas d'erreur réseau.
        batch.stop();
        area.saved.clear();
      } else if (!batch.failed && missing.length) {
        // Le même tracé sert à toute la fenêtre. Seuls les secteurs
        // absents sont dessinés, sans toucher aux canevas déjà affichés.
        area={...selection.selection(missing),batch,images:selection.images,ranks:selection.ranks,
          canvas:(_key,layer,draw)=>layer.append(draw())};
        extent(area);
        yield* drawTerrain(terrain,project,width,height,contours);
        area=selection;
      }
      if (!batch.failed) {
        const decor=document.createDocumentFragment();
        drawWaters(decor,terrain,project,inverse.inverse());
        const ground=batch.publish(decor);
        $('lava').replaceChildren();
        publishTerrain(ground,decor,terrain,width);
        finishReturn();
        return;
      }
      area.batch=null;
    }
    yield* drawTerrain(terrain,project,width,height,batch ? null:contours);
    finishReturn();
  } finally { area=null; }
});
const paper=makePaper();
let sketches,bog;
makeMist();

function changeMap() {
  if (overview) overview.fit=0;
  projectSites();
}
const controller=createController({root,$,map,game,model,changeMap,render,location,sheltered,inFog,
  vision,travel,duration,access:()=>reachable,conquests,icon,isOverview:()=>!!overview,view,inspectMap,clearTouchPreview});
function resize(){
  if (overview) overview.recenter=true;
  if (portrait.matches!==map.classList.contains('portrait')) {
    projectSites();
    drawRoutes();
  }
  center();

}
// Un seul observateur par surface. L'écran du jeu se redimensionne dans
// le repère logique de viewport.js, même lorsqu'il pivote sur téléphone.
const observer=new ResizeObserver(()=>{if (root.isConnected) resize();});
if (viewport?.preparation) {
  // Le choix reste interactif. Les contrôles de l'atlas ne doivent pas
  // lire une position inconnue, même si le joueur valide immédiatement.
  const task=viewport.preparation;
  root.inert=true;
  map.classList.add('new-terrain');
  map.dataset.pending='true';
  task.ready.then(prepared=>{
    viewport.preparation=null;
    if (suspended || !root.isConnected) return;
    controller.start(task.seed,prepared);
    observer.observe(map);
    root.inert=false;
  });
} else {
  controller.start();
  if (viewport) observer.observe(map);
  else window.addEventListener('resize',resize);
}
return {resume:()=>{ suspended=false;observer.observe(map); controller.resume(); },suspend:()=>{
  suspended=true;
  if (viewport && !game.terrain) {
    viewport.preparation?.stop();
    releaseSheets();
    return;
  }
  clearTouchPreview();
  clearRoutePreview();
  // Conserver uniquement la dernière scène jouable, sans copier ses pixels.
  // Au-delà de 24 Mpx de canevas, libérer la surface avant le combat.
  const keep=viewport && !overview && !buffer && map.dataset.pending==='false' &&
    !map.classList.contains('new-terrain') && ($('terrain').width>0 || $('terrain').childElementCount>0) &&
    [...map.querySelectorAll('canvas')].reduce((n,c)=>n+c.width*c.height,0)<=24e6;
  controller.suspend?.();
  painter?.suspend();
  if (!keep) painter?.clear();
  if (viewport) {
    map.classList.toggle('return-buffer',!!keep);
    if (keep) {
      const {left,top,width,height}=$('terrain').style;
      buffer={inside:map.classList.contains('inside-cave'),
        x0:parseFloat(left),y0:parseFloat(top),w:parseFloat(width),h:parseFloat(height)};
    } else {
      buffer=null;
      game.terrain.cave.surveyed=null;
      map.classList.add('new-terrain');
      clearTerrain();
    }
    // Les seules images nécessaires à l'ancienne vue sont les fonds CSS.
    // Les sources déjà gravées sur les canevas peuvent être libérées.
    releaseSheets(keep ? new Set(map.dataset.render==='tiles' ? ['seaArt']:['seaArt',...Object.keys(imageStyles)]):undefined);
    if (!keep) publishSheets();
  }
  observer.disconnect();pointers.clear();map.classList.remove('dragging');
}};
};
