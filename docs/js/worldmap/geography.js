// Modèle déterministe commun au jeu, au laboratoire local et aux contrôles Node.
const createGeography = (locationNest, mapSettings, siteAtlas) => {
const clamp = (x, low, high) => Math.min(high, Math.max(low, x));
// Les deux catalogues renvoient des données privées à cette carte.
const settings=mapSettings();
const regions=locationNest().sort((a,b)=>a.serial-b.serial);
const families=regions.filter(r=>!r.fixe && r.active);
const extensionSheets={reliefArt:[8,8],districtArt:[4,6],zelenArt:[3,3]};
const regionalInks=regions.map(({ground})=>[16,8,0].map(shift=>255-((ground>>shift)&255)));
const districts=Object.fromEntries(regions.filter(r=>r.district).map(r=>[r.serial,r.district]));

// Une permission de famille et une permission de gravure sont toutes deux
// nécessaires. Un dessin non annoté ne produit jamais de solitaire.
function eligible(region,mode) {
  if (!region.fixe && (!region.active || !region.poids[mode])) return [];
  return region.points.filter(p=>(p.poids ?? 1)>0 && (p[mode] ?? mode!=='lieu'));
}
function validateLocations() {
  const keys=new Set(),tiles=new Set(),classes=new Set(regions.map(r=>r.classe));
  if (siteAtlas.cols<2 || siteAtlas.rows<2 || siteAtlas.count>siteAtlas.cols*siteAtlas.rows)
    throw Error('Vérifiez les dimensions de la planche dans locationNest.js.');
  if (regions.length!==13 || classes.size!==13) throw Error('Il faut les 13 familles de la carte.');
  for (const [rank,r] of regions.entries()) {
    if (r.serial!==rank || !r.points.length || (r.fixe && !eligible(r,'biome').length))
      throw Error('Rang ou liste de points invalide pour '+r.name);
    if (!r.fixe && (!r.hotes || !r.poids || ['lieu','zone','biome'].some(k=>!(r.poids[k]>=0))))
      throw Error('Vérifiez les hôtes et les poids de '+r.name);
    for (const [host,code] of Object.entries(r.hotes ?? {})) {
      if (!classes.has(host) || !settings.hotes[code]) throw Error('Hôte inconnu pour '+r.name+' : '+host+' / '+code);
    }
    for (const p of [...r.points,...(r.extensions ?? [])]) {
      if (!p.key || keys.has(p.key)) throw Error('Clé de lieu absente ou répétée : '+p.key);
      const [cols,rows]=extensionSheets[p.sheet] ?? [0,0],code=(p.sheet ?? 'sites')+'-'+p.tile;
      if (!p.title || !Number.isInteger(p.tile) || p.tile<0 || p.tile>=(p.sheet ? cols*rows:siteAtlas.count) || tiles.has(code))
        throw Error('Gravure absente ou répétée pour '+p.key+' : '+p.tile);
      tiles.add(code);
      if ((p.poids ?? 1)<0)
        throw Error('Fiche de lieu incorrecte : '+p.key);
      keys.add(p.key);
    }
    if (r.district && (!(r.district.pitch>0) || !r.district.ids.length)) throw Error('Décor invalide pour '+r.name);
    const edge=r.abords;
    if (edge && (!Number.isInteger(edge.count) || edge.count<0 || !(edge.size>0) || !edge.ids?.length ||
        !edge.ids.every(id=>Number.isInteger(id) && id>=128 && id<=135)))
      throw Error('Décor des abords invalide pour '+r.name);
  }
  const {biome,zone,lieu,repartition,climat}=settings;
  if (!Number.isFinite(climat.gel) || !Number.isFinite(climat.humidite) || climat.humidite<0 ||
      ![climat.extremes,climat.sec,climat.altitude,climat.noyau].every(n=>Number.isFinite(n) && n>=0))
    throw Error('Vérifiez les températures, pluies et largeurs dans mapSettings.climat.');
  if (![3,4].includes(biome.min) || !Number.isInteger(biome.max) || biome.max<biome.min || biome.max>10 ||
      !(biome.gigantesque>=0 && biome.gigantesque<=1) || settings.maxCases<2+11*biome.min ||
      zone.min<1 || zone.min>zone.max || zone.max>3 || !(zone.diffusion>0) ||
      repartition.biome<=0 || repartition.zone<0 || repartition.lieu<0) throw Error('Tailles ou répartition invalides dans mapSettings.');
  for (const {bonus:[min,max]} of [zone,lieu]) if (min<0 || max<min) throw Error('Bonus invalide dans mapSettings.');
}

/* Azgaar's Fantasy Map Generator 1.164.0
   Port pour la carte de campagne. Modèles originaux de src/data/heightmap-templates.ts,
   relief adapté de model/physical/heightmap-generator.ts, ruissellement et règles
   de biomes adaptés de river-generator.ts et biomes-generator.ts du même dossier.
   https://github.com/Azgaar/Fantasy-Map-Generator

MIT License

Copyright 2017-2024 Max Haniyeu (Azgaar), azgaar.fmg@yandex.com

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

You can produce, without restrictions, any derivative works from the original
software and even reap commercial benefits from the sale of the secondary product.
The derivates include created maps, map images, screenshots, videos, and other materials.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
const highIsland = `Hill 1 90-100 65-75 47-53
  Add 7 all 0 0
  Hill 5-6 20-30 25-55 45-55
  Range 1 40-50 45-55 45-55
  Multiply 0.8 land 0 0
  Mask 3 0 0 0
  Smooth 2 0 0 0
  Trough 2-3 20-30 20-30 20-30
  Trough 2-3 20-30 60-80 70-80
  Hill 1 10-15 60-60 50-50
  Hill 1.5 13-16 15-20 20-75
  Range 1.5 30-40 15-85 30-40
  Range 1.5 30-40 15-85 60-70
  Pit 3-5 10-30 15-85 20-80`;

const lowIsland = `Hill 1 90-99 60-80 45-55
  Hill 1-2 20-30 10-30 10-90
  Smooth 2 0 0 0
  Hill 6-7 25-35 20-70 30-70
  Range 1 40-50 45-55 45-55
  Trough 2-3 20-30 15-85 20-30
  Trough 2-3 20-30 15-85 70-80
  Hill 1.5 10-15 5-15 20-80
  Hill 1 10-15 85-95 70-80
  Pit 5-7 15-25 15-85 20-80
  Multiply 0.4 20-100 0 0
  Mask 4 0 0 0`;

const volcano = `Hill 1 90-100 44-56 40-60
  Multiply 0.8 50-100 0 0
  Range 1.5 30-55 45-55 40-60
  Smooth 3 0 0 0
  Hill 1.5 35-45 25-30 20-75
  Hill 1 35-55 75-80 25-75
  Hill 0.5 20-25 10-15 20-25
  Mask 3 0 0 0`;

const isthmus = `Hill 5-10 15-30 0-30 0-20
  Hill 5-10 15-30 10-50 20-40
  Hill 5-10 15-30 30-70 40-60
  Hill 5-10 15-30 50-90 60-80
  Hill 5-10 15-30 70-100 80-100
  Smooth 2 0 0 0
  Trough 4-8 15-30 0-30 0-20
  Trough 4-8 15-30 10-50 20-40
  Trough 4-8 15-30 30-70 40-60
  Trough 4-8 15-30 50-90 60-80
  Trough 4-8 15-30 70-100 80-100
  Invert 0.25 x 0 0`;

const shattered = `Hill 8 35-40 15-85 30-70
  Trough 10-20 40-50 5-95 5-95
  Range 5-7 30-40 10-90 20-80
  Pit 12-20 30-40 15-85 20-80`;

const pangea = `Hill 1-2 25-40 15-50 0-10
  Hill 1-2 5-40 50-85 0-10
  Hill 1-2 25-40 50-85 90-100
  Hill 1-2 5-40 15-50 90-100
  Hill 8-12 20-40 20-80 48-52
  Smooth 2 0 0 0
  Multiply 0.7 land 0 0
  Trough 3-4 25-35 5-95 10-20
  Trough 3-4 25-35 5-95 80-90
  Range 5-6 30-40 10-90 35-65`;

const peninsula = `Range 2-3 20-35 40-50 0-15
  Add 5 all 0 0
  Hill 1 90-100 10-90 0-5
  Add 13 all 0 0
  Hill 3-4 3-5 5-95 80-100
  Hill 1-2 3-5 5-95 40-60
  Trough 5-6 10-25 5-95 5-95
  Smooth 3 0 0 0
  Invert 0.4 both 0 0`;
const landscapes={highIsland,lowIsland,volcano,isthmus,shattered,pangea,peninsula};
const landscapeNames={highIsland:'Île haute',lowIsland:'Île basse',volcano:'Volcan',isthmus:'Isthme',
  shattered:'Terres brisées',pangea:'Pangée',peninsula:'Péninsule'};

// Grandes masses à l'échelle du monde, avant le calcul des bassins versants.
// Les distances signées s'ajoutent au relief d'Azgaar, qui découpe les côtes.
function continentalShape(template,dice) {
  const phase=dice()*Math.PI*2, drift=dice()*Math.PI*2;
  const flipX=dice()<.5 ? -1:1,flipY=dice()<.5 ? -1:1;
  const tilt=dice()*Math.PI,c=Math.cos(tilt),s=Math.sin(tilt);
  const reach=.79+dice()*.33,offset=dice()*.34-.17,size=dice();
  const shift=dice()*.31-.155;
  const capes=3+Math.floor(dice()*4);
  return (x,y)=>{
    const a=flipX*(x*c+y*s)+offset,b=flipY*(y*c-x*s)+shift;
    const u=a/reach+.078*Math.sin(6*b+phase)+.045*Math.sin(14*b-5*a+drift);
    const v=b+.094*Math.cos(5*a+drift)+.034*Math.cos(13*a+7*b+phase);
    const mass=(cx,cy,w,h)=>Math.min(w,h)*(1-Math.hypot((u-cx)/w,(v-cy)/h));
    switch (template) {
      case 'highIsland': {
        const angle=Math.atan2(v,u);
        return .53+size*.16+.22*Math.cos(capes*angle+phase)+.08*Math.sin(7*angle+drift)-Math.hypot(u,v);
      }
      case 'lowIsland': {
        // Golfe en eau peu profonde, découpé par de longues avancées de mer.
        const inlet=.19+.36*Math.cos(7*u+phase)+.15*Math.sin(15*u+drift);
        return Math.min(mass(0,-.08,1.02,.76),inlet+size*.35-v);
      }
      case 'volcano':
        return Math.min(mass(0,0,.78+size*.15,.83),-mass(.22+offset,.12,.43,.34+size*.14));
      case 'isthmus':
        return Math.max(mass(-.58,-.24,.405,.42+size*.21),mass(.59,.19,.39,.45),
          .11+size*.065-Math.abs(v-.27*Math.sin(4*u))-.8*Math.max(0,Math.abs(u)-.56));
      case 'peninsula':
        return Math.max(mass(-.5,-.03,.4,.71),mass(.04,.37,.87,.18+size*.12),
          mass(.69,.06,.2,.52),mass(.5,-.39,.35,.15));
      case 'shattered': {
        const fault=u+.15*v;
        return Math.min(mass(0,0,1.03,.86),Math.abs(fault+.38+offset)-.073,
          Math.abs(fault-.28-size*.18)-.067,Math.abs(v+.1*Math.sin(7*u)-offset)-.063);
      }
    }
  };
}

// Grille d'Azgaar réduite au graphe nécessaire à la campagne. Une cellule par
// emplacement, avec les diagonales les plus courtes du maillage perturbé.
function reliefGraph(dice,template) {
  const cols=120,rows=84,size=cols*rows;
  const rand=(a,b)=>a+Math.floor(dice()*(b-a+1));
  const amount=str=>{
    if (str.includes('-')) return rand(...str.split('-').map(Number));
    const whole=Math.floor(+str);
    return whole+(dice()<+str-whole ? 1:0);
  };
  const pick=(range,length)=>{
    const [a,b=a]=range.split('-').map(Number);
    return clamp(Math.floor(rand(a*length/100,b*length/100)),0,length-1);
  };
  const x=new Float32Array(size),y=new Float32Array(size);
  const links=Array.from({length:size},()=>[]);
  function link(a,b) { links[a].push(b); links[b].push(a); }
  const squared=(a,b)=>(x[a]-x[b])**2+(y[a]-y[b])**2;
  for (let i=0;i<size;i++) {
    x[i]=i%cols+(dice()-.5)*.64;
    y[i]=Math.floor(i/cols)+(dice()-.5)*.64;
    if (i%cols) link(i-1,i);
    if (i>=cols) {
      link(i-cols,i);
      if (i%cols) {
        if (squared(i,i-cols-1)<squared(i-1,i-cols)) link(i,i-cols-1);
        else link(i-1,i-cols);
      }
    }
  }
  let h=new Uint8Array(size);
  const lim=n=>clamp(n,0,100);
  // Coefficients blobPower et linePower du générateur pour 10 000 cellules.
  const blobPower=.98,linePower=.81;
  function hill(start,height) {
    const change=new Uint8Array(size),queue=[start];
    change[start]=height;
    for (const i of queue) for (const j of links[i]) {
      if (change[j]) continue;
      change[j]=change[i]**blobPower*(.9+dice()*.2);
      if (change[j]>1) queue.push(j);
    }
    for (let i=0;i<size;i++) h[i]=lim(h[i]+change[i]);
  }
  function pit(start,height) {
    const used=new Uint8Array(size),queue=[start];
    for (const i of queue) {
      height=height**blobPower*(.9+dice()*.2);
      if (height<1) break;
      for (const j of links[i]) if (!used[j]) {
        used[j]=1;
        h[j]=lim(h[j]-height*(.9+dice()*.2));
        queue.push(j);
      }
    }
  }
  function ridge(start,height,sign) {
    let end;
    for (let trial=0;trial<50;trial++) {
      end=rand(12,cols-13)+rand(12,rows-13)*cols;
      const d=Math.abs(y[end]-y[start])+Math.abs(x[end]-x[start]);
      if (d>=cols/8 && d<=cols/(sign===1 ? 3:2)) break;
    }
    const used=new Uint8Array(size),path=[start];
    used[start]=1;
    for (let i=start;i!==end;) {
      let best=Infinity;
      for (const j of links[i]) if (!used[j]) {
        const d=squared(j,end)*(dice()>(sign===1 ? .85:.8) ? .5:1);
        if (d<best) { best=d;i=j; }
      }
      if (!Number.isFinite(best)) break;
      path.push(i);used[i]=1;
    }
    let rings=0,front=path;
    while (front.length) {
      rings++;
      for (const i of front) h[i]=lim(h[i]+sign*height*(.85+dice()*.3));
      height=height**linePower-1;
      if (height<2) break;
      const next=[];
      for (const i of front) for (const j of links[i]) if (!used[j]) {
        used[j]=1;next.push(j);
      }
      front=next;
    }
    for (let k=0;k<path.length;k+=6) {
      let i=path[k];
      for (let n=0;n<rings;n++) {
        const j=links[i].reduce((a,b)=>h[b]<h[a]?b:a);
        h[j]=(2*h[i]+h[j])/3;
        i=j;
      }
    }
  }
  for (const step of landscapes[template].split('\n')) {
    const [op,n,value,rx,ry]=step.trim().split(' ');
    if (op==='Mask') {
      h=h.map((z,i)=>lim(z*(1-1/n+(1-(2*x[i]/cols-1)**2)*(1-(2*y[i]/rows-1)**2)/n)));
    } else if (op==='Smooth') {
      h=h.map((z,i)=>{
        const avg=links[i].reduce((sum,j)=>sum+h[j],z)/(links[i].length+1);
        return (z*(n-1)+avg)/n;
      });
    } else if (op==='Multiply' || op==='Add') {
      const [min,max]=value==='land' ? [20,100] : value==='all' ? [0,100] : value.split('-').map(Number);
      h=h.map(z=>z<min || z>max ? z : lim(op==='Add' ? z+(+n) : min===20 ? (z-20)*n+20:z*n));
    } else if (op==='Invert') {
      if (dice()<+n) h=h.map((_,i)=>
        h[value==='both' ? size-1-i : i+cols-1-2*(i%cols)]);
    } else {
      const count=amount(n);
      for (let m=0;m<count;m++) {
        const height=amount(value);
        let start;
        for (let trial=0;trial<50;trial++) {
          start=pick(rx,cols)+pick(ry,rows)*cols;
          if (op==='Range' || (op==='Hill' ? h[start]+height<=90 : h[start]>=20)) break;
        }
        if (op==='Hill') hill(start,height);
        else if (op==='Pit') pit(start,height);
        else ridge(start,height,op==='Range' ? 1:-1);
      }
    }
  }
  const sea=h.slice().sort()[Math.floor(size*(.39+dice()*.13))];
  const shape=template==='pangea' ? null:continentalShape(template,dice);
  for (let i=0;i<size;i++) {
    const u=i%cols,v=Math.floor(i/cols);
    const edge=Math.min(u,cols-1-u,v,rows-1-v);
    if (shape) {
      const depth=shape(2*x[i]/cols-1,2*y[i]/rows-1);
      const relief=clamp((h[i]-sea)*.7,-10,20);
      const detail=2.8*Math.sin(x[i]*.61+y[i]*.32)+1.9*Math.cos(y[i]*.73-x[i]*.28);
      const height=20+depth*94+relief*clamp(depth*4,.08,1)+detail;
      const coast=6+1.6*Math.sin(x[i]*.31+y[i]*.29)+1.2*Math.cos(y[i]*.49-x[i]*.17);
      h[i]=lim(Math.min(height,20+(edge-coast)*4+detail));
    } else {
      const coast=12+3*Math.sin(u*.32+v*.17)+2*Math.cos(v*.42-u*.13);
      const corner=((2*u/cols-1)*(2*v/rows-1))**2;
      h[i]=lim((20+h[i]-sea)*Math.min(1,edge/coast)*(1-corner*.68));
    }
  }
  return {cols,rows,h,links,x,y,template};
}

// Précipitations portées par le vent, ombre pluviométrique des crêtes et
// refroidissement en altitude. Une seule saison suffit pour la gravure.
function waterAndClimate(world,dice) {
  const {h,links,x,y,cols,rows,template}=world,size=h.length;
  const temp=new Float32Array(size),prec=new Float32Array(size);
  const east=dice()<.5,north=dice()<.5,heat=26+dice()*9;
  for (let row=0;row<rows;row++) {
    let water=1;
    const latitude=north ? row/rows:1-row/rows;
    for (let col=0;col<cols;col++) {
      const i=row*cols+(east ? col:cols-col-1);
      const rise=col ? Math.max(0,h[i]-h[i+(east ? -1:1)]):0;
      temp[i]=heat-27*latitude-Math.max(0,h[i]-25)*.37;
      if (h[i]<20) { water=Math.min(1,water+.15);continue; }
      prec[i]=water*(1+.12*rise)*(.84+.24*Math.cos(latitude*11));
      water=Math.max(.15,water*.984-rise*.009);
    }
  }
  // Résoudre les dépressions depuis les exutoires. L'ordre des cellules
  // visitées départage les plateaux, sans cycle ni rivière qui remonte.
  const buckets=Array.from({length:101},()=>[]),down=new Int32Array(size).fill(-1);
  const flow=new Float32Array(size),order=[];
  for (let i=0;i<size;i++) if (h[i]<20) buckets[19].push(i);
  for (let level=19;level<=100;level++) for (const i of buckets[level]) {
    if (h[i]>=20) {
      order.push(i);
      if (level-h[i]>=(template==='shattered' ? 23:9)) h[i]=16; // lac de cuvette
    }
    for (const j of links[i]) {
      if (h[j]<20 || down[j]!==-1) continue;
      down[j]=i;
      buckets[Math.max(level,h[j])].push(j);
    }
  }
  // Comme dans drainWater, cumuler la pluie de tout le bassin amont.
  for (let k=order.length-1;k>=0;k--) {
    const i=order[k];
    flow[i]+=prec[i];
    flow[down[i]]+=flow[i];
  }
  const biome=new Uint8Array(size);
  const rules=[
    [7,{prec:[.62,Infinity]}], [5,{prec:[.77,Infinity],temp:[1,19]}],
    [8,{temp:[16,Infinity],prec:[0,.48]}], [4,{height:[54,100]}],
    [6,{height:[20,36],water:true}], [9,{temp:[-Infinity,1]}],
    [10,{height:[template==='volcano'?65:86,100],temp:[-12,Infinity]}]
  ].map(([id,rule])=>({id,rule,weight:Object.keys(rule).length}));
  for (const i of order) {
    if (h[i]<20) continue;
    const wet=flow[i]>=30 || links[i].some(j=>h[j]<20 || flow[j]>=30);
    const values={height:h[i],temp:temp[i],prec:prec[i]};
    biome[i]=1;
    let best=0;
    for (const {id,rule,weight} of rules) {
      if (weight<best || (rule.water && !wet)) continue;
      let matches=true;
      for (const field in values) {
        const range=rule[field];
        if (range && (values[field]<range[0] || values[field]>range[1])) matches=false;
      }
      if (matches) { biome[i]=id;best=weight; }
    }
  }
  const shore=coastDistances(h.map(z=>z>=20),cols);
  Object.assign(world,{flow,down,biome,shore,temp,prec});
}

// Chercher des traversées sur le relief déjà formé. À chaque étape on mesure
// l'espace en terre ferme de part et d'autre du passage et l'altitude locale.
function planRoute(world,dice,attempt,preferStraits) {
  const {cols,rows,shore,h}=world;
  const inland=[];
  for (let i=0;i<shore.length;i++) if (shore[i]>5) inland.push(i);
  if (!inland.length) return null;
  const continent=world.template==='pangea';
  const divided=preferStraits && (world.template==='isthmus' || world.template==='shattered');
  const curve=continent ? 0:(dice()-.5)*12;
  const centerWeight=continent ? .49:divided ? .7:0;
  const baseScale=(continent ? 4.1:divided ? 4.55:3.55)-attempt*(divided ? .47:.34);
  const corridors=[];
  for (let trial=0;trial<750;trial++) {
    // L'axe d'un pont peut tomber dans le détroit. Garder des essais
    // centrés sur le passage, même quand aucune berge n'y est assez large.
    const mid=divided && trial%2 ? Math.floor(cols*(.33+.34*dice()))+cols*Math.floor(rows*(.33+.34*dice())):
      inland[Math.floor(dice()*inland.length)];
    const angle=dice()*Math.PI*2,ux=Math.cos(angle),uy=Math.sin(angle);
    const scale=baseScale+dice()*2.75;
    const turn=(dice()-.5)*9+curve,wave=(dice()-.5)*(continent ? 3.9:5.4);
    const path=[];
    let cost=-scale*(14-attempt*2.7+(divided ? 3:0));
    if (centerWeight) cost+=Math.hypot(mid%cols-cols/2,Math.floor(mid/cols)-rows/2)*centerWeight;
    for (let step=0;step<=13;step++) {
      const t=(step-1)/12;
      const along=(t-.5)*(15.9-Math.abs(curve)*.65)+(step===0 ? 1:0);
      const bend=turn*(Math.sin(t*Math.PI)-1)+wave*Math.sin(t*2*Math.PI);
      const u=mid%cols/scale+along*ux-bend*uy;
      const v=Math.floor(mid/cols)/scale+along*uy+bend*ux;
      let room=0;
      for (let lane=-3;lane<=3;lane++) {
        const x=Math.round((u-uy*lane*1.08)*scale),y=Math.round((v+ux*lane*1.08)*scale);
        const i=x+y*cols;
        const margin=x>0 && x<cols-1 && y>0 && y<rows-1 ? shore[i]/scale:-3;
        const weight=lane===0 ? 2 : Math.abs(lane)===1 ? 1 : Math.abs(lane)===2 ? .33:.09;
        const penalty=margin<.62 ? Math.min(4,.62-margin):Math.max(0,h[i]-55)/100;
        const channel=divided && step>1 && step<12 && margin>-.95;
        cost+=penalty*weight*(step<=1 || step>=12 ? .55:channel ? .57:1);
        room+=clamp(margin+.2,0,1)*(h[i]>64 ? .6:1);
      }
      path.push({u,v,room});
    }
    corridors.push({path,ux,uy,scale,cost});
  }
  corridors.sort((a,b)=>a.cost-b.cost);
  const {path}=corridors[0];
  const spans=[1,2,3,4,5].map(i=>({i,space:path[2*i+1].room+path[2*i+2].room+dice()*1.8}));
  const widths=[1,2,2,2,2,2];
  const necks=spans.slice(1,4).sort((a,b)=>a.space-b.space);
  const wide=spans.sort((a,b)=>b.space-a.space);
  // Les grands plateaux peuvent garder deux routes distinctes jusqu'au Trône.
  const independent=settings.maxCases>=46 && settings.biome.max>=4 && necks[0].space>9 && dice()<.32;
  if (!independent) {
    const neck=necks[0].i;
    widths[neck]=1;
    widths[wide.find(s=>s.i!==neck).i]=3;
    if (necks[1].space<9 && widths[necks[1].i]===2) {
      widths[necks[1].i]=1;
      widths[wide.find(s=>widths[s.i]===2).i]=3;
    }
  }
  const random=(min,max)=>min+Math.floor(dice()*(max-min+1));
  return {world,widths,independent,corridors:corridors.slice(0,11),random};
}

function makeRoute(plan,seed) {
  const nodes = [];
  function node(rank,step,offset,kind,threat) {
    const n = {id:nodes.length, rank, kind, threat, cleared:rank===0, enemyHP:100,
      step,offset,links:new Set()};
    nodes.push(n);
    return n;
  }
  function link(a,b) { a.links.add(b.id); b.links.add(a.id); }
  const home=node(0,0,0,'camp',0);
  let frontier=[[home]],rank=0;
  const {independent,widths,random}=plan;
  const forks=[];
  widths.forEach((width,i)=>{
    const step=i*2+1;
    const incoming=frontier.flat(),next=[];
    // Un passage étroit peut réunir toutes les branches en un seul point.
    // Garder deux sorties quand trois vallées s'ouvrent juste après.
    const pass=width===1 && i>0;
    for (let lane=0;lane<width;lane++) {
      rank++;
      if (independent && i===2) forks[lane]={from:random(2,4),beacon:random(0,1)};
      const fork=forks[lane], separated=fork && i>=fork.from;
      const beacon=rank===1 ? 1 : separated ? fork.beacon : random(0,1);
      const start=[0,1].map(j=>node(rank,step,(j ? 1:-1)*(rank===1?1.12:.64),
        beacon===j ? 'beacon':'fight',beacon===j ? random(1,2):0));
      // Garder de quoi finir les onze secteurs et placer le Trône,
      // même si le plafond de la carte est réglé à 35 cases.
      const room=nodes.length+2+(11-rank)*settings.biome.min+1<=settings.maxCases;
      const split=room && settings.biome.max>=4 && (settings.biome.min===4 || separated ||
        (width===1 && widths[i+1]===3) || (pass ? i===5 : width<3 && random(0,1)));
      const ends=split ? [node(rank,step+1,-.64,'exit',random(0,1)),
        node(rank,step+1,.64,'exit',2)] : [node(rank,step+1,0,'exit',random(1,2))];
      for (const n of [...start,...ends]) {
        n.lane=lane-(width-1)/2;
        if (separated) n.forkStep=2*fork.from+1;
      }
      start.forEach((n,j)=>link(n,ends[j%ends.length]));
      if (split && !separated && (rank===1 || random(0,2))) {
        const j=random(0,1);
        link(start[j],ends[1-j]);
      }
      if (!separated && rank>1 && random(0,2)===0) link(start[0],start[1]);

      // Raccorder dans l'ordre géographique. Une frontière non entière peut
      // partager sa sortie entre deux vallées, sans sauter de niveau.
      const parents=frontier.length===width ? frontier[lane] :
        incoming.slice(Math.floor(lane*incoming.length/width),Math.ceil((lane+1)*incoming.length/width));
      if (parents[0].forkStep) {
        start.forEach((n,j)=>link(parents[j],n));
      } else {
        // Une sortie atteinte sans balise doit toujours pouvoir continuer.
        if (parents.length>=3) {
          start[1-beacon].offset*=.25;
          start[beacon].offset*=1.6;
        }
        for (const p of parents) link(p,start[1-beacon]);
        link(beacon ? parents.at(-1) : parents[0],start[beacon]);
      }
      // Des liaisons transversales sont possibles entre vallées voisines.
      if (!independent && lane && frontier.length===width && random(0,1)) {
        link(frontier[lane-1].at(-1),start[0]);
      }
      next.push(ends);
    }
    frontier=next;
  });
  const throne=node(12,13,0,'boss',3);
  frontier.flat().forEach(n=>link(n,throne));
  placeSites(nodes,throne.step,plan);
  return nodes;
}

// Placer les étapes dans les bandes mesurées. Deux destinations de la même
// étape peuvent emprunter des vallées différentes.
function routePositions(nodes,lastStep,{random,world,independent},corridor) {
  const {ux,uy,path,scale}=corridor;
  const points=nodes.map(n=>{
    const p=path[n.step];
    const fork=n.forkStep ? Math.sin(Math.PI*(n.step-n.forkStep+.5)/(lastStep-n.forkStep+.5)):0;
    const span=clamp(p.room*.59,2.4,independent ? 4.5:3.55);
    const across=(n.lane || 0)*span+n.offset*(1+1.6*fork);
    const u=p.u-uy*across+random(-37,37)/100;
    const v=p.v+ux*across+random(-37,37)/100;
    return {u,v,homeU:u,homeV:v};
  });
  const {cols,rows,h,shore,biome}=world;
  // Rechercher la clairière proche qui convient au lieu et évite les sommets.
  for (const n of nodes) {
    const p=points[n.id];
    let best=Infinity;
    for (let y=Math.max(1,Math.floor(p.v*scale)-8);y<=Math.min(rows-2,p.v*scale+8);y++) {
      for (let x=Math.max(1,Math.floor(p.u*scale)-8);x<=Math.min(cols-2,p.u*scale+8);x++) {
        const i=x+y*cols;
        if (shore[i]<1) continue;
        const d=(p.u-x/scale)**2+(p.v-y/scale)**2;
        const cost=d+Math.max(0,.65-shore[i]/scale)+Math.abs(h[i]-(n.rank>=9 ? 55:32))*.009
          -(biome[i]===n.rank ? .39:0);
        if (cost<best) { best=cost; p.homeU=x/scale; p.homeV=y/scale; }
      }
    }
  }
  // Une passe de placement à la création uniquement. Raccourcir les longues
  // liaisons et séparer les cartes en tenant compte de leur format horizontal.
  const edges=nodes.flatMap(n=>[...n.links].filter(id=>id>n.id).map(id=>[points[n.id],points[id]]));
  function adjust(a,b,target,strength) {
    const dx=b.u-a.u, dy=b.v-a.v, distance=Math.hypot(dx,dy);
    const delta=(distance-target)*strength/(distance||1);
    a.u+=dx*delta; a.v+=dy*delta;
    b.u-=dx*delta; b.v-=dy*delta;
  }
  for (let pass=0;pass<60;pass++) {
    if (pass<36) {
      for (const p of points) {
        p.u+=(p.homeU-p.u)*.06;
        p.v+=(p.homeV-p.v)*.06;
      }
      for (const [a,b] of edges) adjust(a,b,1.38,.096);
    } else if (pass<48) {
      // Dégager les fiches étrangères au sentier, en réservant la place
      // du virage. Les dernières passes règlent l'espacement des fiches.
      for (const [a,b] of edges) {
        const du=b.u-a.u,dv=b.v-a.v,length=Math.hypot(du,dv);
        for (const p of points) {
          const along=(p.u-a.u)*du+(p.v-a.v)*dv;
          if (along<=0 || along>=du*du+dv*dv) continue;
          const side=(du*(p.v-a.v)-dv*(p.u-a.u))/length;
          if (Math.abs(side)>=.73) continue;
          const push=(Math.sign(side)*.73-side)*.65/length;
          p.u-=dv*push; p.v+=du*push;
        }
      }
    }
    if (pass<50) for (const p of points) {
      p.u=clamp(p.u,2/scale,(cols-3)/scale);
      p.v=clamp(p.v,2/scale,(rows-3)/scale);
      const x=clamp(Math.round(p.u*scale),1,cols-2), y=clamp(Math.round(p.v*scale),1,rows-2);
      const i=x+y*cols;
      if (shore[i]<.65*scale) {
        const push=Math.min(.15,.65-shore[i]/scale)*.52;
        p.u+=push*(shore[i+1]-shore[i-1]);
        p.v+=push*(shore[i+cols]-shore[i-cols]);
      }
    }
    for (let i=0;i<points.length;i++) {
      const a=points[i];
      for (let j=i+1;j<points.length;j++) {
        const b=points[j];
        if ((a.u-b.u)**2+(a.v-b.v)**2<1.12**2) adjust(a,b,1.12,.5);
      }
    }
  }
  return {points,edges,scale};
}

// Une intersection doit correspondre à un vrai choix. Pénaliser aussi les
// segments passant sous une fiche à laquelle ils ne sont pas reliés.
function placementCost({points,edges}) {
  const side=(a,b,p)=>(b.u-a.u)*(p.v-a.v)-(b.v-a.v)*(p.u-a.u);
  let cost=0;
  for (let i=0;i<edges.length;i++) {
    const [a,b]=edges[i],du=b.u-a.u,dv=b.v-a.v;
    const length2=du*du+dv*dv;
    for (const p of points) {
      if (p===a || p===b) continue;
      const dot=(p.u-a.u)*du+(p.v-a.v)*dv;
      if (dot>0 && dot<length2 && side(a,b,p)**2<.58**2*length2) cost++;
    }
    for (let j=i+1;j<edges.length;j++) {
      const [c,d]=edges[j];
      if (side(a,b,c)*side(a,b,d)<0 && side(c,d,a)*side(c,d,b)<0) cost+=100;
    }
  }
  return cost;
}

function placeSites(nodes,lastStep,plan) {
  const {world,corridors}=plan;
  const {cols,rows,shore}=world;
  let best,cost=Infinity;
  for (const corridor of corridors) {
    const candidate=routePositions(nodes,lastStep,plan,corridor);
    const {points,edges,scale}=candidate;
    let score=placementCost(candidate)*50+(6.85-scale)*2;
    for (const p of points) {
      const x=Math.round(p.u*scale),y=Math.round(p.v*scale);
      const gap=x<1 || y<1 || x>=cols-1 || y>=rows-1 ? -5 : shore[y*cols+x]/scale;
      score+=gap<.27 ? 10000:Math.max(0,.54-gap);
    }
    for (const [a,b] of edges) {
      score+=Math.max(0,Math.hypot(a.u-b.u,a.v-b.v)-2.36)*6;
      for (let k=1;k<6;k++) {
        const x=Math.round((a.u+(b.u-a.u)*k/6)*scale),y=Math.round((a.v+(b.v-a.v)*k/6)*scale);
        if (shore[y*cols+x]<1) score+=.5;
      }
    }
    if (score<cost) { best=candidate;cost=score; }
    if (cost<2) break;
  }
  world.score=cost;
  world.scale=best.scale;
  world.ox=best.points[0].u*best.scale;
  world.oy=best.points[0].v*best.scale;
  for (const n of nodes) {
    n.u=best.points[n.id].u-best.points[0].u;
    n.v=best.points[n.id].v-best.points[0].v;
  }
}

function expedition(seed,previous,deck=Object.keys(landscapes)) {
  const dice=inkRandom(seed);
  const choices=deck.filter(t=>t!==previous);
  const template=choices[Math.floor(dice()*choices.length)];
  let best;
  for (let attempt=0;attempt<5;attempt++) {
    const world=reliefGraph(dice,template);
    waterAndClimate(world,dice);
    // Si même le meilleur tracé impose un croisement (100 × 50) ou une
    // case en mer, privilégier la terre ferme au dernier essai.
    const plan=planRoute(world,dice,attempt,attempt<4 || best?.world.score<5000);
    if (!plan) continue;
    const nodes=makeRoute(plan,seed);
    if (!best || world.score<best.world.score) best={world,nodes};
    if (world.score<18) break;
  }
  populateRegions(best.nodes,best.world,seed);
  return best;
}

// Les autorisations sont lues dans le sens invité → terrain d'accueil.
// Vérifier le relief à l'emplacement réel, avant tout changement de sol.
function localTerrain(world,p) {
  const {ox,oy,scale,cols,h,flow,shore}=world;
  const i=Math.round(ox+p.u*scale)+cols*Math.round(oy+p.v*scale);
  const t=settings.terrain;
  return {eau:flow[i]>t.debit || shore[i]<scale*t.cote, hauteur:h[i]>=t.hauteur,
    roche:h[i]>=t.roche, elevation:clamp((h[i]-30)/32,0,1), coast:shore[i]<scale*t.cote};
}
function permission(region,host,mode,sites,world) {
  const rule=settings.hotes[region.hotes[regions[host].classe]];
  if (!rule || (mode==='lieu' && !rule.lieu) || (rule.moyenne && sites.length<settings.zone.moyenne)) return 0;
  if (rule.condition && !sites.some(p=>localTerrain(world,p)[rule.condition])) return 0;
  return rule.poids;
}
function drawBonus(random,{bonus:[min,max]}) {
  return min+Math.floor(random()*(max-min+1));
}
function choosePlace(random,points) {
  let draw=random()*points.reduce((sum,p)=>sum+(p.poids ?? 1),0);
  return points.find(p=>(draw-=p.poids ?? 1)<0);
}

// La route reste praticable sans détour. On répartit d'abord ses secteurs,
// puis on choisit les illustrations sans remise une fois les tailles connues.
function populateRegions(nodes,world,seed) {
  const random=inkRandom(seed^0x8f17a),art=inkRandom(seed^0xa7c3),groups=new Map();
  const {zone,biome,repartition}=settings;
  for (const n of nodes) {
    n.extent='region';
    n.host=n.environment=n.level=n.rank;
    n.bonus=0;
    const r=regions[n.rank];
    if (r.fixe) {
      n.place=choosePlace(art,eligible(r,'biome'));
      continue;
    }
    if (!groups.has(n.rank)) groups.set(n.rank,[]);
    groups.get(n.rank).push(n);
  }
  const adjacent=n=>[...n.links].map(id=>nodes[id]);
  const capacity=regions.map(r=>Math.min(biome.max,eligible(r,'biome').length));
  const quota=(nodes.length-2)/(repartition.biome+repartition.zone);
  const hosts=new Set(),enclaves=new Set(),candidates=[];
  const connected=(from,extra)=>{
    const reached=new Set(from);
    for (const n of reached) for (const other of adjacent(n)) if (extra.includes(other)) reached.add(other);
    return extra.every(n=>reached.has(n));
  };
  // Un secteur contient au plus quatre cases. Tester ses groupes connexes
  // et vérifier que les cases cédées rejoignent vraiment le biome voisin.
  for (const [rank,sites] of groups) {
    const r=regions[rank],limit=Math.min(zone.max,eligible(r,'zone').length);
    const contacts=new Set(sites.flatMap(adjacent).map(n=>n.rank));
    for (const host of contacts) {
      if (host===rank || !groups.has(host) || capacity[host]<groups.get(host).length) continue;
      for (let mask=0;mask<2**sites.length;mask++) {
        const keep=sites.filter((_,i)=>mask & (1<<i));
        if (keep.length) {
          if (!repartition.zone || keep.length<zone.min || keep.length>limit || !connected([keep[0]],keep)) continue;
        } else if (r.fusion===false) continue;
        const extra=sites.filter(n=>!keep.includes(n));
        if (groups.get(host).length+extra.length>capacity[host] || !connected(groups.get(host),extra)) continue;
        const weight=keep.length ? r.poids.zone*permission(r,host,'zone',keep,world):1;
        if (!weight) continue;
        // Tirage pondéré sans remise. Une zone rare reste possible mais
        // n'évince pas systématiquement les zones ordinaires.
        const score=-Math.log(1-random())*(r.poids?.biome || 1)/(weight*(keep.length || 1));
        candidates.push({rank,host,keep,extra,score});
      }
    }
  }
  function extend(host,extra) {
    hosts.add(host);
    for (const n of extra) {
      n.rank=n.host=n.environment=n.level=host;
      groups.get(host).push(n);
    }
  }
  function apply({rank,host,keep,extra}) {
    extend(host,extra);
    groups.set(rank,keep);
    if (!keep.length) return;
    enclaves.add(rank);
    const bonus=drawBonus(random,zone);
    for (const n of keep) {
      n.host=host;
      n.extent='enclave';
      n.bonus=bonus;
      n.level=host*(100+bonus)/100;
    }
  }
  // Une bouche n'est jamais une salle. Ne conserver une enclave de grotte
  // que si son sous-graphe connexe comporte assez de véritables rencontres.
  const possible=c=>(!c.keep.length || c.keep.length>=(regions[c.rank].minCases ?? zone.min)) &&
    !hosts.has(c.rank) && !enclaves.has(c.rank) && groups.get(c.rank).length &&
    !enclaves.has(c.host) && groups.get(c.host).length && groups.get(c.host).length+c.extra.length<=capacity[c.host];
  candidates.sort((a,b)=>a.score-b.score);
  // Une famille désactivée ou réservée aux petits formats ne doit jamais
  // réapparaître en grand biome par défaut. Répartir son éventuel surplus
  // en privilégiant les voisins immédiats, sans supprimer de connexion.
  for (const [rank,sites] of groups) if (capacity[rank]<sites.length) {
    const zoneOnly=candidates.find(c=>c.rank===rank && c.keep.length && possible(c));
    if (zoneOnly && enclaves.size<zone.maxParCarte) { apply(zoneOnly); continue; }
    const pending=new Set(sites);
    groups.set(rank,[]);
    while (pending.size) {
      const room=[...groups.keys()].filter(h=>groups.get(h).length && !enclaves.has(h) && groups.get(h).length<capacity[h]);
      if (!room.length) throw Error('Pas assez de lieux actifs pour remplir les chemins. Ajoutez des gravures de biome.');
      const next=[...pending].find(n=>adjacent(n).some(p=>room.includes(p.rank))) ?? pending.values().next().value;
      const host=adjacent(next).find(p=>room.includes(p.rank))?.rank ?? room.sort((a,b)=>Math.abs(a-rank)-Math.abs(b-rank))[0];
      extend(host,[next]);
      pending.delete(next);
    }
  }
  const merge=candidates.find(c=>!c.keep.length && possible(c));
  if (merge && random()<biome.fusion) apply(merge);
  let remaining=Math.round(quota*repartition.zone);
  for (const rank of enclaves) remaining-=groups.get(rank).length;
  for (const c of candidates) {
    if (enclaves.size>=zone.maxParCarte || remaining<=0) break;
    if (!c.keep.length || !possible(c) || c.keep.length>remaining+1) continue;
    apply(c);
    remaining-=c.keep.length;
  }
  const pools=new Map();
  for (const [rank,sites] of groups) {
    // Deux voies indépendantes peuvent avoir deux salles chacune. Relier
    // leurs galeries à profondeur égale, sans raccourcir la route au Trône.
    if (rank===4 && sites.length) {
      const visited=new Set([sites[0]]);
      while (visited.size<sites.length) {
        for (const n of visited) for (const p of adjacent(n)) if (sites.includes(p)) visited.add(p);
        if (visited.size===sites.length) break;
        let link,score=Infinity;
        for (const a of visited) for (const b of sites) if (!visited.has(b)) {
          const d=Math.hypot(a.u-b.u,a.v-b.v)+100*Math.abs(a.step-b.step);
          if (d<score) { link=[a,b];score=d; }
        }
        const [a,b]=link;
        a.links.add(b.id);b.links.add(a.id);visited.add(b);
      }
    }
    const points=eligible(regions[rank],enclaves.has(rank) ? 'zone':'biome');
    pools.set(rank,{points,sites});
  }
  // Réserver d'abord les dessins éligibles aux solitaires. Les places
  // nécessaires au parcours principal ne sont jamais consommées ici.
  const goal=Math.round(quota*repartition.lieu*(.65+random()*.7));
  addExcursions(nodes,world,random,art,pools,goal,seed);
  for (const {points,sites} of pools.values()) for (const n of sites) {
    if (!points.length) points.push(...regions[n.rank].extensions);
    n.place=choosePlace(art,points);
    points.splice(points.indexOf(n.place),1);
  }
  for (const n of nodes) {
    n.combat=n.place.combat ?? regions[n.environment].classe;
    n.name=n.place.title;
  }
}

// Une excursion garde le sol et le niveau de base du territoire traversé.
function addExcursions(nodes,world,random,art,pools,goal,seed) {
  const {scale,ox,oy,cols,rows,shore}=world;
  const core=nodes.slice(),used=new Set();
  const edges=core.flatMap(a=>[...a.links].filter(id=>id>a.id).map(id=>[a,core[id]]));
  const distance=(a,b)=>Math.hypot(a.u-b.u,a.v-b.v);
  const side=(a,b,p)=>(b.u-a.u)*(p.v-a.v)-(b.v-a.v)*(p.u-a.u);
  function near(p,a,b,margin) {
    const u=b.u-a.u,v=b.v-a.v;
    const t=clamp(((p.u-a.u)*u+(p.v-a.v)*v)/(u*u+v*v),0,1);
    return (p.u-a.u-u*t)**2+(p.v-a.v-v*t)**2<margin**2;
  }
  function clear(a,p) {
    if (nodes.some(n=>n!==a && near(n,a,p,.72))) return false;
    return !edges.some(([c,d])=>side(a,p,c)*side(a,p,d)<0 && side(c,d,a)*side(c,d,p)<0);
  }
  const rule=settings.lieu;
  const origins=core.filter(n=>!regions[n.rank].fixe && n.extent==='region' && n.step>=rule.premierPas);
  const count=Math.min(goal,rule.maxParCarte,settings.maxCases-core.length);
  const solos=[];
  for (let index=0;index<count;index++) {
    const options=[];
    for (const r of families) {
      const previous=solos.filter(n=>n.environment===r.serial).length;
      if (!r.poids.lieu || previous>=r.maxLieux) continue;
      const {points,sites}=pools.get(r.serial);
      const places=eligible(r,'lieu').filter(p=>!used.has(p.key) && (points.length>sites.length || !points.includes(p)));
      if (places.length) options.push({r,places,weight:r.poids.lieu/(1+previous*2)});
    }
    if (!options.length) break;
    const shortcut=index===0 && random()<rule.raccourci;
    const deep=index>=2 && rule.profondeur>1 && random()<rule.decouverte;
    const stops=deep ? solos.filter(n=>n.depth<rule.profondeur && n.trip!=='Raccourci'):[];
    let best;
    for (const a of origins.concat(stops)) {
      const exits=shortcut ? core.filter(b=>b.step>=a.step+3 && b.step<=a.step+4 && b.rank!==12 && distance(a,b)<4.4):[];
      for (let k=0;k<24;k++) {
        const angle=(k+random())*Math.PI/12,r=1.18+random()*.78;
        const u=a.u+r*Math.cos(angle),v=a.v+r*Math.sin(angle),p={u,v};
        const x=Math.round(ox+u*scale),y=Math.round(oy+v*scale),cell=x+y*cols;
        if (x<2 || x>=cols-2 || y<2 || y>=rows-2 || shore[cell]<Math.max(1.5,scale*rule.margeCote)) continue;
        if (nodes.some(n=>distance(n,p)<(n.extent==='solo' && a!==n ? rule.espacement:1.14)) ||
            edges.some(([c,d])=>near(p,c,d,.8)) || !clear(a,p)) continue;
        const exit=exits.find(b=>distance(b,p)<2.45 && clear(b,p));
        const {eau,elevation,coast}=localTerrain(world,p);
        for (const {r,places,weight} of options) {
          if (a.environment===r.serial) continue;
          const allowed=permission(r,a.rank,'lieu',[p],world);
          if (!allowed) continue;
          const affinity=r.preference==='relief' ? elevation*2:r.preference==='plaine' ? Number(eau)+1-elevation:
            r.preference==='promontoire' ? Number(coast)+elevation:0;
          const score=random()*weight*allowed*(1+affinity)+(exit || a.extent==='solo' ? 100:0);
          if (!best || score>best.score) best={a,exit,u,v,rank:r.serial,places,score};
        }
      }
    }
    if (!best) break;
    const {a,exit,u,v,rank,places}=best;
    const place=choosePlace(art,places),{points}=pools.get(rank);
    if (points.includes(place)) points.splice(points.indexOf(place),1);
    const bonus=drawBonus(random,rule);
    const n={id:nodes.length,u,v,step:a.step+1,kind:'excursion',threat:1,cleared:false,enemyHP:100,
      extent:'solo',depth:(a.depth ?? 0)+1,rank:a.rank,host:a.rank,environment:rank,place,bonus,level:a.rank*(100+bonus)/100,
      links:new Set(),
      trip:exit ? 'Raccourci':a.extent==='solo' ? 'Découverte':'Détour'};
    for (const other of exit ? [a,exit]:[a]) {
      n.links.add(other.id);
      other.links.add(n.id);
      edges.push([other,n]);
    }
    nodes.push(n);
    solos.push(n);
    used.add(place.key);
  }

  // Prolonger un territoire sur le terrain encore libre. Le tirage séparé
  // ne change ni les embranchements principaux ni les lieux solitaires.
  const grow=inkRandom(seed^0x547ac);
  const {max,gigantesque}=settings.biome;
  if (grow()>=gigantesque || nodes.length>=settings.maxCases) return;
  const options=[];
  for (const [rank,{sites,points}] of pools) {
    if (sites[0]?.extent!=='region' || sites.length>=max) continue;
    const limit=Math.min(max,points.length+(regions[rank].extensions?.length ?? 0));
    if (limit<=sites.length) continue;
    const connected=new Set([sites[0]]);
    for (const n of connected) for (const id of n.links) if (sites.includes(nodes[id])) connected.add(nodes[id]);
    if (connected.size===sites.length) options.push({rank,sites,limit});
  }
  if (!options.length) return;
  const {rank,sites,limit}=options[Math.floor(grow()*options.length)];
  while (sites.length<limit && nodes.length<settings.maxCases) {
    let best;
    for (const a of sites) for (let k=0;k<36;k++) {
      const angle=(k+grow())*Math.PI/18,r=1.22+grow()*.52;
      const u=a.u+r*Math.cos(angle),v=a.v+r*Math.sin(angle),p={u,v};
      const x=Math.round(ox+u*scale),y=Math.round(oy+v*scale);
      if (x<2 || x>=cols-2 || y<2 || y>=rows-2 || shore[x+y*cols]<Math.max(1.6,scale*.46)) continue;
      if (nodes.some(n=>distance(n,p)<1.17) || edges.some(([c,d])=>near(p,c,d,.8)) || !clear(a,p)) continue;
      // Privilégier les boucles courtes, sans couper les pistes voisines.
      const b=sites.find(b=>b!==a && distance(b,p)<1.83 && clear(b,p) && !near(a,b,p,.65));
      const score=(b ? 3:0)+grow()+Math.min(1,shore[x+y*cols]/scale)-a.links.size*.18;
      if (!best || score>best.score) best={a,b,u,v,score};
    }
    if (!best) break;
    const {a,b,u,v}=best;
    const n={id:nodes.length,u,v,step:a.step+1,kind:'excursion',threat:Math.floor(grow()*3),
      cleared:false,enemyHP:100,extent:'region',rank,host:rank,environment:rank,bonus:0,level:rank,
      links:new Set()};
    for (const other of b ? [a,b]:[a]) {
      n.links.add(other.id);other.links.add(n.id);edges.push([other,n]);
    }
    nodes.push(n);sites.push(n);
  }
}

// Gravure de campagne. Un tirage privé préserve la séquence de makeRoute.
function inkRandom(seed) {
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}


// Préférer un col ou une berge à un sommet. Comparer les détours possibles
// dans le couloir de chaque liaison, sans créer de nouvelle sortie jouable.
function pointOnTrail({a,b,c,d},t) {
  const s=1-t;
  return {u:s**3*a.u+3*s*s*t*c.u+3*s*t*t*d.u+t**3*b.u,
    v:s**3*a.v+3*s*s*t*c.v+3*s*t*t*d.v+t**3*b.v};
}
function makeTrails(nodes,random,world) {
  const {ox,oy,scale,h,cols,shore,flow}=world;
  const trails=[];
  function bend(a,b) {
    const du=b.u-a.u,dv=b.v-a.v,length=Math.hypot(du,dv);
    let limit=Math.min(.29,length*.19);
    for (const id of a.links) {
      if (id===b.id) continue;
      const x=nodes[id].u-a.u,y=nodes[id].v-a.v;
      if (x*du+y*dv>0) limit=Math.min(limit,.15*Math.abs(x*dv-y*du)/Math.hypot(x,y));
    }
    return (.58+random()*.42)*limit/length;
  }
  for (const a of nodes) for (const id of a.links) {
    if (id<a.id) continue;
    const b=nodes[id],du=b.u-a.u,dv=b.v-a.v;
    const sign=random()<.5 ? 1:-1;
    const s=sign*bend(a,b),t=(random()<.58 ? -sign:sign)*bend(b,a);
    let best,cost=Infinity;
    for (const [left,right] of [[s,t],[-s,-t],[s,-t],[-s,t],[0,0]]) {
      const c={u:a.u+du/3-left*dv,v:a.v+dv/3+left*du};
      const d={u:b.u-du/3-right*dv,v:b.v-dv/3+right*du};
      const trail={a,b,c,d};
      let score=0,altitude;
      for (let k=0;k<=12;k++) {
        const {u,v}=pointOnTrail(trail,k/12);
        const i=Math.round(ox+u*scale)+Math.round(oy+v*scale)*cols;
        score+=Math.abs(h[i]-(altitude ?? h[i]))+Math.max(0,h[i]-55)*.32;
        score+=Math.max(0,1.2-shore[i])*120+Math.min(4,flow[i]/20);
        altitude=h[i];
      }
      if (score<cost) { best=trail;cost=score; }
    }
    trails.push(best);
  }
  return trails;
}


// Distance au rivage sur la grille logique. Les passes aller et retour
// propagent les distances dans les huit directions. Une seule grille sert
// aux plages, aux ombres, à l'écume et à la tranche des falaises.
function coastDistances(land,cols) {
  const d=new Float32Array(land.length).fill(64);
  for (let i=cols+1;i<land.length-cols-1;i++) {
    if (land[i]!==land[i-1] || land[i]!==land[i+1] ||
        land[i]!==land[i-cols] || land[i]!==land[i+cols]) d[i]=.5;
    else d[i]=Math.min(d[i-1]+1,d[i-cols]+1,d[i-cols-1]+Math.SQRT2,d[i-cols+1]+Math.SQRT2);
  }
  for (let i=land.length-cols-2;i>cols;i--) {
    d[i]=Math.min(d[i],d[i+1]+1,d[i+cols]+1,d[i+cols-1]+Math.SQRT2,d[i+cols+1]+Math.SQRT2);
  }
  for (let i=0;i<land.length;i++) if (!land[i]) d[i]=-d[i];
  // Arrondir les marches de la grille sans effacer les petites criques.
  for (let i=cols+1;i<d.length-cols-1;i++) {
    if (Math.abs(d[i])<18) d[i]=(4*d[i]+d[i-1]+d[i+1]+d[i-cols]+d[i+cols])/8;
  }
  return d;
}

// Les chapelets de rochers sont découpés dans le même masque que le
// continent, avant le calcul des falaises. Épargner les détroits empruntés.
function makeArchipelagos(world,land,factor,grain,trails,seed) {
  const {cols,rows,scale,ox,oy,shore}=world;
  const random=inkRandom(seed^0x7a59),groups=[],passages=[];
  for (const trail of trails) for (let k=0;k<=24;k++) {
    const {u,v}=pointOnTrail(trail,k/24);
    passages.push({x:ox+u*scale,y:oy+v*scale});
  }
  const count=3+Math.floor(random()*4);
  for (let trial=0;trial<250 && groups.length<count;trial++) {
    const x=6+random()*(cols-12),y=5+random()*(rows-10);
    const depth=-shore[Math.round(y)*cols+Math.round(x)]/scale;
    if (depth<.95 || depth>3.4 || groups.some(([p])=>Math.hypot(x-p.x,y-p.y)<scale*4)) continue;
    const group=[],angle=random()*Math.PI,reach=Math.min(depth-.34,.58+random()*.55)*scale;
    const length=6+Math.floor(random()*9);
    for (let j=0;j<55 && group.length<length;j++) {
      const t=j ? (random()-.5)*6:0;
      const r=j ? Math.max(.31,reach*(.14+random()**1.5*.65)/(1+Math.abs(t)*.21)):reach;
      const side=j ? .17*t*t+random()*1.7-.85:0;
      const a=x+reach*(t*Math.cos(angle)-side*Math.sin(angle));
      const b=y+reach*(t*Math.sin(angle)+side*Math.cos(angle));
      if (Math.min(a,b,cols-a,rows-b)<r*1.35+2 ||
          -shore[Math.round(a)+Math.round(b)*cols]<r*1.24+1.6 ||
          passages.some(p=>(a-p.x)**2+(b-p.y)**2<(r*1.3+scale*.48)**2) ||
          groups.some(g=>g.some(p=>Math.hypot(p.x-a,p.y-b)<(r+p.r)*1.34+.49)) ||
          group.some(p=>Math.hypot(p.x-a,p.y-b)<(r+p.r)*1.22+.43)) {
        if (!j) break;
        continue;
      }
      group.push({x:a,y:b,r,u:(a-ox)/scale,v:(b-oy)/scale});
    }
    if (group.length<4) continue;
    groups.push(group);
    for (const p of group) {
      const a=angle+random()-.5,c=Math.cos(a),s=Math.sin(a),squash=.45+random()*.41;
      const r=p.r*factor,cx=p.x*factor,cy=p.y*factor;
      for (let j=Math.ceil(cy-r*1.35);j<=cy+r*1.35;j++) {
        for (let i=Math.ceil(cx-r*1.35);i<=cx+r*1.35;i++) {
          const dx=(i-cx)/r,dy=(j-cy)/r;
          const along=dx*c+dy*s,across=dy*c-dx*s;
          const bend=Math.sin(along*4+a)*.22*along;
          const coast=clamp(1+grain(i/r*3,j/r*3)*1.38+grain(i/4,j/4)*.55+grain(i,j)*.24,.19,1.56);
          if (dx*dx+dy*dy<.044 || along**2+((across+bend)/squash)**2<coast) land[i+j*cols*factor]=1;
        }
      }
    }
  }
  return groups;
}

// Un tourbillon au large, seulement s'il reste de l'eau libre après
// l'émergence des îlots. Éviter les coins couverts par le cadre gravé.
function makeWhirlpool(grid,trailGap,seed) {
  const {distance,cols,rows,u0,v0,res}=grid;
  const random=inkRandom(seed^0xca1d);
  if (random()>.61) return;
  let best=0,center;
  for (let k=0;k<320;k++) {
    const x=Math.floor(cols*(.085+random()*.83)),y=Math.floor(rows*(.11+random()*.78));
    const r=Math.min(1.48,-distance[y*cols+x]/res*.79,x/res,y/res,(cols-x)/res,(rows-y)/res);
    if (r<.79) continue;
    const u=u0+x/res,v=v0+y/res;
    const score=r*(1+random()*.39);
    if (score>best && trailGap(u,v)>(r+.35)**2) { best=score;center={u,v,r,seed}; }
  }
  return center;
}


function makeDistricts(world,seed,{biome,influence,grain,coast,trailGap,enclaves},field) {
  const {w,h,s,u0,v0,free,used}=field;
  const zones=new Uint8Array(free.length),scenes=[];
  for (let i=0;i<zones.length;i++) {
    const k=Math.round(i%w*world.scale/s)+Math.round(Math.floor(i/w)*world.scale/s)*world.cols;
    if (!districts[biome[k]] || !influence[k]) continue;
    used[i]=1;
    if (free[i]) zones[i]=biome[k];
    free[i]=0;
  }
  // Sur une côte étroite ou au carrefour de plusieurs pistes il ne reste
  // parfois que quelques interstices. Essayer une seule fois un motif plus fin.
  for (const rank of Object.keys(districts).map(Number)) {
    const start=scenes.length;
    fillDistrict(rank,1);
    if (scenes.length-start>=5 || !zones.includes(rank)) continue;
    const sparse=scenes.splice(start);
    fillDistrict(rank,.7);
    if (scenes.length-start<sparse.length) scenes.splice(start,scenes.length-start,...sparse);
  }
  function fillDistrict(rank,factor) {
    const random=inkRandom(seed^Math.imul(rank,0x3371));
    // Un quartier court garde une lisière lisible, même à deux cases.
    const {ids,aspect}=districts[rank];
    const compact=enclaves.has(rank),single=enclaves.get(rank)===1;
    const size=districts[rank].size*factor*(single ? .68:compact ? .82:1);
    const pitch=districts[rank].pitch*factor*(single ? .48:compact ? .67:1),step=pitch*s;
    const wind=random()<.5;
    for (let row=1;row<h/step-1;row++) for (let col=1;col<w/step-1;col++) {
      const drift=rank===2 ? .4:.7;
      const x=(col+row%2*.5+(random()-.5)*drift)*step,y=(row+(random()-.5)*drift)*step;
      const i=Math.round(x)+Math.round(y)*w;
      if (zones[i]!==rank) continue;
      const u=u0+x/s,v=v0+y/s;
      const gap=Math.sqrt(trailGap(u,v));
      const patch=grain(x/s*1.65,y/s*1.65);
      if (gap>.43 && patch<-.2) continue;
      // Éviter les silhouettes jumelles côte à côte. Garder la même
      // orientation dans tout le désert pour les crêtes formées par le vent.
      const start=Math.floor(random()*ids.length);
      let id=ids[start];
      for (let k=1;k<ids.length;k++) {
        const separation=id===58 ? 1.65:pitch*1.52;
        if (!scenes.some(p=>p.id===id && (p.u-u)**2+(p.v-v)**2<separation**2)) break;
        id=ids[(start+k)%ids.length];
      }
      const small=id===74 || id===85 || id===86 || id===87 || id===94;
      const width=Math.min(size*(small ? .47:.82)*(1+random()*.49),coast(u,v)*1.9,(gap-.042)*1.84);
      if (width<size*.4) continue;
      const tall=id===80 || id===81 || id===92 || id===93 || id>=120 || id===116;
      scenes.push({u,v,id,rank,width,aspect:tall ? 1:aspect,alpha:.86+random()*.14,
        flip:rank===8 ? wind:random()<.5});
    }
  }
  return scenes;
}

// Les pinèdes de la Lande et la Forêt sombre suivent les routes.
// Les bois riverains de Zelen restent en dehors des hauts-fonds réservés.
function makeForests(world,nodes,seed,{biome,influence,belts,grain,trailGap,coast},{w,h,s,u0,v0,free,used,margins}) {
  const random=inkRandom(seed^0xf17e),trees=[],glades=[];
  const cell=(x,y)=>Math.round(x*world.scale/s)+Math.round(y*world.scale/s)*world.cols;
  const woods=[];
  for (const n of nodes) {
    if (n.rank===5 || n.rank===7) woods.push({u:n.u,v:n.v,r:2.27+random()*1.08,pine:n.rank===5});
  }
  // Choisir de grands espaces en terre ferme. Une clairière ne peut
  // entamer ni un sommet, ni un cratère, ni un repère de campagne.
  const count=clamp(Math.round(w*h/(s*s*145)),2,5);
  const meadowSites=[];
  for (let i=0;i<free.length;i++) {
    if (used[i] || margins[i]/s<.47) continue;
    const k=cell(i%w,Math.floor(i/w));
    if (belts[k]) continue;
    const rank=biome[k];
    if (rank===1 || rank===5 || rank===7) meadowSites.push(i);
  }
  for (let k=0;k<count;k++) {
    let best,score=0;
    for (let trial=0;trial<220 && meadowSites.length;trial++) {
      const i=meadowSites[Math.floor(random()*meadowSites.length)],space=margins[i]/s;
      const x=i%w,y=Math.floor(i/w),u=u0+x/s,v=v0+y/s;
      const rank=biome[cell(x,y)];
      if (glades.some(g=>(g.u-u)**2+(g.v-v)**2<16)) continue;
      const near=woods.some(p=>(p.u-u)**2+(p.v-v)**2<11);
      const value=Math.min(1.45,space)+random()*.38+(rank===5 || rank===7 ? .27:0)
        +(near===(k===0) ? .53:0);
      if (value>score) { score=value;best={u,v,r:Math.min(1.08,space*.77),pine:rank===5 || (rank!==7 && y<h*.54)}; }
    }
    if (!best) break;
    glades.push({...best,seed:random()*2**32});
    woods.push({...best,r:3.47+random()*1.61});
  }
  // Deux échelles de bruit pour les lobes de la forêt et les découpes
  // fines des lisières. Conserver les prés libres de tout décor isolé.
  const species=new Uint8Array(free.length);
  for (let i=0;i<free.length;i++) {
    if (!free[i] && margins[i]<=0) continue;
    const x=i%w,y=Math.floor(i/w),u=u0+x/s,v=v0+y/s;
    const rank=biome[cell(x,y)];
    if (!rank || rank===8 || rank===10 || belts[cell(x,y)]) { free[i]=0;continue; }
    const edge=grain(x/s*.83,y/s*.83)*1.48+grain(x/s*2.7,y/s*2.7)*.53;
    let depth=-Infinity,pine=false;
    for (const p of woods) {
      const du=p.u-u,dv=p.v-v;
      if (Math.abs(du)>p.r+2 || Math.abs(dv)>p.r+2) continue;
      const cover=p.r-Math.sqrt(du*du+dv*dv);
      if (cover>depth) { depth=cover;pine=p.pine; }
    }
    const heath=rank===1 && influence[cell(x,y)]>0;
    if (heath) depth=Math.max(depth,.32);
    const climate=rank===5 || rank===7 ? .48:rank===9 || rank===4 ? -.75:0;
    if (depth+edge+climate<0) { free[i]=0;continue; }
    used[i]=1;
    if (!free[i]) continue;
    if (glades.some(g=>(u-g.u)**2+1.35*(v-g.v)**2<(g.r*(1+edge*.29))**2)) {
      free[i]=0;continue;
    }
    species[i]=rank===5 || rank===9 || rank===4 || (pine && rank!==7) ? 1:2;
  }
  // Les houppiers se recouvrent dans le sous-bois. Leur taille diminue
  // à l'approche des trouées pour suivre les virages sans mordre la piste.
  const room=coastDistances(free,w);
  const pitch=.242*s;
  for (let row=1;row<h/pitch-1;row++) {
    for (let col=1;col<w/pitch-1;col++) {
      const x=(col+(row%2)*.5+(random()-.5)*.8)*pitch,y=(row+(random()-.5)*.79)*pitch;
      const i=Math.round(x)+Math.round(y)*w;
      if (!species[i]) continue;
      // Revenir au tracé des routes et au rivage à pleine résolution :
      // un centre décalé dans sa cellule peut avoir changé de rive.
      const u=u0+x/s,v=v0+y/s;
      const width=Math.min(.57+random()*.36,.2+1.9*room[i]/s,
        coast(u,v)*1.95,(Math.sqrt(trailGap(u,v))-.025)*2.1);
      if (width<.19) continue;
      const pine=(species[i]===1)!==(random()<.085);
      const k=cell(x,y),local=influence[k] && biome[k],variant=Math.floor(random()*8);
      const id=(pine || local===1 ? 32:40)+variant;
      trees.push({u,v,id,width:width*(local===1 ? .8:1),rank:local,
        alpha:.82+random()*.18,flip:random()<.5,layer:-1});
    }
  }
  return {trees,glades};
}

// Chercher les grands accidents géologiques dans les espaces sans case.
// Cette grille de travail à 1/4 de résolution disparaît après la pose des
// gravures. Une réservation retire le terrain aux formations suivantes.
function makeWilderness(world,grid,nodes,corridor,rivers,marks,seed,habitat) {
  const {distance,cols,rows,u0,v0,res}=grid;
  const random=inkRandom(seed^0x6935),summitRandom=inkRandom(seed^0xbadc),ranges=[],rifts=[],craters=[];
  const w=cols/4,h=rows/4,s=res/4,free=new Uint8Array(w*h),used=new Uint8Array(w*h);
  const index=(u,v)=>Math.round((u-u0)*s)+Math.round((v-v0)*s)*w;
  const cell=(u,v)=>Math.round((u-u0)*world.scale)+Math.round((v-v0)*world.scale)*world.cols;
  for (let y=2;y<h-2;y++) for (let x=2;x<w-2;x++) {
    if (distance[4*(x+y*cols)]>2) free[x+y*w]=1;
  }
  function reserve({u,v},radius,feature=false) {
    const x=(u-u0)*s,y=(v-v0)*s,r=radius*s+.7;
    for (let j=Math.max(0,Math.ceil(y-r));j<=Math.min(h-1,y+r);j++) {
      for (let i=Math.max(0,Math.ceil(x-r));i<=Math.min(w-1,x+r);i++) {
        if ((i-x)**2+(j-y)**2>r*r) continue;
        free[i+j*w]=0;
        if (feature) used[i+j*w]=1;
      }
    }
  }
  for (const p of nodes) reserve(p,.5);
  for (const p of corridor) reserve(p,.21);
  let clearance,sites;
  const space=(u,v)=>u>u0 && v>v0 && u<u0+(w-1)/s && v<v0+(h-1)/s ? clearance[index(u,v)]/s:0;
  // Chercher une grande ligne de partage des eaux à travers le continent.
  // Deux balayages conservent, à chaque position, la meilleure crête qui
  // y aboutit. Préférer un haut plateau et éviter les virages en épingle.
  function continentalRidge() {
    let best;
    const step=.39;
    for (const vertical of [false,true]) {
      const length=(vertical ? h:w)/s,breadth=(vertical ? w:h)/s;
      let prev=[];
      for (let d=step;d<length;d+=step) {
        const row=[];
        for (let j=1;j*step<breadth;j++) {
          const u=u0+(vertical ? j*step:d),v=v0+(vertical ? d:j*step);
          const gap=space(u,v);
          if (gap<.28) continue;
          const i=cell(u,v);
          if (world.h[i]<20) continue;
          let parent,score=0,slope=0;
          for (let k=-2;k<=2;k++) {
            const p=prev[j-k];
            if (!p) continue;
            const value=p.score-.25*Math.abs(k-p.slope)-.12*Math.abs(k);
            if (value<=score || space((u+p.u)/2,(v+p.v)/2)<.17) continue;
            parent=p;score=value;slope=k;
          }
          score+=.39+Math.min(gap,1.52)*.85+world.h[i]*.008+random()*.23;
          if (world.flow[i]>=14) score-=.62;
          row[j]={u,v,gap,slope,parent,score};
          if (!best || score>best.score) best=row[j];
        }
        prev=row;
      }
    }
    // Resserrement aux cols, grands intervalles entre deux hauts sommets.
    const path=[];
    for (let p=best;p;p=p.parent) {
      const q=path.at(-1);
      if (q && Math.hypot(p.u-q.u,p.v-q.v)<Math.min(.94,.39+q.gap*.4)) continue;
      path.push({u:p.u,v:p.v,gap:p.gap});
    }
    return path.length>=4 ? path:[];
  }
  // Avancer des deux côtés d'une dorsale, en suivant les cols libres
  // d'altitude élevée pour les montagnes, les vallées pour les fractures.
  function spine(mountain) {
    const step=mountain ? .63:.38,limit=mountain ? 7:10;
    let best=[],score=0;
    for (let trial=0;trial<128 && sites.length;trial++) {
      const i=sites[Math.floor(random()*sites.length)];
      if (clearance[i]/s<(mountain ? .45:.32)) continue;
      const u=u0+i%w/s,v=v0+Math.floor(i/w)/s,angle=random()*Math.PI;
      const path=[{u,v,gap:space(u,v)}];
      let value=0;
      for (const sign of [-1,1]) {
        let p={u,v},a=angle;
        for (let j=0;j<limit;j++) {
          let next,weight=0;
          for (let k=-2;k<=2;k++) {
            const b=clamp(a+k*.32+(random()-.5)*.24,angle-1.05,angle+1.05);
            const u=p.u+sign*step*Math.cos(b),v=p.v+sign*step*Math.sin(b);
            const gap=space(u,v);
            if (!(gap>(mountain ? .33:.26))) continue;
            const z=world.h[cell(u,v)];
            const q=Math.min(mountain ? 1.07:.72,gap)+(mountain ? z*.011:-z*.003)
              +random()*.23-Math.abs(k)*.07;
            if (q>weight) { weight=q;next={u,v,gap,angle:b}; }
          }
          if (!next) break;
          p=next;a=p.angle;value+=weight+.33;
          if (sign<0) path.unshift(p);else path.push(p);
        }
      }
      if (path.length>=(mountain ? 4:6) && value>score) { best=path;score=value; }
    }
    return best;
  }
  function range(path=spine(true),main=false) {
    if (!path.length) return;
    const peaks=[];
    for (const [j,p] of path.entries()) {
      const {u,v,gap}=p,t=j/(path.length-1),mid=Math.sin(Math.PI*t)**.45;
      const i=cell(u,v),height=main ? 1.38+random()*1.08:.87+random()*.85;
      const width=Math.min(gap*1.78,.79+mid*height,world.flow[i]>=14 ? .73:3.26);
      const snow=world.biome[i]===9;
      let id=(snow ? summitRandom()<.68 : random()<.34) ? 9:14;
      // Alterner les grandes aiguilles et les arêtes basses, même sur la glace.
      if (peaks[j-1]?.id===id && peaks[j-2]?.id===id) id=id===9 ? 14:9;
      const summitAspect=(id===9 ? .75:.82)+summitRandom()*.23;
      const peak={u,v,width,id,alpha:.85+.14*random(),flip:random()<.5,summitAspect};
      peaks.push(peak);
      reserve(p,.46*width,true);
    }
    ranges.push(peaks.slice());
    // Éperons, pierriers et sapins au pied de la chaîne.
    for (const [j,p] of path.entries()) {
      const {u,v,width}=peaks[j];
      const prev=path[j-1] || p,next=path[j+1] || p;
      const angle=Math.atan2(next.v-prev.v,next.u-prev.u);
      for (let k=0;k<4;k++) {
        const b=angle+(k%2?1:-1)*(1+random());
        const d=width*(.43+random()*.29),x=u+d*Math.cos(b),y=v+d*Math.sin(b);
        const size=Math.min(space(x,y)*1.45,width*(.21+random()*.27));
        if (size<.18 || peaks.some(m=>(m.u-x)**2+(m.v-y)**2<(.34*(m.width+size))**2)) continue;
        peaks.push({u:x,v:y,width:size,id:[14,13,15,22][k],alpha:.77,flip:random()<.5});
        reserve({u:x,v:y},size*.38,true);
      }
    }
    marks.push(...peaks);
  }
  function rift() {
    const path=spine(false);
    if (!path.length) return;
    const arms=[];
    let sign=random()<.5 ? 1:-1;
    for (let j=2;j<path.length-2;j+=2+Math.floor(random()*3)) {
      const p=path[j],q=path[j+1],arm=[p];
      let a=Math.atan2(q.v-p.v,q.u-p.u)+sign*(.7+random()*.77);
      const length=3+Math.floor(random()*6);
      for (let k=0;k<length;k++) {
        const u=arm.at(-1).u+.23*Math.cos(a),v=arm.at(-1).v+.23*Math.sin(a);
        if (space(u,v)<.2) break;
        arm.push({u,v});a+=random()-.5;
      }
      if (arm.length>2) arms.push(arm);
      sign=-sign;
    }
    for (const p of path) reserve(p,Math.min(p.gap,.49),true);
    for (const arm of arms) for (const p of arm) reserve(p,.16,true);
    rifts.push({path,arms,seed:random()*2**32,fire:world.template==='volcano' || random()<.53});
  }
  function impact() {
    let best=0,center;
    const limit=craters.length ? .49+random()*.39:1.04+random()*.48;
    for (let k=0;k<360 && sites.length;k++) {
      const i=sites[Math.floor(random()*sites.length)],r=Math.min(limit,clearance[i]/s*.77);
      if (r<.37) continue;
      const score=r*(.76+random()*.24);
      if (score>best) { best=score;center={u:u0+i%w/s,v:v0+Math.floor(i/w)/s,r}; }
    }
    if (!center) return;
    const {u,v,r}=center,wet=world.biome[cell(u,v)]===9 || random()<.25;
    const group=[center];
    for (let j=0;j<18 && group.length<4;j++) {
      const angle=random()*Math.PI*2,d=r*(1.38+random()*.67);
      const x=u+Math.cos(angle)*d,y=v+Math.sin(angle)*d,size=r*(.12+random()*.21);
      if (size<.1 || space(x,y)<size*1.34 ||
          group.some(p=>Math.hypot(p.u-x,p.v-y)<(p.r+size)*1.18)) continue;
      group.push({u:x,v:y,r:size});
    }
    for (const p of group) {
      reserve(p,p.r*1.18,true);
      craters.push({...p,wet,seed:random()*2**32});
    }
  }
  // Les torrents peuvent prendre leur source dans le massif. Leurs rives
  // redeviennent indisponibles pour les cratères et les failles.
  clearance=coastDistances(free,w);
  range(continentalRidge(),true);
  for (const river of rivers) for (const p of river.line) reserve(p,.16);
  const formations=random()<.5 ? [rift,impact]:[impact,rift];
  formations.push(range,random()<.48 ? impact:rift);
  if (random()<.56) formations.push(range);
  for (const build of formations) {
    clearance=coastDistances(free,w);
    sites=[];
    for (let i=0;i<free.length;i++) if (clearance[i]>.31*s) sites.push(i);
    build();
  }
  // Réutiliser la grille de placement avec une emprise plus étroite pour
  // les arbres. Dégager les chemins réels et les rives avant la plantation.
  for (let i=0;i<free.length;i++) {
    free[i]=!used[i] && distance[4*(i%w+Math.floor(i/w)*cols)]>2;
  }
  for (const p of nodes) reserve(p,.31);
  // Seul le couvert doit s'interrompre le long d'un chemin ou d'un
  // ruisseau. Ils peuvent traverser une clairière de part en part.
  const meadow=free.slice(),field={w,h,s,u0,v0,free,used};
  for (const p of corridor) reserve(p,.057);
  for (const river of rivers) for (const p of river.line) reserve(p,.067);
  const scenes=makeDistricts(world,seed,habitat,field);
  // Les quartiers réservés n'accueillent pas les clairières des bois voisins.
  for (let i=0;i<meadow.length;i++) if (used[i]) meadow[i]=0;
  field.margins=coastDistances(meadow,w);
  const forest=makeForests(world,nodes,seed,habitat,field);
  return {ranges,rifts,craters,forest,scenes,occupied:(u,v)=>used[index(u,v)]};
}

// Couper la courbe réelle des chemins par les segments des passages.
// Le centre de la bouche reste sur la piste dans les deux orientations.
function caveEntrances(rings,trails,coast) {
  const doors=[],segments=[];
  for (const {rank,path} of rings) if (rank===4) {
    for (const [i,p] of path.entries()) {
      const q=path.at(i-1);
      if (p.open && q.open) segments.push([p,q]);
    }
  }
  for (const trail of trails) {
    let a=trail.a;
    for (let j=1;j<=48;j++) {
      const b=pointOnTrail(trail,j/48),dx=b.u-a.u,dy=b.v-a.v;
      for (const [p,q] of segments) {
        const x=p.u-a.u,y=p.v-a.v;
        if (Math.abs(x)>Math.abs(dx)+.07 || Math.abs(y)>Math.abs(dy)+.07) continue;
        const du=q.u-p.u,dv=q.v-p.v,det=dx*dv-dy*du;
        if (Math.abs(det)<1e-10) continue;
        const t=(x*dv-y*du)/det,s=(x*dy-y*dx)/det;
        if (t<0 || t>1 || s<0 || s>1) continue;
        const pos=(j-1+t)/48;
        let {u,v}=pointOnTrail(trail,pos);
        // À la tête d'un pont, asseoir le seuil sur la berge côté grotte.
        const step=trail.a.rank===4 ? -1/240:1/240;
        for (let k=1;k<=24 && coast(u,v)<.065;k++) {
          const r=pointOnTrail(trail,clamp(pos+k*step,0,1));
          if (Math.hypot(r.u-p.u,r.v-p.v)>.14) break;
          u=r.u;v=r.v;
        }
        // Deux chemins très proches partagent la même arche.
        if (coast(u,v)<=0) continue;
        let door=doors.find(d=>Math.hypot(u-d.u,v-d.v)<.24);
        if (!door) {
          door={u,v,id:4,width:.55,aspect:.78,layer:.75,alpha:1,flip:dx<0};
          doors.push(door);
        }
        // Garder le seuil le plus proche de la salle en cas de traversées
        // multiples du même contour. La liaison et ses coûts restent intacts.
        if ((trail.a.rank===4)!==(trail.b.rank===4) && (trail.b.rank===4 || !trail.door)) trail.door=door;
      }
      a=b;
    }
  }
  for (const door of doors) for (const other of doors) if (door!==other) {
    door.width=Math.min(door.width,Math.hypot(door.u-other.u,door.v-other.v)*1.06);
  }
  return doors;
}

// Le choix de variante dépend de la position sur la carte, jamais du sens
// de projection, du zoom ou du nombre de fois où le joueur passe devant.
function motifVariant(m) {
  return inkRandom((Math.round(m.u*32768)^Math.imul(Math.round(m.v*32768),7919))>>>0)();
}

// Suivre les côtés exposés des cellules du biome, dans le sens horaire.
// Les boucles intérieures et les petits fragments isolés restent ouverts.
function makeEnclosures(world,{biome,influence,coast,trailGap},seed,marks,craters,scenes,trails,nodes) {
  const {cols,scale,ox,oy}=world,stride=cols+1;
  const random=inkRandom(seed^0xb435),rings=[],details=[];
  const peaks=marks.filter(m=>m.id===9 || m.id===14).concat(scenes.filter(m=>m.rank===9));
  // Réserver la silhouette entière des massifs, y compris les contreforts
  // et les cimes du glacier. La projection paysage étire les hauteurs.
  function mountainGap(u,v) {
    let gap=Infinity;
    for (const p of peaks) {
      const x=u-p.u,y=(v-p.v)/1.34,r=p.width*.5;
      if (Math.abs(x)>r+.6 || Math.abs(y)>r+.6) continue;
      gap=Math.min(gap,Math.sqrt(x*x+y*y)-r);
    }
    return gap;
  }
  for (const rank of [3,4]) {
    const edges=new Map();
    const sites=nodes.filter(n=>n.rank===rank);
    const inside=i=>{
      if (!biome[i]) return false;
      const u=(i%cols-ox)/scale,v=(Math.floor(i/cols)-oy)/scale;
      if (biome[i]!==rank || !influence[i]) return false;
      if (mountainGap(u,v)<.2 && !sites.some(n=>(u-n.u)**2+(v-n.v)**2<.41**2)) return false;
      return !craters.some(c=>(u-c.u)**2+(v-c.v)**2<(c.r*1.14+.09)**2);
    };
    function link(a,b) {
      if (!edges.has(a)) edges.set(a,[]);
      edges.get(a).push(b);
    }
    for (let i=0;i<biome.length;i++) if (inside(i)) {
      const a=i+Math.floor(i/cols),b=a+1,c=b+stride,d=a+stride;
      if (!inside(i-cols)) link(a,b);
      if (!inside(i+1)) link(b,c);
      if (!inside(i+cols)) link(c,d);
      if (!inside(i-1)) link(d,a);
    }
    while (edges.size) {
      const start=edges.keys().next().value,loop=[];
      let a=start,area=0;
      do {
        const next=edges.get(a),b=next.pop();
        if (!next.length) edges.delete(a);
        area+=(a%stride)*Math.floor(b/stride)-(b%stride)*Math.floor(a/stride);
        loop.push({u:(a%stride-.5-ox)/scale,v:(Math.floor(a/stride)-.5-oy)/scale});
        a=b;
      } while (a!==start);
      if (area<scale*scale) continue;
      // Adoucir les angles de la grille, puis rentrer légèrement le
      // contour pour asseoir le pied du mur sur la terre ferme.
      const rim=loop.map((p,i)=>{
        const prev=loop.at(i-1),next=loop[(i+1)%loop.length];
        const dx=next.u-prev.u,dy=next.v-prev.v,len=Math.hypot(dx,dy)||1;
        const u=(prev.u+2*p.u+next.u)/4,v=(prev.v+2*p.v+next.v)/4;
        const inset=clamp(.115-coast(u,v),.055,.3);
        return {u:u-dy/len*inset,v:v+dx/len*inset};
      });
      const path=[];
      for (const [i,p] of rim.entries()) {
        const q=rim[(i+1)%rim.length];
        const steps=Math.ceil(Math.hypot(q.u-p.u,q.v-p.v)/.068);
        for (let j=0;j<steps;j++) {
          const u=p.u+(q.u-p.u)*j/steps,v=p.v+(q.v-p.v)*j/steps;
          const gap=Math.sqrt(trailGap(u,v));
          path.push({u,v,open:gap<(rank===4 ? .175:.13) || coast(u,v)<.012 || mountainGap(u,v)<.095});
        }
      }
      // Sur les côtes resserrées, des passages voisins peuvent se confondre.
      // Resserrer alors les portes sans empiéter sur le sentier ou les sommets.
      if (path.filter(p=>p.open).length>=path.length*.45) {
        for (const p of path) {
          if (p.open && trailGap(p.u,p.v)>.11**2 && coast(p.u,p.v)>=.012 && mountainGap(p.u,p.v)>=.095) p.open=false;
        }
      }
      rings.push({rank,path});
      let spacing=0,previous,penultimate;
      for (const [i,p] of path.entries()) {
        const prev=path.at(i-1),next=path[(i+1)%path.length];
        spacing-=Math.hypot(p.u-prev.u,p.v-prev.v);
        if (p.open) continue;
        const gate=prev.open || next.open;
        if (spacing>0 && !gate) continue;
        const cave=rank===4;
        const size=cave ? (gate ? .2:.23+random()*.17):gate ? .23:.29+random()*.07;
        const width=Math.min(size,mountainGap(p.u,p.v)*1.27);
        if (width<.16) continue;
        if (sites.some(n=>Math.hypot(p.u-n.u,p.v-n.v)<.31+width*.4)) continue;
        if (!cave && details.some(q=>Math.hypot(p.u-q.u,p.v-q.v)<.28)) continue;
        const id=cave ? (random()<.54 ? 80:81):96+Math.floor(random()*4);
        const detail={u:p.u,v:p.v,id,width,aspect:cave ? .74+random()*.67:1,
          flip:random()<.5,alpha:1,layer:.5};
        if (cave) {
          // Choisir le motif dans l'ordre de la crête, avant le tri par
          // profondeur. Garder les quatre formations basses pour les seuils.
          const count=gate ? 4:12,first=gate ? 12:0;
          let k=Math.floor(motifVariant(p)*count);
          while (first+k===previous || first+k===penultimate) k=(k+1)%count;
          detail.calcite=first+k;
          penultimate=previous;previous=detail.calcite;
        }
        details.push(detail);
        spacing=cave ? width*.42:.78+random()*.42;
      }
    }
  }
  return {rings,details,entrances:caveEntrances(rings,trails,coast)};
}

// Les dépressions n'affectent ni le drainage ni la traversée des cases.
// Un octet par point pour distinguer chaque matière du fond.
const floorType={ground:0,rock:1,crater:2,lake:3,chasm:4,lava:5};
// L'emprise des failles est fixe. La calculer une seule fois par carte,
// dès la préparation ou au premier dessin après une reprise.
function terrainCuts(terrain) {
  return terrain.cuts ??= coastDistances(terrain.floor.map(value=>value<=floorType.rock),terrain.cols);
}

function carveRelief(grid,{biome,influence,grain},factor,nodes,scenes,craters,rifts) {
  const {distance,cols,res,u0,v0}=grid;
  const floor=new Uint8Array(distance.length);
  const {ground,rock,crater,lake,chasm,lava}=floorType;
  const stride=cols/factor;
  // Mettre le bassin à la même résolution que le trait de côte.
  // Les cellules de magma adjacentes se rejoignent sous les routes.
  for (let i=0;i<biome.length;i++) if (biome[i]===10 && influence[i]) {
    const x=i%stride*factor,y=Math.floor(i/stride)*factor;
    for (let j=-factor;j<=factor;j++) for (let k=-factor;k<=factor;k++) {
      const index=x+k+(y+j)*cols;
      if (distance[index]>1 && k*k+j*j<(factor*(.87+.34*grain((x+k)*.22,(y+j)*.22)))**2) floor[index]=lava;
    }
  }
  function cut(u,v,r,type) {
    const cx=(u-u0)*res,cy=(v-v0)*res,radius=r*res,span=radius*1.28;
    for (let y=Math.ceil(cy-span);y<=cy+span;y++) for (let x=Math.ceil(cx-span);x<=cx+span;x++) {
      const i=x+y*cols;
      if (distance[i]<=0 || (type<=rock && floor[i]!==lava)) continue;
      const lip=.29*grain(x*.14,y*.14)+.13*grain(x*.56,y*.56);
      if ((cx-x)**2+(cy-y)**2<radius**2*(1+lip)**2) floor[i]=type;
    }
  }
  // La citadelle et le trône n'imposent pas de climat à leurs cellules.
  for (const p of nodes) if (p.rank!==10) cut(p.u,p.v,.6,ground);
  for (const p of craters) {
    cut(p.u,p.v,p.r*.91+.09,ground);
    cut(p.u,p.v,p.r*.91,p.wet ? lake:crater);
  }
  for (const {path,arms,fire} of rifts) {
    for (const line of [path,...arms]) {
      for (let j=1;j<line.length;j++) {
        const a=line[j-1],b=line[j],steps=Math.ceil(Math.hypot(b.u-a.u,b.v-a.v)*res);
        for (let k=0;k<=steps;k++) {
          const t=k/steps,f=(j-1+t)/(line.length-1);
          const x=a.u+(b.u-a.u)*t,y=a.v+(b.v-a.v)*t;
          const radius=line===path ? Math.min(.236,a.gap*.55)*Math.sin(f*Math.PI)**.62:.088*(1-f);
          const bend=radius*grain(x*7,y*7)*1.3;
          // Une mince crête sépare l'abîme des bassins de lave voisins.
          if (!fire) cut(x+bend,y-bend,radius+.09,ground);
          cut(x+bend,y-bend,radius,fire ? lava:chasm);
        }
      }
    }
  }
  // Les lieux du magma reposent sur des îlots de roche.
  for (const p of nodes) if (p.rank===10) cut(p.u,p.v,.48,rock);
  for (const p of scenes) {
    if (p.rank===10 && (p.id===58 || grain(p.u*4,p.v*4)>.15)) cut(p.u,p.v,p.width*.62,rock);
  }
  return floor;
}

function terrainGrain(random) {
  const noise=Float32Array.from({length:65536},()=>random()-.5);
  return (x,y)=>{
    const i=Math.floor(x), j=Math.floor(y), a=x-i,b=y-j;
    const k=(i+j*193)&65535;
    return (1-b)*((1-a)*noise[k]+a*noise[(k+1)&65535])
      +b*((1-a)*noise[(k+193)&65535]+a*noise[(k+194)&65535]);
  };
}

// Terrains intermédiaires, sans niveau. Leur fond de terre ouverte reçoit
// ensuite sa propre végétation, son type de sentier et son profil de côte.
const belt={steppe:1,tundra:2,scree:3,fen:4,basalt:5};
const beltInks=[null,[58,87,136],[119,116,132],[124,130,135],[130,123,155],[168,176,179]];

function climateBelts(world,nodes,biome,influence,grain) {
  const {h,cols,links,x,y,ox,oy,scale,temp,prec,flow}=world;
  const rule=settings.climat;
  const belts=new Uint8Array(h.length),core=new Uint8Array(h.length);
  const reach=new Float32Array(h.length),opposite=new Uint8Array(h.length),queue=[];
  // Le centre d'un lieu, y compris le terrain hôte d'un solitaire, reste
  // intact. Sa couronne peut se resserrer dans un col entre deux extrêmes.
  const radius=rule.noyau*scale,r=Math.min(Math.ceil(radius),Math.max(cols,world.rows));
  for (const n of nodes) {
    const u=ox+n.u*scale,v=oy+n.v*scale,cx=Math.round(u),cy=Math.round(v);
    for (let dy=-r;dy<=r;dy++) for (let dx=-r;dx<=r;dx++) {
      if (cx+dx<0 || cx+dx>=cols || cy+dy<0 || cy+dy>=world.rows) continue;
      const i=cx+dx+(cy+dy)*cols;
      if (!core[i] && Math.hypot(cx+dx-u,cy+dy-v)<radius) core[i]=1;
    }
    core[cx+cy*cols]=2;
  }
  const wet=r=>r===6 || r===7;
  function width(a,b) {
    if (a>b) [a,b]=[b,a];
    if (b===9 && (a===8 || wet(a))) return rule.extremes;
    if (b===8 && (a===5 || wet(a))) return rule.sec;
    if (b===10 && (a===5 || wet(a) || a===9)) return rule.altitude*1.35;
    if (b===9 && (a===1 || a===5)) return rule.altitude;
    return 0;
  }
  // Mesurer tous les contacts avant de remplacer la moindre cellule.
  // Les deux diagonales comptent pour la texture, sauf à travers un détroit.
  function offer(i,other,budget) {
    if (core[i]===2 || biome[i]===10 || budget<=reach[i]+.001) return;
    reach[i]=budget;opposite[i]=other;queue.push(i);
  }
  for (let i=0;i<biome.length;i++) {
    const a=biome[i];
    if (!a) continue;
    for (const offset of [1,cols-1,cols,cols+1]) {
      const j=i+offset,b=biome[j];
      if (!b || a===b || Math.abs(i%cols-j%cols)>1) continue;
      if (offset>1 && offset!==cols && !biome[i+cols] && !biome[j-cols]) continue;
      const span=width(a,b);
      if (!span) continue;
      const breadth=span*scale*(1+grain(x[i]*.32,y[i]*.32)*.65);
      if (!core[i] || core[j] || b===10) offer(i,b,breadth);
      if (!core[j] || core[i] || a===10) offer(j,a,breadth);
    }
  }
  // Propagation terrestre dans chaque versant. Une rupture de pente freine
  // la progression. Les vallées donnent des bandes plus amples et sinueuses.
  for (let k=0;k<queue.length;k++) {
    const i=queue[k];
    for (const j of links[i]) {
      if (core[j] || biome[i]!==biome[j] || influence[j]>.95) continue;
      const cost=Math.hypot(x[i]-x[j],y[i]-y[j])+.074*Math.abs(h[i]-h[j]);
      offer(j,opposite[i],reach[i]-cost);
    }
  }
  for (let i=0;i<belts.length;i++) {
    if (!opposite[i]) continue;
    const a=biome[i],b=opposite[i];
    const rocky=h[i]>=settings.terrain.hauteur && (h[i]>71 || links[i].some(j=>h[j]>=20 && Math.abs(h[j]-h[i])>8));
    const damp=flow[i]>=settings.terrain.debit || prec[i]>=rule.humidite;
    const cold=temp[i]<=rule.gel;
    if (b===10) belts[i]=belt.basalt;
    else if (a===9) belts[i]=rocky && !cold ? belt.scree:belt.tundra;
    else if (a===8) belts[i]=belt.steppe;
    else if (rocky && (b===9 || (!wet(a) && !damp))) belts[i]=belt.scree;
    else if (cold && b===9) belts[i]=belt.tundra;
    else if (wet(a) || damp) belts[i]=belt.fen;
    else belts[i]=belt.steppe;
    // Retirer la cellule aux deux climats avant les plantations, la lave
    // et les quartiers. Le monde de référence garde sa météo et son relief.
    biome[i]=1;influence[i]=0;
  }
  return belts;
}

// Grille physique commune au relief, aux rivières, aux ponts et aux décors.
// La côte est affinée à dix échantillons par cellule, indépendamment des cases.
function makeTerrain(nodes,world,seed) {
  const {cols:w,rows:h,x,y,ox,oy,scale,shore,flow,down}=world;
  const random=inkRandom(seed^0xb47c);
  const trails=makeTrails(nodes,random,world);
  const factor=10,cols=w*factor,rows=h*factor,res=scale*factor,size=cols*rows;
  const u0=-ox/scale,v0=-oy/scale;
  const land=new Uint8Array(size);
  const grain=terrainGrain(random);
  for (let row=0;row<rows-factor;row++) {
    const y=row/factor,b=y-Math.floor(y);
    for (let col=0;col<cols-factor;col++) {
      const x=col/factor,a=x-Math.floor(x),i=Math.floor(x)+w*Math.floor(y);
      const depth=(shore[i]*(1-a)+shore[i+1]*a)*(1-b)+(shore[i+w]*(1-a)+shore[i+w+1]*a)*b;
      if (depth<-.75) continue;
      const rough=depth>.75 ? 0 : .69*grain(x*.7,y*.7)+.42*grain(x*2,y*2)+.18*grain(col,row);
      if (depth>rough) land[col+cols*row]=1;
    }
  }
  const islands=makeArchipelagos(world,land,factor,grain,trails,seed);
  const distance=coastDistances(land,cols);
  const at=(u,v)=>Math.round((u-u0)*res)+cols*Math.round((v-v0)*res);
  const riverPoint=i=>({u:(x[i]-ox)/scale,v:(y[i]-oy)/scale,flow:flow[i],outlet:world.h[i]<20});
  const rivers=[],joins=new Uint8Array(flow.length);
  for (let i=0;i<flow.length;i++) if (world.h[i]>=20 && flow[i]>=14) joins[down[i]]=1;
  for (let i=0;i<flow.length;i++) {
    if (world.h[i]<20 || flow[i]<14 || joins[i]) continue;
    const line=[riverPoint(i)];
    for (let j=i;world.h[j]>=20;j=down[j]) {
      line.push(riverPoint(down[j]));
      if (joins[down[j]]===2) break;
      joins[down[j]]=2;
    }
    rivers.push({line});
  }
  const corridor=[];
  for (const trail of trails) for (let k=0;k<=20;k++) corridor.push(pointOnTrail(trail,k/20));
  function trailGap(u,v) {
    let gap=Infinity;
    for (const p of corridor) gap=Math.min(gap,(p.u-u)**2+(p.v-v)**2);
    return gap;
  }
  // Les lieux du jeu imposent une végétation locale. En dehors de leur
  // voisinage, le climat reste seul maître du paysage. Un bras de mer
  // interrompt la propagation et les crêtes freinent la forêt et les marais.
  const biome=world.biome.slice(),influence=new Float32Array(biome.length);
  const wild=[1,5,7,9,10];
  const enclaves=new Map();
  for (const n of nodes) if (n.extent==='enclave') enclaves.set(n.rank,(enclaves.get(n.rank) ?? 0)+1);
  // Une zone d'une case doit laisser une couronne de sol visible autour du bouton.
  function spread(n,power,rank=n.rank,rate=n.extent==='enclave' ? settings.zone.diffusion*(enclaves.get(rank)===1 ? .79:1):1) {
    const protectVillage=wild.includes(rank);
    const start=Math.round(ox+n.u*scale)+Math.round(oy+n.v*scale)*w;
    const queue=[start],strength=[power];
    for (let k=0;k<queue.length;k++) {
      const i=queue[k],power=strength[k];
      if (protectVillage && biome[i]===2 && influence[i]>.73 && k>0) continue;
      if (!biome[i] || power<=influence[i]+.01) continue;
      influence[i]=power;biome[i]=rank;
      for (const j of world.links[i]) {
        const step=Math.hypot(x[i]-x[j],y[i]-y[j])/(1.13*scale);
        const next=power-step*rate-Math.abs(world.h[j]-world.h[i])*.01;
        if (next>influence[j]) { queue.push(j);strength.push(next); }
      }
    }
  }
  // Le terrain d'accueil continue sous les lieux solitaires et ceinture
  // les enclaves. Seul leur noyau reçoit les décors du biome invité.
  for (const n of nodes) if (n.extent==='enclave') spread(n,.72,n.host,.46);
  for (const n of nodes) if (n.rank===1 || (n.rank>=4 && n.rank<=11)) spread(n,n.extent==='solo' ? 1.27:1);
  const marks=[];
  // Délimiter les quartiers bâtis avant de prolonger les forêts et les
  // reliefs le long des pistes. Un nouveau versant ne déplace pas les maisons.
  for (const group of [[2,3,4,6,8],wild]) {
    for (const n of nodes) if (districts[n.rank] && group.includes(n.rank)) spread(n,1.27);
    for (const trail of trails) {
      const rank=trail.a.rank;
      if (rank!==trail.b.rank || !group.includes(rank)) continue;
      for (let k=1;k<10;k++) spread({...pointOnTrail(trail,k/10),rank,extent:trail.a.extent},1.04);
    }
  }
  const grid={distance,cols,rows,res,u0,v0};
  const whirlpool=makeWhirlpool(grid,trailGap,seed);
  const belts=climateBelts(world,nodes,biome,influence,grain);
  const habitat={biome,influence,grain,trailGap,enclaves,belts,coast:(u,v)=>distance[at(u,v)]/res};
  const {ranges,craters,rifts,forest,scenes,occupied}=makeWilderness(world,grid,nodes,corridor,rivers,marks,seed,habitat);
  for (const group of islands) {
    const motif=[15,14,13,9,7][Math.floor(random()*5)];
    for (const {u,v,r} of group) {
      const width=r/scale*(.81+random()*.45);
      if (width<.14) continue;
      const id=width>.47 ? motif:random()<.6 ? 22:16;
      marks.push({u,v,id,width,alpha:.9,flip:random()<.5});
      for (let k=0;k<8 && width>.52;k++) {
        const a=random()*Math.PI*2,d=width*(.32+random()*.41);
        const x=u+Math.cos(a)*d,y=v+Math.sin(a)*d,size=.14+random()*width*.24;
        if (distance[at(x,y)]<.49*size*res) continue;
        marks.push({u:x,v:y,id:motif===15 ? 16:22,width:size,alpha:.77,flip:k%2});
      }
    }
  }
  // Réserver le paysage aux plantes et roches (48 à 58). Les vestiges
  // isolés de l'ancienne planche ressemblaient à des étapes jouables.
  const decor={1:[13,48,48,49,49,54],4:[14,14,54,54],5:[5,15,50,51,48,54],
    6:[6,52,52,53],7:[7,48,49,50,51],8:[8,8,25,56,57],9:[9,14,17,55,55],10:[14,58,58]};
  const sizes=[.25,.18,.23,.32,.22,.52,.41,.58,.57,.44,.47];
  const sites=[];
  for (let i=0;i<world.h.length;i++) {
    if (shore[i]<1 || flow[i]>14 || random()<.32) continue;
    const rank=biome[i],u=(x[i]-ox)/scale,v=(y[i]-oy)/scale;
    if (districts[rank] && influence[i]) continue;
    // Quelques blocs erratiques subsistent dans la toundra. Le reste
    // du couvert des écotones est posé avec ses textures spécifiques.
    if (belts[i] && belts[i]!==belt.tundra) continue;
    const patch=grain(x[i]*.32,y[i]*.32);
    if (patch<(rank===5 || rank===4 ? -.26:.035)) continue;
    const list=flow[i]>=5 && [1,5,7].includes(rank) ? decor[6]:decor[rank];
    if (!list) continue; // Sol de la Citadelle, sans motif sauvage.
    const id=belts[i]===belt.tundra ? 55:
      world.h[i]>56 && (rank===4 || rank===10) ? 14:list[Math.floor(random()*list.length)];
    const peak=id===14 || id===9;
    if (peak && random()<.47) continue;
    const width=id>=48 ? sizes[id-48]*(.72+random()*.58)
      : peak ? .46+world.h[i]*.0065+random()*.29 : id<16 ? .34+random()*.45:.13+random()*.18;
    if (distance[at(u,v)]<width*res*.4 || occupied(u,v) ||
        craters.some(p=>(p.u-u)**2+(p.v-v)**2<(p.r*1.05+width*.39)**2)) continue;
    sites.push({u,v,id,width,rank,priority:world.h[i]+random()*15});
  }
  // Quelques souches et fleurs aux bords des prés. Le cœur reste dégagé.
  for (const g of forest.glades) {
    const brush=inkRandom(g.seed);
    for (let k=0;k<8;k++) {
      const a=brush()*Math.PI*2,d=g.r*(.68+brush()*.17);
      const u=g.u+Math.cos(a)*d,v=g.v+Math.sin(a)*d*.84;
      const width=(.12+brush()*.17)*Math.min(1,g.r*1.6);
      if (trailGap(u,v)<(.08+.52*width)**2 || habitat.coast(u,v)<width*.52) continue;
      if (rivers.some(r=>r.line.some(p=>(p.u-u)**2+(p.v-v)**2<.24**2))) continue;
      if (marks.some(m=>(u-m.u)**2+(v-m.v)**2<((m.width+width)*.52)**2)) continue;
      marks.push({u,v,id:k%4+48,width,alpha:.83,flip:brush()<.5});
    }
  }
  for (const p of sites.sort((a,b)=>b.priority-a.priority)) {
    const {u,v,id,width}=p;
    // Espacer les silhouettes reconnaissables comme les orgues de basalte.
    // Les petits sommets s'effacent à la lisière des grandes forêts.
    if (marks.some(m=>{
      const gap=(u-m.u)**2+(v-m.v)**2;
      if (id===m.id && (id>=53 || id<16) && gap<1.38**2) return true;
      return gap<((width+m.width)*.33)**2;
    })) continue;
    if ((id===9 || id===14) && forest.trees.some(m=>(u-m.u)**2+(v-m.v)**2<((width+m.width)*.36)**2)) continue;
    if (trailGap(u,v)<(.075+.39*width)**2) continue;
    const count=id===17 ? 2+Math.floor(random()*3):[48,49,52].includes(id) && random()<.56 ? 2:1;
    for (let j=0;j<count;j++) {
      const du=j ? (random()-.5)*.43:0,dv=j ? (random()-.5)*.3:0;
      if (distance[at(u+du,v+dv)]<width*res*.5 || occupied(u+du,v+dv)) continue;
      if (j && trailGap(u+du,v+dv)<(.075+.39*width)**2) continue;
      marks.push({u:u+du,v:v+dv,id,width:j ? width*.73:width,alpha:.64+random()*.3,flip:random()<.5});
    }
  }
  for (let k=0;k<200;k++) {
    const i=Math.floor(random()*size);
    if (distance[i]<-24) marks.push({id:30,u:u0+i%cols/res,v:v0+Math.floor(i/cols)/res,
      width:.32+random()*.66,alpha:.45,flip:false});
  }
  // Les mêmes pigments sont appliqués à toute la zone d'influence. Hors
  // des étapes, les climats gardent un lavis moins chargé.
  const inks={1:[8,7,23],4:[19,19,10],5:[53,26,43],6:[46,28,22],
    7:[35,17,51],8:[0,28,57],9:[41,15,0],10:[22,53,56]};
  const inkAt=i=>beltInks[belts[i]] ?? (influence[i] ? regionalInks[biome[i]]:inks[biome[i]]);
  const tint=new Uint8ClampedArray(w*h*3);
  for (let i=0;i<biome.length;i++) if (biome[i]) {
    const shadow=clamp((world.h[i-1]-world.h[i+1]+world.h[i-w]-world.h[i+w])*.85,-12,32);
    for (let k=0;k<3;k++) {
      let total=inkAt(i)[k]*2,count=2;
      for (const j of world.links[i]) if (biome[j]) {
        total+=inkAt(j)[k];count++;
      }
      tint[i*3+k]=total/count+shadow;
    }
  }
  // Le camp, la citadelle et le trône n'ont pas de climat à eux. Conserver
  // la matière visible à part du biome logique (0 = camp, 255 = mer).
  const surface=biome.map(rank=>rank || 255);
  for (const n of nodes) if (n.rank===0 || n.rank>=11) {
    const radius=scale*(n.extent==='enclave' ? .86:n.rank===0 ? 1:1.35);
    const cx=ox+n.u*scale,cy=oy+n.v*scale;
    const ink=regionalInks[n.rank];
    for (let j=Math.max(0,Math.floor(cy-radius));j<=Math.min(h-1,cy+radius);j++) {
      for (let k=Math.max(0,Math.floor(cx-radius));k<=Math.min(w-1,cx+radius);k++) {
        const i=j*w+k;
        if (!biome[i]) continue;
        const t=clamp(2-2*Math.hypot(x[i]-cx,y[i]-cy)/radius,0,1);
        const strength=t*t*(3-2*t)*(n.extent==='enclave' ? 1:1-clamp(influence[i],0,.9));
        if (strength>.32) { surface[i]=n.rank;belts[i]=0; }
        for (let c=0;c<3;c++) tint[3*i+c]+=(ink[c]-tint[3*i+c])*strength;
      }
    }
  }
  // Le masque terre / mer n'est plus nécessaire. Réutiliser son octet
  // par point pour un lavis continu qui reste ancré au sol en portrait.
  const soil=new Int8Array(land.buffer);
  for (let i=0;i<size;i++) {
    if (distance[i]<=0) { soil[i]=0;continue; }
    const u=i%cols/res,v=Math.floor(i/cols)/res;
    const folds=grain(u*1.45,v*1.45);
    const patches=grain(u*4.7+folds,v*6.2+folds);
    const flecks=grain(u*13+patches,v*21+folds);
    soil[i]=Math.round(26*folds+28*patches+26*flecks+15*grain(u*32,v*32));
  }
  const floor=carveRelief(grid,habitat,factor,nodes,scenes,craters,rifts);
  // Accessoires autour du camp et des cours royales. Le relief et les
  // chemins sont définitifs à ce stade. Ne déplacer ni lieu ni arbre.
  const abords=[],yards=nodes.filter(n=>regions[n.rank].abords?.count && n.extent!=='solo');
  // Ne pas faire traverser la cour du palais par une dune ou un roseau
  // du climat voisin. Garder les chaînes montagneuses et le relief naturel.
  const scenery=marks.filter(m=>![6,8,25,52,53,56,57].includes(m.id) ||
    !yards.some(n=>(n.u-m.u)**2+(n.v-m.v)**2<1.04**2));
  for (const n of yards) {
    const config=regions[n.rank].abords;
    const rng=inkRandom(seed^Math.imul(n.id+1,0x5721));
    const {size,ids,count}=config;
    let placed=0;
    const offset=Math.floor(rng()*ids.length);
    for (let k=0;k<48 && placed<count;k++) {
      const angle=Math.PI*2*rng(),width=size*(.81+.34*rng());
      const radius=.37+rng()*(n.extent==='enclave' || !n.rank ? .28:.65);
      const u=n.u+Math.cos(angle)*radius,v=n.v+Math.sin(angle)*radius;
      const i=at(u,v);
      if (!(distance[i]>width*.75*res) || floor[i]!==floorType.ground ||
          trailGap(u,v)<(.075+width*.5)**2) continue;
      const close=p=>(p.u-u)**2+(p.v-v)**2<((width+p.width)*.46)**2;
      // Garder de la place pour la largeur du lit et les courbes entre
      // deux points du cours d'eau avant de compter un objet posé.
      if (rivers.some(r=>r.line.some(p=>(p.u-u)**2+(p.v-v)**2<(width*.6+.15)**2))) continue;
      // Le bois coupé et les tonneaux bas peuvent tenir sous la ramure.
      const clearance=n.rank===0 ? .26:.46;
      if (nodes.some(p=>(p.u-u)**2+(p.v-v)**2<(.29+.45*width)**2) ||
          abords.some(close) || scenery.some(close) || scenes.some(close) ||
          forest.trees.some(p=>(p.u-u)**2+(p.v-v)**2<((width+p.width)*clearance)**2)) continue;
      abords.push({u,v,width,id:ids[(offset+placed)%ids.length],rank:n.rank,flip:rng()<.5});
      placed++;
    }
  }
  // Ce masque sert aussi aux décors riverains à chaque projection.
  const bank=riverBanks({...grid,rivers});
  const bridges=bridgeSpans(trails,grid,bank,floor);
  return {...grid,elevation:world.h,marks:scenery,trails,bank,bridges,rivers,tint,factor,islands,ranges,rifts,craters,whirlpool,forest,floor,abords,
    soil,biome,surface,belts,influence,seed,scenes,enclosures:makeEnclosures(world,habitat,seed,marks,craters,scenes,trails,nodes)};
}

// Même grille que le rivage, conservée avec la carte courante.
// Une distance négative indique de l'eau. L'union des lits évite qu'un
// trait de rive traverse le confluent ou qu'un affluent reste détaché.
function riverBanks({rivers,cols,rows,res,u0,v0,distance}) {
  const bank=new Float32Array(cols*rows).fill(6);
  for (const {line} of rivers) {
    const points=line.map(({u,v,flow,outlet},i)=>{
      let x=(u-u0)*res,y=(v-v0)*res;
      let r=i ? Math.min(3.6,.94+Math.sqrt(flow)*.19):.21;
      // L'affinage du rivage peut décaler la mer ou refermer un petit
      // lac de cuvette. Rejoindre l'eau proche ou préserver la cuvette.
      if (outlet && distance[Math.round(x)+Math.round(y)*cols]>0) {
        let best=64,px=x,py=y;
        for (let b=Math.max(0,Math.ceil(y-8));b<=Math.min(y+8,rows-1);b++) {
          for (let a=Math.max(0,Math.ceil(x-8));a<=Math.min(x+8,cols-1);a++) {
            const d=(a-x)**2+(b-y)**2;
            if (d<best && distance[a+b*cols]<0) { best=d;px=a;py=b; }
          }
        }
        x=px;y=py;
        if (best===64) r=4.2;
      }
      return {x,y,r};
    });
    // Interpoler en passant par les points communs du réseau. La source
    // s'effile, le lit s'élargit avec le débit cumulé en aval.
    for (let j=1;j<points.length;j++) {
      const b=points[j-1],c=points[j],a=points[j-2]||b,d=points[j+1]||c;
      const steps=Math.max(1,Math.ceil(Math.hypot(c.x-b.x,c.y-b.y)*2.5));
      for (let k=0;k<=steps;k++) {
        const t=k/steps,s=1-t,w=t*t*(3-2*t);
        const x=b.x+(c.x-b.x)*w+.5*s*t*(s*(c.x-a.x)-t*(d.x-b.x));
        const y=b.y+(c.y-b.y)*w+.5*s*t*(s*(c.y-a.y)-t*(d.y-b.y));
        const r=b.r+(c.r-b.r)*(j===1 ? Math.sqrt(t):w);
        const reach=r+4,xEnd=Math.min(cols-1,x+reach),yEnd=Math.min(rows-1,y+reach);
        for (let v=Math.max(0,Math.ceil(y-reach));v<=yEnd;v++) {
          for (let u=Math.max(0,Math.ceil(x-reach));u<=xEnd;u++) {
            const i=u+v*cols;
            bank[i]=Math.min(bank[i],Math.sqrt((u-x)**2+(v-y)**2)-r);
          }
        }
      }
    }
  }
  return bank;
}

// Interroger le lit et la côte dans le même repère que le fond. Garder
// les paramètres de la courbe (et non des pixels) pour la rotation mobile.
function bridgeSpans(trails,{cols,res,u0,v0,distance},bank,floor) {
  const bridges=[];
  for (const trail of trails) {
    const length=Math.hypot(trail.b.u-trail.a.u,trail.b.v-trail.a.v);
    // Inclure les jalons du couloir et échantillonner même les petits affluents.
    const steps=40*Math.max(1,Math.ceil(length*res/16));
    const landing=.055/length;
    let span;
    for (let k=0;k<=steps;k++) {
      const t=k/steps,{u,v}=pointOnTrail(trail,t);
      const x=(u-u0)*res,y=(v-v0)*res;
      const i=Math.floor(x)+Math.floor(y)*cols,s=x%1,q=y%1;
      const bed=(1-q)*((1-s)*bank[i]+s*bank[i+1])+q*((1-s)*bank[i+cols]+s*bank[i+cols+1]);
      const cell=Math.round(x)+Math.round(y)*cols;
      const kind=floor[cell]===floorType.lava ? 'basalt':distance[cell]<=0 ? 'coast':
        floor[cell]===floorType.lake ? 'lake':bed<=.08 ? 'river':null;
      if (!kind) continue;
      // Réunir deux bras dont les culées se toucheraient sur un îlot.
      if (!span || span.to<t-landing) {
        span={trail,from:Math.max(0,t-landing),kind};
        bridges.push(span);
      } else if (kind==='basalt') span.kind=kind;
      span.to=Math.min(1,t+landing);
    }
  }
  return bridges;
}

validateLocations();
return { clamp, settings, regions, extensionSheets, validateLocations, landscapes, landscapeNames, expedition, permission, inkRandom, pointOnTrail, coastDistances, motifVariant, floorType, terrainGrain, belt, climateBelts, makeTerrain, terrainCuts, riverBanks };
};
