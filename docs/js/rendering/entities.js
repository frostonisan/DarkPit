import { DEFAULT_DEAD_SPRITE } from '../data/entityVisuals.js';
import { ALPHA_PALETTES, createAlphaAppearance } from './alphaAppearance.js';
import { loadFromLocalStorage } from '../storage/valueStorage.js';
import { entitesNest } from '../data/entityNest.js';
import { CreateATBEntity } from './timers.js';
import { createLifeBars } from './lifeBars.js';
import { createMovementCounter } from './resourceCounters.js';
import { flushCombatDisplay } from "./displayBatch.js";
import { getBattleTargetAttack, updateEntityAttackTargetDisplay } from './hud.js';
import { updateRoleInDOM, applyCombatProfileView, applyCommanderBadge } from './combatProfile.js';

import { entitySizeInCells } from '../board/model.js';
import { applyEntitySizeVisual } from './footprints.js';
import { calibrateEntityVisuals } from "./popups.js";
import { getOriginalCombatSide } from '../combat/control.js';
import { setEntityFacing } from './entityFacing.js';
import { setTimeout } from '../combat/clock.js';
import { cachedResourceImage, cachedResourceUrl, loadResource, playCachedGif, resourceKey } from "../data/loaderList.js";
import { determineClasse } from '../combat/attackResolution.js';

import { attackDetails } from "../data/attackList.js";
import { resolveAttackDefinitionForEntity } from "../combat/attackResolution.js";

import { syncEntityAuras, cleanupEntityAuras } from './auras.js';

import { assertEntityType, getBattleEntityDomId, getBattleEntityElement } from '../entities/identity.js';

function stopDeadEntityAnimations(entite) {
  flushCombatDisplay();
  const entityBox = document.getElementById(`Box_Entite_${entite.id}`);
  if (!entityBox) return;

  cleanupEntityAuras(entite);

  entityBox.querySelectorAll('[id^="auraContainer_"], .aura-container').forEach((aura) => {
    aura.replaceChildren();
    aura.setAttribute('aria-hidden', 'true');
  });

  if (typeof entityBox.getAnimations === 'function') {
    entityBox.getAnimations({ subtree: true }).forEach((animation) => {
      const target = animation.effect?.target;
      if (target?.closest?.('.effects-container')) return;
      animation.cancel();
      if (target?.style) {
        target.style.setProperty('animation', 'none', 'important');
        target.style.setProperty('transition', 'none', 'important');
      }
    });
  }

  entityBox.querySelectorAll(
    `[id^="Animationsprite_${entite.id}"], #DragSprite_${entite.id}, #spriteCanvas_${entite.id}`
  ).forEach((element) => {
    element.style.setProperty('animation', 'none', 'important');
    element.style.setProperty('transition', 'none', 'important');
  });
}

function forceDeadEntityOpacity(entite, entityBox, container, canvas = null) {
  const animationSprite = document.getElementById(`Animationsprite_${entite.id}`);
  const spriteContainer = document.getElementById(`spriteContainer_${entite.id}`);

  [entityBox, spriteContainer, animationSprite, container, canvas]
    .filter(Boolean)
    .forEach((element) => {
      element.style.setProperty('opacity', '1', 'important');
      element.style.setProperty('visibility', 'visible', 'important');
    });
}

async function paintCorpse(canvas, source) {
  const context = canvas.getContext('2d');
  if (!context) return;
  try {
    // Dessin synchrone dès que le chargeur a décodé l'image du niveau.
    const image = cachedResourceImage(source) || (await loadResource(source)).image;
    if (!canvas.isConnected) return;
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
  } catch (error) {
    if (!canvas.isConnected) return;
    console.warn('[Combat] Sprite de cadavre indisponible', source, error);
    if (resourceKey(source) !== resourceKey(DEFAULT_DEAD_SPRITE)) {
      return paintCorpse(canvas, DEFAULT_DEAD_SPRITE);
    }
  }
}

export function stabilizeDeadEntityVisual(entite, { playDeathBlood = false } = {}) {
  if (!entite) return null;

  entite.isDEAD = true;
  entite.statut = ['dead'];
  if (entite?.stats?.HP) entite.stats.HP.current = 0;

  const entityBox = document.getElementById(`Box_Entite_${entite.id}`);
  const container = document.getElementById(`DragSprite_${entite.id}`);
  if (!container) {
    console.warn(`⚠️ Aucun conteneur trouvé pour l'entité ${entite.id}`);
    return null;
  }

  // Une fois le canvas du cadavre créé, il devient immuable. Les mises à jour
  // du loot et du glitter ne doivent plus toucher à son DOM ni à ses animations.
  let canvas = document.getElementById(`spriteCanvas_${entite.id}`);
  const alreadyCanonical = canvas?.classList.contains('dead-sprite')
    && canvas.width === 603
    && canvas.height === 328;

  if (alreadyCanonical) {
    forceDeadEntityOpacity(entite, entityBox, container, canvas);
    return canvas;
  }

  stopDeadEntityAnimations(entite);

  entityBox?.classList.remove('dead', 'corpse', 'no-animation');
  if (entityBox) {
    entityBox.dataset.dead = 'true';
    entityBox.style.pointerEvents = '';
  }

  container.classList.remove('hb', 'dead', 'hbox');
  const spriteImg = document.getElementById(`sprite_${entite.id}`);
  spriteImg?.remove();

  canvas?.remove();
  canvas = document.createElement('canvas');
  canvas.id = `spriteCanvas_${entite.id}`;
  canvas.className = `dead-sprite ${entite.class} side-${entite.side} dead hbox`;
  canvas.width = 603;
  canvas.height = 328;
  container.appendChild(canvas);

  void paintCorpse(canvas, getEntitySpriteSource(entite));

  forceDeadEntityOpacity(entite, entityBox, container, canvas);

  const animationSprite = document.getElementById(`Animationsprite_${entite.id}`);
  animationSprite?.classList.add('dead');
  animationSprite?.classList.remove('no-animation');

  getBattleEntityElement(entite)?.classList.remove('dead', 'hbox');

  let effectsContainer = document.getElementById(`effectsContainer_${entite.id}`);
  if (!effectsContainer) {
    const effectsHost = entityBox?.querySelector(':scope > .drag-box') || container;
    effectsContainer = document.createElement('div');
    effectsContainer.id = `effectsContainer_${entite.id}`;
    effectsContainer.className = 'effects-container';
    effectsHost.appendChild(effectsContainer);
  }

  if (playDeathBlood) {
    document.getElementById(`bloodEffect_${entite.id}`)?.remove();
    const bloodGif = document.createElement('img');
    playCachedGif(bloodGif, './media/assets/effects/death-blood.gif');
    bloodGif.className = 'effect-vfx blood';
    bloodGif.id = `bloodEffect_${entite.id}`;
    effectsContainer.appendChild(bloodGif);
    setTimeout(() => bloodGif.remove(), 1000);
  }

  return canvas;
}

export function getEntitySpriteSource(entite) {
    const dead = entite?.isDEAD === true || entite?.statut?.includes?.('dead')
      || Number(entite?.stats?.HP?.current ?? 0) <= 0;
    return dead ? entite.deadsprite || entite.DeadSprite || DEFAULT_DEAD_SPRITE : entite.sprite;
}

// Une image de secours appartient à cette vue seulement. Le sprite de la
// sauvegarde et celui de la prochaine entrée dans le niveau restent intacts.
function drawPortraitBadge(ctx, image) {
    const size = Math.min(image.naturalWidth, image.naturalHeight);
    ctx.save();
    try {
        ctx.beginPath();
        ctx.arc(250, 250, 238, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(image, (image.naturalWidth - size) / 2, (image.naturalHeight - size) / 2,
            size, size, 0, 0, 500, 500);
        ctx.strokeStyle = '#d7b77d';
        ctx.lineWidth = 22;
        ctx.stroke();
    } finally { ctx.restore(); }
}

export function createEntiteInDOM(entite, { spriteImage = null, loadingLevel = false, commanderId } = {}) {
    entite.sizeInCells = entitySizeInCells(entite);
    // console.log('// EXEC createEntiteInDOM');

    assertEntityType(entite);
    determineClasse(entite);

    const entityStartsDead =
      entite?.isDEAD === true ||
      entite?.statut?.includes?.("dead") ||
      Number(entite?.stats?.HP?.current ?? 0) <= 0;

    if (entityStartsDead) {
      entite.isDEAD = true;
      entite.isSurprised = false;
      entite.statut = ["dead"];
      if (entite?.stats?.HP) entite.stats.HP.current = 0;
      cleanupEntityAuras(entite);
    }

    const entiteBox = document.createElement('div');
    entiteBox.id = `Box_Entite_${entite.id}`;
    entiteBox.className = `entite-box side-${entite.side} role-${entite.role}`;
    if (entityStartsDead) {
      entiteBox.dataset.dead = 'true';
    }
    entiteBox.setAttribute( "data-position", entite.position || `hex_${15 + entite.id - 2}`);
    // entiteBox.draggable = !entityStartsDead;
    if (!entityStartsDead) {
      entiteBox.addEventListener('dragstart', event => event.dataTransfer.setData('text', entiteBox.id));
    }
    updateRoleInDOM(entite, entiteBox);

	const castAnimation = document.createElement('div');
    castAnimation.id = `Cast_Animation_${entite.id}`;
    castAnimation.className = `cast-animation-container`;
	entiteBox.appendChild(castAnimation);

    const dragBox = document.createElement('div');
    dragBox.className = 'drag-box';
    dragBox.draggable = !entityStartsDead;
    if (!entityStartsDead) {
      dragBox.addEventListener('dragstart', event => {
          event.dataTransfer.setData('text', entiteBox.id);
          console.log('Started dragging:', entiteBox.id);
      });
    }

    let entityDiv = document.createElement('div');
    entityDiv.id = getBattleEntityDomId(entite);
    entityDiv.dataset.entityId = entite.id;
    entityDiv.className = `entitesContainer ${entite.type} ${entite.side}`;
	entityDiv.dataset.entityclasse = `${entite.classe}`;
    applyCombatProfileView(entityDiv, entite);
	entityDiv.dataset.entityType = entite.type;
    const initialAttack = getBattleTargetAttack(entite);
    if (initialAttack) {
        entityDiv.dataset.attackFunction = initialAttack.combatFunction;
        entityDiv.dataset.attackDomain = initialAttack.attackTarget[0] === 'hexa' ? 'invocateur'
            : initialAttack.deadTarget?.includes('yes') ? 'necro' : 'combattant';
    }

    let spriteContainer = document.createElement('div');
    spriteContainer.id = `spriteContainer_${entite.id}`;
    const layoutSide = getOriginalCombatSide(entite);
    spriteContainer.className = `sprite-container ${layoutSide}`;
    if (entite.summonOrigin?.critical) spriteContainer.classList.add('summon-critical');
    spriteContainer.dataset.dropable = 'true';
    spriteContainer.dataset.entityId = entite.id;

    let effectsContainer = document.createElement('div');
    effectsContainer.id = `effectsContainer_${entite.id}`;
    effectsContainer.className = 'effects-container';
    dragBox.appendChild(effectsContainer);

    let imgSide = document.createElement('div');
    imgSide.id = `imgContainer_${entite.id}`
    imgSide.className = `img-container img-side-${entite.side} ${entite.type}`;
    setEntityFacing(entiteBox, imgSide, layoutSide, entite.side);
    if (!entityStartsDead && entite.isSurprised === true) {
      imgSide.classList.add('surprised');
    }
    spriteContainer.appendChild(imgSide);

// SPRITE ENTITE - Conteneur d'animation
let spriteAnimation = document.createElement('div');
spriteAnimation.id = `Animationsprite_${entite.id}`;
spriteAnimation.className = entityStartsDead
  ? `animation-sprite ${entite.class} side-${entite.side} dead`
  : `animation-sprite ${entite.class} side-${entite.side}`;
imgSide.appendChild(spriteAnimation);

// Création de la div .sprite
let spriteDiv = document.createElement('div');
spriteDiv.className = `sprite side-${entite.side} ${entite.class} hb iddle`;
spriteDiv.id = `DragSprite_${entite.id}`;
spriteDiv.dataset.dropable = 'true';
spriteDiv.dataset.entityId = entite.id;
spriteDiv.setAttribute('draggable', entityStartsDead ? 'false' : 'true');
if (entityStartsDead) spriteDiv.classList.remove('hb');

// Aura Conteneur 
let AuraContainer = document.createElement('div');
AuraContainer.id = `auraContainer_${entite.id}`;
AuraContainer.className = `aura-container side-${entite.side} ${entite.class}`;
spriteAnimation.appendChild(AuraContainer);

// Création du canvas
let canvas = document.createElement('canvas');
canvas.id = `spriteCanvas_${entite.id}`;
canvas.width = entityStartsDead ? 603 : 500;
canvas.height = entityStartsDead ? 328 : 500;
canvas.className = entityStartsDead
  ? `dead-sprite ${entite.class} side-${entite.side} dead hbox`
  : `sprite-canvas side-${entite.side} ${entite.class}`;

// Ajout du canvas dans la div .sprite
spriteDiv.appendChild(canvas);
if (entite.isAlpha) {
    let palette;
    try { palette = loadFromLocalStorage(ALPHA_PALETTES, {})?.[entite.class]; }
    catch { console.warn('Palette Alpha illisible, utilisation des couleurs par défaut.'); }
    createAlphaAppearance(spriteDiv, canvas)(palette);
    entiteBox.dataset.alpha = 'true';
}

// Le canvas rejoint immédiatement l'arbre de l'entité. Aucun timer n'est
// nécessaire : l'arbre complet sera connecté lorsque entiteBox rejoindra body.
spriteAnimation.appendChild(spriteDiv);

// Réutiliser immédiatement une image décodée, sans modifier les gestionnaires
// de l'image du cache partagée par plusieurs créatures de la même classe.
const ctx = canvas.getContext('2d');
const spriteSource = getEntitySpriteSource(entite);
spriteImage ||= cachedResourceImage(spriteSource);

function drawSprite(image, portrait = false) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (portrait) {
        drawPortraitBadge(ctx, image);
        canvas.dataset.spriteFallback = 'portrait';
        canvas.setAttribute('aria-label', entite.name);
        canvas.style.aspectRatio = '1';
    } else {
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        // Le tampon reste carré pour les effets. La largeur CSS automatique suit le PNG.
        if (!entityStartsDead) canvas.style.aspectRatio = `${image.naturalWidth} / ${image.naturalHeight}`;
    }
    if (!entityStartsDead) {
        const syncAuras = () => {
            if (!AuraContainer.isConnected) return;
            try {
                syncEntityAuras(entite, AuraContainer);
            } catch (error) {
                console.error(`Synchronisation des auras impossible pour ${entite.id}`, error);
            }
        };
        if (AuraContainer.isConnected) syncAuras();
        else queueMicrotask(syncAuras);
    }
    return { loaded: true, canvas, image, portrait };
}

async function paintSprite() {
    if (!ctx) return { loaded: false, canvas, error: 'Contexte 2D indisponible' };
    try {
        if (!spriteSource) throw new Error('Sprite non défini');
        if (spriteImage?.complete && spriteImage.naturalWidth > 0
            && spriteImage.src === resourceKey(cachedResourceUrl(spriteSource))) {
            return drawSprite(spriteImage);
        }
        // Au chargement, la tentative après un échec du préchargement est
        // mutualisée par URL et bornée par le délai du chargeur de ressources.
        if (loadingLevel) return drawSprite((await loadResource(spriteSource)).image);
        const image = new Image();
        image.fetchPriority = 'high';
        await new Promise((resolve, reject) => {
            image.onload = resolve;
            image.onerror = () => reject(new Error(`Image inaccessible : ${spriteSource}`));
            image.src = cachedResourceUrl(spriteSource);
        });
        return drawSprite(image);
    } catch (error) {
        if (!loadingLevel) {
            console.error(`Dessin du sprite impossible pour ${entite.id}`, error);
            return { loaded: false, canvas, error: error.message };
        }
        console.warn('[LevelLoader] Sprite indisponible', entite.name, spriteSource, error);
    }

    const model = entitesNest.find(entry => entry.serial === entite.serial);
    const standard = entityStartsDead ? DEFAULT_DEAD_SPRITE : model?.sprite;
    if (standard && (!spriteSource || resourceKey(standard) !== resourceKey(spriteSource))) {
        try {
            return drawSprite((await loadResource(standard)).image);
        } catch (error) {
            console.warn('[LevelLoader] Sprite du catalogue indisponible', standard, error);
        }
    }
    // Ne jamais afficher une créature vivante à la place d'un cadavre.
    const portrait = !entityStartsDead && (cachedResourceImage(entite.portrait) || cachedResourceImage(model?.portrait));
    if (portrait) {
        try {
            return drawSprite(portrait, true);
        } catch (error) {
            console.warn('[LevelLoader] Portrait indisponible', entite.name, error);
        }
    }
    return { loaded: false, canvas, error: 'Image indisponible' };
}

const spriteReady = paintSprite();
// SPRITE TARGET INFOS
 let TargetInfos = document.createElement('div');
 TargetInfos.id = `TargetInfos_${entite.id}`; 
 TargetInfos.className = `TargetInfos ${entite.classe}`;
  imgSide.appendChild(TargetInfos);

    entityDiv.appendChild(spriteContainer);

    let hudIngame = document.createElement('div');
    hudIngame.id = `hudIngame_${entite.id}`;
    hudIngame.className = `hud-ingame ${entite.side}`;

// ROLE HUD
	const roleTypeClasses = entite.type;
	let roleContainer = document.createElement('div');
    roleContainer.id = `roleContainer_${entite.id}`;
    roleContainer.className = `role-img-container ${roleTypeClasses} ${entite.side}`;
    if (layoutSide === 'A' && !entite.summonOrigin) applyCommanderBadge(roleContainer, entite, commanderId);
    hudIngame.appendChild(roleContainer);
		
    let roleImg = document.createElement('div');
    roleImg.id = `role-img_${entite.id}`; 
    roleImg.alt =`${entite.name} est un ${entite.role}`; 
    roleImg.className = `role-img role-${entite.role} ${roleTypeClasses}`;
    roleContainer.appendChild(roleImg);

    let roleImgHud = document.createElement('div');
    roleImgHud.className = `role-img-hud ${roleTypeClasses}`;
   	roleContainer.appendChild(roleImgHud);
	
const levelDiv = document.createElement("div");
levelDiv.className = "entity-level hu";
levelDiv.dataset.entityId = entite.id;
levelDiv.textContent = `${entite.level?.current ?? entite.level ?? 1}`;

hudIngame.appendChild(levelDiv);
	
// TARGET HUD	
	let TargetroleContainer = document.createElement('div');
    TargetroleContainer.id = `TargetroleContainer_${entite.id}`;
    TargetroleContainer.className = `target-role-img-container ${entite.type} ${entite.side} ${entite.classe}`;
    hudIngame.appendChild(TargetroleContainer);
	
	let TargetImg = document.createElement('div');
	TargetImg.className = `target-picto-hud ${entite.classe}`;
    TargetroleContainer.appendChild(TargetImg);
	
    let TargetroleImg = document.createElement('div');
    TargetroleImg.id = `Targetrole-img_${entite.id}`; 
    TargetroleImg.alt =`${entite.name} est un ${entite.role}`; 
    TargetroleImg.className = `role-img role-${entite.role} ${entite.type}`;
    TargetroleContainer.appendChild(TargetroleImg);

	let TargetRoleImgHud = document.createElement('div');
	TargetRoleImgHud.className = `targetrole-img-hud ${entite.type}`;
	TargetroleContainer.appendChild(TargetRoleImgHud);

// 🩸🛡️ Création du conteneur principal
const healthBarContainer = document.createElement('div');
healthBarContainer.className = 'health-bar-container';

// Création de la barre de vie + d’armure combinée
const lifeBarsContainer = createLifeBars(entite);
if (lifeBarsContainer) {
  healthBarContainer.appendChild(lifeBarsContainer);
}

    let entityPopUpTop = document.createElement('div');
    entityPopUpTop.id = `PopUp_${entite.id}`;
    entityPopUpTop.className = 'pop-up-txt';
    entityDiv.appendChild(entityPopUpTop);
	  let entityPopDown = document.createElement('div');
    entityPopDown.id = `PopDow_${entite.id}`;
    entityPopDown.className = 'pop-down-txt';
    entityDiv.appendChild(entityPopDown);
		
    let statusBar = document.createElement('div');
    statusBar.id = `statusBar_${entite.id}`;
    statusBar.className = `status-bar ${entite.type}`;
    hudIngame.appendChild(statusBar);
	
const movementCounter = createMovementCounter(entite);
if (movementCounter) {
  statusBar.appendChild(movementCounter);
}

statusBar.appendChild(healthBarContainer);
	const atbUI = CreateATBEntity(entite);
	statusBar.appendChild(atbUI);
	
	currentAttackTimers(entite, hudIngame);
	
    entiteBox.appendChild(hudIngame);
    entiteBox.appendChild(dragBox);
    dragBox.appendChild(entityDiv);
    updateEntityAttackTargetDisplay(entite);
    document.body.appendChild(entiteBox);
    applyEntitySizeVisual(entite);
    calibrateEntityVisuals(spriteDiv, spriteContainer.parentElement, entityPopUpTop, entityPopDown,
      { auraHost: AuraContainer, effectsHost: effectsContainer });
    if (entityStartsDead) {
      setTimeout(() => {
        if (entiteBox.isConnected && (entite.isDEAD || entite.statut?.includes('dead')
            || Number(entite.stats?.HP?.current) <= 0)) {
          stabilizeDeadEntityVisual(entite, { playDeathBlood: false });
        }
      }, 60);
    }

    return { element: entiteBox, canvas, spriteReady };
}

function currentAttackTimers(entite, container) {
    const attackTimers = document.createElement('div');
    attackTimers.id = `attackTimers_${entite.id}`;
    attackTimers.className = 'attaque-timers';

    const visualGroup = document.createElement('div');
    visualGroup.className = `active-attack-visual ${entite.classe}`;

    const attack = resolveAttackDefinitionForEntity(
        entite,
        entite.currentAttackId || entite.attacks?.[0],
        attackDetails
    );
    const currentAttackImage = document.createElement('img');
    currentAttackImage.id = `currentAttackImage_${entite.id}`;
    currentAttackImage.className = 'attack-image';
    currentAttackImage.src = cachedResourceUrl(attack?.attackAsset
    ? `${attack.attackAsset}-ld.jpg`
    : '');
    currentAttackImage.alt = attack?.displayName || '';
    visualGroup.appendChild(currentAttackImage);

    const timingsWrapper = document.createElement('div');
    timingsWrapper.className = 'active-attack-timings';

    const attackBarContainer = document.createElement('div');
    attackBarContainer.className = 'attack-bar-container';

    const attackBarFill = document.createElement('div');
    attackBarFill.id = `currentAttackBar_${entite.id}`;
    attackBarFill.className = `attack-bar-fill empty ${entite.classe}`;
    attackBarFill.style.width = '0%';

    attackBarContainer.appendChild(attackBarFill);

    const timerGroup = document.createElement('div');
    timerGroup.className = 'active-attack-text';

    const makeTimerBlock = (idSuffix, label) => {
        const div = document.createElement('div');
        div.id = `${idSuffix}_${entite.id}`;
        div.className = 'attaque-timers-active';
        div.innerHTML = `${label} :<br>0.0 / 0.0s`;
        return div;
    };

    const timerBlocks = {
        cooldown: makeTimerBlock('cooldownDisplay', 'Cooldown'),
        preparation: makeTimerBlock('preparationTimer', 'Preparation'),
        execution: makeTimerBlock('executionTimer', 'Execution'),
        recovery: makeTimerBlock('recoveryTimer', 'Recovery'),
    };
	
const battlePreparationDiv = document.createElement('div');
battlePreparationDiv.classList.add('battle-timer-display');
battlePreparationDiv.id = `battlePreparation_${entite.id}`;
battlePreparationDiv.textContent = '...'; // contenu temporaire ou vide

timerBlocks.Battlepreparation = battlePreparationDiv;
    // timerGroup.appendChild(timerBlocks.cooldown);
timerGroup.appendChild(timerBlocks.Battlepreparation);
    // timerGroup.appendChild(timerBlocks.execution);
    // timerGroup.appendChild(timerBlocks.recovery);

    // 🔄 Changement ici : on ajoute timerGroup dans attackBarContainer
    attackBarContainer.appendChild(timerGroup);
    timingsWrapper.appendChild(attackBarContainer);
    visualGroup.appendChild(timingsWrapper);
    attackTimers.appendChild(visualGroup);
    container.appendChild(attackTimers);
}

export {
  createMovementCounter, createArmorCounter, createFadedLifeCounter, createExtraLifeCounter,
  createEternalLifeCounter, createLifeCounter,
} from './resourceCounters.js';

export { createHPCounter, createLifeBars } from './lifeBars.js';

export { CreateATBEntity } from './timers.js';
