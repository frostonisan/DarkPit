// Mannequin de frappe. Coordonnées du sprite d'origine (594 × 947).
// Les pièces sont préparées une fois à l'ouverture et libérées avec la fiche.
const rad = Math.PI / 180;
const { sin, cos } = Math;

function cut(image, x, y, w, h, path) {
  const tile = document.createElement('canvas');
  tile.width = w;
  tile.height = h;
  const g = tile.getContext('2d');
  g.translate(-x, -y);
  g.save();
  g.clip(new Path2D(path));
  g.drawImage(image, x, y, w, h, x, y, w, h);
  g.restore();
  return { tile, x, y };
}

function rotate(g, x, y, angle) {
  g.translate(x, y);
  g.rotate(angle * rad);
  g.translate(-x, -y);
}

function swing(g, piece, x, y, angle, lift = 0) {
  g.save();
  if (lift) g.translate(0, -lift);
  rotate(g, x, y, angle);
  g.drawImage(piece.tile, piece.x, piece.y);
  g.restore();
}

// Flexion courte puis retour amorti. Chaque pose est indépendante de la précédente.
function curve(t, keys) {
  for (let i = 2; i < keys.length; i += 2) {
    if (t > keys[i]) continue;
    const k = (t - keys[i - 2]) / (keys[i] - keys[i - 2]);
    return keys[i - 1] + (keys[i + 1] - keys[i - 1]) * k * k * (3 - 2 * k);
  }
  return keys.at(-1);
}

const tilt = [0,0, 7,5, 14,-9, 18,-5, 23,-10, 27,-6, 32,-8, 39,-4, 45,2, 53,0];
const laugh = [0,0, 8,-1, 13,6.6, 17,.1, 21,6, 25,.3, 29,4.7, 33,0, 37,2, 41,0];
const post = [0,0, 4,.35, 7,-3.6, 13,1.9, 20,-.9, 27,.42, 34,-.14, 41,0];
const recoil = [0,0, 4,1, 8,-14, 14,7, 20,-3.6, 26,1.3, 32,-.6, 40,0];
const chatter = [0,0, 4,0, 7,7.1, 12,-.5, 15,2.9, 19,0, 23,.8, 27,0];
const rattle = [0,0, 5,0, 8,8, 13,-4, 16,3, 20,-1.7, 24,.6, 29,0];

// Quelques brins s'échappent de la couture, uniquement au choc.
function straw(g, age) {
  if (age < 0 || age > 18) return;
  for (let i = 0; i < 6; i++) {
    const t = age - i % 3;
    if (t < 0 || t >= 16) continue;
    const side = i % 2 ? 1 : -1;
    const x = (side < 0 ? 122 : 329) + side * t * (5.5 + i * .79);
    const y = (side < 0 ? 223 : 82) + t * (t * 1.08 - 11 - (i * 3) % 9);
    g.save();
    g.translate(x, y);
    g.rotate(i + side * t * .46);
    g.globalAlpha = Math.min(1, (16 - t) / 5);
    g.fillStyle = '#71380f';
    g.fillRect(-6, -2, 10 + i, 4);
    g.fillStyle = '#ffcb68';
    g.fillRect(-5, -1.5, 9 + i, 1.7);
    g.restore();
  }
}


// Préparation différée. Les dessins sont conservés par la fiche, et ne
// sont pas recalculés pendant le vol. Les deux ailes partagent leurs poses.
function makeRobin() {
  let seed = 93;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const ink = '#100a11';
  function paint(x, y, w, h, render) {
    const tile = document.createElement('canvas');
    tile.width = w; tile.height = h;
    const c = tile.getContext('2d');
    c.translate(-x, -y);
    c.lineJoin = c.lineCap = 'round';
    render(c);
    // Quelques touches de lumière et d'ombre à la résolution de la toile.
    c.globalCompositeOperation = 'source-atop';
    for (let i=0; i<w*h/7; i++) {
      c.fillStyle = i % 3 ? '#13061237' : '#ffe4ad40';
      c.fillRect(x+Math.floor(rand()*w),y+Math.floor(rand()*h),1+rand(),1);
    }
    return {tile,x,y};
  }
  function grad(c, top, bottom, ...stops) {
    const color = c.createLinearGradient(0,top,0,bottom);
    stops.forEach((s,i)=>color.addColorStop(i/(stops.length-1),s));
    return color;
  }
  function path(c, d, fill, width=0, edge=ink) {
    const p = new Path2D(d);
    if (fill) { c.fillStyle=fill; c.fill(p); }
    if (width) { c.strokeStyle=edge; c.lineWidth=width; c.stroke(p); }
  }
  const line = (c,d,color,w=1) => path(c,d,null,w,color);
  function oval(c,x,y,rx,ry,fill) {
    c.fillStyle=fill; c.beginPath(); c.ellipse(x,y,rx,ry,0,0,Math.PI*2); c.fill();
  }
  // Deux plans de brindilles. Le ventre de l'oiseau passe derrière le bord.
  const bowl = paint(-84,-54,168,100,c=>{
    oval(c,0,3,68,24,ink);
    for(let i=0;i<38;i++) {
      const x=rand()*112-56, y=rand()*11-17+13*(x*x/3200);
      c.save(); c.translate(x,y); c.rotate(.8*rand()-.4);
      line(c,'M-23 0 Q-8 4 22 -6',ink,4);
      line(c,'M-23 0 Q-8 4 22 -6',i%3?'#ae6328':'#e9ad53',1.8);
      c.restore();
    }
    oval(c,0,0,56,15,'#35130c');
    for (const [x,y,a] of [[-30,-6,-.41],[25,-9,.28],[-2,-5,.04]]) {
      c.save(); c.translate(x,y); c.rotate(a);
      const shell=c.createRadialGradient(-6,-19,1,1,-11,25);
      for(const [k,col] of [[0,'#fffae2'],[.28,'#d7f0dd'],[.64,'#94c2ba'],[.86,'#527284'],[1,'#2c343c']])shell.addColorStop(k,col);
      const egg='M0 -33 C10 -33 17 -16 16 -5 C15 15 -14 15 -16 -4 C-17 -17 -10 -33 0 -33Z';
      path(c,egg,shell,2.4);
      c.clip(new Path2D(egg));
      for(let j=0;j<20;j++){
        oval(c,rand()*30-15,rand()*39-32,.55+rand()*1.25,1.1*rand()+.48,j%2?'#592f20ab':'#714635ba');
      }
      line(c,'M-8 -19 Q-7 -24 -3 -27','#fffad9',2);
      c.restore();
    }
  });
  const rim = paint(-84,-22,168,66,c=>{
    path(c,'M-66 -3 Q-8 18 67 -6 Q58 30 0 34 Q-54 32 -66 -3Z',grad(c,0,31,'#af6023','#603312','#271117'),4);
    for(let i=0;i<68;i++){
      const left = i%2 ? 1 : -1;
      const x = rand()*47, y = 16+rand()*15-x*.19, w = Math.min(24+rand()*43,74-x);
      c.save();c.scale(left,1);
      const twig='M'+(x-22)+' '+(y+rand()*6-4)+' Q'+(x+10)+' '+(y+rand()*8-5)+' '+(x+w)+' '+(y-rand()*12-10);
      line(c,twig,'#2a1009',4);
      line(c,twig,['#b6621d','#db922c','#8c4622','#b87b47'][i%4],2.3);
      c.translate(0,-1); if(i%3)line(c,twig,'#ffda82',.77);
      c.restore();
    }
    for (const side of [-1,1]){
      c.save();c.scale(side,1);
      line(c,'M5 19 Q40 17 74 -11 M28 8 L51 17 L71 4 M46 10 L62 -13','#291012',4.4);
      line(c,'M5 18 Q40 16 74 -12 M28 7 L51 16 L71 3 M46 9 L62 -14','#e79535',2.2);
      c.restore();
    }
  });
  const tail = paint(-84,-26,85,54,c=>{
    path(c,'M-8 -5 L-77 -19 L-71 -9 L-79 -6 L-72 0 L-16 13Z',grad(c,-16,11,'#92a7a5','#355068','#10101e'),2.7);
    line(c,'M-72 -16 L-23 -2 M-70 -8 L-33 -2 M-65 0 L-28 6','#172131',2.5);
    line(c,'M-76 -16 L-69 -8 M-76 -5 L-70 -1','#f6d69d',2.5);
  });
  const body = paint(-44,-36,93,76,c=>{
    path(c,'M-41 0 Q-26 -34 9 -29 Q33 -32 37 -9 C42 16 18 34 -3 28 Q-22 24 -41 0Z',
      grad(c,-23,29,'#253549','#48657a','#f7dda9','#aa6841'),3);
    path(c,'M-14 -12 Q0 -29 30 -28 Q46 -5 26 11 L24 8 L16 15 L15 12 L7 16 L7 13 L-2 12Z',
      grad(c,-26,15,'#ad3515','#f67717','#ffba43'));
    line(c,'M-14 16 Q-9 24 6 22 M12 21 L19 18 M23 10 L26 6','#ffe9b8',1.8);
    line(c,'M14 5 L20 2 M23 1 L27 -4 M1 5 L5 7','#a13412',1.4);
  });
  const head = paint(-29,-30,73,56,c=>{
    path(c,'M-24 6 Q-25 -5 -18 -14 L-26 -15 L-15 -19 L-23 -24 L-5 -23 Q21 -30 24 -4 L20 4 Q17 17 3 19 L-8 17Z',
      grad(c,-26,9,'#77a4b9','#304e68','#141320'),2.8);
    path(c,'M7 -16 C19 -16 22 -9 23 -4 L20 2 Q18 18 1 21 L-4 18 L-11 20 L-17 11 L-12 13 Q-15 -6 7 -16Z',
      grad(c,-16,19,'#ffb333','#df5611','#fb8a19'));
    line(c,'M-17 4 Q-14 -10 1 -16 L12 -17','#fff1c8',3);
    line(c,'M-11 -20 Q-4 -24 7 -21 M-21 -23 L-14 -22','#b7d8d8',1.4);
    path(c,'M19 -7 L40 -2 L18 4 L15 -1Z','#ec9e29',2.4);
    line(c,'M19 0 L38 -2','#4a180b',1.5);
    line(c,'M20 -6 L30 -4','#fff4ba',1.5);
    oval(c,6,-5,8,8,'#160d12');
    oval(c,6,-5,5.6,5.8,'#02040e');
    oval(c,8,-8,2.3,2.3,'#fffce7');
    oval(c,3,-2,.9,1,'#ce9963');
    line(c,'M-5 -6 Q-4 -15 6 -15','#502011',1.3);
  });
  const fold = paint(-56,-22,75,47,c=>{
    path(c,'M7 6 Q-3 23 -53 3 L-42 -2 L-48 -6 Q-11 -28 6 -13 Q13 -7 7 6Z',
      grad(c,-16,13,'#6f95a0','#32465c','#14172a'),2.6);
    line(c,'M-50 2 L-18 6 M-38 -4 L-17 1 M-42 -8 L-15 -7','#0e101d',2);
    line(c,'M-29 -11 Q-23 3 -18 6 M-36 -6 L-29 1','#f4e4b7',3.3);
    line(c,'M-23 -10 Q-11 -17 -2 -13 M-18 -5 L-11 -7 M-14 -1 L-9 -3','#96c0cb',1.5);
  });
  // Rémiges séparées, repliées au retour de l'aile vers le haut.
  const wings = [0, .48, 1].map(fold => paint(-103,-45,122,89,c=>{
    c.save();
    c.translate(-19,-11);
    c.rotate(.28*fold);
    for(let i=8;i>=0;i--){
      c.save();
      c.rotate((i-3.5)*.11*(1-.42*fold));
      const length=(67-i*i*.56)*(1-.32*fold);
      c.translate(-length,0);
      const n=length;
      const shape='M0 0 Q10 -9 '+n+' -7 L'+n+' 7 Q11 9 0 0Z';
      path(c,shape,grad(c,-7,7,'#102031','#57799a','#172538'),1.8);
      line(c,'M5 0 L'+n+' 0','#111422',1);
      line(c,'M3 -1 L10 -3',i<3?'#fff1c6':'#b0c1c2',2);
      c.restore();
    }
    c.restore();
    path(c,'M8 3 Q7 -27 -22 -23 L-48 -15 Q-41 2 -25 6 Q-2 17 8 3Z',
      grad(c,-23,10,'#97c3c4','#466987','#111829'),2.5);
    line(c,'M-45 -15 Q-34 2 -23 3','#f7deaa',4);
    line(c,'M-35 -19 Q-32 -11 -25 -11 M-20 -17 L-10 -14 M-25 -5 L-18 -5 M-11 0 L-5 -3','#96b5bc',2);
  }));
  return { bowl, rim, body, head, tail, fold, wings };
}

function stamp(g, part) { g.drawImage(part.tile,part.x,part.y); }
function robin(g, p, x, y, facing, pitch, look, flight, f) {
  g.save();
  g.translate(x, y);g.scale(facing, 1);g.rotate(pitch*rad);
  const beat = f * Math.PI / 3.2;
  const stroke = sin(beat);
  const folded = cos(beat) > .3 ? 2 : cos(beat) > -.35 ? 1 : 0;
  function wing(back) {
    g.save();
    g.translate(back ? 8 : -7, -7);
    g.rotate((back ? .46 : -.04) + flight * (stroke * 1.16 + .1));
    if (back) { g.scale(.86,.95); g.globalAlpha=.91; }
    stamp(g,flight>.05 ? p.wings[folded] : p.fold);
    g.restore();
  }
  g.save();
  g.translate(-10,1);g.rotate(.15*sin(.44*f)+.18*flight);
  stamp(g,p.tail);
  g.restore();
  if (flight>.05) wing(true);
  g.lineWidth=2;g.lineCap='round';
  for(let i=0;i<2;i++) {
    g.save();g.translate(-8+i*15,18);g.rotate(.94*flight);
    g.beginPath();g.moveTo(-2,0);g.lineTo(-4,7);g.lineTo(1,15);g.lineTo(9,17);
    g.moveTo(1,15);g.lineTo(-6,18);
    g.strokeStyle='#1f1014';g.lineWidth=4;g.stroke();
    g.strokeStyle='#eea54d';g.lineWidth=1.8;g.stroke();g.restore();
  }
  stamp(g,p.body);
  g.save();g.translate(23,-19);g.rotate(look*rad);stamp(g,p.head);g.restore();
  wing(false);
  g.restore();
}

// Une visite complète. Le bec rejoint le bord du casque à la pose 120,
// puis reste en contact pendant la levée avant que l'oiseau passe dessous.
const cap = [0,0, 7,.075, 11,.015, 17,.24, 21,.15, 32,1, 37,.91, 46,1,
  51,.91, 56,1.08, 64,.94, 78,.91, 88,0, 92,.11, 96,0,
  120,0, 125,.09, 128,.045, 143,1, 147,1.04, 157,.92, 163,.83, 171,.7,
  178,.52, 186,0, 189,.09, 193,0];
const glance = [0,0, 13,1.8, 24,-2.5, 37,2, 45,1.3, 54,-3, 71,-6,
  82,-3, 88,2, 94,-1, 104,.4, 115,-2, 121,.1, 139,2, 145,-1, 158,1.7,
  172,1, 186,2, 192,-.8, 199,0];
const departureX = [0,244, 18,251, 29,271, 37,279, 44,299, 49,305];
const departureY = [0,69, 13,68, 20,62, 33,41, 37,43, 41,24, 46,32, 49,39];
const lookOut = [0,0, 19,5, 29,-9, 36,14, 43,-6, 48,10, 52,-8, 63,0];
const landingX = [143,351, 152,308, 159,281, 167,262, 178,251, 186,245];
const landingY = [143,-19, 147,-21, 156,32, 160,44, 164,40, 170,50, 180,62, 186,67];
const lookIn = [143,0, 150,12, 161,2, 166,22, 169,8, 172,19, 177,-3, 185,1];

function visit(g, f, hat, art) {
  const up = curve(f,cap);
  const a = -26*up, lift=43*up;
  function nest(piece) {
    g.save();g.translate(248,74);g.rotate(-19*rad);stamp(g,piece);g.restore();
  }
  if(up>0) nest(art.bowl);
  if(f>0 && f<=49) {
    robin(g,art,curve(f,departureX),curve(f,departureY),1,0,curve(f,lookOut),0,f);
  } else if (f>49 && f<79) {
    const t=f-49;
    const flap=Math.min(t/4,1);
    const x=305+7*t+.59*t*t, y=39-4.5*t+.126*t*t+6*sin(t*.98)*flap;
    robin(g,art,x,y,1,-14*flap,curve(f,lookOut),flap,t);
  } else if (f>=98 && f<120) {
    const t=120-f;
    robin(g,art,413+t*5+t*t*.77,98-t*5-t*t*.12+5*sin(t*.98),-1,12*Math.min(1,t/7),0,1,f);
  } else if (f>=120 && f<143) {
    // Bord avant (352,78) et pointe du bec (63,-21).
    const x=163+189*cos(a*rad)+90*sin(a*rad);
    const y=168-lift+189*sin(a*rad)-90*cos(a*rad);
    const tip = 5*sin((f-120)*Math.PI/3.2)*sin((f-120)*Math.PI/23);
    const k=tip*rad;
    robin(g,art,x+61*cos(k)+21*sin(k),y+21*cos(k)-61*sin(k),-1,tip,0,1,f);
  } else if(f>=143 && f<186) {
    const flight=Math.max(0,Math.min(1,(157-f)/6));
    robin(g,art,curve(f,landingX),curve(f,landingY),-1,0,curve(f,lookIn),flight,f);
  }
  if(up>0) nest(art.rim);
  swing(g,hat,163,168,a,lift);
}

// L'araignée prend appui sous deux dents et pousse de part et d'autre de la charnière.
const lever = [0,0, 5,0, 10,.115, 13,.04, 19,.27, 21,.21, 30,1.04, 34,.94, 40,1,
  49,.98, 56,1.035, 64,.94, 72,1.025, 84,.975, 91,.94, 96,1.075, 101,.99, 108,.97,
  113,1.02, 117,.87, 122,.54, 125,.52, 130,0, 133,.075, 137,0];
const surprise = [0,0, 10,-.5, 13,.3, 21,1, 31,-2, 39,-.5, 55,-2.3, 65,-1.7, 76,.8, 87,.4,
  98,-2.4, 105,-.7, 116,-1.2, 125,-.7, 130,2.4, 134,-1.1, 140,.2, 144,0];
const stepOut = [0,0, 15,0, 22,.255, 25,.33, 31,.69, 37,1.055, 41,.97, 44,1,
  56,.995, 66,.94, 76,1, 90,.97, 96,1.08, 100,1, 106,1.02, 110,.98, 115,.55, 119,.22, 124,0];
const attention = [0,0, 40,0, 45,-1, 61,-1, 63,-.9, 68,1, 85,1, 89,.92, 92,0];
const peer = [0,0, 41,0, 50,-1.1, 55,-.9, 62,-1, 66,-.8, 74,1.08, 80,.9, 86,1, 90,.97, 96,-.08, 99,0];
const cant = [0,0, 30,0, 37,-6, 43,1, 50,-9, 58,-12, 65,-5, 74,6, 80,13, 88,9, 95,-5, 99,1, 106,-3, 111,0, 116,5, 120,0];

function behindTeeth(g, jawAngle) {
  // Le bord droit suit le menton. Le fond passe derrière les dents et le fil du sourire.
  const a = jawAngle * rad, ca = cos(a), sa = sin(a);
  g.beginPath();
  g.moveTo(202,189); g.lineTo(291,206); g.lineTo(389,229);
  g.quadraticCurveTo(387-61*a,251+70*a,209+175*ca-39*sa,213+175*sa+39*ca);
  g.lineTo(209+128*ca-66*sa,213+128*sa+66*ca);
  g.lineTo(209+59*ca-49*sa,213+59*sa+49*ca);
  g.lineTo(206,231); g.closePath();
  g.fillStyle = '#090607'; g.fill();
}

// Texture duveteuse et reflets, préparés une seule fois à la première visite.
function makeSpider() {
  const tile = document.createElement('canvas');
  tile.width = 98; tile.height = 80;
  const g = tile.getContext('2d');
  g.translate(49, 40);
  let seed = 43;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const fur = new Path2D();
  for (let i = 0; i < 114; i++) {
    const t = Math.PI * 2 * i / 114;
    const r = i % 2 ? .99 : 1 + .11 * rand();
    fur.lineTo(38 * cos(t) * r, 28 * sin(t) * r);
  }
  fur.closePath();
  const velvet = g.createLinearGradient(-5, -30, 7, 26);
  velvet.addColorStop(0, '#9e9bd7'); velvet.addColorStop(.19, '#625a98');
  velvet.addColorStop(.62, '#30204e'); velvet.addColorStop(1, '#160f23');
  g.lineJoin = 'round';
  g.strokeStyle = '#0c0714'; g.lineWidth = 5; g.stroke(fur);
  g.fillStyle = velvet; g.fill(fur);
  for (let i = 0; i < 230; i++) {
    const t = rand() * 6.28, r = .65 + rand() * .42;
    g.strokeStyle = i % 3 ? '#120c2690' : sin(t) < -.2 ? '#f5cbefbd' : '#a9a0ff88';
    g.lineWidth = rand() + .7;
    g.beginPath(); g.moveTo(30 * cos(t) * r, 20 * sin(t) * r);
    g.lineTo(38 * cos(t+.06) * r, 28 * sin(t+.06) * r); g.stroke();
  }
  for (let s = -1; s <= 1; s += 2) {
    const tuft = new Path2D();
    tuft.moveTo(s*5,-24); tuft.quadraticCurveTo(s*7,-31,s*20,-34);
    tuft.lineTo(s*15,-28); tuft.lineTo(s*25,-30); tuft.lineTo(s*20,-22);
    g.lineWidth = 3.5; g.strokeStyle = '#100c19'; g.stroke(tuft);
    g.fillStyle = '#7874b0'; g.fill(tuft);
    g.strokeStyle = '#cfbde4'; g.lineWidth = 2; g.beginPath(); g.moveTo(9*s,-27); g.lineTo(16*s,-31); g.stroke();
  }
  return tile;
}

const blink = [0,1, 39,1, 40,.05, 42,1, 59,1, 61,.04, 63,1, 87,1, 88,.12, 90,1, 111,1, 114,0, 130,0];
const startle = [0,0, 91,0, 96,1, 104,.86, 109,1, 113,0];
const watchY = [0,0, 28,-.45, 37,0, 46,0, 52,-.65, 60,-.65, 66,.08, 75,.02, 79,-.56, 88,-.43, 92,0];

// La première paire de pattes prend appui sur deux dents fixes.
// Les trois autres suivent les points du menton quand la mâchoire pivote.
const leftFeet = [[274, 233], [269, 253], [299, 269], [325, 279]];
const rightFeet = [[369, 239], [388, 247], [382, 261], [365, 272]];
const chin = [[393, 245], [373, 261], [337, 274], [285, 259], [243, 237]];

function peek(g, f, angle, fur) {
  const a = angle * rad, ca = cos(a), sa = sin(a);
  const reach = curve(f, stepOut);
  const run = Math.min(1, reach * 2.4);
  const look = curve(f, attention), lean = curve(f, peer);
  const awake = curve(f, blink), startled = curve(f, startle);
  const x = 314 + lean * 11 + startled * sin(2*f) * 1.15 + 3 * sin(.3*f) * (1-run);
  const y = 279 + sa * 142 - 52 * reach + 9 * Math.max(0, 1 - reach * 3.4) + 1.35 * sin(.46*f) * run - 3 * startled;
  const scale = .82 + .215 * reach + .055*startled;
  const dark = '#0d0716';
  function dot(cx, cy, w, h, color, outline = 0) {
    g.beginPath(); g.ellipse(cx, cy, w, h, 0, 0, Math.PI * 2);
    g.fillStyle = color; g.fill();
    if (outline) {
      g.lineWidth = outline; g.strokeStyle = dark; g.stroke();
    }
  }
  function line(color, width, x0, y0, x1, y1, x2, y2) {
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1);
    if (x2 !== undefined) g.lineTo(x2, y2);
    g.strokeStyle = color; g.lineWidth = width; g.stroke();
  }
  function jawX(u,v) {return 209+(u-209)*ca-(v-213)*sa;}
  function jawY(u,v) {return 213+(u-209)*sa+(v-213)*ca;}
  function leg(s,n) {
    const push = n === 0;
    const [u, v] = (s < 0 ? leftFeet : rightFeet)[n];
    const tipX = push ? u : jawX(u,v);
    const tipY = push ? v : jawY(u,v);
    const plant = push ? Math.min(1, (f-7-(s > 0?4:0))/6, (130-f+(s > 0?-2:0))/5)
      : Math.min(1, Math.max(0, (reach-.21-.105*n+.04*s) * 3.8));
    if (plant <= 0) return;
    const rootX = x+s*(n === 3?14:20)*scale;
    const rootY = y+(push?-4:14)*scale;
    const endX = push ? tipX-5*s*(1-plant) : rootX+(tipX-rootX)*plant;
    const endY = push ? tipY+20*(1-plant) : rootY+(tipY-rootY)*plant;
    const flex = 2*sin(f*.51+n+s);
    const elbowX = endX + s * (push ? 16 : (n === 3 ? 6 : n === 2 ? 13 : 5)) * (push ? 1 : plant) + flex * reach;
    const elbowY = push ? tipY + 11 + 7*reach + flex*reach :
      endY - ((s > 0 ? 6 : 1) + (n === 3 ? 19 : n === 1 ? 8 : 27) + flex)*plant;
    // Le fémur courbé est plus épais que la pointe. Les pattes arrière restent à l'ombre.
    const z = (n === 1 ? 4.4 : 6.8) * (push ? .42+.58*plant : scale);
    const midX = (rootX+elbowX)*.5 + (push ? s*6 : s*4)*plant;
    const midY = (rootY+elbowY)*.5 - (push ? -5 : 6)*plant;
    const color = n === 1 ? '#362442' : '#655082';
    for (let k = 0; k<2; k++) {
      g.lineWidth = k ? z : z+3.6;
      g.strokeStyle = k ? color : dark;
      g.beginPath(); g.moveTo(rootX,rootY);
      g.quadraticCurveTo(midX,midY,elbowX,elbowY);
      g.lineTo(endX,endY); g.stroke();
    }
    const bx = midX*.5+(rootX+elbowX)*.25,by = midY*.5+(rootY+elbowY)*.25;
    line('#ae91be',1.45,bx,by-z*.25,elbowX,elbowY-z*.32,endX,endY-z*.28);
    if (push || n === 2) {
      line('#180d22',1.65,bx,by,bx+4*s,by+5, bx+5*s,by-1);
      dot(bx,by,z*.56,z*.58,'#b56332',.9);
      dot(bx-.7,by-1,z*.38,z*.29,'#ffc678');
      line(dark,1.25,elbowX,elbowY,elbowX+6*s,elbowY-4);
    }
    dot(elbowX,elbowY,z*.61,z*.57,'#453156',1.5);
    dot(elbowX-1,elbowY-1,z*.39,z*.29,'#b297bb');
    const toeX = .4*elbowX+.6*endX, toeY = .4*elbowY+.6*endY;
    line('#28132c',z*.86,toeX,toeY,endX,endY);
    dot(toeX,toeY,z*.5,z*.48,'#d39054');
    dot(endX,endY,z*.85,z*.76,'#42283f',1.95);
    dot(endX-.5,endY-1.1,z*.56,z*.43,'#e69b45');
    dot(endX-1.3,endY-1.8,z*.35,z*.18,'#fff2a1');
  }
  g.save();
  g.lineCap = 'round'; g.lineJoin = 'round';
  // Le bord de la mâchoire masque d'abord le corps. Les pattes passent par-dessus.
  const extra = Math.max(0, reach-.35)*93;
  if (reach < .87) {
    g.beginPath(); g.moveTo(238,212); g.lineTo(397,211);
    for (const [u, v] of chin) {
      g.lineTo(jawX(u,v),jawY(u,v)+extra);
    }
    g.closePath(); g.clip();
  }
  for (let s = -1; s <= 1; s += 2) {
    leg(s,0); leg(s,1); leg(s,2); leg(s,3);
  }
  if (reach > 0) {
    g.save();
    g.globalAlpha = Math.min(1, reach * 6.5);
    g.translate(x,y);
    g.rotate((curve(f,cant)+angle*.47)*rad);
    g.scale(scale,scale);
    g.drawImage(fur,-49,-40);
    g.translate(lean*3,0);
    // Deux grands yeux et deux petits ocelles de chaque côté.
    for (let s = -1; s <= 1; s += 2) {
      for (let j = 0; j<2; j++) {
        const px = s*(32-j*2), py = -1+j*9;
        dot(px,py,4.7-j,5.1-j,'#eca951',1.9);
        dot(px+.65*look,py,2.9-j,3.8-j,dark);
        dot(px-.5,py-2,1.35,1.35,'#fffbea');
      }
    }
    const gazeY = curve(f, watchY) * 6;
    for (let s = -1; s <= 1; s += 2) {
      const cx = 14.75*s, cy=(s < 0?-5:-7)-2*startled;
      const h=(16+(s < 0?1:0)+startled*2.7)*awake;
      dot(cx,cy,14.4,h+1.6,'#4c2940',3);
      if (awake > .15) {
        g.save();
        dot(cx,cy,13.3,h,'#ffecaf');
        g.clip();
        dot(cx-.6,cy-2,12.7,h-1,'#fffbea');
        const px = cx + 6.7*look - s * (2.1 + startled * 1.3);
        const py = cy + gazeY + .9;
        const iris = 8.6 - 3.2*startled;
        dot(px,py,iris,iris*1.17,'#245260',1.5);
        dot(px,py-.8,iris*.83,iris*1.02,'#100d17');
        dot(px-2.6,py-4.1,2.8,2.8,'#fff');
        dot(px+3,py+1.8,1.2,1.2,'#b3edff');
        g.restore();
      } else {
        line('#f5a651',1.6,cx-10,cy+1,cx+3,cy-1,cx+10,cy+1);
      }
    }
    dot(0,16,9,4+startled*3,'#0c0811');
    dot(0,18,4,1.8+startled*2,'#f7715e');
    for (let s = -1; s <= 1; s += 2) {
      const dy = 1.4*sin(f*.87+s);
      dot(s*11,16+dy,5.7,7.3,'#574265',1.8);
      dot(s*11-1,14+dy,3,2,'#ab8fb4');
      line('#ffdd9e',2.5,s*6,13+dy,s*5,16+dy);
    }
    g.restore();
  }
  g.restore();
}

export function createRenderer([image]) {
  let art, spiderFur;
  const body = cut(image, 0, 292, 594, 387,
    'M0 297 H223 L243 310 L246 295 H319 L331 319 L365 321 V325 H594 V465 H510 L499 393 H400 L394 417 L407 516 L396 679 H320 V600 H258 V679 H147 V413 L169 393 H80 L72 465 H0 Z');
  const red = cut(image, 69, 378, 109, 154,
    'M80 380 H169 L176 394 L169 420 L176 460 L164 529 H69 L72 422 Z');
  const green = cut(image, 393, 380, 118, 154,
    'M401 383 L499 381 L510 488 V533 H422 L398 442 Z');
  const head = cut(image, 94, 45, 354, 228,
    'M94 176 L160 176 L177 164 Q189 138 226 131 Q265 98 303 86 L320 80 L346 82 L354 74 L363 75 L369 55 H447 V249 L397 245 L389 243 L369 249 L361 246 L362 262 L338 269 L323 268 L319 250 L307 258 L287 258 L280 251 L259 243 L235 228 L224 215 L180 234 L181 262 H94 Z');
  const jaw = cut(image, 177, 210, 221, 110,
    'M181 232 L211 216 L225 214 Q268 255 335 274 L348 273 L369 259 L381 254 L393 244 L396 248 L392 256 L397 318 L334 317 L319 298 H244 L178 291 Z');
  const hat = cut(image, 112, 0, 247, 185,
    'M112 0 H357 L354 79 Q326 74 298 89 Q242 111 214 135 Q183 143 162 178 L150 180 L141 156 H112 Z');
  // Garnir la partie du front que découvre la casserole avec la toile du sprite.
  const lining = head.tile.getContext('2d');
  lining.save();
  lining.globalCompositeOperation = 'destination-over';
  const hood = new Path2D('M179 179 Q186 99 263 70 Q314 46 353 90 L280 143 Z');
  lining.clip(hood);
  lining.strokeStyle = '#100a09';
  lining.lineWidth = 6;
  lining.stroke(hood);
  const shade = lining.createLinearGradient(237, 93, 248, 119);
  shade.addColorStop(0, '#170c08df');
  shade.addColorStop(1, '#3c230a38');
  lining.fillStyle = shade;
  lining.fill(hood);
  for (let x = 178; x < 355; x += 24) {
    for (let y = 55; y < 179; y += 26) lining.drawImage(image, 266, 128, 24, 26, x, y, 24, 26);
  }
  lining.restore();
  const opening = new Path2D('M203 202 Q281 234 388 230 Q392 268 331 285 L280 266 L226 236 Z');

  return function draw(g, frame, special, variant = 0) {
    const hit = special && variant === 1;
    const taunt = special && variant === 0;
    const bird = special && variant === 2;
    const spider = special && variant === 3;
    const gap = spider ? curve(frame, lever) : 0;
    const phase = spider ? frame * Math.PI * 2 / 144
      : bird ? frame * Math.PI * 4 / 199 : special ? 0 : frame * Math.PI / 50;
    const breeze = sin(phase);
    const wobble = hit ? curve(frame, post) : taunt ? -.8 * sin(frame * Math.PI * 2 / 53) : .59 * breeze;
    const nod = spider ? curve(frame, surprise) : bird ? curve(frame, glance)
      : hit ? curve(frame, recoil) : taunt ? curve(frame, tilt) : 1.65 * breeze - .6 * sin(phase * 2);
    const grin = spider ? 21 * gap : hit ? curve(frame, chatter) : taunt ? curve(frame, laugh) : .39 * (1 - cos(phase * 2));
    const flap = hit ? curve(frame, rattle) : taunt ? .35 * grin : 2.2 * sin(phase * 2) + .75 * sin(phase * 5);
    const pan = hit ? flap : taunt ? -.4 * grin : -.49 * sin(phase * 2);
    const air = hit ? (frame - 6) / 9 : 0;
    const lift = spider && frame > 130 && frame < 137 ? 6 * sin((frame - 130) * Math.PI / 7)
      : air > 0 && air < 1 ? 84 * air * (1 - air) : 0;

    g.save();
    g.translate(-297, -892);
    // Le montant et le pied ne participent jamais à la bascule.
    g.drawImage(image, 256, 578, 62, 103, 256, 578, 62, 103);
    g.drawImage(image, 0, 681, 594, 266, 0, 681, 594, 266);
    if (hit) straw(g, frame - 6);
    g.save();
    rotate(g, 287, 582, wobble);
    swing(g, red, 123, 390, flap);
    swing(g, green, 449, 394, .78 * flap + 1.55 * sin(phase * 3));
    g.drawImage(body.tile, body.x, body.y);
    rotate(g, 285, 303, nod);
    if (gap) {
      rotate(g, 209, 213, -10 * gap);
      behindTeeth(g, grin);
    } else {
      g.save();
      rotate(g, 209, 213, grin * .61);
      g.fillStyle = '#080505';
      g.fill(opening);
      g.restore();
    }
    if (bird) {
      const up = curve(frame, cap);
      if (up > 0) {
        g.save();
        g.translate(0, -43 * up);
        rotate(g, 163, 168, -26 * up);
        g.fillStyle = '#000';
        g.beginPath();
        g.ellipse(255, 126, 108, 27 + 15 * up, -.474, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
    }
    g.drawImage(head.tile, head.x, head.y);
    if (gap) {
      g.beginPath();
      g.moveTo(217,215); g.lineTo(275,245); g.lineTo(327,268);
      g.lineTo(326,273); g.lineTo(276,260); g.lineTo(220,226);
      g.fillStyle = '#090607'; g.fill();
    }
    swing(g, jaw, 209, 213, grin);
    if (spider && frame >= 7 && frame < 130) peek(g, frame, grin, spiderFur ??= makeSpider());
    if (bird) visit(g, frame, hat, art ??= makeRobin());
    else swing(g, hat, 251, 103, pan, lift);
    g.restore();
    g.restore();
  };
}
