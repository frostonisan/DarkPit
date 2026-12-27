import { applyCombatProfileView, IngameListingFocus } from './combatProfile.js';
import { updateMovementDisplay } from './movementCounter.js';
import {
  setDisplayStyle as setTimerStyle, setDisplayText as setTimerText, setDisplayClass as setTimerClass,
  toggleDisplayClass as toggleTimerClass, setDOMAttribute, setDOMText, replaceDOMClassGroup,
} from "./displayBatch.js";
import { readTimerDisplayState } from "../combat/timerState.js";
import { updateSpectralTimingFeedback } from './timers.js';
import { getOpenViewRoots } from '../ui/viewRoots.js';

import { showDamagePopup } from "./popups.js";
import { setTimeout } from "../combat/clock.js";
import { entites } from '../entities/battleRoster.js';
import { attackDetails } from "../data/attackList.js";

import { EffectMessage } from './effectFeedback.js';

import { isNonLordCombatant, getBattleEntityElement } from '../entities/identity.js';
import {
  subscribeAttackSelection, readEntityCombatProfile, resolveAttackDefinitionForEntity, resolveEntityAttackDisplayName
} from "../combat/attackResolution.js";
import { getEntityCombatDetails } from '../storage/combatLedger.js';
import { acceptsSelectedTarget } from "../combat/targeting.js";
import { AttackerSbireTargetPriority, AllySbireTargetPriority } from "../combat/roles.js";
import { calculateHexes } from '../board/hexRegistry.js';

export {
  DRAG_HELPER_CLEANUP_EVENT, isDragDropActive, clearDragTransientHelpers, beginDragHelperCleanup,
  endDragHelperCleanup, bindDragHelperCleanupGuards,
} from "../ui/drag.js";

// Combat HUD and entity counters.
// TIMERS ENTITES
const attackTimerViews = new WeakMap();
let timerNodes = new WeakMap();
function timerNode(entity, id) {
  let nodes = timerNodes.get(entity);
  if (!nodes) timerNodes.set(entity, nodes = new Map());
  const node = nodes.get(id);
  // Editor rebuilds, revival and F5 can replace the whole entity DOM.
  if (node?.isConnected && node.id === id && node.ownerDocument === document) return node;
  const current = document.getElementById(id);
  if (current) nodes.set(id, current);
  else nodes.delete(id);
  return current;
}
export function updateTimerDisplay(entite, timerView = readTimerDisplayState(entite)) {
  try {
  if (timerView.skip) return;
  const hudNode = id => timerNode(entite, id);
  if (timerView.search) {
    const recovering = timerView.recovering;
    const percent = timerView.atbPercent;
    for (const prefix of ['atbFill_', 'HUATBfill_', 'scanATBFill_']) {
      const bar = hudNode(prefix + entite.id);
      setTimerStyle(bar, 'width', `${percent}%`);
    }
    const speed = hudNode(`SpeedInterface_${entite.id}`);
    toggleTimerClass(speed, 'preparation', false);
    toggleTimerClass(speed, 'execution', false);
    toggleTimerClass(speed, 'recuperation', recovering);
    const bar = hudNode(`currentAttackBar_${entite.id}`);
    if (bar) {
      setTimerStyle(bar, "width", '0%');
      setTimerClass(bar, 'attack-bar-fill empty');
    }
    return;
  }
  const updateElementTextContent = (elementId, text) => {
    const element = hudNode(elementId);
    setTimerText(element, text);
};
// ✅ Classes d'état sur la SpeedInterface : preparation / execution / recuperation
const speedInterface = hudNode(`SpeedInterface_${entite.id}`);
if (speedInterface) {
  const isPreparation = (Number(entite.preparationTime) || 0) > 0;
  const isExecution = (Number(entite.executionTime) || 0) > 0;
  const isRecuperation = (Number(entite.recoveryTime) || 0) > 0 && !isExecution;

  toggleTimerClass(speedInterface, "preparation", isPreparation);
  toggleTimerClass(speedInterface, "execution", isExecution);
  toggleTimerClass(speedInterface, "recuperation", isRecuperation);
}
    const updateATBFill = (percent) => {
        const atbFillElement = hudNode(`atbFill_${entite.id}`);
        if (atbFillElement) {
            setTimerStyle(atbFillElement, "width", `${percent}%`);
        }
    };

    if (timerView.atbPercent !== null) updateATBFill(timerView.atbPercent);
    if (timerView.attackExecuted !== null) {
        toggleTimerClass(hudNode(`currentAttackImage_${entite.id}`), 'attack-executed', timerView.attackExecuted);
    }
    if (timerView.runaway) return;

// === 🟥 JAUGE ATTAQUE ===
const updateCurrentAttackBar = () => {
   const el = hudNode(`currentAttackBar_${entite.id}`);
    if (!el) return;

    if (!entite.currentAttack) return;

    const { preparationTime, executionTime, recoveryTime } = entite.currentAttack;

    // Préparation → remplissage jaune
if (entite.preparationTime > 0) {
  const percent = ((preparationTime - entite.preparationTime) / preparationTime) * 100;
  setTimerStyle(el, "width", `${Math.min(100, percent)}%`);
  setTimerClass(el, 'attack-bar-fill preparation');

  return;
}

// Exécution → full bar rouge
if (entite.executionTime > 0) {
    setTimerStyle(el, "width", '100%');
    setTimerClass(el, 'attack-bar-fill execution');

    const execTime = Number(entite.executionTime) || 0;
    const execMax = Number(entite.currentAttack?.executionTime) || 1;
    const ratio = Math.max(0, Math.min(1, execTime / execMax));
    const duration = 0.05 + (1.5 - 0.05) * ratio;
setTimerStyle(el, "animationDuration", `${duration}s`);

    return;
}
    //Récupération → vidange verte
    if (entite.recoveryTime > 0) {
		
        // const percent = (entite.recoveryTime / recoveryTime) * 100;
        // setTimerStyle(el, "width", `${Math.max(0, percent)}%`);
        setTimerClass(el, 'attack-bar-fill recovery');
        return;
    }

    // Par défaut (aucune phase en cours)
    setTimerStyle(el, "width", '0%');
    setTimerClass(el, 'attack-bar-fill empty');
};

    // === 🟨 AFFICHAGE DES TIMERS ===
  // Combat has already advanced before this read-only presentation call.
  // The isolated simulator does not need timer text or attack-name resolution.
  if (window.__combatSimulation === true) {
    updateCurrentAttackBar();
    return;
  }
  updateElementTextContent(`speedTimer_${entite.id}`, `ATB : ${isNaN(entite.speedTimer) ? "0.0" : (entite.speedTimer / 1000).toFixed(1)}s`);

const prepTime = isNaN(entite.preparationTime) ? 0 : (entite.preparationTime / 1000).toFixed(1);
const execTime = isNaN(entite.executionTime) ? 0 : (entite.executionTime / 1000).toFixed(1);
const attackDisplayName = resolveEntityAttackDisplayName(
  entite,
  entite.currentAttackId || entite.attacks?.[0],
  attackDetails
);

const battlePrepEl = hudNode(`battlePreparation_${entite.id}`);
if (battlePrepEl) {
  let view = attackTimerViews.get(battlePrepEl);
  if (!view || view.name.parentNode !== battlePrepEl || view.preparation.parentNode !== battlePrepEl || view.execution.parentNode !== battlePrepEl) {
    battlePrepEl.innerHTML = `
      <span class="timer-activeattack attackname"></span>
      <span class="timer-activeattack preparation" id="attackPrep_${entite.id}"></span>
      <span class="timer-activeattack execution" id="attackExec_${entite.id}" style="display: none;"></span>
    `;
    view = { name: battlePrepEl.querySelector('.attackname'), preparation: battlePrepEl.querySelector('.preparation'),
      execution: battlePrepEl.querySelector('.execution'), label: null };
    attackTimerViews.set(battlePrepEl, view);
  }
  if (view.label !== attackDisplayName) { view.name.innerHTML = attackDisplayName; view.label = attackDisplayName; }
  setTimerText(view.preparation, `${prepTime}s`);
  setTimerText(view.execution, `${execTime}s`);
}

const prepCurrent = isNaN(entite.preparationTime) ? 0 : (entite.preparationTime / 1000).toFixed(1);
const prepMax = entite.currentAttack?.preparationTime ? (entite.currentAttack.preparationTime / 1000).toFixed(1) : '0.0';
updateElementTextContent(`preparationTimer_${entite.id}`, `Preparation: ${prepCurrent} / ${prepMax}s`);

const execCurrent = isNaN(entite.executionTime) ? 0 : (entite.executionTime / 1000).toFixed(1);
const execMax = entite.currentAttack?.executionTime ? (entite.currentAttack.executionTime / 1000).toFixed(1) : '0.0';
updateElementTextContent(`executionTimer_${entite.id}`, `Execution: ${execCurrent} / ${execMax}s`);

const cooldownCurrent = isNaN(entite.cooldownTimer) ? 0 : (entite.cooldownTimer / 1000).toFixed(1);
const cooldownMax = entite.currentAttack?.cooldown ? (entite.currentAttack.cooldown / 1000).toFixed(1) : '0.0';
updateElementTextContent(`cooldownDisplay_${entite.id}`, `Cooldown: ${cooldownCurrent} / ${cooldownMax}s`);

const recoveryCurrent = isNaN(entite.recoveryTime) ? 0 : (entite.recoveryTime / 1000).toFixed(1);
const recoveryMax = entite.currentAttack?.recoveryTime ? (entite.currentAttack.recoveryTime / 1000).toFixed(1) : '0.0';
updateElementTextContent(`recoveryTimer_${entite.id}`, `Recovery: ${recoveryCurrent} / ${recoveryMax}s`);

updateCurrentAttackBar();

const prepSpan = hudNode(`attackPrep_${entite.id}`);
const execSpan = hudNode(`attackExec_${entite.id}`);

if (prepSpan && execSpan) {
  if (entite.preparationTime > 0) {
    setTimerStyle(prepSpan, "display", 'inline');
    setTimerStyle(execSpan, "display", 'none');
  } else if (entite.executionTime > 0) {
    setTimerStyle(prepSpan, "display", 'none');
    setTimerStyle(execSpan, "display", 'inline');
  } else {
    // si aucune des deux phases n'est active
    setTimerStyle(prepSpan, "display", 'none');
    setTimerStyle(execSpan, "display", 'none');
  }
}
  } finally {
    updateSpectralTimingFeedback(entite, id => timerNode(entite, id));
  }
}

const levelBattleStarts = new WeakMap();
const levelBattleDetailStarts = new WeakMap();
const battleTotalKeys = [
    "kills", "deaths", "resurrections", "overkills", "battlesFought",
    "extraLivesUsed", "totalDamage", "totalHeal"
];

export function resetLevelBattleStats(entities) {
    for (const entity of entities) {
        if (!entity) continue;
        levelBattleStarts.set(entity, Object.fromEntries(
            battleTotalKeys.map(key => [key, Math.max(0, Number(entity[key]) || 0)])));
        levelBattleDetailStarts.set(entity, structuredClone(getEntityCombatDetails(entity)));
    }
}

export function getLevelBattleStats(entity) {
    const start = levelBattleStarts.get(entity) || {};
    return Object.fromEntries(battleTotalKeys.map(key => [key,
        Math.max(0, (Number(entity?.[key]) || 0) - (start[key] || 0))]));
}

export function getLevelCombatDetails(entity) {
    const current = getEntityCombatDetails(entity);
    const start = levelBattleDetailStarts.get(entity) || {};
    const delta = (value, baseline) => typeof value === 'string' ? value : value && typeof value === 'object'
        ? Object.fromEntries(Object.entries(value).map(([key, part]) => [key, delta(part, baseline?.[key])]))
        : Math.max(0, (Number(value) || 0) - (Number(baseline) || 0));
    return delta(current, start);
}

function levelBattleValue(counterId, prefix, key, fallback) {
    const id = String(counterId).slice(prefix.length);
    const entity = entites.find(candidate => String(candidate.id) === id);
    return entity ? getLevelBattleStats(entity)[key] : Math.max(0, Number(fallback) || 0);
}

if (typeof window !== "undefined") {
    // Armies can outlive the level DOM. Do not retain its detached HUD through
    // an entity that remains in the player's roster after leaving a stage.
    for (const type of ['stageInterfaceClosing', 'battleStopped', 'battleResolved']) {
        window.addEventListener(type, () => { timerNodes = new WeakMap(); });
    }
    window.addEventListener("entityCombatStatsChanged", ({ detail }) => {
        const entity = detail?.entity;
        if (!entity) return;
        const values = getOpenViewRoots('levelBattleStats');
        if (!values.length) return;
        const levelStats = getLevelBattleStats(entity);
        values.forEach(value => {
            if (String(value.dataset.entityId) === String(entity.id)) {
                setTimerText(value, String(levelStats[value.dataset.levelBattleStat] ?? 0));
            }
        });
    });
}

// KILLS COUNTER
export function updateKillsCounter(killsCounterId, kills) {
    // Récupère l'élément du DOM basé sur l'ID fourni, qui devrait être de la forme "Kills_<sbireId>"
    const killsCounterElement = document.getElementById(killsCounterId);
    if (killsCounterElement) {
        // Vérifie si `kills` est `undefined` et utilise 0 comme valeur par défaut
        const killsDisplay = levelBattleValue(killsCounterId, "Kills_", "kills", kills);
        // Met à jour le contenu textuel de l'élément avec le nombre de kills ou 0 si `kills` est `undefined`.
        setTimerText(killsCounterElement, `Kills : ${killsDisplay}`);
    }
}

// TOTAL DAMAGES COUNTER
export function updateTotalDamageCounter(TotalDamageCounterId, totalDamage) {
    // Récupère l'élément du DOM basé sur l'ID fourni, qui devrait être de la forme "Kills_<sbireId>"
    const TotalDamageCounterElement = document.getElementById(TotalDamageCounterId);
    if (TotalDamageCounterElement) {
        // Vérifie si `kills` est `undefined` et utilise 0 comme valeur par défaut
        const TotalDamageCounterDisplay = levelBattleValue(TotalDamageCounterId, "TotalDamages_", "totalDamage", totalDamage);
        // Met à jour le contenu textuel de l'élément avec le nombre de kills ou 0 si `kills` est `undefined`.
        setTimerText(TotalDamageCounterElement, `Dégâts : ${TotalDamageCounterDisplay}`);
    }
}

// TOTAL HEAL COUNTER
export function updateTotalHealCounter(entityId, totalHeal) {
    // Construire l'ID basé sur l'ID de l'entité
    const totalHealCounterId = `TotalHeal_${entityId}`;

    // Récupérer l'élément du DOM
    const totalHealCounterElement = document.getElementById(totalHealCounterId);
    if (totalHealCounterElement) {
        // Mettre à jour le texte de l'élément avec le total des soins
        setTimerText(totalHealCounterElement, `Soins : ${levelBattleValue(totalHealCounterId, "TotalHeal_", "totalHeal", totalHeal)}`);
    } else {
        // console.error(`Élément avec l'ID ${totalHealCounterId} introuvable.`);
        return;
    }
}

// DOM TIMERS ATTAQUES
export function createAttackElementsForEntity(entites) {
    // Trouver l'élément conteneur où ajouter les attaques (par exemple, un élément avec l'ID de l'entité)
    const entityContainer = document.getElementById(`entiteDetailsContainer_${entites.id}`);
    if (!entityContainer) {
        console.error(`Conteneur pour l'entité ${entites.id} non trouvé.`);
        return;
    }
    entites.attacks.forEach(attackName => {
        const attackDetail = resolveAttackDefinitionForEntity(entites, attackName, attackDetails);
        if (!attackDetail) {
            console.error(`Détails non trouvés pour l'attaque ${attackName}.`);
            return;
        }

        // Vérifiez le contenu de attackDetail.attackTarget
        // console.log(`Cible de l'attaque ${attackDetail.functionName} : ${attackDetail.attackTarget}`);

        let attackDetailinfos;

        if (attackDetail.attackTarget.includes('self')) {
            attackDetailinfos = 'Soi-même';
        } else if (attackDetail.attackTarget.includes('ally')) {
            attackDetailinfos = 'Allié';
        } else if (attackDetail.attackTarget.includes('enemy')) {
            attackDetailinfos = 'Ennemi';
        } else if (attackDetail.attackTarget.includes('hexa')) {
            attackDetailinfos = 'Case';
        } else {
            attackDetailinfos = 'Inconnu';
        }

        // Vérifiez le contenu de deadTarget
        let deadTargetInfo = '';
        if (attackDetail.deadTarget && attackDetail.deadTarget.includes('yes')) {
            deadTargetInfo = ' mort';
        }

        // Créer un élément pour l'attaque
        const attackElement = document.createElement('div');
        attackElement.className = 'attack-details';
        attackElement.innerHTML = `
            <div class="attackElement-attaque" id='attackElement-attaque_${attackDetail.attackId}'>
                <div class="attackElement_partie-1">
                    <div class="attack-image-frame">
                        <img src='${attackDetail.attackAsset}' class="attackElement-asset-spell ${attackDetail.attackTarget} attack-image";>
                        <div class="picto-target-attack-detail ${attackDetail.attackTarget}"></div>
                    </div>
               </div> 
                <div class="attackElement_partie-2">
                    <p class="attackElement-timers">
                        <div class="attack-name-detail ${attackDetail.attackTarget.join(' ')}">${attackDetail.displayName}</div>
                        <i>Ciblage :<strong class="ciblage-attack-detail-infos"> ${attackDetailinfos}${deadTargetInfo}</strong></i><br/>
                        <i>Cooldown : ${attackDetail.cooldown / 1000}s</i><br/>
                        <i>Préparation : ${attackDetail.preparationTime / 1000}s</i><br/>
                        <i>Exécution : ${attackDetail.executionTime / 1000}s</i><br/>
                        <i>Récupération : ${attackDetail.recoveryTime / 1000}s</i>
                    </p>
                </div>
            </div>
            <p class="attack-description-detail">${attackDetail.attackDescription}</p>
        `;
        // Ajouter cet élément au conteneur de l'entité
        entityContainer.appendChild(attackElement);
    });
}

export let dotNameElement;

export function PopUpDamages(
  target,
  damage,
  effectName,
  popupContent,
  totalDamageSources = {},
  popupType = "normal",
  armorGate = 0,
  natureClass = ''
) {
  if (!totalDamageSources || typeof totalDamageSources !== "object") {
    console.error("totalDamageSources est manquant ou invalide dans PopUpDamages.");
    totalDamageSources = {};
  }

  const entityContainer = document.getElementById(`PopUp_${target.id}`);
  if (!entityContainer) return;

  const hpLoss = Math.max(0, Math.round(Number(damage) || 0));
  const armorLoss = Math.max(0, Math.round(Number(armorGate) || 0));

  const effectClass = effectName ? `${effectName}-pop-up` : "generic-pop-up";
  const isCritical = popupType === "critical" || popupType === "execution-critical";
  const isExecutionCritical = popupType === "execution-critical";
  const isBloodGlutony = popupType === "blood-glutony";
  const popupClass = isCritical ? "popup-critical" : "popup-normal";

  if (isBloodGlutony) {
    EffectMessage(target, `Voracité sanguinaire|+${hpLoss} HP`, "blood-glutony");
    return;
  }

  const sourceTypes = Object.entries(totalDamageSources)
    .filter(([, value]) => Number(value) > 0).map(([type]) => type);
  const physical = sourceTypes.some(type => ['physical', 'physicalDamage', 'hybridalDamage', 'physicalPiercingDamage', 'hybridalPiercingDamage'].includes(type));
  const magical = sourceTypes.some(type => ['magical', 'magicalDamage', 'hybridalDamage', 'magicalPiercingDamage', 'hybridalPiercingDamage'].includes(type));
  const piercing = sourceTypes.some(type => ['piercingDamage', 'transpiercingDamage', 'physicalPiercingDamage', 'magicalPiercingDamage', 'hybridalPiercingDamage'].includes(type));
  const inferredNature = piercing
    ? physical && magical ? 'hybridalPiercingDamage' : physical ? 'physicalPiercingDamage' : magical ? 'magicalPiercingDamage' : 'transpiercingDamage'
    : physical && magical ? 'hybridalDamage' : magical ? 'magicalDamage' : 'physicalDamage';
  const natureKeys = ['physicalDamage', 'magicalDamage', 'hybridalDamage', 'piercingDamage',
    'transpiercingDamage', 'physicalPiercingDamage', 'magicalPiercingDamage', 'hybridalPiercingDamage', 'inerte'];
  const nature = natureKeys.includes(natureClass) ? natureClass : inferredNature;
  const className = `damage-popup total-damage damage-popup--nature ${effectClass} ${popupClass}`
    + (armorLoss > 0 ? ' damage-popup--armor-hit' : '')
    + (isExecutionCritical ? ' damage-popup--execution-critical' : '');
  const iconClass = isCritical ? `picto-stat damage-popup-critical-icon criticalHit ${nature}`
    : `picto-stat damage-popup-nature-icon ${nature}`;
  showDamagePopup(entityContainer, { className, iconClass, valueClass: `damage-popup-value ${nature}`,
    amount: hpLoss + armorLoss, critical: isCritical }, isExecutionCritical ? 3 : isCritical ? 1 : popupType === 'execution' ? 2 : 0);

  if (armorLoss > 0 && (Number(target.stats?.armor?.current) || 0) <= 0) {
      const destroyed = document.createElement("div");
      destroyed.className = "damage-popup damage-popup--armor-destroyed";
      const destroyedIcon = document.createElement("span");
      destroyedIcon.className = "damage-popup-armor-destroyed-icon";
      destroyedIcon.setAttribute("aria-hidden", "true");
      const label = document.createElement("span");
      label.className = "damage-popup-armor-destroyed-text";
      label.textContent = "armure détruite";
      destroyed.append(destroyedIcon, label);
      EffectMessage(target, destroyed, 'armor-destroyed');
  }
}

function CleardotName(element, delai) {
    setTimeout(() => {
        element.remove();
    }, delai);
}

// Presentation only; score accounting lives in combat/score.js.
export function updateScoreDisplay(score) {
  const element = document.getElementById('score');
  setTimerText(element, 'Score : ' + score);
}

export function animateMoveCounter(counterElement) {
    if (!counterElement) return;

    counterElement.classList.remove("counter-pop");
    void counterElement.offsetWidth;
    counterElement.classList.add("counter-pop");
}

// Present the already applied refill, including the trailer proc highlight.
export function presentMovementRefill(entite, before) {
  updateMovementDisplay(entite);
  const movement = entite.stats.shift;
  const trailer = movement.trailer || {};
  if (movement.current !== before && trailer.success) {
    document
      .querySelectorAll(`[data-movement-entity-id="${entite.id}"] .counter-shift.hu`)
      .forEach(currentValue => {
        const restarting = currentValue.classList.contains("trailer-proc-highlight");
        currentValue.classList.remove("trailer-proc-highlight");
        if (restarting) void currentValue.offsetWidth;
        currentValue.classList.add("trailer-proc-highlight");

        setTimeout(() => {
          currentValue.classList.remove("trailer-proc-highlight");
        }, 1000);
      });
  }
}

// Roles et cibles affiches : badges, choix confirme et listes de priorite.
const selectedTargetDisplays = new WeakMap();

export function clearBattleTargetDisplays(entities = entites) {
    for (const entity of entities || []) selectedTargetDisplays.delete(entity);
}

export function getBattleTargetAttack(entity) {
    const committedAttack = selectedTargetDisplays.get(entity)?.attack;
    if (committedAttack) return committedAttack;

    const profile = readEntityCombatProfile(entity, attackDetails);
    const hasAmbiguousInitialTarget = profile?.combatFunction === 'Arbitre'
        && (profile?.domains?.length || 0) > 1;
    if (hasAmbiguousInitialTarget) return null;

    return entity.currentAttack
        || resolveAttackDefinitionForEntity(entity, entity.attacks?.[0], attackDetails);
}

function displayNeutralAttackTarget(entity) {
    entity.targetZone = 'none';
    const element = getBattleEntityElement(entity);
    if (element) {
        setDOMAttribute(element, 'data-targetzone', 'none');
        delete element.dataset.attackFunction;
        delete element.dataset.attackDomain;
    }

    const container = document.getElementById(`TargetroleContainer_${entity.id}`);
    if (container) {
        setDOMAttribute(container, 'class', `target-role-img-container sbire ${entity.side} no-target`);
        delete container.dataset.attackKey;
        const picto = container.querySelector('.target-picto-hud');
        setDOMAttribute(picto, 'class', 'target-picto-hud no-target');
        const roleImg = container.querySelector('.role-img');
        setDOMAttribute(roleImg, 'class', 'role-img sbire role-none');
        const frame = container.querySelector('.targetrole-img-hud');
        setDOMAttribute(frame, 'class', 'targetrole-img-hud sbire');
    }

    const targetInfo = document.getElementById(`TargetInfos_${entity.id}`);
    if (targetInfo) {
        replaceDOMClassGroup(targetInfo, ['Attaquant', 'Support', 'Arbitre', 'Invocateur', 'Necro'], ['no-target']);
    }

    const listing = document.getElementById(`listing_${entity.id}`);
    if (listing) {
        replaceDOMClassGroup(listing, ['Attaquant', 'Support', 'Arbitre', 'Invocateur', 'Necro'], ['no-target']);
        listing.querySelectorAll('.target-zone').forEach(node => node.classList.remove('target-zone'));
    }

    const zone = document.querySelector(`#ScanEntity_${entity.id} .target-zone-role-display`);
    setDOMText(zone, 'Aucune attaque sélectionnée.');
}

function targetRoleForAttack(entity, attack) {
    if (attack.attackTarget.includes('hexa')) return 'hexa';
    const candidates = entites.filter(candidate => candidate !== entity && acceptsSelectedTarget(entity, attack, candidate));
    const priorityTable = attack.attackTarget.includes('enemy') ? AttackerSbireTargetPriority : AllySbireTargetPriority;
    const priorities = priorityTable[entity.role] || priorityTable.gueux;
    return priorities.find(role => candidates.some(candidate => isNonLordCombatant(candidate) && candidate.role === role))
        || (candidates.some(candidate => candidate.type === 'lord') ? 'lord' : 'none');
}

// Only a committed attack replaces the HUD's last selection. Candidate previews
// and cooldown predictions must not change the action shown above the entity.
export function updateEntityAttackTargetDisplay(entity, selectedAttack = null, selectedTarget = null) {
    if (!isNonLordCombatant(entity)) return;
    if (selectedAttack) selectedTargetDisplays.set(entity, { attack: selectedAttack, target: selectedTarget });
    const attack = getBattleTargetAttack(entity);
    if (!attack) {
        displayNeutralAttackTarget(entity);
        return;
    }
    const committedTarget = selectedTargetDisplays.get(entity)?.target;
    const isHex = committedTarget ? committedTarget.nodeType === 1 : attack.attackTarget[0] === 'hexa';
    const isNecro = attack.deadTarget?.includes('yes');
    const role = isHex ? 'Invocateur' : committedTarget?.type === 'lord' ? 'lord' : committedTarget?.role || targetRoleForAttack(entity, attack);
    const functionName = attack.combatFunction;
    const classes = [functionName, isNecro ? 'Necro' : '', isHex ? 'domain-invocateur' : isNecro ? 'domain-necro' : 'domain-combattant'].filter(Boolean).join(' ');
    entity.targetZone = isHex ? 'hexa' : role;
    const element = getBattleEntityElement(entity);
    if (element) {
        setDOMAttribute(element, 'data-targetzone', entity.targetZone);
        setDOMAttribute(element, 'data-attack-function', functionName);
        setDOMAttribute(element, 'data-attack-domain', isHex ? 'invocateur' : isNecro ? 'necro' : 'combattant');
    }
    const container = document.getElementById(`TargetroleContainer_${entity.id}`);
    if (container) {
        setDOMAttribute(container, 'class', `target-role-img-container sbire ${entity.side} ${classes}`);
        setDOMAttribute(container, 'data-attack-key', attack.attackKey || attack.functionName);
        const picto = container.querySelector('.target-picto-hud');
        setDOMAttribute(picto, 'class', `target-picto-hud ${functionName} ${isNecro ? 'Necro' : ''}`);
        const roleImg = container.querySelector('.role-img');
        setDOMAttribute(roleImg, 'class', `role-img sbire role-${role}`);
        const frame = container.querySelector('.targetrole-img-hud');
        setDOMAttribute(frame, 'class', 'targetrole-img-hud sbire');
    }
    const targetInfo = document.getElementById(`TargetInfos_${entity.id}`);
    if (targetInfo) {
        replaceDOMClassGroup(targetInfo, ['Attaquant', 'Support', 'Arbitre', 'Invocateur', 'Necro'],
            [functionName, ...(isHex ? ['Invocateur'] : []), ...(isNecro ? ['Necro'] : [])]);
    }
    const listing = document.getElementById(`listing_${entity.id}`);
    if (listing) {
        setDOMAttribute(listing, 'class', `flisting-sbire focus-listing ${classes} focus-${isHex ? 'invocateur' : role === 'lord' ? 'lord' : 'sbire'}`);
        if (isHex) {
            listingFocusInvocateur(entity.id, entity.side, calculateHexes(entity.side).availableHexes);
        } else {
            const table = attack.attackTarget.includes('enemy') ? AttackerSbireTargetPriority : AllySbireTargetPriority;
            updateIngameListingFocus(entity.id, entity.role, table);
            if (role === 'lord') listing.innerHTML = '<div class="entity-role-listing role-lord target-zone"></div>';
            else listing.querySelector(`.role-${role}`)?.classList.add('target-zone');
        }
    }
    const zone = document.querySelector(`#ScanEntity_${entity.id} .target-zone-role-display`);
    setDOMText(zone, isHex ? 'Ciblage des cases du terrain.' : `Cibles : ${isNecro ? 'cadavres' : 'entités'} ${attack.attackTarget.includes('enemy') ? 'ennemis' : 'alliés'} (${role}).`);
}

// Listes des priorites de ciblage : sbires, invocateurs et lords.

export function updateIngameListingFocus(entityId, newRole, priorities) {
    const entityContainer = document.getElementById(`ScanEntity_${entityId}`);
    if (!entityContainer) {
        // console.error(`Entity container with ID ${entityId} not found.`);
        return;
    }

    const focusListingContainer = entityContainer.querySelector('.focus-listing');
    if (!focusListingContainer) {
        console.error("Focus listing container not found.");
        return;
    }

    const listingFocusContent = IngameListingFocus(newRole, priorities);
    focusListingContainer.innerHTML = listingFocusContent;
}

export function listingFocusInvocateur(attackerId, attackerSide, availableHexes) {
    // Vérifie si availableHexes est un tableau
    if (!Array.isArray(availableHexes)) {
        console.warn(`availableHexes n'est pas un tableau. La fonction d'affichage dynamique est ignorée.`);
        return;
    }

    const parentDiv = document.querySelector(`#listing_${attackerId}.focus-invocateur`);

    if (!parentDiv) {
        console.warn(`Le listing de l'Invocateur ${attackerId} n'a pas été trouvé dans le DOM.`);
        return;
    }

    // Vide le contenu du parentDiv pour éviter les doublons
    parentDiv.innerHTML = '';

    // Objet pour accumuler les positions des hex par type
    const hexListing = {};

    // Itère sur les hex disponibles qui ne sont pas occupés
    availableHexes.forEach(hex => {
        const isOccupied = hex.classList.contains('occupied');

        if (!isOccupied) {
            // Détermine le type de hex (neutral, tank, fantassin, mage)
            let hexType = hex.getAttribute('data-role');
            if (!hexType || hexType.trim() === '') {
                hexType = 'neutre'; // Utilise 'neutre' si le data-role est vide ou non défini
            }

            // Ajoute la position du hex au tableau correspondant
            if (!hexListing[hexType]) {
                hexListing[hexType] = [];
            }
            hexListing[hexType].push(hex.getAttribute('data-position'));
        }
    });

    // Affiche les clés de hexListing pour le débogage
    // console.log('Clés de hexListing :', Object.keys(hexListing));

    // Définit l'ordre désiré des types (ajusté pour correspondre aux noms réels)
    const desiredOrder = ['neutre', 'tank', 'fantassin', 'mage'];

    // Itère sur les types dans l'ordre désiré
    desiredOrder.forEach(type => {
        const positions = hexListing[type];
        if (positions && positions.length > 0) {
            // Crée le conteneur pour ce type de hex avec la classe correspondante
            const typeContainer = document.createElement('div');
            typeContainer.className = `invocateur-hex-listing invocateur-hex-${type}`;

            // Crée la div extérieure pour le premier hex de ce type
            const outerDiv = document.createElement('div');
            outerDiv.id = `invocateur_${attackerId}_hex-${positions[0]}`;
            outerDiv.className = `invocateur-hex-item`;

            // Crée la div intérieure
            const innerDiv = document.createElement('div');
            innerDiv.className = `invocateur-hex-pic focus-${positions[0]} ${type}`;
            innerDiv.setAttribute('data-focus-hex-id', positions[0]);

            // Ajoute la div intérieure à la div extérieure
            outerDiv.appendChild(innerDiv);

            // Ajoute la div extérieure au conteneur de type
            typeContainer.appendChild(outerDiv);

            // Affiche le compteur pour ce type de hex
            const counterDiv = document.createElement('div');
            counterDiv.className = `invocateur-hex-counter ${type}`;
            counterDiv.textContent = `Cases ${type} : ${positions.length}`;

            // Ajoute le compteur sous le hex
            typeContainer.appendChild(counterDiv);

            // Ajoute le conteneur de type au conteneur parent
            parentDiv.appendChild(typeContainer);
        }
    });

    // Vérifie si des hex summonables n'ont pas été ajoutés
    if (parentDiv.children.length === 0) {
        console.warn(`Aucun hex disponible à afficher pour l'Invocateur ${attackerId}.`);
    }
}

// Rafraichir les badges ouverts lorsque le profil de combat change.
subscribeAttackSelection((entity, reason) => {
    // The rank, domains and badges describe the owned kit. Starting its
    // cooldown only changes runtime timers, never the attack definitions.
    if (reason === 'cooldown-start' || !entity || typeof document === 'undefined') return;
    for (const element of document.querySelectorAll('[data-combat-profile-entity]')) {
        if (element.dataset.combatProfileEntity !== String(entity.id)) continue;
        applyCombatProfileView(element, entity, {
            text: element.dataset.combatProfileText === 'true',
            helper: element.dataset.combatProfileHelper === 'true',
        });
    }
});

export { renderMovementCounter, updateMovementDisplay, createMovementDisplay } from './movementCounter.js';

export { updateRoleInDOM, applyCombatProfileView, IngameListingFocus, listingFocusLord } from './combatProfile.js';
