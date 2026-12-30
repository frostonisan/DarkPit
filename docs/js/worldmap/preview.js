// Commandes de simulation exclusives au laboratoire. Aucun accès à la partie.
const createPreview = ({ $, map, game, model, changeMap, render, location, sheltered, inFog,
                          vision, travel, duration, access, conquests, icon, isOverview }) => {
const { clamp, settings, regions, landscapes, expedition, landscapeNames, makeTerrain }=model;
const modal=$('modal');
const outcomes = {win:'Victoire', lose:'Défaite', flee:'Fuite'};
const options=new URL(document.URL).searchParams;
const tiles=createPreviewTiles(map,options);
function reportSettingsError(error) {
  $('event').textContent='Réglages de la carte';
  $('message').textContent=error.message;
  throw error;
}
function enemyLevel() { return 1+Math.floor(game.xp/100); }
function record(title,text) {
  game.events.unshift({title,text,day:game.day});
  if (game.events.length>100) game.events.length=100;
}
function start() {
  const replay=!game.nodes && /^\d{1,10}$/.test(options.get('graine')??'');
  const seed=replay ? Number(options.get('graine'))>>>0:Math.floor(Math.random()*4294967296);
  // Épuiser les sept familles avant de remélanger, sans doubler à la jonction.
  const deck=game.remaining?.length ? game.remaining:Object.keys(landscapes);
  let campaign;
  const template=replay && options.get('forme');
  try { campaign=expedition(seed,game?.form,deck.includes(template)?[template]:deck); }
  catch (error) { reportSettingsError(error); }
  const {world,nodes}=campaign;
  Object.assign(game,{form:world.template,remaining:deck.filter(t=>t!==world.template),nodes,here:0,day:1,hp:100,anima:1,light:Math.min(settings.initialLight,settings.maxLight),xp:0,
    restore:null,ended:false,gate:null,events:[],discovered:new Set(),terrain:makeTerrain(nodes,world,seed)});
  map.dataset.landscape=world.template;
  tiles?.describe(seed,world.template);
  $('landscape').textContent=landscapeNames[world.template];
  changeMap();
  record('Départ du camp','Cliquez sur une case voisine pour consulter sa fiche et choisir une issue.');
  render(true);
}
function damage(n,act) {
  // Le résultat est choisi par le joueur. Victoire et fuite laissent un survivant.
  const pressure = n.level + 3*n.threat + enemyLevel()-1;
  const base = act==='win' ? 9+pressure : act==='lose' ? 34+pressure : 8+Math.ceil(pressure/2);
  return Math.min(game.hp-(act==='lose' ? 0:1),Math.round(base*(.5+n.enemyHP/200)));
}
function endDay(lightChange,rest=false) {
  game.day++;
  game.xp+=settings.dailyXP;
  for (const n of game.nodes) {
    if (!n.cleared) n.enemyHP=Math.min(100,n.enemyHP+settings.enemyRegen);
  }
  // Résoudre d'abord le brouillard, puis les soins de cette même journée.
  game.light=clamp(game.light+lightChange,0,settings.maxLight);
  if (!game.hp) return 'Entité tombée.';
  if (inFog()) return 'Aucun soin dans le brouillard.';
  const gain=Math.min(100-game.hp,rest ? settings.nightRegen:settings.regen);
  game.hp+=gain;
  return gain ? '+'+gain+' PV de régénération.' : 'PV au maximum.';
}
function passNight() {
  if (game.ended) return;
  const approach=game.light>0;
  const heal=endDay(-1,true);
  record('Nuit à '+location().name,heal+(approach?' Le brouillard se rapproche.':'')+' Ennemis +'+settings.dailyXP+' XP.');
  render();
}
function arrive(n,path) {
  const hp=game.hp,xp=game.xp;
  game.gate=null;
  for (const id of path.reverse()) {
    game.here=id;
    endDay(0);
  }
  record('Retour à '+n.name,duration(path.length)+' de marche · +'+(game.hp-hp)+' PV · Ennemis +'+(game.xp-xp)+' XP.');
}
function reward(n) {
  if (n.extent==='region') return 0;
  const rule=n.extent==='solo' ? settings.lieu:settings.zone;
  return n.bonus>=rule.seuil ? rule.animaForte:rule.anima;
}
function battle(n,act) {
  if (game.ended || n.cleared || !access().has(n.id) || !Object.hasOwn(outcomes,act)) return;
  const before=game.hp, loss=damage(n,act), wasFog=inFog();
  game.restore=act==='lose' ? {hp:before, stage:n.name} : null;
  game.hp-=loss;
  let detail='';
  if (act==='win') {
    n.cleared=true;
    n.enemyHP=0;
    game.gate=null;
    game.here=n.id;
    if (n.kind==='beacon') {
      game.anima++;
      detail='Balise libérée, +1 Anima. ';
    }
    if (wasFog) detail+='Sortie du brouillard. ';
    const complete=n.extent!=='enclave' || game.nodes.every(p=>p.rank!==n.rank || p.cleared);
    const gain=complete ? reward(n):0;
    if (gain) {
      game.anima+=gain;
      detail+=(n.extent==='enclave' ? 'Enclave conquise':'Lieu exploré')+', +'+gain+' Anima. ';
    }
    if (n.kind==='boss') game.ended='victory';
  } else {
    n.enemyHP=Math.max(1,n.enemyHP-(act==='lose'?35:18));
    detail=game.gate ? 'Retour au seuil. ':'Retour à '+location().name+'. ';
  }
  const heal=endDay(act==='win' ? 2 : act==='lose' ? -2:-1);
  record(outcomes[act]+' · '+n.name,'−'+loss+' PV. '+detail+heal);
  if (!game.hp && !game.anima) game.ended='defeat';
  render(act==='win');
  if (game.ended) showEnd();
  else if (act==='lose' && game.anima) showAnima(true);
}
function spend(action) {
  if (game.ended || !game.anima) return;
  if (action==='restore' && game.restore) {
    game.hp=game.restore.hp;
    game.restore=null;
    record('Réminiscence · −1 Anima','Retour à '+game.hp+' PV. Le jour, le brouillard et les ennemis restent inchangés.');
  } else if (action==='heal' && game.hp && game.hp<100) {
    const gain=Math.min(100-game.hp,50);
    game.hp+=gain;
    record('Vitalisation · −1 Anima','+'+gain+' PV pour votre entité. Aucun jour écoulé.');
  } else return;
  game.anima--;
  render();
}

function dialog(title,content,actions,forced=false) {
  modal.innerHTML='<h2 id="modalHeading">'+title+'</h2>'+content+
    '<div class="actions">'+actions+'</div>';
  modal.oncancel=forced ? e=>e.preventDefault():null;
  if (!modal.open) modal.showModal();
  modal.scrollTop=0;
}
const closeButton='<button data-choice="close">Fermer</button>';
const startButton='<button class="primary" data-choice="start">Nouvelle expédition</button>';
function showAnima(afterLoss=false) {
  const snapshot=game.restore;
  const restore=snapshot ? '<button class="choice purple" data-choice="restore" '+(!game.anima?'disabled':'')+
    '><b>Réminiscence · 1 Anima</b><small>Revenir à '+snapshot.hp+' PV, l’état avant '+snapshot.stage+
    '. Le temps et le brouillard ne reculent pas.</small></button>':'';
  const heal='<button class="choice purple" data-choice="heal" '+(!game.anima||!game.hp||game.hp===100?'disabled':'')+
    '><b>Vitalisation · 1 Anima</b><small>+50 PV sans dépasser 100. Utilisable dans le brouillard.</small></button>';
  const note=afterLoss ? (game.hp ? 'Votre détachement a été repoussé. Il vous reste '+game.hp+' PV.'
    :'Votre dernière entité est tombée. Sans Réminiscence, l’expédition prend fin.') :
    'Une balise libérée donne 1 Anima. Les Anima se cumulent.';
  dialog(afterLoss ? 'Défaite à '+snapshot.stage:'Anima · '+game.anima,
    '<p>'+note+'</p>'+(afterLoss ? '<p>Restaurer votre armée pour 1 Anima ? Vous en avez '+game.anima+'.</p>':'')+
    restore+(afterLoss?'':heal)+(snapshot && game.hp?'<p>La Réminiscence reste disponible jusqu’au prochain combat.</p>':''),
    !game.hp ? '<button data-choice="giveUp">Accepter la fin</button>' :
      afterLoss ? '<button data-choice="close">Continuer sans restaurer</button>':closeButton, !game.hp);
}
function showEnd() {
  const won=game.ended==='victory';
  dialog(won?'Le Trône est à vous':'Fin de l’expédition',
    '<p>'+(won?'Le boss du Trône est vaincu.':'Votre entité est tombée. L’armée est perdue.')+'</p>'+
    '<p>Jour '+game.day+' · '+conquests()+' stages conquis · '+game.anima+' Anima restants.</p>',
    '<button data-choice="close">Voir la carte</button>'+startButton);
}
function showHelp() {
  const {zone,lieu}=settings;
  dialog('Carte de campagne',`
    <p>Rejoignez le Trône et battez le boss. La carte change à chaque expédition.
    Ce prototype utilise une entité de 100 PV et commence avec 1 Anima.</p>
    <h3>Parcourir la carte</h3>
    <p>Glissez la carte. Zoomez à la molette, avec deux doigts ou avec + et −.
    Les déplacements conservent le zoom. Le viseur recentre la vue à cette échelle.
    Les épées indiquent un combat, « ! » un événement de balise et « ? » une rencontre inconnue.
    Cliquez sur un losange pour examiner la case. Les cases conquises sont vertes, votre position est dorée.
    « Rejoindre » emprunte le plus court chemin conquis. Chaque liaison prend un jour.
    Le bouton « Retour » donne accès à tous les lieux conquis, même cachés par la brume.
    Chaque étape applique les soins du lieu d’arrivée et la progression des ennemis, sans modifier la lumière.</p>
    <p><b>Vue complète</b> affiche tous les chemins et toutes les cases sans brouillard.
    Cliquez sur un symbole pour lire sa fiche. La portée des attaques reste inchangée.
    Avant la première action, « Générer » permet d’enchaîner les cartes en un clic.</p>
    <h3>Enclaves et lieux solitaires</h3>
    <p>Un grand biome peut compter jusqu’à ${settings.biome.max} cases.
    Les petites enclaves ont de ${zone.min} à ${zone.max} cases, de ${zone.bonus[0]} à ${zone.bonus[1]} % au-dessus du niveau local.
    Conquérez-les toutes pour gagner ${zone.anima} Anima, ou ${zone.animaForte} à partir de +${zone.seuil} %.</p>
    <p>Les lieux solitaires sont facultatifs, de ${lieu.bonus[0]} à ${lieu.bonus[1]} % au-dessus du niveau local.
    Ils rapportent ${lieu.anima} Anima, ou ${lieu.animaForte} à partir de +${lieu.seuil} %. Un raccourci rejoint la route plus loin.
    Un détour peut conduire à une découverte. Le retour consomme un jour par liaison.</p>
    <h3>Simuler un combat</h3>
    <p>Choisissez l’issue. Les boutons affichent les pertes avant récupération.
    La victoire conquiert la case et repousse le brouillard de 2 crans.
    Une défaite fait perdre 2 crans, une fuite 1 cran. Dans les deux cas,
    vous restez sur la case de départ ou au seuil de la grotte.
    Seule une défaite peut tuer votre entité.</p>
    <h3>Brouillard de guerre</h3>
    <p>Le voile sombre masque les terres inexplorées. La vue s'arrête aux limites du biome.
    Au départ d'un chemin vers une autre région, on distingue sa première étape.
    La lumière et les balises ne permettent pas de voir plus loin dans cette région.</p>
    <p>En surface, les montagnes cachent les salles et les chemins des grottes.
    Les flèches rondes servent uniquement à changer de côté. Le passage est gratuit et réversible.
    Seules les véritables cases comptent dans la progression, avec au moins trois salles par grotte.
    Les grottes solitaires restent des lieux ordinaires.</p>
    <h3>Brume nocive et repos</h3>
    <p>Deux crans de lumière valent une connexion de visibilité, arrondie au
    supérieur. En lisière, survolez un stage pour mieux le lire.</p>
    <p>Deux bandes de brouillard entourent votre armée. Elles s’éloignent
    quand vous gagnez de la lumière et se rapprochent quand vous en perdez.</p>
    <p><b>Niveau 1 · Brouillard épais.</b> Dans la bande proche, les stages
    conquis hors de portée restent visibles en pointillés. Ils servent de repères.
    À zéro lumière, vous pouvez encore agir sur les voisins directs.
    « Repérer les voisins » les rend plus lisibles.</p>
    <p><b>Niveau 2 · Brouillard très épais.</b> Plus loin, les stages et les
    chemins disparaissent. Les repères reviennent quand vous vous rapprochez
    ou que la brume recule. Les balises protègent de la brume nocive.</p>
    <p>À zéro lumière hors refuge, la régénération s’arrête. Une victoire
    vous dégage avant le soin du jour.</p>
    <p>Chaque bataille prend un jour et rend jusqu’à ${settings.regen} PV. Une nuit au repos
    coûte 1 cran avant de rendre jusqu’à ${settings.nightRegen} PV. Les ennemis récupèrent ${settings.enemyRegen} PV
    et gagnent ${settings.dailyXP} XP par jour, à raison de 100 XP par niveau. Leurs blessures
    réduisent les pertes prévues, leur niveau les augmente.</p>
    <h3>Balises et Anima</h3>
    <p>Une balise libérée protège son stage et ses voisins directs,
    même loin de votre armée. Elle ne dévoile jamais l'autre côté d'une paroi.
    Vous pouvez rejoindre une balise conquise même au-delà de votre horizon.</p>
    <p>Chaque balise donne 1 Anima une seule fois. Cliquez sur le compteur pour soigner 50 PV ou restaurer
    votre état avant la dernière défaite. Les deux fonctionnent dans le brouillard.</p>
    <p>Cette simulation est indépendante de la sauvegarde du jeu. Recharger
    la page crée une nouvelle expédition.</p>`,closeButton);
}
modal.addEventListener('click',e=>{
  const button=e.target.closest('button'),choice=button?.dataset.choice;
  if (!choice) return;
  modal.close();
  if (choice==='start') start();
  if (choice==='travel') travel(game.nodes[Number(button.dataset.return)]);
  if (choice==='heal'||choice==='restore') spend(choice);
  if (choice==='giveUp') { game.ended='defeat'; render(); showEnd(); }
});
$('anima').onclick=()=>showAnima();
$('night').onclick=passNight;
$('help').onclick=showHelp;
$('restart').onclick=()=>game.ended || (isOverview() && game.day===1) ? start() : dialog('Nouvelle expédition',
  '<p>Remplacer cette partie par une nouvelle carte et repartir avec 100 PV ?</p>',
  '<button data-choice="close">Annuler</button>'+startButton);
$('returns').onclick=()=>{
  const reachable=access();
  const destinations=game.nodes.filter(n=>n.cleared && n!==location() && reachable.has(n.id))
    .sort((a,b)=>reachable.get(a.id)-reachable.get(b.id));
  dialog('Retour vers un lieu conquis',
    '<p>Choisissez une destination. Chaque liaison prend un jour et donne '+settings.dailyXP+' XP aux ennemis.</p>'+
    destinations.map(n=>'<button class="choice" data-choice="travel" data-return="'+n.id+'"><b>'+regions[n.rank].name+
      ' · '+duration(reachable.get(n.id))+'</b><small>'+n.place.title+'</small></button>').join(''),closeButton);
};
$('history').onclick=()=>dialog('Journal de campagne','<ol class="records">'+game.events.map(e=>
  '<li><strong>Jour '+e.day+' · '+e.title+'</strong>'+e.text+'</li>').join('')+'</ol>',closeButton);
const displayLevel=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:2});
function localInfo(n) {
  if (n.extent==='region') return '';
  const solo=n.extent==='solo';
  const type=solo ? 'Solitaire · '+n.trip:'Enclave';
  const prize=solo ? (n.cleared ? 'Lieu exploré':'Victoire'):'Toute l’enclave';
  return '<div class="origin"><strong>'+type+' · +'+n.bonus+' %</strong><br>'+
    regions[n.host].name+' niv. '+n.host+' · '+prize+' +'+reward(n)+' Anima</div>';
}
function details(el,n,{id,active,locked,unknown,name,family,badge,title,status,kind}) {
  if (kind==='Balise') kind+=' · +1 Anima';
  const reachable=access();
  el.insertAdjacentHTML("beforeend",`
  <div class="details" id="${id}" popover aria-labelledby="${id}-title">
    <button class="close" popovertarget="${id}" popovertargetaction="hide" aria-label="Fermer">×</button>
    <h3 class="title" id="${id}-title">${title}</h3>
    <div class="level row">${icon(badge)}${unknown && locked ? "Inconnu":family.name}<span class="rank">Niv. ${displayLevel.format(n.level)}</span></div>
    <div class="desc"><span class="kind">${kind}</span><span>${status}</span></div>
    ${unknown && locked ? '':localInfo(n)}
  </div>`);
  const panel=el.querySelector('.details');
  if (n.cleared && !active) {
    const cost=locked ? '':' · '+duration(reachable.get(n.id));
    panel.insertAdjacentHTML('beforeend','<button data-act="travel">Rejoindre'+cost+'</button>');
    const travel=panel.lastElementChild;
    travel.disabled=locked||!!game.ended;
    travel.setAttribute('aria-label','Rejoindre '+name+cost);
  } else if (!n.cleared && !locked && !game.ended) {
    const actions=document.createElement('div');
    actions.className='outcomes';
    for (const [act,label] of Object.entries(outcomes)) {
      const loss=damage(n,act);
      const b=document.createElement('button');
      b.dataset.act=act;
      b.innerHTML=label+'<small>−'+loss+' PV</small>';
      b.setAttribute('aria-label',label+' · '+name+' · perte de '+loss+' PV');
      const nextHere=act==='win'?n:location();
      const lit=act==='win'||sheltered(nextHere)||game.light>(act==='lose'?2:1);
      const left=game.hp-loss;
      const end=left&&lit ? Math.min(100,left+settings.regen):left;
      b.title=label+' · '+(end ? end+' PV après récupération' :
        game.anima?'Entité perdue, Réminiscence possible':'Fin de la partie')+
        (game.restore?' · Remplace la Réminiscence précédente':'');
      actions.append(b);
    }
    panel.append(actions);
  }
}
function update(completed) {
  $('day').textContent='Jour '+game.day;
  $('hp').textContent=game.hp+' / 100 PV';
  $('life').style.width=game.hp+'%';
  $('regen').textContent=inFog()||game.ended?'0 PV/j':'+'+settings.regen+' PV/j';
  $('count').textContent=game.anima;
  $('anima').setAttribute('aria-label','Anima disponibles : '+game.anima);
  $('anima').disabled=$('night').disabled=!!game.ended;
  const safeNight=game.light>1 || sheltered(location());
  const nightGain=safeNight ? Math.min(100-game.hp,settings.nightRegen):0;
  $('rest').textContent=game.ended?'':(!safeNight?'Aucun soin':nightGain?'+'+nightGain+' PV':'');
  $('night').title=(game.light?'−1 cran de lumière · ':'')+'+'+nightGain+' PV · +'+settings.dailyXP+' XP ennemie';
  $('enemy').textContent='Ennemis niv. '+enemyLevel();
  $('enemyXP').textContent=(game.xp%100)+' / 100 XP · +'+settings.dailyXP+' par jour';
  $('progress').textContent=completed+' / '+(game.nodes.length-1)+' conquis';
  const event=game.events[0];
  $('event').textContent=game.ended ? game.ended==='victory'?'Trône conquis':'Expédition terminée' : event.title;
  $('message').textContent=event.text;
}
return { start, update, details, battle, arrive, tiles };
};
mountCampaignMap(document.body,createPreview);
