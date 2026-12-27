import { flushCombatDisplay, setDOMText } from '../rendering/displayBatch.js';
import { previewAttackEffects } from '../combat/effectParameters.js';
import { impactBurnDamage } from '../combat/effectRules.js';
import {
  buildAttackLightDescription, formatStatNumber, formatStatText, renderAttackDescription,
  buildAttackAttributeHelpers, buildAttackCriticalDescription,
} from '../data/helpers.js';
import { cachedResourceUrl } from '../data/loaderList.js';
import { attackDetails } from '../data/attackList.js';
import { attackRatioLabel } from './attackRatios.js';
import { EFFECT_VISUALS } from '../data/effectVisuals.js';
import { balanceData } from '../data/balanceData.js';
import { JARRET_ROTTEN_CHANCE } from '../data/summons.js';
import { getSafe } from '../entities/statAccess.js';
import {
  attackSelectionKey, isAttackSublime, readAttackDefinitionsForEntity, resolveAttackDefinitionForEntity,
} from '../combat/attackResolution.js';
import { getAttackNatureRules, getAttackResolutionFlags } from '../combat/attackNature.js';
import { flightModeFromFlags } from '../combat/flightRules.js';
import { withStatReadSnapshot } from '../entities/statSystem.js';
import { criticalNaturePlan, splitDamageByNature, summonCriticalProfile } from '../combat/damageRules.js';
import { getDisplayStatKey } from '../entities/statModifiers.js';
import { stats as statDefinitions } from '../data/statsData.js';
import {
  createAttackStatView, calculateAttackDamagePreview, calculateProfanationSummonLevel, calculateCritDamageBonus,
  calculateBrokenSpellChance, calculateBrokenSpellDamage, getRangePenaltyDetails, getEffectiveAttackTimings,
} from '../combat/statCalculations.js';
import { resolveAttackEffects, describeAttackEffect, EFFECT_TYPES } from '../data/attackEffects.js';
import { normalizeEffectValues as normArr } from '../combat/attackNature.js';
import { bindHelperEntity } from './statistics/helpers.js';
import { createAttackPowerValue } from './statistics/components.js';

function hasDirectAmount(attack) {
  return attack.baseDamage > 0 || (attack.ratio && Object.keys(attack.ratio).length > 0);
}

function showsRatioDamage(attack) {
  return attack.combatFunction === 'Attaquant' && hasDirectAmount(attack)
    && !normArr(attack.attackTarget).includes('hexa') && !normArr(attack.deadTarget).includes('yes')
    && !normArr(attack.effets).includes('summonProfanation');
}

function generateAttackDescription(attack, attacker, preview = calculateAttackDamagePreview(attacker, attack)) {
  for (const term of preview.details.additionalPowers || []) term.name = attackRatioLabel(term.key);
  const description = attack?.attackDescription || '';
  const summon = description.includes('{profanationLevel}') || description.includes('{profanationCalculation}')
    ? calculateProfanationSummonLevel(attacker, attack) : null;
  const powers = {
    physical: Number(getSafe(attacker, 'physicalDamage', 0)) || 0,
    magical: Number(getSafe(attacker, 'magicalDamage', 0)) || 0,
    piercing: Number(getSafe(attacker, 'piercingDamage', 0)) || 0,
  };
  const evaluateFormula = expr => {
    try {
      const result = Function('"use strict"; return (' + expr + ')')();
      return Math.round(result);
    } catch {
      return expr;
    }
  };
  const display = showsRatioDamage(attack) && !description.includes('{$totalDamage}')
    ? { ...attack, attackDescription: `${description} Inflige {$totalDamage} à la cible.` } : attack;
  return renderAttackDescription(display, preview, powers, summon, evaluateFormula);
}

function getAttackCombatFunctionClass(attack) {
  const explicit = String(attack?.combatFunction || '').trim().toLowerCase();
  if (explicit === 'support') return 'Support';
  if (explicit === 'attaquant') return 'Attaquant';
  const targets = normArr(attack?.attackTarget);
  if (targets.includes('ally') || targets.includes('self')) return 'Support';
  if (targets.includes('enemy')) return 'Attaquant';
  return '';
}

const effectDescriptionOwners = new WeakMap();

export function getAttackCriticalPresentation(attack, view, nature, { canCrit, summonKind, isResurrection }) {
  const bonus = calculateCritDamageBonus(view);
  const profile = summonKind === 'entity' ? summonCriticalProfile(nature.key, bonus) : null;
  return buildAttackCriticalDescription(nature, summonKind || isResurrection ? { bonus } : criticalNaturePlan(nature, 100, bonus), {
    support: getAttackCombatFunctionClass(attack) === 'Support',
    canCrit, summonKind, isResurrection, isJarret: summonKind === 'consumable' && normArr(attack.effets).includes('summonJarret'),
    summonStats: profile && { percent: profile.percent, pools: profile.pools.map(pool => pool.map(stat => {
      const key = getDisplayStatKey(stat);
      const name = key === 'preparationTime' ? 'Vitesse de préparation'
        : statDefinitions.find(definition => definition.key === key)?.name || key;
      return { key, name };
    })) },
  });
}

function renderAttackEffects(root, attack, entity, preview) {
  effectDescriptionOwners.set(root, entity);
  const source = preview?.attacker || createAttackStatView(entity, attack);
  if (!preview && root.parentElement?.matches('.attack-text-container')) preview = calculateAttackDamagePreview(source, attack);
  const attributes = refreshAttackAttributeHelpers(root.parentElement, attack, source, preview);
  const resolved = resolveAttackEffects({ ...attack });
  root.replaceChildren();
  root.dataset.entityId = String(entity?.id ?? '');
  root.dataset.attackKey = attackSelectionKey(attack);
  root.dataset.effectTypes = [...new Set([...resolved.effectTypes, ...resolved.selfEffectTypes])].join(' ');
  bindHelperEntity(root, entity);
  for (const self of [false, true]) {
    const effects = previewAttackEffects(attack, source, self).filter(effect => !effect.tacticalVisualOnly);
    const fullStop = effects.some(e => e.effectName === 'stun') && effects.some(e => e.effectName === 'immobilisation');
    for (const effect of effects) {
      const row = document.createElement('div');
      row.className = 'effect-description';
      row.dataset.effectName = effect.effectName;
      row.dataset.effectTypes = effect.type.join(' ');
      row.dataset.effectTarget = self || attack.attackTarget?.includes('self') ? 'self' : 'target';
      const heading = document.createElement('strong');
      const flags = effect.summonType && !self && getAttackResolutionFlags(attack);
      const summon = flags?.summonKind && (attributes?.summon || getAttackCriticalPresentation(attack, source, getAttackNatureRules(attack), flags));
      heading.textContent = summon ? summon.summonLabel : `${effect.effectDisplay}${self ? ' (sur soi)' : ''}`;
      const visual = EFFECT_VISUALS[effect.effectName];
      if (visual) {
        const thumbnail = document.createElement('img');
        thumbnail.className = 'attack-effect-thumbnail';
        thumbnail.src = cachedResourceUrl(visual.src);
        thumbnail.alt = '';
        thumbnail.draggable = false;
        thumbnail.width = thumbnail.height = 24;
        thumbnail.style.setProperty('--effect-color', visual.color);
        heading.prepend(thumbnail);
      }
      const categories = effect.type.map(type => EFFECT_TYPES[type] || type).join(' · ');
      row.append(heading, document.createTextNode(categories ? ` — ${categories}` : ''));
      if (summon) {
        row.dataset.summonKind = flags.summonKind;
        if (root.dataset.compact !== 'true') {
          const detail = document.createElement('div');
          detail.textContent = summon.detail;
          row.append(detail);
        }
        bindAttackAttributeHelper(row, effect.effectName, attributes?.nature || summon.helper, entity, attack);
      }
      if (effect.effectDescription) {
        const detail = document.createElement('div');
        if (fullStop && effect.effectName === 'stun') {
          detail.textContent = `Suspend les actions pendant ${formatStatNumber(effect.effectDuration)} s.`;
        } else if (fullStop && effect.effectName === 'immobilisation') {
          detail.textContent = `Bloque les déplacements pendant ${formatStatNumber(effect.effectDuration)} s.`;
        } else {
          detail.textContent = formatStatText(describeAttackEffect(effect));
        }
        if (effect.effectName === 'armorGrant') {
          const formula = effect.parameterFormulas?.effectAmount;
          if (formula?.ratios?.length === 1 && formula.ratios[0].stat === 'physicalDamage') {
            const ratio = formula.ratios[0].coefficient.toLocaleString('fr-FR');
            detail.append(` (${formula.flat} + ${ratio} × `);
            const stat = document.createElement('span');
            stat.className = 'physicalDamage';
            stat.innerHTML = '<span class="picto-stat physicalDamage" aria-hidden="true"></span>Puissance physique';
            detail.append(stat, ')');
          }
        }
        if (effect.effectImpactPercent > 0) {
          const hit = (preview || calculateAttackDamagePreview(source, attack)).totalDamage;
          detail.textContent += ` Dégâts de brûlure avant protections : ${formatStatNumber(impactBurnDamage(effect, hit))}.`;
        }
        if (effect.effectName === 'poison') {
          // Same per-source rounding as poison(), before the target's defenses.
          const total = effect.effectDot + Math.ceil(Math.max(0, Number(getSafe(source, 'physicalDamage', 0)) || 0) * effect.effectPhysicalRatio)
            + Math.ceil(Math.max(0, Number(getSafe(source, 'magicalDamage', 0)) || 0) * effect.effectMagicalRatio);
          detail.textContent += ` Dégâts sur la durée : ${formatStatNumber(total)}.`;
        }
        row.append(detail);
      }
      if (!summon && root.dataset.compact === 'true') {
        const html = row.innerHTML;
        row.replaceChildren(heading);
        bindAttackAttributeHelper(row, effect.effectName, html, entity, attack);
      }
      root.append(row);
    }
  }
}

function createAttackDescriptionContent(attack, entity, { descriptionOnly = false, compact = false } = {}) {
  return withStatReadSnapshot(() => buildAttackDescriptionContent(attack, entity, descriptionOnly, compact));
}

function buildAttackDescriptionContent(attack, entity, descriptionOnly, compact) {
  const attackTextContainer = document.createElement('div');
  attackTextContainer.className = 'attack-text-container';
  const view = createAttackStatView(entity, attack);
  const preview = calculateAttackDamagePreview(view, attack);
  if (!descriptionOnly) {
    const natureRules = preview.details.nature;
    const natureStat = natureRules.stat;
    const natureLabel = natureRules.label;
    const functionClass = getAttackCombatFunctionClass(attack);
    const roleLabel = functionClass === 'Support' ? 'Support' : 'Attaque';
    const isNecro = normArr(attack?.deadTarget).includes('yes');
    const isHex = !isNecro && normArr(attack?.attackTarget).includes('hexa');
    const self = preview.flags.isSelfTarget;
    const targetLabel = self ? 'Soi-même' : isNecro ? 'Cadavre' : isHex ? 'Terrain' : 'Entité';
    const targetDomain = self ? 'domain-self' : isNecro ? 'domain-necro' : isHex ? 'domain-invocateur' : 'domain-combattant';

    const roleInfoDiv = document.createElement('div');
    roleInfoDiv.className = 'ciblage-attack-detail-infos attack-attribute-row';
    roleInfoDiv.innerHTML = `<span class="attack-info-type">Rôle :</span> <span class="attack-role-value ${functionClass}"><span class="attack-attribute-picto attack-role-picto ${functionClass}" aria-hidden="true"></span>${roleLabel}</span>`;

    const targetingInfoDiv = document.createElement('div');
    targetingInfoDiv.className = 'ciblage-attack-detail-infos attack-attribute-row';
    targetingInfoDiv.innerHTML = `<span class="attack-info-type">Cible :</span> <span class="attack-target-value ${targetDomain}"><span class="attack-attribute-picto attack-target-picto ${functionClass} ${isNecro ? 'Necro' : ''} ${targetDomain}" aria-hidden="true"></span>${targetLabel}</span>`;

    const attackTypeDiv = document.createElement('div');
    attackTypeDiv.className = 'ciblage-attack-detail-infos attack-attribute-row';
    attackTypeDiv.innerHTML = `
      <div class="attack-type-container">
        <span class="attack-info-type">Nature :</span>
        <div class="attack-nature" data-stat="${natureStat}" data-hover="true">
          <div class="picto-stat ${natureStat}"></div>
          <div class="${natureStat}">${natureLabel}</div>
        </div>
      </div>
    `;
    attackTextContainer.append(roleInfoDiv, targetingInfoDiv, attackNatureRange(attack, entity), attackTypeDiv);
  }

  const description = document.createElement('div');
  description.className = 'attack-description-wrapper';
  if (showsRatioDamage(attack) || attack.attackDescription?.includes('{$totalDamage}')
    || attack.attackDescription?.includes('{totalExecutionDamage}') || normArr(attack.effets).includes('summonProfanation')) {
    description.dataset.entityId = String(entity?.id ?? '');
    description._refreshDescription = owner => {
      const currentAttack = resolveAttackDefinitionForEntity(owner, attackSelectionKey(attack), attackDetails) || attack;
      const currentView = createAttackStatView(owner, currentAttack);
      const currentPreview = calculateAttackDamagePreview(currentView, currentAttack);
      description.innerHTML = generateAttackDescription(currentAttack, currentView, currentPreview);
      bindHelperEntity(description.closest('.attack-details, .attack-light-description'), currentView);
      refreshAttackAttributeHelpers(attackTextContainer, currentAttack, currentView, currentPreview);
      if (compact) compactAttackDescription(description);
    };
  }
  description.innerHTML = generateAttackDescription(attack, entity, preview);
  attackTextContainer.append(description);
  const effectsList = document.createElement('div');
  effectsList.className = 'attack-effects-list';
  if (compact) effectsList.dataset.compact = 'true';
  attackTextContainer.append(effectsList);
  renderAttackEffects(effectsList, attack, entity, preview);
  return attackTextContainer;
}

function bindAttackAttributeHelper(node, key, html, entity, attack) {
  if (!node || !html) return;
  const entityId = entity?.id ?? entity?.uniqueId ?? 'unknown';
  const attackKey = attackSelectionKey(attack) || attack?.entityAttackId || 'attack';
  node.dataset.stat = key;
  node.dataset.hover = 'true';
  node.dataset.helperKey = `${entityId}-${attackKey}-${key}`;
  node.dataset.entityId = String(entityId);
  node.dataset.helperText = html;
  node.tabIndex = 0;
}

// All four helpers describe the same resolved spell. Refresh them together
// when an equipment/stat preview or an essence edit updates this card.
function refreshAttackAttributeHelpers(root, attack, view, preview) {
  if (!root?.matches('.attack-text-container')) return;
  const role = root.querySelector('.attack-role-value');
  if (!role) return;
  const target = root.querySelector('.attack-target-value');
  const range = root.querySelector('.attack-range');
  const natureNode = root.querySelector('.attack-nature');
  const { flags, details, totalDamage } = preview;
  const nature = details.nature;
  const targets = normArr(attack.attackTarget);
  const corpse = normArr(attack.deadTarget).includes('yes');
  const terrain = targets.includes('hexa');
  const direct = !terrain && !corpse && !flags.effectOnly;
  const summon = flags.summonKind && getAttackCriticalPresentation(attack, view, nature, flags);
  const effects = normArr(attack.effets);
  const timings = getEffectiveAttackTimings(attack.baseTimings ? { ...attack, ...attack.baseTimings } : attack, view);
  const { totalRecoveryReduc, recReduc } = timings.reduc;
  const flightMs = attack.effectiveExecutionTime ?? timings.effective.executionTime;
  const title = node => `<span class="attack-text-container"><span class="${node.className}">${node.innerHTML}</span></span>`;
  const helpers = buildAttackAttributeHelpers(nature, {
    roleTitle: title(role), targetTitle: title(target), support: getAttackCombatFunctionClass(attack) === 'Support',
    ally: targets.includes('ally'), isJarret: effects.includes('summonJarret'), rottenChance: JARRET_ROTTEN_CHANCE,
    summonLevel: effects.includes('summonProfanation') ? calculateProfanationSummonLevel(view, attack).level : null,
    criticalBonus: flags.canCrit && !summon ? calculateCritDamageBonus(view) : 0,
    recovery: Math.max(0, totalRecoveryReduc - recReduc),
    executionMs: flags.isMelee ? timings.impactExecutionTime : flightMs,
    split: direct && nature.colors.length > 1 ? splitDamageByNature(nature, 100) : null,
    flags, details, summon, corpse, terrain, direct, balanceData, power: totalDamage,
    flightMode: flightModeFromFlags(flags),
    range: flags.isRange && direct ? getRangePenaltyDetails(view, { ...attack, effectiveExecutionTime: flightMs }) : null,
    chance: flags.canBrokenSpell ? calculateBrokenSpellChance(view) : 0,
    returned: flags.canBrokenSpell ? calculateBrokenSpellDamage(view) : 0,
  });
  let distribution = root.querySelector('.attack-nature-distribution');
  if (helpers.distribution && !root.querySelector('.attack-effects-list[data-compact="true"]')) {
    if (!distribution) {
      distribution = document.createElement('div');
      distribution.className = 'attack-nature-distribution';
      root.querySelector('.attack-description-wrapper').before(distribution);
    }
    setDOMText(distribution, helpers.distribution);
  } else distribution?.remove();
  if (!natureNode.firstElementChild.classList.contains(nature.stat)) {
    natureNode.firstElementChild.className = 'picto-stat ' + nature.stat;
    natureNode.lastElementChild.className = nature.stat;
    setDOMText(natureNode.lastElementChild, nature.label);
  }
  bindAttackAttributeHelper(role, 'attackRole', helpers.role, view, attack);
  bindAttackAttributeHelper(target, 'attackTarget', helpers.target, view, attack);
  bindAttackAttributeHelper(range, 'attackRange', helpers.range, view, attack);
  bindAttackAttributeHelper(natureNode, summon ? 'attackSummonNature' : nature.stat, helpers.nature, view, attack);
  return { summon, nature: helpers.nature };
}

function compactAttackDescription(description) {
  description.querySelectorAll('.attack-damage-preview, .detail.total-damage, .attack-power-calculation')
    .forEach(node => node.remove());
}

function createAttackLightDescription(attack, entity, { compact = false } = {}) {
  const view = createAttackStatView(entity, attack);
  const description = createAttackDescriptionContent(attack, view, { compact });
  if (compact) {
    compactAttackDescription(description);
    const attributes = document.createElement('div');
    attributes.className = 'starter-attack-attributes';
    description.querySelectorAll('.attack-attribute-row').forEach(row => {
      row.querySelectorAll('.attack-info-type').forEach(label => label.remove());
      attributes.append(row);
    });
    description.prepend(attributes);
  }
  const preview = (attack.combatFunction === 'Support' || hasDirectAmount(attack))
    && !getAttackResolutionFlags(attack).effectOnly
    && !normArr(attack.attackTarget).includes('hexa') && !normArr(attack.deadTarget).includes('yes')
    && !description.querySelector('.attack-damage-summary') ? calculateAttackDamagePreview(view, attack) : null;
  const content = buildAttackLightDescription({
    attackKey: attackSelectionKey(attack),
    attackClass: getAttackCombatFunctionClass(attack).toLowerCase(),
    attackName: attackDisplayName(attack),
    powerValue: createAttackPowerValue(attack, entity),
    description, preview, isHealing: attack.combatFunction === 'Support',
  });
  bindHelperEntity(content, view);
  return content;
}

function attackDisplayName(attack, masteryLevel = 1) {
  const name = attack?.displayName || attack?.name || 'Attaque';
  const mastery = masteryLevel > 1 ? ` ${masteryLevel}` : '';
  return `${name}${mastery}${isAttackSublime(attack) ? ' sublime' : ''}`;
}

function createAttackImageOrnament() {
  const ornament = document.createElement('span');
  ornament.className = 'attack-image-ornament';
  ornament.setAttribute('aria-hidden', 'true');
  for (const position of ['top-left', 'top-right', 'bottom-left', 'bottom-right']) {
    const corner = document.createElement('span');
    corner.className = `attack-image-corner ${position}`;
    ornament.appendChild(corner);
  }
  return ornament;
}

function attackNatureRange(attack, entity = null, helperText = '') {
  const toArr = (v) => (Array.isArray(v) ? v.filter(Boolean) : v ? [v] : []);
  const rangeArr = toArr(attack?.attackRange);
  let rangeLabel = "—";
  let rangeKey = "unknownRange";

  if (attack.attackTarget?.includes('self')) {
    rangeLabel = 'Personnelle';
    rangeKey = 'rangeAttack';
  } else if (rangeArr.includes("melee")) {
    rangeLabel = "Corps à corps";
    rangeKey = "meleeAttack";
  } else if (rangeArr.includes("range") || rangeArr.includes("ranged") || rangeArr.includes("distance")) {
    rangeLabel = "À distance";
    rangeKey = "rangeAttack";
  }

  const rangeDiv = document.createElement("div");
  rangeDiv.className = "ciblage-attack-detail-infos attack-attribute-row";
  rangeDiv.innerHTML = `
    <span class="attack-info-type">Portée :</span>
    <div class="attack-range"
         data-hover="true"
         data-stat="${rangeKey}">
      <div class="picto-stat ${rangeKey}"></div>
     <span class="attack-range-type ${rangeKey}">${rangeLabel}</span>
    </div>
  `;
  bindAttackAttributeHelper(rangeDiv.querySelector('.attack-range'), 'attackRange', helperText, entity, attack);

  return rangeDiv;
}

function createEntityAttackDisplay(entity, { presentation } = {}) {
  if (!['starter', 'combat'].includes(presentation)) {
    throw new TypeError('La présentation légère doit préciser starter ou combat.');
  }
  const attacks = readAttackDefinitionsForEntity(entity, attackDetails);
  const root = document.createElement('div');
  root.className = `attack-light-display attack-light-display--${presentation}`;
  if (!attacks.length) return root;
  const list = document.createElement('div');
  list.className = 'attack-light-thumbnails';
  list.setAttribute('role', 'group');
  list.setAttribute('aria-label', 'Attaques');
  root.append(list);
  const detail = presentation === 'starter' ? document.createElement('div') : null;
  if (detail) {
    detail.className = 'attack-light-detail';
    detail.setAttribute('aria-live', 'polite');
    root.append(detail);
  }
  const select = key => {
    const attack = readAttackDefinitionsForEntity(entity, attackDetails)
      .find(candidate => attackSelectionKey(candidate) === key);
    if (!attack || !detail) return;
    detail.replaceChildren(createAttackLightDescription(attack, entity, { compact: true }));
    list.querySelectorAll('button').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.attackKey === key));
    });
  };
  for (const attack of attacks) {
    const key = attackSelectionKey(attack);
    const selectable = Boolean(detail && attacks.length > 1);
    const thumbnail = document.createElement(selectable ? 'button' : 'div');
    thumbnail.className = `attack-light-thumbnail ${getAttackCombatFunctionClass(attack).toLowerCase()}`;
    thumbnail.dataset.attackKey = key;
    const image = document.createElement('img');
    image.src = cachedResourceUrl(`${attack.attackAsset}-ld.jpg`);
    image.alt = attack.displayName || 'Attaque';
    image.draggable = false;
    thumbnail.append(image);
    if (presentation === 'starter') thumbnail.append(createAttackImageOrnament());
    if (selectable) {
      thumbnail.type = 'button';
      thumbnail.setAttribute('aria-label', attack.displayName || 'Attaque');
      thumbnail.addEventListener('click', () => select(key));
    } else if (!detail) {
      thumbnail.tabIndex = 0;
      thumbnail.dataset.stat = `combatAttack-${key}`;
      thumbnail.dataset.hover = 'true';
      thumbnail.dataset.helperKey = `combat-scan-${entity.id}-${key}`;
      thumbnail.dataset.helperClass = 'combat-attack-hover';
      thumbnail.dataset.entityId = String(entity.id);
      thumbnail.addEventListener('mouseover', event => {
        if (thumbnail.contains(event.relatedTarget)) return;
        const currentAttack = readAttackDefinitionsForEntity(entity, attackDetails)
          .find(candidate => attackSelectionKey(candidate) === key);
        thumbnail.dataset.helperText = currentAttack ? createAttackLightDescription(currentAttack, entity).outerHTML : '';
      });
    }
    list.append(thumbnail);
  }
  // Attack inspection never selects or validates the surrounding starter.
  root.addEventListener('click', event => event.stopPropagation());
  root.addEventListener('dblclick', event => event.stopPropagation());
  if (detail) select(attackSelectionKey(attacks[0]));
  return root;
}

function formatAttackCooldown(ms) {
  return `${(Math.max(0, ms) / 1000).toFixed(2).replace('.', ',')} s`;
}

function createCooldownWaitView(entity) {
  flushCombatDisplay();
  const image = document.getElementById(`currentAttackImage_${entity.id}`);
  const visual = image?.closest('.active-attack-visual');
  const text = document.getElementById(`battlePreparation_${entity.id}`);
  const bar = document.getElementById(`currentAttackBar_${entity.id}`);
  const original = image ? { src: image.getAttribute('src'), alt: image.alt, executed: image.classList.contains('attack-executed') } : null;
  image?.classList.remove('attack-executed');
  const originalText = text?.innerHTML;
  const countdown = document.createElement('span');
  countdown.className = 'attack-cooldown-countdown';
  visual?.appendChild(countdown);
  visual?.classList.add('cooldown-preview');
  if (bar) { bar.style.width = '0%'; bar.className = 'attack-bar-fill empty'; }
  let previewKey = null;
  return {
    update(choice, now) {
      if (!choice) return;
      if (choice.key !== previewKey) {
        previewKey = choice.key;
        if (image) {
          image.src = cachedResourceUrl(`${choice.attack.attackAsset}-ld.jpg`);
          image.alt = choice.attack.displayName;
        }
        if (text) text.textContent = choice.attack.displayName;
        if (visual) visual.dataset.pendingAttackKey = choice.key;
      }
      const remaining = formatAttackCooldown(choice.readyAt - now);
      setDOMText(countdown, remaining);
      countdown.title = `Disponible dans ${remaining}`;
    },
    clear() {
      countdown.remove();
      visual?.classList.remove('cooldown-preview');
      if (visual) delete visual.dataset.pendingAttackKey;
      if (image && original) {
        if (original.src === null) image.removeAttribute('src');
        else image.setAttribute('src', original.src);
        image.alt = original.alt;
        image.classList.toggle('attack-executed', original.executed);
      }
      if (text) text.innerHTML = originalText;
    },
  };
}

export { generateAttackDescription, getAttackCombatFunctionClass, effectDescriptionOwners, renderAttackEffects, createAttackDescriptionContent, bindAttackAttributeHelper, createAttackLightDescription, attackDisplayName, createAttackImageOrnament, attackNatureRange, createEntityAttackDisplay, formatAttackCooldown, createCooldownWaitView };
