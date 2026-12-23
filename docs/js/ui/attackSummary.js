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
import { getSafe } from '../entities/statAccess.js';
import {
  attackSelectionKey, isAttackSublime, readAttackDefinitionsForEntity, resolveAttackDefinitionForEntity,
} from '../combat/attackResolution.js';
import { getAttackNatureRules, getAttackResolutionFlags } from '../combat/attackNature.js';
import { criticalNaturePlan, summonCriticalProfile } from '../combat/damageRules.js';
import { getDisplayStatKey } from '../entities/statModifiers.js';
import { stats as statDefinitions } from '../data/statsData.js';
import { createAttackStatView, calculateAttackDamagePreview, calculateProfanationSummonLevel, calculateCritDamageBonus } from '../combat/statCalculations.js';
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

function generateAttackDescription(attack, attacker) {
  const preview = calculateAttackDamagePreview(attacker, attack);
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
  if (targets.includes('ally')) return 'Support';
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

function renderAttackEffects(root, attack, entity) {
  effectDescriptionOwners.set(root, entity);
  const source = createAttackStatView(entity, attack);
  const resolved = resolveAttackEffects({ ...attack });
  root.replaceChildren();
  root.dataset.entityId = String(entity?.id ?? '');
  root.dataset.attackKey = attackSelectionKey(attack);
  root.dataset.effectTypes = [...new Set([...resolved.effectTypes, ...resolved.selfEffectTypes])].join(' ');
  bindHelperEntity(root, entity);
  for (const self of [false, true]) {
    for (const effect of previewAttackEffects(attack, source, self).filter(effect => !effect.tacticalVisualOnly)) {
      const row = document.createElement('div');
      row.className = 'effect-description';
      row.dataset.effectName = effect.effectName;
      row.dataset.effectTypes = effect.type.join(' ');
      row.dataset.effectTarget = self ? 'self' : 'target';
      const heading = document.createElement('strong');
      const flags = effect.summonType && !self && getAttackResolutionFlags(attack);
      const summon = flags?.summonKind && getAttackCriticalPresentation(attack, source, getAttackNatureRules(attack), flags);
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
        bindAttackAttributeHelper(row, effect.effectName, summon.helper, entity, attack);
        // Keep nature help in sync with the effect when statistics or sockets change.
        const natureNode = root.parentElement?.querySelector('.attack-nature');
        bindAttackAttributeHelper(natureNode, 'attackSummonNature', summon.helper, entity, attack);
      }
      if (effect.effectDescription) {
        const detail = document.createElement('div');
        detail.textContent = formatStatText(describeAttackEffect(effect));
        if (effect.effectImpactPercent > 0) {
          const hit = calculateAttackDamagePreview(source, attack).totalDamage;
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
  const attackTextContainer = document.createElement('div');
  attackTextContainer.className = 'attack-text-container';
  if (!descriptionOnly) {
    const natureRules = getAttackNatureRules(attack);
    const displayNature = natureRules.natures;
    const natureStat = natureRules.stat;
    const natureLabel = natureRules.label;
    const functionClass = getAttackCombatFunctionClass(attack);
    const roleLabel = functionClass === 'Support' ? 'Support' : 'Attaque';
    const isNecro = normArr(attack?.deadTarget).includes('yes');
    const isHex = !isNecro && normArr(attack?.attackTarget).includes('hexa');
    const targetLabel = isNecro ? 'Cadavre' : isHex ? 'Terrain' : 'Entité';
    const targetDomain = isNecro ? 'domain-necro' : isHex ? 'domain-invocateur' : 'domain-combattant';
    const { summonKind, isResurrection, effectOnly } = getAttackResolutionFlags(attack);
    const helpers = getAttackAttributeHelpers(attack, natureRules, { roleLabel, targetLabel, summonKind, isResurrection, effectOnly });

    const roleInfoDiv = document.createElement('div');
    roleInfoDiv.className = 'ciblage-attack-detail-infos attack-attribute-row';
    roleInfoDiv.innerHTML = `<span class="attack-info-type">Rôle :</span> <span class="attack-role-value ${functionClass}"><span class="attack-attribute-picto attack-role-picto ${functionClass}" aria-hidden="true"></span>${roleLabel}</span>`;
    bindAttackAttributeHelper(roleInfoDiv.querySelector('.attack-role-value'), 'attackRole', helpers.role, entity, attack);

    const targetingInfoDiv = document.createElement('div');
    targetingInfoDiv.className = 'ciblage-attack-detail-infos attack-attribute-row';
    targetingInfoDiv.innerHTML = `<span class="attack-info-type">Cible :</span> <span class="attack-target-value ${targetDomain}"><span class="attack-attribute-picto attack-target-picto ${functionClass} ${isNecro ? 'Necro' : ''} ${targetDomain}" aria-hidden="true"></span>${targetLabel}</span>`;
    bindAttackAttributeHelper(targetingInfoDiv.querySelector('.attack-target-value'), 'attackTarget', helpers.target, entity, attack);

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
    bindAttackAttributeHelper(attackTypeDiv.querySelector('.attack-nature'), natureStat, helpers.nature, entity, attack);
    attackTextContainer.append(roleInfoDiv, targetingInfoDiv, attackNatureRange(attack, entity, helpers.range), attackTypeDiv);
    if (!effectOnly && summonKind !== 'entity' && attack.combatFunction === 'Attaquant' && natureRules.colors.length > 1) {
      const distribution = document.createElement('div');
      distribution.className = 'attack-nature-distribution';
      distribution.textContent = natureRules.key === 'hybrid' ? 'Encaissement : 50 % physique / 50 % magique.'
        : `Répartition : ${natureRules.colors.map(color => `${(natureRules.profile[color] / natureRules.profile.total * 100).toFixed(1)} % ${{red: 'physique', blue: 'magique', yellow: 'perçant'}[color]}`).join(' / ')}.`;
      attackTextContainer.append(distribution);
    }
  }

  const description = document.createElement('div');
  description.className = 'attack-description-wrapper';
  if (showsRatioDamage(attack) || attack.attackDescription?.includes('{$totalDamage}')
    || attack.attackDescription?.includes('{totalExecutionDamage}') || normArr(attack.effets).includes('summonProfanation')) {
    description.dataset.entityId = String(entity?.id ?? '');
    description._refreshDescription = owner => {
      const currentAttack = resolveAttackDefinitionForEntity(owner, attackSelectionKey(attack), attackDetails) || attack;
      description.innerHTML = generateAttackDescription(currentAttack, owner);
      bindHelperEntity(description.closest('.attack-details, .attack-light-description'), createAttackStatView(owner, currentAttack));
      if (compact) compactAttackDescription(description);
    };
  }
  description.innerHTML = generateAttackDescription(attack, entity);
  attackTextContainer.append(description);
  const effectsList = document.createElement('div');
  effectsList.className = 'attack-effects-list';
  if (compact) effectsList.dataset.compact = 'true';
  attackTextContainer.append(effectsList);
  renderAttackEffects(effectsList, attack, entity);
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

function getAttackAttributeHelpers(attack, nature, labels) {
  return buildAttackAttributeHelpers(attack, nature, labels, { normArr, balanceData });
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
    // Keep the full nature and effect explanations available through their helpers.
    description.querySelector('.attack-nature-distribution')?.remove();
  }
  const preview = (attack.combatFunction === 'Support' || hasDirectAmount(attack))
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

  if (rangeArr.includes("melee")) {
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
      <div class="picto-stat ${rangeKey}" data-stat="${rangeKey}"></div>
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
