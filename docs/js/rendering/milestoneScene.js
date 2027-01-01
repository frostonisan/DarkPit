import { overlayRect } from '../ui/viewport.js';

// Scène locale au panneau. Seule la démo laisse la monture visible au repos.
export function mountMilestoneScene(stage) {
  stage.classList.add('milestone-scene');
  stage.innerHTML = `    <svg class="engraving" viewBox="-160 -160 320 320">
      <defs>
        <g id="dp-ornament">
          <path d="M0 -159 8 -141 0 -118 -8 -141Z M-18 -143 -8 -140 -2 -126 M18 -143 8 -140 2 -126"/>
          <path d="M0 -149 3 -140 0 -133 -3 -140Z" fill="#ffe4a3"/>
        </g>
        <g id="dp-quarter">
          <path d="M10 -140 A140 140 0 0 1 140 -10 M-10 -136 A136 136 0 0 0 -136 -10"/>
          <path d="M15 -131 Q49 -108 90 -90 Q108 -49 131 -15" opacity=".5"/>
          <use href="#dp-ornament"/><use href="#dp-ornament" transform="rotate(45) scale(.93)"/>
        </g>
      </defs>
      <circle r="130" stroke-dasharray="1 5.38" stroke-width="5"/>
      <circle r="109" stroke-dasharray="2 7.51" opacity=".6"/>
      <circle r="116" opacity=".4"/>
      <g class="dial"><use href="#dp-quarter"/><use href="#dp-quarter" transform="rotate(90)"/><use href="#dp-quarter" transform="rotate(180)"/><use href="#dp-quarter" transform="rotate(270)"/></g>
    </svg>
    <div class="orbit"></div>
    <div class="slot-center"></div>
    <div class="pulse"></div>`;
  return stage.querySelector('.slot-center');
}

export function createMilestoneSlot(type, rank) {
  const node = document.createElement('div');
  // Les deux séries de cadres existantes commencent au rang II.
  node.className = 'milestone ' + type + ' lvl-' + Math.max(2,rank) + (rank === 1 ? ' simple' : '');
  node.dataset.rank = rank;
  return node;
}
function insertGem(slot, point) {
  const gem = document.createElement('i');
  gem.className = 'gemme ' + point;
  gem.dataset.attr = point;
  slot.append(gem);
  return gem;
}

// Délais de l'interface, indépendants du combat. Aucun effet ne tourne au repos.
export async function playMilestoneScene(stage, { source, point, family, rank, effect, slow = false, phase }) {
  const $ = selector => stage.querySelector(selector);
  const socket = $('.slot-center');
  const fixing = effect === 'broken', mutation = effect === 'mutation';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const factor = reduced ? .12 : slow ? 2 : 1;
  const animations = [], sparks = [];
  function play(target, frames, duration, options = {}) {
    const animation = target.animate(frames, { duration: duration * factor, easing:'ease-in-out', ...options });
    animations.push(animation);
    return animation.finished;
  }
  try {
    const from = overlayRect(stage, source);
    const to = overlayRect(stage, socket);
    const dx = from.left + from.width/2 - to.left - to.width/2;
    const dy = from.top + from.height/2 - to.top - to.height/2;
    const slot = socket.firstElementChild;
    const gem = insertGem(slot, point);
    // Charger l'image d'arrivée pendant le sertissage, derrière la monture encore visible.
    const next = fixing || mutation ? createMilestoneSlot(family, rank) : null;
    if (next) socket.append(next);
    phase('setting');
    await play(gem, reduced ? [{opacity:0},{opacity:1}] : [
      {transform:'translate('+dx+'px,'+dy+'px) scale(.62)'},
      {transform:'translate('+dx*.36+'px,'+(dy*.26-22)+'px) scale(1.16)', offset:.55},
      {transform:'translate(0,0) scale(.9)',offset:.88},
      {transform:'translate(0,0) scale(1)'}
    ],460);

    if (!stage.isConnected) return;
    if (next) {
      phase('charging');
      const charge = fixing ? 1100 : 780;
      if (!reduced) {
        play($('.dial'), [{transform:'rotate(0deg)'},{transform:'rotate('+(mutation ? -135 : 45)+'deg)'}],charge);
        const shake = Array.from({length:35}, (_,i) => {
          const x = (i%2 ? 1 : -1) * (i/34)**1.4 * (fixing ? 4 : 2);
          return {transform:'translate('+x+'px,'+x*Math.sin(i*1.7)+'px) rotate('+x*.42+'deg)'};
        });
        shake.push({transform:'none'});
        play(socket,shake,charge,{easing:'linear'});
        play($('.orbit'),[{opacity:0,transform:'scale(1.3)'},{opacity:.9},{opacity:0,transform:'scale(.42)'}],charge);
      }
      // Le filtre couvre la monture ET sa gemme. Contraste nul puis luminosité x2 donne du blanc pur.
      const white = 'brightness(1) contrast(0) brightness(2) drop-shadow(0 0 12px white)';
      await play(slot,[
        {filter:'brightness(1) contrast(1) brightness(1) drop-shadow(0 0 0 transparent)'},
        {filter:'brightness(1.65) contrast(.66) brightness(1.2) drop-shadow(0 0 5px #fff8)',offset:.54},
        {filter:white}
      ],charge,{fill:'forwards'});
      if (!stage.isConnected) return;
      phase('white');
      await play(socket,[{opacity:1},{opacity:1}],150);
      if (!stage.isConnected) return;
      if (mutation) next.append(gem);
      slot.remove();
      phase('revealing');
      play(next, reduced ? [{opacity:0},{opacity:1}] : [
        {opacity:0,transform:'scale(.7)'},{opacity:1,transform:'scale(1.08)'},{opacity:1,transform:'scale(1)'}
      ],380);
    }
    if (!reduced) {
      play($('.pulse'),[{opacity:.68,transform:'scale(.7)'},{opacity:0,transform:'scale(1.15)'}],340);
      play($('.orbit'),[{opacity:.95,transform:'scale(.55)'},{opacity:0,transform:'scale(1.44)'}],440);
      for (let i=0;i<20;i++) {
        const spark = document.createElement('i');
        spark.className = 'spark';
        stage.append(spark);
        sparks.push(spark);
        const angle = 'rotate(' + i*137.5 + 'deg) ';
        play(spark,[{opacity:1,transform:angle+'translateY(38px)'},{opacity:0,transform:angle+'translateY('+(90+i%5*18)+'px) scale(.4)'}],370+i%5*40,{easing:'ease-out'});
      }
    }
    await Promise.all(animations.map(animation => animation.finished));
  } finally {
    for (const animation of animations) animation.cancel();
    for (const spark of sparks) spark.remove();
  }
}
