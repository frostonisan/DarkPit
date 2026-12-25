// Le Souverain des Blattes • coordonnées natives de son sprite.
const { PI, sin, cos, atan2, hypot, min, max, sqrt, abs, exp } = Math;
const d = PI / 180, tau = 2 * PI;
const sat = v => max(0, min(1, v));
const ease = t => t * t * (3 - 2 * t);
const ramp = (t, a, b) => ease(sat((t - a) / (b - a)));
function key(t, xs) {
  for (let i=2; i<xs.length; i+=2) {
    if (t <= xs[i]) return xs[i-1] + (xs[i+1] - xs[i-1]) * ramp(t, xs[i-2], xs[i]);
  }
  return xs.at(-1);
}
function make(w,h) {
  const c=document.createElement('canvas');
  c.width=w;
  c.height=h;
  return c;
}
function texture(image) {
  const clean = make(image.width, image.height);
  const c = clean.getContext('2d', {willReadFrequently:true});
  c.drawImage(image, 0, 0);
  // L'ombre au sol du sprite est dissociée des tarses et des antennes une fois à l'ouverture.
  const part = c.getImageData(0, 267, clean.width, clean.height - 267);
  const bytes = part.data;
  for (let n = 0; n < bytes.length; n += 4) {
    if (bytes[n+3] <= 226 && bytes[n] < 23 && bytes[n+1] < 23 && bytes[n+2] < 23) bytes[n+3] = 0;
  }
  c.putImageData(part, 0, 267);
  return clean;
}

function piece(texture, points) {
  const x = min(...points.filter((_,i)=>!(i%2))) - 1;
  const y = min(...points.filter((_,i)=>i%2)) - 1;
  const w = max(...points.filter((_,i)=>!(i%2))) - x + 1;
  const h = max(...points.filter((_,i)=>i%2)) - y + 1;
  const tile = make(w,h);
  const c = tile.getContext('2d');
  c.translate(-x,-y);
  c.beginPath();
  for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  c.closePath();
  c.clip();
  c.drawImage(texture,x,y,w,h,x,y,w,h);
  return {tile, x, y};
}


// Les polygones suivent les jointures de l'armure. Les découpes se recouvrent
// aux charnières pour que les plaques glissent les unes sous les autres.
function pieces(sprite) {
  const clean=texture(sprite);
  const cut=(...p)=>piece(clean,p);
  return {
    tail:cut(15,281, 35,220, 187,100, 255,72, 283,77, 292,130, 312,155, 316,190, 286,225, 268,201, 230,222, 186,231, 154,258, 119,296, 29,297),
    belly:cut(178,231, 284,146, 385,121, 439,139, 472,211, 431,229, 403,248, 397,269, 368,271, 351,249, 352,235, 337,239, 322,264, 292,265, 263,294, 254,265, 276,211, 251,224, 243,260, 224,267, 219,244, 191,228),
    back:cut(248,56, 271,0, 459,0, 523,32, 596,106, 600,161, 542,224, 536,259, 514,266, 495,270, 472,224, 447,221, 440,197, 445,161, 415,150, 417,210, 389,215, 367,229, 392,160, 355,140, 343,212, 318,213, 302,200, 307,157, 280,141, 278,97),
    helm:cut(520,175, 542,142, 575,127, 583,101, 579,74, 611,85, 661,129, 719,245, 705,263, 689,273, 678,280, 675,297, 654,319, 618,319, 598,308, 579,313, 559,299, 528,260),
    chin:cut(568,273, 613,254, 669,269, 675,292, 670,315, 633,335, 616,344, 600,316),
    claw:cut(604,275, 627,279, 619,302, 612,318, 620,338, 635,349, 634,365, 589,366, 582,331, 596,313),
    farClaw:cut(655,293, 681,302, 670,321, 675,337, 663,343, 658,353, 642,362, 645,348, 655,335, 661,320),
    flag1:cut(307,151, 326,154, 348,145, 325,263, 309,279, 312,253, 302,264, 288,274, 301,236),
    flag2:cut(359,135, 375,145, 399,143, 385,193, 367,218, 350,246, 342,253, 347,227, 338,237, 351,194),
    flag3:cut(416,155, 443,156, 445,201, 446,226, 428,237, 427,217, 418,232),
    seal:cut(298,128, 340,133, 345,155, 331,188, 313,193, 309,161, 298,151),
    legs:[
      [cut(191,241, 209,228, 223,243, 218,256, 200,267, 171,287, 155,303, 138,291, 166,263),
       cut(75,313, 126,295, 148,275, 162,282, 161,303, 122,329, 73,335)],
      [cut(229,286, 246,226, 264,204, 280,207, 274,244, 256,283, 252,302),
       cut(206,331, 226,298, 230,278, 252,280, 246,313, 221,340, 207,343)],
      [cut(404,225, 420,214, 447,233, 466,264, 477,281, 461,303, 431,270, 412,248),
       cut(451,296, 462,272, 476,284, 490,301, 527,320, 516,340, 474,321)],
      [cut(311,248, 327,245, 346,251, 367,286, 362,305, 347,299, 313,265),
       cut(350,297, 363,286, 372,298, 408,308, 406,322, 364,310, 351,306)],
      [cut(435,225, 442,219, 464,227, 492,261, 500,283, 486,291, 466,251),
       cut(483,283, 494,269, 516,295, 555,303, 558,320, 505,309, 490,301)],
      [cut(478,241, 497,232, 523,280, 521,292, 508,291),
       cut(512,284, 525,277, 537,296, 551,309, 529,312, 515,298)]
    ],
  };
}


// Deux trépieds alternés. Seules les griffes en l'air décrivent un arc.
// Au contact elles reviennent sur leurs coordonnées exactes de repos.
const strideHeights=[33,40,36,23,29,22];
function step(i,f) {
  const quick=f>=26 && f<59, recovery=f>=163;
  const start=recovery?163:quick?26:1;
  const end=recovery?199:quick?56:26;
  const period=recovery?10:quick?6:8;
  const group=i===0||i===2||i===4 ? 0 : .5;
  const phase=(f-start)/period+group;
  const arc=sat((phase-Math.floor(phase)-.5)*2);
  if(!arc)return [0,0];
  const active=ramp(f,start,start+4)*(1-ramp(f,end-4,end));
  const strength=active*sin(PI*arc);
  const height=quick?strideHeights[i]:recovery?15:23;
  return [-strength*(quick?24:12)*cos(PI*arc),-height*strength];
}


// Quatre séries courtes séparées par des pauses. Une mandibule réagit une
// pose après l'autre. Le début et la fin conservent la position de transition.
const mandibles = [
  0,0, 5,0, 8,12, 10,-9, 13,16, 15,-7, 18,9, 21,0,
  29,0, 32,10, 34,-4, 37,19, 39,-4, 42,8, 46,0,
  54,0, 58,13, 61,-7, 64,21, 66,-8, 69,12, 71,-6, 74,5, 78,0,
  87,0, 91,9, 94,-4, 97,17, 99,-5, 103,0, 110,0
];
function palpitation(frame) {
  const pulse=(a,b,c,e)=>ramp(frame,a,b)*(1-ramp(frame,c,e));
  const near=key(frame,mandibles);
  const far=key(max(0,frame-1),mandibles);
  const left=pulse(1,5,16,24)+.62*pulse(31,35,42,49)+pulse(52,57,70,78)+.7*pulse(84,90,97,104);
  const right=pulse(7,11,22,28)+pulse(29,34,41,46)+.78*pulse(59,63,76,82)+pulse(89,93,100,107);
  return {near,far,left,right};
}


// Les deux découpes du repos tournent sur leurs attaches. Léger décalage
// à l'ouverture, fermeture simultanée avant le cabrage.
const opening=[0,0,6,-.08,10,.05,16,1.02,19,.93,26,.99,30,.73,34,.97,40,1.04,43,-.238,46,.24,49,.16,51,-.212,54,.05,60,0];
const arch=[0,0,6,1.1,14,-4,19,-7.2,25,-6.8,31,-5.3,39,-8.7,44,-2,48,-4.1,54,-2,60,0];
const tilt=[0,0,6,2,12,-9,17,-28,22,-24,31,-21,39,-29,41,-26,44,-9,48,-14,51,-7,54,-9,60,0];
const sink=[0,0,6,4,16,-7,24,-4,31,-2,39,-8,44,5,48,-4,55,1,60,0];
function menace(f) {
  const full=ramp(f,8,17)*(1-ramp(f,40,43));
  const strength=ramp(f,3,7)*(1-ramp(f,54,58));
  const tremor=sin(f*1.29)*full;
  const near=key(f,opening)+.028*tremor;
  const far=key(f-.55*(1-ramp(f,37,42)),opening)+.034*sin(f*1.37-.5)*full;
  return {f,near,far,full,
    arch:key(f,arch)+.21*tremor,tilt:key(f,tilt)+.67*tremor,
    sink:key(f,sink),shake:strength*(sin(f*.24)*3.3+sin(f*.49)*1.1),
    recoil:key(f,[0,0,7,-4,14,9,21,-4,35,3,41,9,45,-15,49,6,54,-3,60,0])};
}

// L'élan est amorti par les pattes arrière. La plaque frontale retombe
// avant que les fanions et les extrémités des antennes aient fini leur course.
const angles=[0,0, 12,1, 21,1.8, 29,.3, 43,-24, 56,-37, 62,-33.5, 71,-34, 82,-39, 85,-37, 94,1.6, 96,1.9, 101,-1.7, 107,1.3, 118,-.4, 135,0];
const vertical=[0,0, 9,1, 22,9, 28,6, 43,-25, 56,-44, 64,-36, 73,-36, 82,-44, 85,-44, 94,10, 97,9, 102,-7, 109,4, 118,-1, 134,0];
const nod=[0,0, 14,-.6, 23,-1.7, 33,-4, 43,-7, 55,-11, 61,-7, 65,-9, 69,-3, 75,-6, 82,-12, 88,-6, 94,-3.6, 97,-2.8, 101,-4, 106,1, 119,-2, 133,0];
const gapes=[0,0, 20,.22, 38,.5, 50,1, 59,.9, 63,.24, 68,.87, 72,.28, 79,1, 86,.99, 93,.02, 102,.13, 118,.32, 132,0];
function motion(frame, special) {
  const clock=special ? frame<=60 ? frame : max(60,frame-60) : -1;
  const threat=special && frame>60 && frame<120 ? menace(frame-60) : null;
  const t=max(0,clock-60);
  const rush=ramp(clock,25,31)*(1-ramp(clock,49,56));
  const feet=ramp(clock,2,7)*(1-ramp(clock,21,26))*.54 + rush
    +ramp(clock,164,170)*(1-ramp(clock,192,199))*.32;
  const stride=tau*(clock<26?(clock-1)/8:clock<160?(clock-26)/6:(clock-163)/10);
  const push=sin(stride*2-.45)*feet;
  const crouch=ramp(clock,1,7)*(1-ramp(clock,52,60));
  const phase = tau * (special ? (clock<60?clock/60:t/140) : frame/110);
  const event=(a,b,c,e)=>ramp(t,a,b)*(1-ramp(t,c,e));
  const climb=event(25,55,83,94);
  const stomp=event(87,95,97,103);
  const slow=sin(phase), breath=sin(2*phase);
  const idle=(1-event(8,29,111,138))*(1-.86*crouch);
  const rock=(threat?.arch ?? 0)+key(t,angles)-9.8*climb+feet*sin(stride)*1.6-.6*crouch+idle*(.87*slow-.4*breath);
  const y=(threat?.sink ?? 0)+key(t,vertical)+11*crouch+5.8*push-4*climb-4.5*breath*idle;
  const lift=event(28,48,85,94);
  const face=(threat?.tilt ?? 0)+key(t,nod)+36*climb-4.1*rush-2*push+idle*(1.9*sin(phase*3)+1.2*slow);
  const gape=key(t,gapes)+idle*(.2+.11*sin(phase*3)+.09*sin(phase*7));
  const swing=(threat?.recoil ?? 0)+15*rush+6*feet*sin(stride-1)+key(t,[0,0,18,6,31,0,43,9,55,-4,66,2,78,-1,86,9,93,26,99,-13,107,7,116,-4,127,1,138,0]);
  const belly=(threat?.shake ?? 0)*.35+.6*rock+2.7*climb+3*crouch-1.6*push - 1.8*breath*idle + .9*slow - 2*stomp;
  const opened=event(29,51,82,94);
  const spread=event(38,57,79,91);
  const flutter=sin((t-49)*tau/5.5)*spread;
  return {threat,twitch: special ? null : palpitation(frame),clock,rush,feet,stride,opened,spread,flutter,phase,t,climb,stomp,rock,y,face,gape,swing,belly,lift,idle};
}

// Le thorax bascule autour du même axe horizontal pendant tout le cycle.
const pivotX=257;
const legCoords = [
  [205,246, 152,286, 82,330],
  [266,219, 240,286, 211,338],
  [421,232, 464,287, 517,333],
  [326,254, 357,293, 403,314],
  [450,232, 491,278, 555,313],
  [488,242, 519,286, 534,311],
];
function rotated(x, y, a, u, v) {
  return [x+u*cos(a)-v*sin(a), y+u*sin(a)+v*cos(a)];
}
function legPose(i, pose, body) {
  const {t,phase,lift,idle} = pose;
  const [ax,ay,bx,by,cx,cy]=legCoords[i], [x,y]=body(ax,ay);
  const upper=hypot(bx-ax,by-ay), lower=hypot(cx-bx,cy-by);
  const front=i===2 || i===4 || i===5;
  let u=cx, v=cy;
  const shift = i===2 || i===4 ? (i===2?0:4) : 0;
  if (front) {
    const spread=ramp(t,29+shift,50+shift)*(1-ramp(t,85-shift,95-shift));
    const splay = i===2 ? 31 : i===4 ? 72 : 26;
    const snap=18*sin(d*(t-56)*15)*spread;
    const b=rotated(x,y,(pose.rock+splay+snap*.35)*d,bx-ax,by-ay);
    const palm=rotated(...b, (pose.rock+splay+snap+(i===2?-24:9))*d,cx-bx,cy-by);
    u+=(palm[0]-u)*spread;
    v+=(palm[1]-v)*spread;
    if(pose.threat && i!==4) {
      // Les griffes avant se replient sous le thorax sans traîner au sol.
      const {f}=pose.threat;
      const bend=ramp(f,9+shift,18+shift)*(1-ramp(f,39,44));
      u-=(i===2?26:9)*bend;
      v-=(i===2?37:25)*bend;
    }
    if(i===2 && idle && (pose.clock<0 || t>0)) {
      const probe = sin(PI*ramp(phase,1.7,2.7));
      u+=9*probe*idle; v-=14*probe*idle;
    }
  } else if (i===3) {
    u-=81*pose.climb; v-=42*pose.climb;
  }
  if(pose.clock>=0 && (pose.clock<59 || pose.clock>=163)){
    const [dx,dy]=step(i,pose.clock);
    u+=dx; v+=dy;
  }
  // Deux os et une extrémité ancrée. Le coude retrouve son côté de flexion
  // au retour. Une très faible extension est possible au-delà de la portée.
  const length=max(1,hypot(u-x,v-y)), ux=(u-x)/length, uy=(v-y)/length;
  const along=min(length, (length*length+upper*upper-lower*lower)/(2*length));
  const out=sqrt(max(0,upper*upper-along*along));
  const sign=Math.sign((cx-ax)*(by-ay)-(cy-ay)*(bx-ax));
  const joint=[x+along*ux-sign*out*uy,y+along*uy+sign*out*ux];
  if(front && lift) {
    const theta=(pose.rock+(i===2?31:i===4?72:26))*d;
    const wrist=rotated(x,y,theta,bx-ax,by-ay);
    joint[0]+=(wrist[0]-joint[0])*lift;
    joint[1]+=(wrist[1]-joint[1])*lift;
  }
  return [x,y,...joint,u,v];
}


const flagella = [
  [[684,270],[701,296],[721,321],[742,343],[763,356],[787,366],[814,374],[836,382],[848,396]],
  [[639,282],[660,310],[671,340],[684,364],[704,384],[725,402],[747,412],[771,420],[803,427]],
  [[679,273],[695,276],[716,277],[734,272],[749,265],[757,253],[758,240],[755,230]],
  [[634,276],[625,293],[614,305],[604,312],[588,317],[573,314],[558,305],[552,295]],
];
function feeler(c, i, pose) {
  const {phase,t,idle,climb}=pose;
  const ref = flagella[i];
  const warn=pose.threat;
  const flare=warn ? (i===0?-49:i===1?-31:i===2?-25:36)*warn.full +warn.shake+warn.recoil*.73 : 0;
  const thick = i===0 ? 6.3 : i===1 ? 4.6 : 2.8;
  const impulse=pose.rush*((i===0?-38:29)+8*sin(pose.stride+i))+key(t,[0,0,20,7,37,33,48,20,62,-4,80,11,87,-6,94,-37,101,8,109,-10,120,1,135,0]);
  const twitch=pose.twitch;
  const strength=twitch ? (i%2 ? twitch.right : twitch.left) : 0;
  // La pointe termine le geste après la base. Les palpes courts suivent
  // plutôt les mandibules, avec une excursion plus petite.
  const beat=strength ? (i%2 ? 17 : 19)*phase + i*1.25 + .44*sin(phase*5+i) : 0;
  const points=[...ref[0]];
  for(let k=1; k<ref.length; k++) {
    const s=k/(ref.length-1);
    const sweep= i===0 ? -24+20*sin(phase*2+.56-s) + 10*sin(phase*5-2*s) :
      i===1 ? -5+19*sin(phase*2-2-.6*s) + 8*sin(phase*4-2*s) :
      i===2 ? -14+32*sin(phase*3-1.6*s) : 14*sin(phase*5-1.8*s);
    const motion= i===1? 26 : i===2 ? -23 : i===3 ? 15 : -6;
    const flick=strength ? strength*((i<2?9:13)*sin(beat-2.85*s)*(.36+1.23*s)
      + (i<2?6:8)*sin(beat*1.21-4.8*s+.5)*s*s) : 0;
    const flareArc=warn && i===1 ? (s-.45)*45*warn.full : 0;
    const theta=d*(flare+flareArc+flick+(sweep*(.43+.57*idle)+motion*climb+impulse)*(.62+.51*s)+8*sin(phase*6-4*s+i)*s);
    let [x,y]=rotated(points[2*k-2],points[2*k-1],theta,
      ref[k][0]-ref[k-1][0],ref[k][1]-ref[k-1][1]);
    if(i===0 || i===1) {
      // La pointe accompagne le sol et glisse en avant au lieu de le traverser.
      const level=i===0 ? 381 : 408;
      const nose=(pose.face+pose.rock)*d;
      const pivotY=223+pose.y+274*sin(pose.rock*d)-33*cos(pose.rock*d);
      const above=pivotY+(x-531)*sin(nose)+(y-190)*cos(nose);
      if(above>level-26 && abs(nose)<.67) {
        const push=max(0,above-level+26);
        const delta=push-26*(1-exp(-push/26));
        const dx=x-points[2*k-2],dy=y-points[2*k-1];
        const py=max(-hypot(dx,dy),dy-delta/cos(nose));
        x=points[2*k-2]+sqrt(max(0,dx*dx+dy*dy-py*py));
        y=points[2*k-1]+py;
      }
    }
    points.push(x,y);
  }
  for(let band=0;band<3;band++) {
    c.strokeStyle=['#0f0808','#563223','#bb8450'][band];
    c.beginPath();
    for(let k=1;k<ref.length;k++){
      const n=k*2, x=points[n-2], y=points[n-1] - (band===2?.75:0);
      const u=points[n]-x,v=points[n+1]-points[n-1];
      if(k===ref.length-3 && band!==2) {
        c.lineWidth=band===1 ? thick*.4 : thick; c.stroke();
        c.beginPath(); c.moveTo((points[n-4]+x)*.5,(points[n-3]+y)*.5);
      }
      if(band===2) {
        c.moveTo(x+.13*u,y+.13*v); c.lineTo(x+.33*u,y+.33*v);
        c.moveTo(x+.53*u,y+.53*v); c.lineTo(x+.67*u,y+.67*v);
      } else {
        const to=k===ref.length-1 ? 1 : .5;
        if(k===1)c.moveTo(x,y);
        if(k===1)c.lineTo(x+u*to,y+v*to);
        else c.quadraticCurveTo(x,y,x+u*to,y+v*to);
      }
    }
    c.lineWidth=band===2 ? 1.05 : band===1 ? thick*.22 : thick*.52;
    c.stroke();
  }
}

function dust(c,t,mote) {
  if (t<94||t>128) return;
  const life=t-94;
  if(life<8) {
    c.globalAlpha=.42*(1-life/8)**2;
    c.strokeStyle='#e7b77e';c.lineWidth=3.5-.38*life;
    c.beginPath();c.ellipse(532,339,51+life*30,5+life*2,0,.03*PI,.96*PI); c.stroke();
  }
  for(let j=0;j<35;j++) {
    const u=(life-j%4)/(16+(j*13%18));
    if(u<0||u>=1)continue;
    const width=(33+26*u+11*sin(j*8))*(.5+sin(PI*u));
    const side=j%2 ? 1 : -1;
    const x=(j%3?555:423)+side*((j*97)%60+(81+(j*47)%79)*(1-(1-u)**3));
    const y=332+sin(j*3)*7-u*(14+(j*17)%40);
    c.globalAlpha=(1-u)**2*.56;
    c.drawImage(mote,x-width,y-width*.61,2*width,width*1.22);
  }
  for(let j=0;j<36;j++) {
    const dt=(life-j%3)*.04;
    const x=(j%4?555:453)+(j%2?1:-1)*((j*79)%69+dt*(98+(j*97)%296));
    const y=333+sin(5*j)*4-(87+(j*73)%336)*dt+682*dt*dt;
    if(dt<0||y>340)continue;
    c.save();
    c.translate(x,y); c.rotate(j+dt*(j%2?-1:1)*12);
    const w=2+j%5;
    c.globalAlpha=1-ramp(dt,.30,.64);
    c.fillStyle=j%3?'#1f130e':'#82502e'; c.fillRect(-w,-.5*w,1.8*w,w);
    c.fillStyle=j%3?'#966132':'#ffc775'; c.fillRect(-w,-.5*w,1.4*w,1.3);
    c.restore();
  }
  c.globalAlpha=1;
}


// Une membrane nervurée partagée par les deux côtés, dessinée une seule fois
// à la première ouverture. La transparence laisse passer le reflet de l'autre aile.
function membrane() {
  const tile=make(466,172), c=tile.getContext('2d');
  const outline=new Path2D('M4 83 Q49 47 110 35 C215 17 355 -1 429 14 Q471 23 456 50 C444 70 425 79 409 92 Q383 112 354 121 Q326 137 294 140 Q250 157 219 153 C152 156 62 126 4 89 Z');
  const color=c.createLinearGradient(170,8,190,154);
  for(const [p,fill] of [[0,'#ffecb6db'],[.11,'#cc905bbc'],[.26,'#90411ca3'],[.42,'#dfa96783'],[.66,'#af603b80'],[.92,'#87351768'],[1,'#371718ca']])color.addColorStop(p,fill);
  c.fillStyle=color;c.fill(outline);c.lineJoin='round';c.lineCap='round';
  c.strokeStyle='#1b0c13';c.lineWidth=4;c.stroke(outline);
  c.strokeStyle='#be8554';c.lineWidth=1.6;c.stroke(outline);c.clip(outline);
  // Les grandes nervures se divisent en éventail jusqu'au bord postérieur.
  const veins=[
    [14,77,102,19,351,7,456,24],
    [13,84,108,32,308,27,457,34],
    [18,83,115,53,308,33,458,50],
    [18,83,110,52,277,49,447,68],
    [15,84,123,53,266,77,433,81],
    [24,84,133,61,249,102,411,93],
    [23,84,106,65,278,126,378,114],
    [16,85,120,78,211,129,356,122],
    [16,85,116,85,221,150,317,135],
    [13,86,109,91,209,155,289,143],
    [12,86,90,94,167,155,249,155],
    [14,86,97,102,159,153,209,157],
  ];
  const sample=(v,k,t)=>v[k]*(1-t)**3+3*v[k+2]*(1-t)**2*t+3*v[k+4]*(1-t)*t*t+v[k+6]*t**3;
  function vein(v,width,border,light) {
    c.beginPath();c.moveTo(v[0],v[1]);c.bezierCurveTo(...v.slice(2));
    c.lineWidth=width;c.strokeStyle=border;c.stroke();
    c.save();c.translate(0,-width*.36);c.lineWidth=width*.32;c.strokeStyle=light;c.stroke();c.restore();
  }
  for(let i=0;i<veins.length;i++) {
    const v=veins[i];
    vein(v,i===0?5.4:i<5?2.95:2.05,'#301419db','#ffdc90c5');
    for(let j=1;j<=6;j++){
      const s=.26+j*.108+.02*cos(j*71+i*21);
      const prev=veins[max(i-1,0)],x=sample(v,0,s),y=sample(v,1,s);
      const a=sample(prev,0,s+.023),b=sample(prev,1,s+.023);
      vein([x,y,x+2,y-2,a-1,b+3,a,b],1.36,'#371014d3','#ffd18a99');
      if(j===5 && i<8)vein([x,y,x+38,y+6,a+48,b+7,a+99,b+5],1.4,'#391918da','#f7bc81a8');
    }
  }
  const glint=c.createLinearGradient(48,22,392,133);
  for(const [s,tint]of [[0,'#240907ed'],[.24,'#7f482800'],[.46,'#ffedb843'],[.49,'#fff6d066'],[.58,'#ffefbf20'],[.84,'#6e183100'],[1,'#b67d5366']])glint.addColorStop(s,tint);
  c.fillStyle=glint;c.fillRect(0,0,tile.width,tile.height);
  for(let i=0;i<980;i++){
    const x=(i*23129)%464,y=(i*i*73+17*i)%167;
    c.fillStyle=i%3?'#3e171632':'#ffe6b74e';c.fillRect(x,y,1+i%3,1);
  }
  vein([5,80,100,14,380,3,452,23],5,'#4c2117','#ffe1a0');
  return tile;
}

function fan(c, wing, m, far) {
  const {rock,spread,flutter,t}=m;
  if(spread<.01)return;
  const angle=(far ? 23+6.6*flutter : -1+8*sin((t-49)*tau/5.5+.7))*spread;
  c.save();
  c.translate(far?405:392,far?78:99);
  c.rotate(d*(angle-rock*spread));
  c.scale(-(.15+.85*spread)*(far?.87:1),spread*(far?.76:.84)*(1+.19*flutter));
  c.globalAlpha=ramp(spread,.01,.28)*(far?.86:1);
  c.drawImage(wing,0,-85);
  c.restore();
}


// Bordure inférieure des deux plaques dorsales. La découpe remonte autour
// du fermoir puis suit le cran entre les deuxième et troisième plaques.
const rim = 'M285 83 Q284 102 291 123 L294 132 298 136 304 138 311.5 141.5 ' +
  'Q315 133.6 322.5 133.6 Q329 133.6 333.2 141 L343 139 351 135 356 130 ' +
  'L361 130 366 134 Q376 144 395.5 140';
const division = ' L395.7 111 387.7 106.3 397.6 103.4 402.3 99 ' +
  'Q409 89 410.7 76.8 L409 68 402 61 412.8 57 414.5 51 405.9 49.8 409.1 45.4 ' +
  'L409.6 38 409.6 0 249 0 249 72 273 77 284 76 Z';

// Toutes les pièces partent de la même texture. Préparation au premier
// cabrage seulement, les surfaces sont libérées avec le portrait.
function openArmor(back,helm) {
  const edge=new Path2D(rim);
  const plate=new Path2D(rim+division);
  function paint(x,y,w,h,draw) {
    const tile=make(w,h), c=tile.getContext('2d');
    c.translate(-x,-y);
    c.lineJoin=c.lineCap='round';
    draw(c);
    return {tile,x,y};
  }
  function stroke(c,path,width,color,dy=0) {
    c.save();c.translate(0,dy);c.lineWidth=width;c.strokeStyle=color;
    c.stroke(path);c.restore();
  }
  function panel(c,far) {
    c.save();
    c.clip(plate);
    c.clip(new Path2D('M248 0 H430 V160 H284 L285 80 288 63 272 61 253 60 248 60Z'));
    c.drawImage(back.tile,back.x,back.y);
    c.globalCompositeOperation='source-atop';
    if(far) {
      const shade=c.createLinearGradient(304,37,327,145);
      shade.addColorStop(0,'#1c152538');shade.addColorStop(.64,'#150c17aa');
      shade.addColorStop(1,'#0e0710b8');
      c.fillStyle=shade;c.fillRect(245,0,180,158);
    }
    c.restore();
    // L'épaisseur de la tranche et le liseré de laiton suivent le même bord.
    const rear = new Path2D('M258 59.4 Q269 60 288 61.5 Q285 70 285 86');
    stroke(c,rear,2.7,'#0c090a');stroke(c,rear,1.05,far?'#6c361b':'#ac6730');
    const lip = new Path2D('M395.2 141 Q393.8 127 395.2 110');
    stroke(c,lip,4.2,'#0e0807');stroke(c,lip,1.55,far?'#6c3719':'#995324');
    stroke(c,new Path2D('M394.7 136 L394.7 127'),.82,'#eeb75d');
    stroke(c,edge,5,'#0a0608');
    stroke(c,edge,2.4,far?'#6c3719':'#995324',-.55);
    stroke(c,edge,.96,far?'#bd7940':'#edb75d',-1.25);
    for(let i=0;i<8;i++){
      const x=289+i*1.17,y=118+i*2.35;
      c.fillStyle=i%2?'#6b361b':'#ffc168';c.fillRect(x,y,1,1.4);
    }
    for(const [x,y] of [[298,134],[305,136.2],[342,136.7],[351,132.5],[372,136.7],[386,139]]) {
      c.fillStyle=far?'#ba7c37':'#ffdc93';c.fillRect(x,y,1.8,1.1);
    }
  }
  const cover=paint(249,0,170,147,c=>panel(c,false));
  const underside=paint(249,0,170,147,c=>panel(c,true));
  // Le bord du casque et le dernier anneau dorsal partagent une épine
  // sur le sprite. Elle appartient au casque, le col passe derrière elle.
  const casque=paint(helm.x,helm.y,helm.tile.width,helm.tile.height,c=>{
    c.clip(new Path2D('M516 175 Q541 146 566 135 L586 127 578 116 588 118 588.5 100 583 74 721 64 724 327 517 327Z'));
    c.drawImage(helm.tile,helm.x,helm.y);
  });
  function collar(c){
    c.globalCompositeOperation='destination-out';
    c.fill(new Path2D('M584 72 L627 70 626 177 589 151 578 115 587 108Z'));
    c.globalCompositeOperation='source-over';
    const cap=new Path2D('M561 89 Q572 93 584 101 C599 111 614 121 621 140 Q620 163 601 182 L581 151 Q588 125 561 89Z');
    c.save();c.clip(cap);
    c.fillStyle='#100c10';c.fill(cap);
    c.translate(592,127);c.rotate(.35);c.translate(-534,-138);
    c.drawImage(back.tile,back.x,back.y);c.restore();
    const neck=new Path2D('M563 89 Q578 97 586 102 C602 112 615 123 620 139');
    stroke(c,neck,3,'#0e0808');
    stroke(c,neck,1.3,'#783c13',1);
    stroke(c,new Path2D('M575 97 Q587 105 596 110'),.85,'#dca460',.6);
    // Le jonc glisse sous la pointe du casque pendant la flexion.
    const rib=new Path2D('M590 106 Q591 124 571 151');
    stroke(c,rib,6,'#0a080b');stroke(c,rib,3.8,'#743816');stroke(c,rib,1,'#e6b572');
    stroke(c,new Path2D('M594 110 Q612 119 613 134'),1.3,'#936238');
  }
  const fixed=paint(back.x,back.y,back.tile.width+24,back.tile.height,c=>{
    c.drawImage(back.tile,back.x,back.y);
    c.globalCompositeOperation='destination-out';c.fill(plate);
    // Le bord de l'abdomen doit rester sous la membrane antérieure.
    c.fill(new Path2D('M247 0 H315 V117 L287 131 H247Z'));
    c.globalCompositeOperation='source-over';
    collar(c);
    // Le renfort entre les fanions reste solidaire du harnais.
    c.save();c.beginPath();c.rect(280,122,131,36);c.clip();
    stroke(c,edge,2.3,'#11080a',.6);
    stroke(c,edge,.82,'#a9622e',1.45);c.restore();
  });
  const saddle=paint(268,50,175,117,c=>{
    const cut=new Path2D('M274 111 Q282 73 323 63 Q369 51 424 73 L428 148 L379 153 312 153 Q276 145 274 111Z');
    c.save();c.clip(cut);
    c.fillStyle='#160c10';c.fill(cut);
    // Anneaux de chitine sous les élytres, avec la texture du plastron.
    for(let i=0;i<5;i++){
      const x=276+i*29;
      c.save();c.translate(x,65+Math.pow(i-2,2)*4.5);c.rotate(.14-i*.044);
      const rib=new Path2D('M3 0 Q-9 24 2 76 L42 84 Q31 48 44 2 Q24 -8 3 0Z');
      c.save();c.clip(rib);
      c.drawImage(back.tile,294-back.x,53-back.y,57,79,-8,-4,54,94);
      const grad=c.createLinearGradient(-6,0,39,0);
      grad.addColorStop(0,'#030109');grad.addColorStop(.21,'#65250d70');
      grad.addColorStop(.37,'#cc59195e');grad.addColorStop(.72,'#3b11079b');
      grad.addColorStop(1,'#0a050cdb');c.fillStyle=grad;c.fillRect(-10,-5,57,99);
      c.restore();
      stroke(c,rib,3.8,'#0c0509');stroke(c,rib,1,'#703915');
      stroke(c,new Path2D('M6 4 Q0 14 2 34'),1.4,'#c07232');
      c.restore();
    }
    const depth=c.createLinearGradient(334,62,343,148);
    depth.addColorStop(0,'#0c040596');depth.addColorStop(.45,'#15061124');depth.addColorStop(1,'#090407ed');
    c.fillStyle=depth;c.fill(cut);c.restore();
    stroke(c,cut,2.3,'#0b0709');
    stroke(c,new Path2D('M280 94 Q303 58 362 61'),1.1,'#6c3e21');
  });
  return {cover,underside,fixed,saddle,casque};
}


function plume(tint,alpha) {
  const tile=make(128,96);
  const c=tile.getContext('2d');
  c.scale(1,.75);
  const grad=c.createRadialGradient(64,64,0,64,64,64);
  grad.addColorStop(0,tint+alpha); grad.addColorStop(.52,tint+'72'); grad.addColorStop(1,tint+'00');
  c.fillStyle=grad;c.fillRect(0,0,128,128);
  return tile;
}

export function createRenderer([source]) {
  const p=pieces(source);
  let wing,armor;
  const shade=plume('#080507','de'),mote=plume('#c79667','d8');
  function stamp(c,p) { c.drawImage(p.tile,p.x,p.y); }
  function hinge(c, part, x,y, angle) {
    c.save();c.translate(x,y);c.rotate(d*angle);c.translate(-x,-y);
    stamp(c,part);c.restore();
  }
  function limb(c, tile, ref, pos, n) {
    const x=ref[n],y=ref[n+1],u=ref[n+2]-x,v=ref[n+3]-y;
    const a=pos[n],b=pos[n+1],du=pos[n+2]-a,dv=pos[n+3]-b;
    c.save(); c.translate(a,b);
    c.rotate(atan2(dv,du)); c.scale(hypot(du,dv)/hypot(u,v),1);
    c.rotate(-atan2(v,u)); c.translate(-x,-y);stamp(c,tile);
    c.restore();
  }
  function joint(c,x,y,w,h,angle,fill='#130e10') {
    c.beginPath(); c.ellipse(x,y,w,h,angle,0,tau);
    c.fillStyle=fill; c.fill();
  }
  return function draw(c,frame,special) {
    const m=motion(frame, special);
    const {y,rock,belly,face,gape,phase,t,climb,swing}=m;
    const a=d*rock;
    const body=(u,v)=>rotated(pivotX,223+y,a,u-257,v-223);
    const pos=legCoords.map((_,i)=>legPose(i,m,body));
    c.save();c.translate(-365,-338);
    c.lineCap=c.lineJoin='round';
    c.drawImage(shade,3,286,755-125*climb,94-13*climb);
    for(const [, , , , toeX,toeY] of pos) {
      const k=ramp(toeY,240,324);
      if(k>0) {c.globalAlpha=k*.8;c.drawImage(shade,toeX-78,323,156,22)}
    }
    c.globalAlpha=1;
    const leg=i=>{
      const pair=p.legs[i],ref=legCoords[i],to=pos[i];
      limb(c,pair[1],ref,to,2);limb(c,pair[0],ref,to,0);
    };
    function shell(){
      c.translate(pivotX,223+y);c.rotate(a);c.translate(-257,-223);
    }
    leg(5);leg(4);leg(3);
    c.save();shell();
    if(m.opened>0){
      armor??=openArmor(p.back,p.helm);
      if(m.spread>.01)wing??=membrane();
      const f=m.opened*(1.15-.15*m.opened);
      c.save();
      c.translate(405,86);
      c.rotate(d*(110*f+1.3*m.flutter));
      c.scale(1-.075*f,1-.28*f);
      c.translate(-405,-86);
      stamp(c,armor.underside);
      c.restore();
      fan(c,wing,m,true);
    }
    joint(c,284,202,79,49,-.43);
    joint(c,419,196,76,43,.23);
    joint(c,476,199,57,38,.51);
    joint(c,236,231,55,34,-.35,'#130d0b');
    joint(c,531,213,50,45,.45);
    stamp(c,p.belly);
    hinge(c,p.tail,289,137,belly-rock);
    if(m.opened===0)stamp(c,p.back);
    else {
      stamp(c,armor.saddle);
      fan(c,wing,m,false);
      c.save();
      c.translate(399,104);
      c.rotate(d*(64*m.opened+1.1*m.flutter));
      c.scale(1,1-.14*m.opened);
      c.translate(-399,-104);
      stamp(c,armor.cover);
      c.restore();
      stamp(c,armor.fixed);
    }
    c.restore();
    leg(0);leg(1);
    c.save();shell();
    const drift = sin(phase*3)*2.5;
    hinge(c,p.flag3,429,159,-.84*rock+swing*.83+drift);
    hinge(c,p.flag2,377,151,-.86*rock+swing+2.7*sin(phase*3-.8));
    hinge(c,p.flag1,323,157,-.8*rock+swing*1.1+3*sin(phase*3-1.6));
    if(m.opened>0) {
      c.save();c.beginPath();
      c.moveTo(307,151);c.lineTo(309,141);c.lineTo(319,135);c.lineTo(327,135);
      c.lineTo(337,142);c.lineTo(343,141);c.lineTo(343,151);c.lineTo(333,190);c.lineTo(310,193);c.closePath();c.clip();
      stamp(c,p.seal);c.restore();
    } else stamp(c,p.seal);
    // Éclat fugitif sur le fermoir quand le plastron bascule.
    const shine = ramp(t,42,50)*(1-ramp(t,50,59));
    if(shine>0) {
      c.save(); c.translate(314,139);c.rotate(-.8-a);
      c.fillStyle='#ffe2a2';c.globalAlpha=.92*shine;
      for(let j=0;j<2;j++) {
        c.beginPath();c.moveTo(-2,0);c.lineTo(0,-18*shine);c.lineTo(2,0);c.lineTo(0,18*shine);c.fill();
        c.rotate(PI*.5);
      }
      c.restore();
    }
    c.restore();
    leg(2);
    c.save();shell();
    c.translate(531,190);c.rotate(face*d);c.translate(-531,-190);
    feeler(c,0,m);feeler(c,2,m);
    const near=31*gape+(m.twitch?.near ?? 0)+66*(m.threat?.near ?? 0);
    const far=-26*gape-.89*(m.twitch?.far ?? 0)-69*(m.threat?.far ?? 0);
    hinge(c,p.farClaw,664,301,far);
    stamp(c,p.chin);
    stamp(c,m.opened>0 ? armor.casque : p.helm);
    hinge(c,p.claw,610,290,near);
    feeler(c,1,m);feeler(c,3,m);
    c.restore();
    dust(c,t,mote);
    c.restore();
  };
}
