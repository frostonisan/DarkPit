import { DEFAULT_PORTRAIT_SRC } from '../../data/entityVisuals.js';
import { updateCurrentAttackDisplay } from "../../rendering/combatProfile.js";
import { updateBonusLifeCounters } from '../../rendering/vitalFeedback.js';
import { syncDOMWithStats } from '../statistics/components.js';
import { configureInventoryEntityNavigation } from "../navigation.js";
import { createEntityResourceSummary } from '../entityResources.js';
import { getStatSystemResult } from '../../entities/statRead.js';
import { HELPER_TEXT } from "../../data/helpers.js";
import { cachedResourceUrl } from "../../data/loaderList.js";
import { createPlayerMenuButton } from '../playerMenu.js';
import { attackDetails } from "../../data/attackList.js";
import { balanceData } from "../../data/balanceData.js";
import { isAdminEntity, isEntityAvailableInMode } from '../../data/entityNest.js';
import { isAdminMode } from '../../storage/playerState.js';
import { loadArmyComposition } from '../../storage/gameSession.js';
import { createFormation } from '../../board/composition.js';
import { getFootprintOccupant } from '../../board/occupancy.js';
import { loadFromLocalStorage, purgeStatPreview } from '../../storage/valueStorage.js';
import { getSafe } from '../../entities/statAccess.js';
import { getMovementWeightMalus, getStatMalusSources } from '../../entities/statSummary.js';
import { entites } from '../../entities/battleRoster.js';
import { calculateTranscendenceExtraLife } from '../../entities/statMath.js';
import { attackSelectionKey } from "../../combat/attackResolution.js";
import { calculateMysticismTranceDuration } from '../../combat/statCalculations.js';
import { calculateTotalRegenAmount } from '../../entities/derivedStats.js';

import {
  removeItemDescription,
  DropInventorytoCodex,
  equippedHoverDescription,
} from "../../items/itemManager.js";

import { goldTitle } from '../../rendering/textLayout.js';
import { syncEntityAuras } from "../../rendering/auras.js";
import { closeAttackEssenceSocketPopups } from "../../items/essences.js";
import { getStageAccess, requireSafeMenuAccess } from '../../app/stageAccess.js';
import {
  bindCodexNavigationMemory, getCodexMenuIndex, setCodexMenuIndex, getCodexSubstatMode, setCodexSubstatMode,
  createCodexSubstatTab, activeIndex1Based, toggleWindowInMenuMap, reorderMenuMapChildren, rememberRosterPosition,
  MenuContainerDisplayRules, preparePlayerMenu, closeCodexCards, syncCodexShortcut, clearPendingInventoryCodexAttackTarget,
  findInventoryEntityById, setPendingInventoryCodexAttackTarget,
} from '../navigation.js';
import { bindHelperEntity, getBoundHelperEntity } from "../statistics/helpers.js";
import {
  createEntityPowerValue, createUmbraBlock, createStatSection, finalizeCodexStatSection, bindCodexStatGroupToggles,
  removeEmptyCodexStatGroup, statTitle, createFullStatDom, entityHasKey, readEntityKey,
  createValideStatDom,
} from "../statistics/components.js";
import {
  createCodexInformationBattlePage, createCodexProfileSummary, createCodexProfileHistory, createCodexEntityView,
  ensureDirectEntityView, removeDirectEntityView, createEntityLore,
} from "./profile.js";
import {
  normalizeInventoryLookupValue,
  getInventoryAttackKeyCandidates,
  createAttackReadOnlyOverview,
  createAttackSubmenu,
} from "../attacks.js";
import {
  createLevelUpForm, LevelupSignal, renderCodexUmbraSubstatPanel, createSoulSubmenu, createStatsSubmenu,
  createSoulGraphPanel, createArchetypesList,
  createExtraLifeView, hasCodexResurrections,
} from "./stats.js";
import { applyCombatProfileView } from '../../rendering/combatProfile.js';
import { createPlayerInventoryView } from "../inventory.js";

// Army and entity Codex navigation, composition and focused attack routing.
window.addEventListener('adminModeChanged', ({ detail }) => {
    if (!detail.enabled) document.querySelectorAll('[data-admin-entity]').forEach(node => node.remove());
    syncCodexShortcut();
});

function escapeInventorySelectorValue(value = '') {
    const text = String(value ?? '');
    if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
        return CSS.escape(text);
    }
    return text.replace(/["\\]/g, '\\$&');
}

function normalizeInventoryCodexAttackTarget(attackTarget = {}, slotIndex = null) {
    const target = attackTarget && typeof attackTarget === 'object' && !Array.isArray(attackTarget)
        ? attackTarget
        : { key: attackTarget };
    const attackIndex = Number(target.attackIndex ?? target.index);
    const resolvedSlotIndex = target.slotIndex ?? slotIndex;

    return {
        keys: getInventoryAttackKeyCandidates(target),
        attackIndex: Number.isFinite(attackIndex) ? Math.max(0, Math.floor(attackIndex)) : null,
        slotIndex: Math.max(0, Math.floor(Number(resolvedSlotIndex) || 0)),
    };
}

function findInventoryCodexAttackSocketRoots(codexRoot, target) {
    if (!codexRoot) return [];

    const roots = Array.from(codexRoot.querySelectorAll('[data-attack-essence-sockets="true"]'));
    if (!roots.length) return [];

    const filterByAttackIndex = (candidates) => {
        if (target.attackIndex === null) return candidates;
        return candidates.filter(root => Number(root.dataset.attackIndex) === target.attackIndex);
    };
    const keySet = new Set(target.keys.map(normalizeInventoryLookupValue).filter(Boolean));
    const keyedRoots = roots.filter(root => keySet.has(normalizeInventoryLookupValue(root.dataset.attackKey)));
    const indexedKeyedRoots = filterByAttackIndex(keyedRoots);
    if (indexedKeyedRoots.length) return indexedKeyedRoots;
    if (keyedRoots.length) return keyedRoots;

    const indexedRoots = filterByAttackIndex(roots);
    if (indexedRoots.length) return indexedRoots;

    if (target.attackIndex !== null) {
        const thumbRoots = roots.filter(root => root.classList.contains('attack-essence-sockets--thumb'));
        const detailRoots = roots.filter(root => root.classList.contains('attack-essence-sockets--detail'));
        return [
            thumbRoots[target.attackIndex],
            detailRoots[target.attackIndex],
            roots[target.attackIndex],
        ].filter(Boolean);
    }

    return roots;
}

function findInventoryCodexSocketInRoots(roots, slotIndex, preferDetail = true) {
    const normalizedSlotIndex = Math.max(0, Math.floor(Number(slotIndex) || 0));
    const oneBasedIndex = normalizedSlotIndex + 1;
    const sortedRoots = [...roots].sort((a, b) => {
        if (!preferDetail) return 0;
        const aDetail = a.classList.contains('attack-essence-sockets--detail') ? 0 : 1;
        const bDetail = b.classList.contains('attack-essence-sockets--detail') ? 0 : 1;
        return aDetail - bDetail;
    });

    for (const root of sortedRoots) {
        const socket = root.querySelector(`[data-slot-index="${normalizedSlotIndex}"]`)
            || root.querySelector(`[data-index="${oneBasedIndex}"]`);
        if (socket) return { root, socket };
    }

    return null;
}

function clickInventoryCodexAttackThumb(root) {
    const container = root?.closest('.attack-image-container');
    const attackImage = container?.querySelector('.attack-image');
    if (!attackImage) return false;

    attackImage.click();
    return true;
}

function openAttackEssencePopupInCodex(codexRoot, attackTarget = {}, slotIndex = null) {
    if (!codexRoot) return false;

    const target = normalizeInventoryCodexAttackTarget(attackTarget, slotIndex);
    const roots = findInventoryCodexAttackSocketRoots(codexRoot, target);
    if (!roots.length) return false;

    const directDetail = findInventoryCodexSocketInRoots(
        roots.filter(root => root.classList.contains('attack-essence-sockets--detail')),
        target.slotIndex,
        true
    );
    if (directDetail?.socket) {
        directDetail.socket.click();
        return true;
    }

    const thumbRoot = roots.find(root => root.classList.contains('attack-essence-sockets--thumb'));
    if (thumbRoot && clickInventoryCodexAttackThumb(thumbRoot)) {
        requestAnimationFrame(() => {
            const refreshedRoots = findInventoryCodexAttackSocketRoots(codexRoot, target);
            const refreshedSocket = findInventoryCodexSocketInRoots(refreshedRoots, target.slotIndex, true)
                || findInventoryCodexSocketInRoots([thumbRoot], target.slotIndex, false);
            refreshedSocket?.socket?.click();
        });
        return true;
    }

    const fallback = findInventoryCodexSocketInRoots(roots, target.slotIndex, true);
    if (!fallback?.socket) return false;

    fallback.socket.click();
    return true;
}

function scheduleOpenAttackEssencePopupInCodex(codexRoot, attackTarget, maxAttempts = 8) {
    let attempts = Math.max(1, Math.floor(Number(maxAttempts) || 1));

    const tryOpen = () => {
        if (!codexRoot?.isConnected) {
            clearPendingInventoryCodexAttackTarget(attackTarget);
            return;
        }
        if (openAttackEssencePopupInCodex(codexRoot, attackTarget)) {
            clearPendingInventoryCodexAttackTarget(attackTarget);
            return;
        }

        attempts -= 1;
        if (attempts > 0) {
            requestAnimationFrame(tryOpen);
        } else {
            clearPendingInventoryCodexAttackTarget(attackTarget);
        }
    };

    tryOpen();
}

function openInventoryEntityCodexTarget({
    entityId,
    submenu = 'equipment',
    attackKey = '',
    attackKeys = [],
    attackIndex = null,
    slotIndex = null,
} = {}) {
    const entite = findInventoryEntityById(entityId);
    if (!entite) return false;

    const gameUi = document.querySelector('.Game-UI');
    if (!gameUi) return false;

    let menuMap = gameUi.querySelector('.menu-map-container');
    if (!menuMap) {
        menuMap = document.createElement('div');
        menuMap.className = 'menu-map-container';
        gameUi.appendChild(menuMap);
    }

    closeCodexCards(menuMap);

    const attackTarget = {
        entityId: entite.id,
        key: attackKey,
        keys: attackKeys,
        attackIndex,
        slotIndex,
    };
    setPendingInventoryCodexAttackTarget(submenu === 'attack' ? attackTarget : null);

    setCodexMenuIndex(submenu === 'attack' ? 2 : 1);

    createCodexEntityScan(entite, menuMap, `codex-entity_${entite.id}`);

    requestAnimationFrame(() => {
        const codexRoot = document.getElementById(`codex-entity_${entite.id}`);
        if (submenu !== 'attack') codexRoot?.querySelector('.codex-profile-tabs [data-mode="stuff"]')?.click();

        reorderMenuMapChildren();
        MenuContainerDisplayRules();

        if (submenu !== 'attack') return;

        requestAnimationFrame(() => {
            const refreshedCodexRoot = document.getElementById(`codex-entity_${entite.id}`);
            scheduleOpenAttackEssencePopupInCodex(refreshedCodexRoot, attackTarget);
        });
    });

    return true;
}

// La formation automatique inclut les nouvelles recrues. Une formation
// enregistrée ne déploie que les entités dont la position est valide.
function codexFormation(army) {
    const admin = isAdminMode();
    return createFormation(loadArmyComposition(), army.filter(unit => isEntityAvailableInMode(unit, admin)));
}

export function refreshArmyFormationMarks(list = document.querySelector('.army-codex-list'), army) {
    if (!list) return;
    const formation = codexFormation(army ?? loadFromLocalStorage('selectedArmyA', []));
    for (const entry of list.querySelectorAll('.codex-entity-list')) {
        const id = entry.dataset.armyId;
        const state = id === String(formation.lordId) ? 'commander'
            : formation.positions[id] ? 'deployed' : formation.reinforcements[id] != null ? 'reinforcement' : 'reserve';
        if (entry.dataset.deployment === state) continue;
        entry.dataset.deployment = state;
        const label = state === 'commander' ? 'Commandant' : state === 'deployed' ? 'Déployée'
            : state === 'reinforcement' ? 'Renfort' : 'En réserve';
        entry.querySelector('.codex-Level').title = label;
        entry.setAttribute('aria-description', label);
    }
}

function createEntityCodex(entite, parentDiv, { composition = false } = {}) {
    if (!isEntityAvailableInMode(entite, isAdminMode())) return null;
    const codexEntry = document.createElement('div');
    if (isAdminEntity(entite)) codexEntry.dataset.adminEntity = 'true';
    codexEntry.classList.add('codex-entity-list');
    codexEntry.id = `CodexEntityList_${entite.id}`;

    // Bloc Niveau
  const levelDiv = document.createElement('div');
levelDiv.classList.add('codex-Level');

const levelP = document.createElement('p');
levelP.classList.add('level-codex-number', 'lvl');
levelP.setAttribute('data-stat', 'lvl');
levelP.setAttribute("data-entity-id", entite.id);
levelP.textContent = `${entite.level.current}`;
levelDiv.appendChild(levelP);

    // Bloc Sprite
const spriteImgContainer = document.createElement('div');
spriteImgContainer.classList.add('codex-entity-sprite-container');
spriteImgContainer.id = `codex-entity-sprite-container_${entite.id}`;
spriteImgContainer.dataset.dropable = 'true';
spriteImgContainer.dataset.entityId = entite.id;
if (!composition) requestAnimationFrame(() => {
  LevelupSignal(entite, 'icon', {
    parent: `#codex-entity-sprite-container_${entite.id}`
  });
});

    const spriteImg = document.createElement('img');
    spriteImg.src = cachedResourceUrl(entite.sprite || entite.portrait || DEFAULT_PORTRAIT_SRC);
    spriteImg.alt = entite.name;
    spriteImg.classList.add('codex-entity-sprite');
    spriteImg.dataset.dropable = 'true';
    spriteImg.dataset.entityId = entite.id;
    spriteImgContainer.appendChild(spriteImg);

    // Bloc Infos
    const textInfos = document.createElement('div');
    textInfos.classList.add('codex-text-infos');
    const nameP = document.createElement('p');
    nameP.classList.add('codex-entity-name');
    nameP.textContent = entite.nickname ?? entite.name;
    const nameRow = document.createElement('div');
    nameRow.className = 'entity-power-name-row';
    nameRow.append(nameP, createEntityPowerValue(entite));
    textInfos.appendChild(nameRow);
    const entiteInfos = createEntityResourceSummary(entite, { header: textInfos });

    codexEntry.appendChild(spriteImgContainer);
	codexEntry.appendChild(levelDiv);
    codexEntry.appendChild(entiteInfos);

    if (composition) {
        for (const node of [codexEntry, ...codexEntry.querySelectorAll('[id], [data-dropable]')]) {
            node.removeAttribute('id');
            node.removeAttribute('data-dropable');
        }
        spriteImg.draggable = false;
    } else {
        codexEntry.dataset.armyId = entite.id;
        DropInventorytoCodex(codexEntry, entite.id);
    }
    parentDiv.appendChild(codexEntry);
	return codexEntry;
}

let cleanupTopLinesClass = null;

const CODEX_SECTION_CLASSES = [
  "section-profil",
  "section-stats",
  "section-attaques",
  "section-soul",
  "section-informations",
  "section-inventaire"
];

function setCodexActiveSectionClass(codexRootEl, section) {
  if (!codexRootEl) return;

  // normalisation
  const key = String(section || "").trim().toLowerCase();

  // purge
  codexRootEl.classList.remove(...CODEX_SECTION_CLASSES);

  // apply
  if (key === "profil") codexRootEl.classList.add("section-profil");
  else if (key === "stats") codexRootEl.classList.add("section-stats");
  else if (key === "attaques") codexRootEl.classList.add("section-attaques");
  else if (key === "soul") codexRootEl.classList.add("section-soul");
  else if (key === "informations") codexRootEl.classList.add("section-informations");
  else if (key === "inventaire") codexRootEl.classList.add("section-inventaire");
}

function getCurrentCodexEntity(entity, army) {
  const matches = candidate => String(candidate?.id) === String(entity?.id);
  // Admin board entities may only exist in memory (including Side B).
  // A cached Codex copy or saved army must not hide their validated edits.
  if (getStageAccess().admin) {
    const live = entites.find(matches);
    if (live) return live;
  }
  return (army ?? loadFromLocalStorage('selectedArmyA', [])).find(matches) || entity;
}

function  createCodexEntityScan(entite, container, codexId, positionClass = '') {
    const army = loadFromLocalStorage('selectedArmyA', []);
    entite = getCurrentCodexEntity(entite, army);
    if (!isEntityAvailableInMode(entite, isAdminMode())) return null;
    if (container.classList.contains('menu-map-container')) preparePlayerMenu('codex-entity-scan');
    const codexDiv = document.createElement('div');
    if (isAdminEntity(entite)) codexDiv.dataset.adminEntity = 'true';
    const navigationMemory = bindCodexNavigationMemory(codexDiv, entite.id);
    if (isAdminMode()) window.dispatchEvent(new CustomEvent('entityInspectionFocused', { detail: { entityId: entite.id } }));
    codexDiv.addEventListener('pointerdown', () => {
        if (isAdminMode()) window.dispatchEvent(new CustomEvent('entityInspectionFocused', { detail: { entityId: entite.id } }));
    });
    codexDiv.classList.add('codex-entity-scan', entite.type);
    if (entite.side !== 'B' && String(codexFormation(army).lordId) === String(entite.id)) {
        codexDiv.dataset.deployment = 'commander';
    }
    applyCombatProfileView(codexDiv, entite);
    if (positionClass) codexDiv.classList.add(positionClass);
    codexDiv.id = codexId;
    bindHelperEntity(codexDiv, entite);

    const closeButton = document.createElement('button');
    closeButton.type = 'button';
    closeButton.className = 'close-button window-close';
    closeButton.setAttribute('aria-label', 'Fermer la fiche de ' + entite.name);
    closeButton.addEventListener('click', () => {
        closeAttackEssenceSocketPopups();
        closeCodexCards(container, entite.id);
        removeItemDescription();
        reorderMenuMapChildren();
        MenuContainerDisplayRules();
    });
    codexDiv.appendChild(closeButton);
	let codexColumn1 = document.createElement('div');
    codexColumn1.className = 'codex-colomn-1';
	const codexEntityView = createCodexEntityView(entite, { createResurrections: createExtraLifeView, hasResurrections: hasCodexResurrections });
    codexColumn1.appendChild(codexEntityView);

function ensureCodexAuraContainer() {
  // ✅ UNIQUEMENT dans la vue directe
  const viewRoot = codexColumn1.querySelector(
    `.codex-entity-view[data-id="${entite.id}"]`
  );
  if (!viewRoot) return null;

  const imageContainer = viewRoot.querySelector(".codex-scan-image-container");
  if (!imageContainer) return null;

  // Overlay stable
  imageContainer.style.position = "relative";

  let aura = imageContainer.querySelector(`#auraContainer_codex_${entite.id}`);
  if (!aura) {
    aura = document.createElement("div");
    aura.id = `auraContainer_codex_${entite.id}`;
    aura.className = `aura-container codex side-${entite.side} ${entite.class}`;
    // ✅ important : dans le container image, pas ailleurs
    imageContainer.prepend(aura);
  } else {
    aura.className = `aura-container codex side-${entite.side} ${entite.class}`;
  }

  aura.style.position = "absolute";
  // aura.style.inset = "0";
  aura.style.pointerEvents = "none";

  return aura;
}
const syncCodexAuras = () => {
  const auraContainer =
    ensureCodexAuraContainer();

  if (!auraContainer?.isConnected) {
    return;
  }

  syncEntityAuras(
    entite,
    auraContainer
  );
};

let AuraContainer = ensureCodexAuraContainer();

requestAnimationFrame(() => {
  requestAnimationFrame(syncCodexAuras);
});

const codexImage = document.querySelector(
  `.codex-entity-view[data-id="${entite.id}"]
   img.codex-scan-image`
);

if (codexImage) {
  if (codexImage.complete) {
    requestAnimationFrame(syncCodexAuras);
  } else {
    codexImage.addEventListener(
      "load",
      syncCodexAuras,
      { once: true }
    );
  }
}

let codexColumn4 = document.createElement('div');
    codexColumn4.className = 'codex-colomn-4';

    let codexColumn2 = document.createElement('div');
    codexColumn2.className = 'codex-colomn-2';

  const sections = ['Profil', 'Attaques', 'Stats', 'Soul', 'Informations', 'Inventaire'];
  let informationMode = 'history';
  codexDiv.addEventListener('click', event => {
    const link = event.target.closest('[data-profile-destination]');
    if (!link || !codexDiv.contains(link)) return;
    const mode = link.dataset.profileDestination;
    if (mode === 'combat') {
      informationMode = 'combat';
      showSection('Informations');
    } else {
      setCodexSubstatMode(mode);
      showSection('Stats');
    }
    // Explicit navigation wins over the previous subtab restored on this frame.
    requestAnimationFrame(() => {
      if (codexDiv.isConnected) codexDiv.querySelector(`.section-content .codex-substat-toggle [data-mode="${mode}"]`)?.click();
    });
  });
    let codexColumn3 = document.createElement('div');
    codexColumn3.className = 'codex-colomn-3';
function getActiveCodexInnerSection(codexColumn2) {
  const activeBtn = codexColumn2.querySelector(".codex-inner-menu.active");
  return activeBtn?.dataset.section || null;
}

function hasLevelUpPreview(entite) {
  const preview = entite?.modifierStats?.preview;
  const statLeveled = preview?.statLeveled;

  return !!(
    preview &&
    statLeveled &&
    Object.keys(statLeveled).length > 0
  );
}

function purgeLevelUpPreviewOnSoulExit(entite, codexColumn2, nextSection) {
  const currentSection = getActiveCodexInnerSection(codexColumn2);

  // On ne purge que si on quitte Soul vers un autre onglet
  if (currentSection !== "Soul") return;
  if (nextSection === "Soul") return;

  // Si aucun brouillon de level-up n'existe, rien à faire
  if (!hasLevelUpPreview(entite)) return;

  console.log("🧹 Sortie de Soul sans validation : purge preview level-up", {
    entiteId: entite.id,
    name: entite.name,
    nextSection
  });

  // 1. Purge mémoire immédiate
  if (entite.modifierStats?.preview) {
    delete entite.modifierStats.preview;
  }

  // 2. Purge localStorage / selectedArmyA
  purgeStatPreview(entite.id);

  // 3. Nettoyage visuel de sécurité si des nodes existent encore
  document
    .querySelectorAll(`#codex-entity_${entite.id} .entite-stat.preview`)
    .forEach(el => {
      el.textContent = "";
      el.classList.add("is-hidden");
    });

  document
    .querySelectorAll(`#codex-entity_${entite.id} .stat-container`)
    .forEach(el => {
      el.classList.remove("upgraded", "reducted", "has-preview", "last-substat", "last-attribut");
      delete el.dataset.previewDelta;
    });

  document
    .querySelectorAll(`#archetype-icons-${entite.id} .archetype-icon.preview`)
    .forEach(el => el.remove());
}
function openCodexAttackDetail(attack, attackIndex = null, slotIndex = null) {
  const attackTarget = {
    entityId: entite.id,
    key: attackSelectionKey(attack),
    keys: getInventoryAttackKeyCandidates(attack),
    attackIndex,
    slotIndex,
  };
  setPendingInventoryCodexAttackTarget(attackTarget);
  setCodexMenuIndex(2);
  showSection('Attaques');

  if (slotIndex == null) {
    clearPendingInventoryCodexAttackTarget(attackTarget);
    return;
  }

  requestAnimationFrame(() => scheduleOpenAttackEssencePopupInCodex(codexDiv, attackTarget));
}
function showSection(section) {
  navigationMemory.capture();
  closeAttackEssenceSocketPopups();
  entite = getCurrentCodexEntity(entite);

  // ✅ stats-view ON uniquement sur la section Stats, OFF sinon
  const codexRoot = document.getElementById(codexId) || codexDiv; // codexId = "codex-entity_..."
  bindHelperEntity(codexRoot, entite);
  setCodexActiveSectionClass(codexRoot, section);
  codexRoot.classList.remove('battle-stats-view');
  purgeLevelUpPreviewOnSoulExit(entite, codexColumn2, section);
  if (cleanupTopLinesClass) {
    cleanupTopLinesClass();
    cleanupTopLinesClass = null;
  }

  codexColumn3.querySelector('.attack-submenu')?._dispose?.();
  codexColumn3.innerHTML = "";
  codexColumn3.classList.remove('stat', 'umbra', 'archetype', 'soul');

  const sectionDiv = document.createElement("div");
  sectionDiv.className = `section-content ${section.toLowerCase()}`;

// ✅ menu state
codexColumn2.querySelectorAll(".codex-inner-menu").forEach(btn => {
  btn.classList.toggle("active", btn.dataset.section === section);
});

// ✅ injecte le level up icon
const soulMenuEl = codexColumn2.querySelector('.codex-inner-menu:has(.codex-soul)');

LevelupSignal(entite, 'icon', {
  section: 'Soul',
  parent: soulMenuEl,
  onOpen: (s) => showSection(s)
});

  const menuIdx1 = activeIndex1Based(codexColumn2, ".codex-inner-menu");
  setCodexMenuIndex(menuIdx1);
  // =========================
  // INFORMATIONS
  // =========================
if (section === "Informations") {
  resetCodexColumn1(codexColumn1);
  toggleCodexSideColumns(section, codexColumn1, entite, { onOpenAttack: openCodexAttackDetail });

  const { textDiv, ambianceDiv } = createEntityLore(entite);
  codexColumn1.appendChild(ambianceDiv);

  const tabs = document.createElement('div');
  tabs.className = 'codex-substat-toggle codex-information-tabs codex-fixed-menu';
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', 'Informations de l’entité');
  const historyTab = createCodexSubstatTab({ mode: 'history', iconClass: 'picto-histoire', title: 'Histoire' });
  const combatTab = createCodexSubstatTab({ mode: 'combat', iconClass: 'picto-battlestat', title: 'Caractéristiques de combat' });
  historyTab.id = `codex-information-history-tab-${entite.id}`;
  combatTab.id = `codex-information-combat-tab-${entite.id}`;
  historyTab.setAttribute('role', 'tab');
  combatTab.setAttribute('role', 'tab');
  tabs.append(historyTab, combatTab);

  const historyPage = document.createElement('div');
  historyPage.className = 'codex-information-history';
  historyPage.setAttribute('role', 'tabpanel');
  historyPage.setAttribute('aria-labelledby', historyTab.id);

  const entityName = document.createElement("h3");
  entityName.className = "codex-entity-name-only";
  entityName.textContent =
    entite?.name ||
    entite?.nom ||
    entite?.class ||
    "Entité inconnue";
  entityName.appendChild(createEntityPowerValue(entite));

  const goldline = document.createElement("div");
  goldline.className = "separation-line golden";

  historyPage.append(entityName, goldline, textDiv);
  const battlePage = createCodexInformationBattlePage(entite);
  battlePage.setAttribute('role', 'tabpanel');
  battlePage.setAttribute('aria-labelledby', combatTab.id);
  sectionDiv.append(tabs, historyPage, battlePage);

  const setInformationMode = mode => {
    const selected = mode === 'combat' ? 'combat' : 'history';
    codexRoot.classList.toggle('battle-stats-view', selected !== 'history');
    for (const [key, tab, page] of [['history', historyTab, historyPage], ['combat', combatTab, battlePage]]) {
      page.hidden = key !== selected;
      tab.classList.toggle('active', key === selected);
      tab.setAttribute('aria-selected', String(key === selected));
    }
    informationMode = selected;
  };
  historyTab.addEventListener('click', () => setInformationMode('history'));
  combatTab.addEventListener('click', () => setInformationMode('combat'));
  setInformationMode(informationMode);
}
 // =========================
  // PROFIL
  // =========================
  if (section === "Profil") {
    if (!codexColumn1.querySelector(':scope > .codex-entity-view')) resetCodexColumn1(codexColumn1);
    ensureDirectEntityView(codexColumn1, entite, { createResurrections: createExtraLifeView, hasResurrections: hasCodexResurrections });
    toggleCodexSideColumns(section, codexColumn1, entite, { onOpenAttack: openCodexAttackDetail });

    const entityStatsDiv = document.createElement("div");
    entityStatsDiv.className = "entity-details-stats codex-profile-details";
    const heading = document.createElement('div');
    heading.className = 'codex-profile-heading';
    const identity = document.createElement('div');
    identity.className = 'codex-profile-identity';
    heading.append(createCodexProfileHistory(entite), identity);
    const portrait = document.createElement('div');
    portrait.className = `codex-profile-title-portrait portrait-container ${entite.type}`;
    const portraitImage = document.createElement('img');
    portraitImage.className = `portrait-sprite side-${entite.side}`;
    portraitImage.src = cachedResourceUrl(entite.portrait || DEFAULT_PORTRAIT_SRC);
    portraitImage.alt = `Portrait de ${entite.name}`;
    portraitImage.draggable = false;
    const portraitFrame = document.createElement('div');
    portraitFrame.className = `portrait-cadre ${entite.type} ${entite.side}`;
    portraitFrame.setAttribute('aria-hidden', 'true');
    portrait.append(portraitImage, portraitFrame);
    heading.append(portrait);
    entityStatsDiv.appendChild(heading);

    const StatEntityInfos = document.createElement("div");
    StatEntityInfos.className = "entite-stat-infos";

    const StatEntityNameLvl = document.createElement("div");
    StatEntityNameLvl.className = "entite-stat-name-level";

    const StatEntityName = document.createElement("div");
    StatEntityName.textContent = `${entite.name}`;
    StatEntityName.appendChild(createEntityPowerValue(entite));
    StatEntityName.className = "entite-stat-name";

    const StatEntityLvl = document.createElement("div");
    StatEntityLvl.textContent = ` · Niveau ${entite.level.current}`;
    StatEntityLvl.className = "entite-stat-level";

    StatEntityNameLvl.appendChild(StatEntityName);
    StatEntityNameLvl.appendChild(StatEntityLvl);

    StatEntityInfos.appendChild(StatEntityNameLvl);
    StatEntityInfos.appendChild(
      LevelupSignal(entite, "bouton", { onOpen: (s) => showSection(s), section: "Soul" })
    );

    identity.appendChild(StatEntityInfos);

    const roleTypeDiv = document.createElement("div");
    roleTypeDiv.className = "entite-role-type";
    applyCombatProfileView(roleTypeDiv, entite, { text: true, helper: true });
    if (entite.archetypeFrozen === true) {
      const frozen = document.createElement('span');
      frozen.className = 'entity-frozen-badge';
      frozen.textContent = 'Figée';
      frozen.title = HELPER_TEXT.frozenEntity;
      roleTypeDiv.appendChild(frozen);
    }
    identity.appendChild(roleTypeDiv);

    entityStatsDiv.appendChild(createCodexProfileSummary(entite));

    sectionDiv.appendChild(entityStatsDiv);

    sectionDiv.appendChild(createAttackReadOnlyOverview(entite, {
      variant: 'profile',
      onOpenAttack: openCodexAttackDetail,
    }));

  }
// =========================
// STATS 
// =========================
if (section === "Stats") {
  if (!codexColumn1.querySelector(':scope > .codex-entity-view')) resetCodexColumn1(codexColumn1);
  ensureDirectEntityView(codexColumn1, entite, { createResurrections: createExtraLifeView, hasResurrections: hasCodexResurrections });
  toggleCodexSideColumns("Profil", codexColumn1, entite);

  const statsBlock = document.createElement("div");
  statsBlock.className = "codex-attack-stat-block";
  const subStatToggle = document.createElement("div");
  subStatToggle.className = "codex-substat-toggle codex-stats-tabs codex-fixed-menu";
  subStatToggle.setAttribute('role', 'group');
  subStatToggle.setAttribute('aria-label', 'Caractéristiques et Umbras de l’entité');

  const statTab = createCodexSubstatTab({
    mode: "stat",
    iconClass: "picto-stat-percent",
    title: "Voir les caractéristiques",
    text: ""
  });

  const umbraTab = createCodexSubstatTab({
    mode: "umbra",
    iconClass: "picto-umbra",
    title: "Voir les Umbras",
    text: ""
  });

  subStatToggle.append(umbraTab, statTab);

  const subStatContainer = document.createElement("div");
subStatContainer.className = "codex-substat-container codex-substat-panel codex-substat-panel--umbra";
subStatContainer.dataset.entityId = entite.id;

const setStatsPanelMode = (mode) => {
  const isStat = mode === "stat";
  const isUmbra = mode === "umbra";

  // Build only the requested view, using the latest entity on its first visit.
  entite = getCurrentCodexEntity(getBoundHelperEntity(codexDiv) || entite);
  bindHelperEntity(codexDiv, entite);
  if (isStat && !statsBlock.firstElementChild) buildStatsPanel();
  if (isUmbra && !subStatContainer.firstElementChild) renderCodexUmbraSubstatPanel(subStatContainer, entite);

  codexColumn3.classList.toggle("stat", isStat);
  codexColumn3.classList.toggle("umbra", isUmbra);

  statsBlock.style.display = isStat ? "" : "none";
  subStatContainer.style.display = isUmbra ? "" : "none";

  [statTab, umbraTab].forEach(tab => {
    tab.classList.toggle("active", tab.dataset.mode === mode);
    tab.setAttribute('aria-pressed', String(tab.dataset.mode === mode));
  });

  // The navigation memory already restores the active tab per entity.
  // Keep the existing saved choice between statistics and Umbras unchanged.
  setCodexSubstatMode(mode);
};
  statTab.addEventListener("click", () => setStatsPanelMode("stat"));
  umbraTab.addEventListener("click", () => setStatsPanelMode("umbra"));

  function buildStatsPanel() {
  const statTitleAttribut = goldTitle('Attributs', 'p');

  const attributheader = document.createElement("div");
  attributheader.className = "entity-stats-section attributs";

  createUmbraBlock(attributheader, 'Force', () => getSafe(entite, "strength", 0), entite, "strength", false, 'attribut');
  createUmbraBlock(attributheader, 'Intelligence', () => getSafe(entite, "intelligence", 0), entite, "intelligence", false, 'attribut');
  createUmbraBlock(attributheader, 'Agilité', () => getSafe(entite, "agility", 0), entite, "agility", false, 'attribut');

  const statTitleStats = goldTitle('Caractéristiques', 'p');

  // ----------------------- ATTACK ----------------------- //
  const attackBlock = createStatSection({
    sectionClass: "attack",
    titleText: "Attaque",
    titleClass: "attack",
  });

  const frag = document.createDocumentFragment();

  frag.appendChild(statTitle({ statClass: "physicalDamage", title: "Attaques physiques :" }));

  frag.appendChild(createValideStatDom({ stat: "physicalDamage", label: "Puissance Physique : ", value: "${value}", entite }));
  frag.appendChild(  createValideStatDom({
    stat: "piercingDamage",
    label: "Puissance Perçante : ",
    value: "${value}",
    entite,
    dataStat: "piercingDamage",
  }));

  frag.appendChild(createValideStatDom({ stat: "physicalPen", label: "Pénétration résistance physique : ", value: "${value} %", entite, calculatorName: "calculatePhysicalPenPercent" }));

const criticalPowerValue = Number(readEntityKey(entite, "criticalPower")) || 0;
const criticalChanceValue = Number(readEntityKey(entite, "criticalChance")) || 0;
const criticalDamageValue = Number(readEntityKey(entite, "criticalDamage")) || 0;

const hasCriticalPower = criticalPowerValue > 0 || getStatMalusSources(entite, 'criticalPower').length > 0;
const hasCriticalChance = criticalChanceValue > 0 || getStatMalusSources(entite, 'criticalChance').length > 0;
const hasCriticalDamage = criticalDamageValue > 0 || getStatMalusSources(entite, 'criticalDamage').length > 0;

if (hasCriticalPower || hasCriticalChance) {
  frag.appendChild(createValideStatDom({
    stat: "criticalChance",
    originKey: hasCriticalChance ? "criticalChance" : "criticalPower",
    label: "Chance de coup critique :",
    value: "${value} %",
    entite,
    calculatorName: "calculateCritTotalChance",
    dataStat: "criticalChance"
  }));
}

if (hasCriticalPower || hasCriticalChance || hasCriticalDamage && criticalDamageValue !== balanceData.critical.damage.nativeBasePercent) {
  frag.appendChild(createValideStatDom({
    stat: "criticalDamage",
    originKey: hasCriticalDamage ? "criticalDamage" : "criticalPower",
    label: "Dégâts des coups critiques :",
    value: "+ ${value} %",
    entite,
    calculatorName: "calculateCritDamageBonus",
    dataStat: "criticalDamage"
  }));
}
  frag.appendChild(createValideStatDom({ stat: "ambidextry", label: "Chance de deuxième coup : ", value: "${value} %", entite, calculatorName: "calculateAmbidextryTotalChance" }));
  frag.appendChild(createValideStatDom({ stat: "ambidextry", label: "Dégâts du deuxième coup : ", value: "${value} %", entite, calculatorName: "calculateAmbidextryDamageBonus" }));

const bloodFuryValue = Number(readEntityKey(entite, "bloodFury")) || 0;
const bloodFuryExecutionChanceValue = Number(readEntityKey(entite, "bloodFuryExecutionChance")) || 0;
const bloodFuryExecutionDamageValue = Number(readEntityKey(entite, "bloodFuryExecutionDamage")) || 0;
const bloodFuryTargetThresholdValue = Number(readEntityKey(entite, "bloodFuryTargetThreshold")) || 0;

if (bloodFuryValue > 0 || bloodFuryExecutionChanceValue > 0 || getStatMalusSources(entite, 'bloodFuryExecutionChance').length) {
  frag.appendChild(createValideStatDom({
    stat: "bloodFuryExecutionChance",
    originKey: bloodFuryExecutionChanceValue > 0 ? "bloodFuryExecutionChance" : "bloodFury",
    label: "Chance d'exécution :",
    value: "${value} %",
    entite,
    calculatorName: "calculateBloodFuryExecutionPercent",
    dataStat: "bloodFuryExecutionChance"
  }));
}

if (bloodFuryValue > 0 || bloodFuryExecutionDamageValue > 0 || getStatMalusSources(entite, 'bloodFuryExecutionDamage').length) {
  frag.appendChild(createValideStatDom({
    stat: "bloodFuryExecutionDamage",
    originKey: bloodFuryExecutionDamageValue > 0 ? "bloodFuryExecutionDamage" : "bloodFury",
    label: "Dégâts de l'exécution :",
    value: "+ ${value}",
    entite,
    calculatorName: "calculateExecutionDamage",
    dataStat: "bloodFuryExecutionDamage"
  }));
}

if (bloodFuryValue > 0 || bloodFuryTargetThresholdValue > 0 || getStatMalusSources(entite, 'bloodFuryTargetThreshold').length) {
  frag.appendChild(createValideStatDom({
    stat: "bloodFuryTargetThreshold",
    originKey: bloodFuryTargetThresholdValue > 0 ? "bloodFuryTargetThreshold" : "bloodFury",
    label: "Vulnérabilité de la cible :",
    value: "${value} % HP",
    unitNote: 'HP max de la cible',
    entite,
    calculatorName: "calculateBloodFuryTargetThreshold",
    dataStat: "bloodFuryTargetThreshold"
  }));
}

frag.appendChild(createValideStatDom({
  stat: "bloodThirsty",
  originKey: "bloodThirsty",
  label: "Soif de sang :",
  value: "${value} %",
  entite,
  calculatorName: "getBloodThirstyPercent",
  dataStat: "bloodThirsty"
}));
  frag.appendChild(statTitle({ statClass: "magicalDamage", title: "Attaques magiques :" }));
  frag.appendChild(createValideStatDom({ stat: "magicalDamage", label: "Puissance Magique : ", value: "${value}", entite, calculatorName: "calculateMagicalTotal" }));
  frag.appendChild(createValideStatDom({ stat: "magicalPen", label: "Pénétration résistance magique : ", value: "${value} %", entite, calculatorName: "calculateMagicalPenPercent" }));
  frag.appendChild(createValideStatDom({ stat: "cognitiveExplosion", label: "Explosion cognitive : ", value: "+ ${value}", entite, calculatorName: "calculateCognitiveExplosionTotal" }));
  frag.appendChild(createValideStatDom({ stat: "cognitiveGenerator", label: "Générateur cognitif : ", value: "+ ${value}", entite, calculatorName: "calculateHypercognitionEssences" }));

  attackBlock.appendChild(frag);
  removeEmptyCodexStatGroup(attackBlock, 'physicalDamage');
  removeEmptyCodexStatGroup(attackBlock, 'magicalDamage');

  attackBlock.appendChild(createValideStatDom({ stat: 'precision', label: 'Précision : ', value: '${value} %', entite,
    calculatorName: e => getStatSystemResult(e, 'precision')?.chancePercent || 0 }));
  attackBlock.appendChild(createValideStatDom({ stat: 'bullsEye', label: 'Bull’s Eye : ', value: '${value} %', entite,
    calculatorName: 'calculateBullsEyePercent' }));
  finalizeCodexStatSection(attackBlock, "L'entité n'a pas de caractéristiques offensives.");

  // ----------------------- DEFENCE ----------------------- //
  const defenceBlock = createStatSection({ sectionClass: "defence", titleText: "Défense", titleClass: "defence" });

  defenceBlock.appendChild(createValideStatDom({ stat: "physicalResistance", label: "Réduction dégats physiques : ", value: "${value} %", entite }));
  defenceBlock.appendChild(createValideStatDom({ stat: "magicalResistance", label: "Réduction dégats magiques : ", value: "${value} %", entite }));
  defenceBlock.appendChild(createValideStatDom({ stat: "dodge", label: "Chance d'esquive : ", value: "${value} %", entite, calculatorName: "calculateTotalDodgeBonus" }));
  defenceBlock.appendChild(createValideStatDom({ stat: "criticalResistance", label: "Résistance aux critiques : ", value: "${value} %", entite }));
  defenceBlock.appendChild(createValideStatDom({ stat: "alterationResistance", label: "Résistance aux altérations : ", value: "${value} %", entite }));
  defenceBlock.appendChild(createValideStatDom({ stat: "hindranceResistance", label: "Résistance aux entraves : ", value: "${value} %", entite }));
  defenceBlock.appendChild(createValideStatDom({ stat: "resilienceTotal", label: "Résilience totale : ", value: "${value} %", entite }));
  defenceBlock.appendChild(createValideStatDom({ stat: "indestructibility", label: "Chance d'Indestructibilité totale : ", value: "${value} %", entite, calculatorName: "calculateIndestructibilityPercentFromEntity" }));
  defenceBlock.appendChild(createValideStatDom({ stat: "indestructibility", label: "Réduction de tous les dégats : ", value: "${value} %", entite, calculatorName: "caluclateIndestructibilityReductionTotal" }));
defenceBlock.appendChild(createValideStatDom({
  stat: "hpBattleRegen",
  originKey: "indestructibility",
  label: "Régénération de combat : ",
  value: "${value} % HP",
  unitNote: 'HP max / tour',
  entite,
  calculatorName: "calculateHpBattleRegenPercent",
  dataStat: "hpBattleRegen"
}));
  defenceBlock.appendChild(createValideStatDom({ stat: "fatalSurvival", label: "Survie fatale : ", value: "${value} %", entite, calculatorName: "calculateAstralityTotal" }));
  defenceBlock.appendChild(createValideStatDom({ stat: "esoterism", label: "Chance d'Ésotérisme : ", value: "${value} %", entite, calculatorName: "calculateEsoterismPercent" }));
  defenceBlock.appendChild(createValideStatDom({ stat: "esoterism", label: "Réduction des dégâts par Ésotérisme : ", value: "${value} %", entite, calculatorName: "calculateEsoterismtotalReduction" }));
  defenceBlock.appendChild(createValideStatDom({ stat: "transcendenceTotal", label: "Transcendance totale : ", value: "${value} %", entite, calculatorName: "calculateTranscendenceConsoProtectionTotal" }));
  defenceBlock.appendChild(createValideStatDom({
    stat: "extraLife",
    label: "Vies transcendées : ",
    value: "${value}",
    entite,
    calculatorName: (e) => {
      const system = getStatSystemResult(e, 'extraLife');
      if (system) return system.value;
      const points =
        e?.modifierStats?.preview?.total?.transcendence ??
        e?.stats?.transcendence ??
        e?.baseStats?.transcendence ??
        e?.transcendence ??
        0;
      return calculateTranscendenceExtraLife(points, globalThis.umbraProgression.getUmbraThreshold(e));
    },
  }));
defenceBlock.appendChild(createValideStatDom({
  stat: "occultism",
  label: "Chance d'invisibilité :",
  value: "${value} %",
  entite,
  calculatorName: "calculateOccultismInvisibilityChance"
}));

defenceBlock.appendChild(createValideStatDom({
  stat: "occultism",
  label: "Évitement du ciblage :",
  value: "${value} %",
  entite,
  calculatorName: "calculateOccultismTargetableChanceDisplay"
}));

// defenceBlock.appendChild(createValideStatDom({
  // stat: "occultism",
  // label: "Bonus esquive invisible :",
  // value: "+ ${value}",
  // entite,
  // calculatorName: "calculateOccultismDodgeBonus"
// }));

defenceBlock.appendChild(createValideStatDom({
  stat: "occultism",
  label: "Critique de sortie :",
  value: "+ ${value} %",
  entite,
  calculatorName: "calculateOccultismCritChanceBonus"
}));

// defenceBlock.appendChild(createValideStatDom({
  // stat: "occultism",
  // label: "Fragilité des ombres :",
  // value: "+ ${value} % dégâts reçus",
  // entite,
  // calculatorName: "calculateOccultismShadowFragilityPercent"
// }));
  // ----------------------- UTILITAIRE ----------------------- //
  const utilitaireBlock = createStatSection({ sectionClass: "utilitaire", titleText: "Utilitaire", titleClass: "utilitaire" });

utilitaireBlock.appendChild(createValideStatDom({
  stat: "will",
  label: "Lvl max",
  value: "${value}",
  entite,
  calculatorName: "calculateLvlMaxEntiteWithWill"
}));
function createWeightStatDom(entite) {
  const weight = getMovementWeightMalus(entite);

  if (!weight || !weight.weightClass || !weight.label) {
    return document.createDocumentFragment();
  }

  const qualifier = String(weight.label || "")
  .replace(/^Poids\s+/i, "")
  .replace(/^./, c => c.toUpperCase());

  return createFullStatDom({
    stat: 'weight',
    label: "Poids :",
    value: qualifier,
    entite,
    dataStat: "weight",
    showZero: true,
  });
}utilitaireBlock.appendChild(createWeightStatDom(entite));
function createShiftStatDom(entite) {
  if (!entityHasKey(entite, "shift")) {
    return document.createDocumentFragment();
  }

  const shift = entite?.stats?.shift ?? { current: 0, max: 0 };

  return createFullStatDom({
    stat: "shift",
    label: "Déplacements :",
    value: `${Number(shift.current || 0)} / ${Number(shift.max || 0)}`,
    entite,
    showZero: true,
  });
} utilitaireBlock.appendChild(createShiftStatDom(entite));
  utilitaireBlock.appendChild(createValideStatDom({ stat: "HP", label: "HP max :", value: "${value}", entite, calculatorName: (e) => e?.stats.HP.max ?? 0 }));
  utilitaireBlock.appendChild(createValideStatDom({
    stat: "dayHpRegen",
    label: "HP recup / jour :",
    value: "+ ${value} HP",
    entite,
    calculatorName: (e) => {
      const baseRegen =
        e?.modifierStats?.preview?.total?.dayHpRegen ??
        e?.stats?.dayHpRegen ??
        e?.baseStats?.dayHpRegen ??
        e?.dayHpRegen ??
        0;
      const bonusRegen =
        e?.modifierStats?.preview?.derived?.dayHpRegen ??
        e?.modifierStats?.durable?.derived?.dayHpRegen ??
        0;
      return calculateTotalRegenAmount(baseRegen, bonusRegen);
    },
  }));
  utilitaireBlock.appendChild(createValideStatDom({
    stat: "speed",
    label: "Vitesse de tour :",
    value: "${value} s",
    entite,
    showZero: true,
    calculatorName: (e) => {
      const ms = getSafe(e, 'speed', 0);
      return (Number(ms) || 0) / 1000;
    },
  }));

  utilitaireBlock.appendChild(createValideStatDom({ stat: 'velocity', label: 'Vélocité :', value: '${value} %', entite }));
  utilitaireBlock.appendChild(createValideStatDom({ stat: 'controlledSpeed', label: 'Vitesse contrôlée :', value: '${value} %', entite }));
  utilitaireBlock.appendChild(createValideStatDom({ stat: 'agileRetreat', label: 'Retraite agile :', value: '${value} %', entite,
    originKey: 'velocity', calculatorName: 'calculateAgileRetreatChance' }));
	utilitaireBlock.appendChild(createValideStatDom({
  stat: "equilibreAggroReduction",
  label: "Réduction d'aggro :",
  value: "- ${value} %",
  entite
}));

utilitaireBlock.appendChild(createValideStatDom({
  stat: "imposingPresence",
  label: "Présence imposante :",
  value: "+ ${value} %",
  entite
}));
utilitaireBlock.appendChild(createValideStatDom({
  stat: "equilibreInvisibleDetection",
  label: "Perception équilibrée :",
  value: "${value} %",
  entite
}));
utilitaireBlock.appendChild(createValideStatDom({
  stat: "equilibreBalancedAttackChance",
  label: "Attaque équilibrée :",
  value: "${value} %",
  entite
}));
	utilitaireBlock.appendChild(createValideStatDom({
  stat: "mysticism",
  label: "Chance d'entrer en transe mystique :",
  value: "${value} %",
  entite,
  calculatorName: "calculateMysticismProcChance"
}));

utilitaireBlock.appendChild(createValideStatDom({
  stat: "mysticism",
  label: "Durée de la transe mystique :",
  helperEffect: "mysticismTranceDuration",
  value: "${value} scd",
  entite,
  calculatorName: (e) =>
    ((Number(calculateMysticismTranceDuration(e)) || 0) / 1000)
      .toFixed(1)
      .replace(/\.0$/, "")
}));

utilitaireBlock.appendChild(createValideStatDom({
  stat: "mysticism",
  label: "Bonus vitesse mystique :",
  value: "+ ${value} %",
  entite,
  calculatorName: "calculateMysticismPreparationAcceleration"
}));

utilitaireBlock.appendChild(createValideStatDom({
  stat: "mysticism",
  label: "Bonus attaque mystique :",
  value: "+ ${value} %",
  unitNote: 'Dégâts de l’attaque',
  entite,
  calculatorName: "calculateMysticismTotalDamageBonus"
}));

// utilitaireBlock.appendChild(createValideStatDom({
  // stat: "movement",
  // label: "Déplacements au début du tour :",
  // value: "${value}",
  // entite,
  // calculatorName: "calculateMovementStartingCharges"
// }));
utilitaireBlock.appendChild(createValideStatDom({
  stat: "marathon",
  label: "Marathonien :",
  value: "${value} %",
  entite,
  calculatorName: "getMarathonChance"
}));
utilitaireBlock.appendChild(createValideStatDom({
  stat: "trailer",
  label: "Trailer :",
  value: "${value} %",
  entite,
  calculatorName: "getTrailerChance"
}));

utilitaireBlock.appendChild(createValideStatDom({
  stat: "weaponOrfevre",
  label: "Efficacité des équipements :",
  value: "+ ${value}%",
  entite,
  calculatorName: "getFinalWeaponOrfevreBonus",
  dataStat: "weaponOrfevre"
}));

utilitaireBlock.appendChild(createValideStatDom({
  stat: "weaponCollector",
  label: "Butins d'équipement :",
  value: "+ ${value}%",
  entite,
 calculatorName: "getFinalWeaponCollectorBonus",
  dataStat: "weaponCollector"
}));

utilitaireBlock.appendChild(createValideStatDom({
  stat: "charge",
  label: "Charge :",
  value: "${value}",
  entite,
  dataStat: "charge"
}));
const speedStats = [
  {
    stat: "cooldownTime",
    originKey: "attackCooldownReduc",
    label: "Durée de Cooldown :",
    value: "- ${value} %",
    calculatorName: "getFinalAttackCooldownReduc",
    dataStat: "cooldownTime"
  },
  {
    stat: "preparationTime",
    originKey: "attackPreparationReduc",
    label: "Durée de Préparation :",
    value: "- ${value} %",
    calculatorName: "getFinalAttackPreparationReduc",
    dataStat: "preparationTime"
  },
  {
    stat: "executionTime",
    originKey: "attackExecutionReduc",
    label: "Durée d'Exécution :",
    value: "- ${value} %",
    calculatorName: "getFinalAttackExecutionReduc",
    dataStat: "executionTime"
  },
  {
    stat: "recuperationTime",
    originKey: "attackRecoveryReduc",
    label: "Durée de Récupération :",
    value: "- ${value} %",
    calculatorName: "getFinalAttackRecoveryReduc",
    dataStat: "recuperationTime"
  },
  {
    stat: "projectileTime",
    originKey: "attackProjectileSpeed",
    label: "Vitesse des projectiles :",
    value: "+ ${value} %",
    calculatorName: "getFinalAttackProjectileSpeed",
    dataStat: "projectileTime"
  }
];

speedStats.forEach(opts => {
  const directExists = entityHasKey(entite, opts.originKey);
  const hasteExists = entityHasKey(entite, "haste");

  if (!directExists && !hasteExists) return;

  utilitaireBlock.appendChild(createValideStatDom({
    ...opts,
    originKey: directExists ? opts.originKey : "haste",
    entite
  }));
});

   const allStatBlock = document.createElement("div");
  allStatBlock.className = "entity-stats-title statistiques";
  finalizeCodexStatSection(defenceBlock, "L'entité n'a pas de caractéristiques défensives.");
  finalizeCodexStatSection(utilitaireBlock, "L'entité n'a pas de caractéristiques utilitaires.");

allStatBlock.append(attackBlock, defenceBlock, utilitaireBlock);

statsBlock.append(statTitleAttribut, attributheader, statTitleStats, allStatBlock);
bindCodexStatGroupToggles(allStatBlock, statTitleStats, entite.id);
  }

const statsContent = document.createElement('div');
statsContent.className = 'codex-stats-content';
statsContent.append(subStatContainer, statsBlock);
sectionDiv.append(statsContent, subStatToggle);

setStatsPanelMode(getCodexSubstatMode());
}

  // =========================
  // ATTAQUES
  // =========================
if (section === 'Attaques') {
    if (!codexColumn1.querySelector(':scope > .codex-entity-view')) resetCodexColumn1(codexColumn1);
    ensureDirectEntityView(codexColumn1, entite, { createResurrections: createExtraLifeView, hasResurrections: hasCodexResurrections });
    const attackContext = document.createElement('div');
    attackContext.className = 'codex-attack-context';
    toggleCodexSideColumns(section, codexColumn1, entite, { onOpenAttack: openCodexAttackDetail });
    const entityName = document.createElement('div');
    entityName.className = 'codex-attacks-entity-name';
    entityName.textContent = entite.nickname || entite.name;
    entityName.appendChild(createEntityPowerValue(entite));
    sectionDiv.appendChild(entityName);
    const attacks = createAttackSubmenu(entite, attackDetails, { compact: false, contextHost: attackContext });
    sectionDiv.appendChild(attacks);
    attacks._initAttack?.();
}
  // =========================
  // SOUL
  // =========================
if (section === 'Soul') {
    resetCodexColumn1(codexColumn1);
    removeDirectEntityView(codexColumn1);
	toggleCodexSideColumns(section, codexColumn1, entite, { onOpenAttack: openCodexAttackDetail });

  const tabs = document.createElement('div');
  tabs.className = 'codex-substat-toggle codex-substat-tabs-vertical codex-soul-tabs';
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', 'Soul et progression');
  let progressionForm;
  const modes = [
    ['progression', 'picto-stat-percent', 'Progression', panel => createLevelUpForm(entite, { purificationHost: panel })],
    ['soul', 'codex-soul', 'Voir Soul', () => createSoulGraphPanel(entite, progressionForm)],
    ['archetype', 'picto-archetype-list', 'Voir tous les archétypes', () => createArchetypesList(entite)],
  ];
  const views = modes.map(([mode, iconClass, title, build]) => {
    const tab = createCodexSubstatTab({ mode, iconClass, title });
    tab.id = `codex-soul-${mode}-tab-${entite.id}`;
    tab.setAttribute('role', 'tab');
    const panel = document.createElement('div');
    panel.className = `codex-substat-panel codex-substat-panel--${mode}`;
    panel.id = `codex-soul-${mode}-panel-${entite.id}`;
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);
    tab.setAttribute('aria-controls', panel.id);
    tabs.appendChild(tab);
    return { mode, tab, panel, build, built: false };
  });
  sectionDiv.append(tabs, ...views.map(view => view.panel));
  const setSoulMode = mode => {
    const selected = views.find(view => view.mode === mode) || views[0];
    const progression = views[0];
    if (!progression.built) {
      progressionForm = progression.build(progression.panel);
      progression.panel.appendChild(progressionForm);
      progression.built = true;
    }
    for (const view of views) {
      const active = view === selected;
      view.panel.hidden = !active;
      view.tab.classList.toggle('active', active);
      view.tab.setAttribute('aria-selected', String(active));
    }
    // Keep the form and graph together so awakening callbacks retain their original DOM.
    if (selected === progression) {
      progression.panel.appendChild(progressionForm);
    } else {
      selected.panel.replaceChildren(selected.build(selected.panel));
    }
  };
  views.forEach(view => view.tab.addEventListener('click', () => setSoulMode(view.mode)));
  setSoulMode('progression');

}
  // ✅ append unique (une seule fois)
  codexColumn3.appendChild(sectionDiv);
  if (section === 'Inventaire') {
    if (!codexColumn1.querySelector(':scope > .codex-entity-view')) resetCodexColumn1(codexColumn1);
    ensureDirectEntityView(codexColumn1, entite, { createResurrections: createExtraLifeView, hasResurrections: hasCodexResurrections });
    toggleCodexSideColumns(section, codexColumn1, entite);
    createPlayerInventoryView(sectionDiv, { codex: true });
  }
  navigationMemory.restore(section);

  // ✅ refresh aura container car codexColumn1 a pu changer
  AuraContainer = ensureCodexAuraContainer();
  if (AuraContainer) requestAnimationFrame(() => syncEntityAuras(entite, AuraContainer));
}
function resetCodexColumn1(codexColumn1) {
  codexColumn1.innerHTML = "";
}
sections.forEach(section => {
    let buttonDiv = document.createElement('div');
    buttonDiv.className = 'codex-inner-menu';
    buttonDiv.dataset.section = section;

    let spanElement = document.createElement('span');

    // Classes personnalisées selon le nom de la section
    if (section === 'Profil') {
        spanElement.className = 'codex-picto-menu-entity codex-profil';
    } else if (section === 'Stats') {
        spanElement.className = 'codex-picto-menu-entity codex-stat';
    } else if (section === 'Attaques') {
        spanElement.className = 'codex-picto-menu-entity codex-attacks';
    } else if (section === 'Soul') {
        spanElement.className = 'codex-picto-menu-entity codex-soul';
     } else if (section === 'Informations') {
        spanElement.className = 'codex-picto-menu-entity codex-lore';
    } else if (section === 'Inventaire') {
        spanElement.className = 'codex-picto-menu-entity codex-inventory-icon';
    }

    buttonDiv.appendChild(spanElement);
    buttonDiv.appendChild(document.createTextNode(section === 'Inventaire' ? 'Objets' : section));
    buttonDiv.addEventListener('click', () => showSection(section));
    codexColumn2.appendChild(buttonDiv);
});

    // Preserve the original menu's flow space without tying its position to a content column.
    const menuSpacer = document.createElement('div');
    menuSpacer.className = 'codex-menu-spacer';
    menuSpacer.setAttribute('aria-hidden', 'true');
    codexColumn4.appendChild(menuSpacer);
    codexDiv.appendChild(codexColumn2);
    codexColumn4.appendChild(codexColumn3);
	codexDiv.appendChild(codexColumn1);
	codexDiv.appendChild(codexColumn4);
    container.appendChild(codexDiv);
    syncCodexShortcut();

// --- Restauration globale: on ouvre l'onglet n° codexMenu ---
const menuButtons = Array.from(codexColumn2.querySelectorAll('.codex-inner-menu'));
const wantedMenuIdx1 = getCodexMenuIndex();
const safeMenuIdx0 = Math.min(Math.max(wantedMenuIdx1 - 1, 0), Math.max(0, menuButtons.length - 1));
(menuButtons[safeMenuIdx0] || menuButtons[0]).click();

requestAnimationFrame(() => {
	equippedHoverDescription()
    reorderMenuMapChildren();
    MenuContainerDisplayRules();
});

return codexDiv;
}

function toggleCodexSideColumns(section, codexColumn1, entite, { onOpenAttack = null } = {}) {
  if (!codexColumn1) return;

  // Nettoyage systématique (évite doublons / états foireux)
  codexColumn1.querySelector(".codex-colomn-5")?.remove();
  codexColumn1.querySelector(".codex-colomn-6")?.remove();

  if (section === "Stats") {
    createStatsSubmenu(codexColumn1, entite, { onOpenAttack }); // doit créer .codex-colomn-5
  } else if (section === "Soul") {
    createSoulSubmenu(codexColumn1, entite);  // crée .codex-colomn-6
  }
}

function closePlayerArmyCodex() {
    const armyCodex = document.querySelector('.army-codex-list');
    if (!armyCodex) return;
    const container = armyCodex.parentElement;
    armyCodex.remove();
    if (container?.classList.contains('menu-map-container') && !container.children.length) container.remove();
    MenuContainerDisplayRules();
}

export function mountEntityCodexButton(menuIcons) {
    const button = createPlayerMenuButton('entity-codex-icon', 'Codex');
    button.innerHTML = `<svg viewBox="0 0 32 28" fill="currentColor" aria-hidden="true">
        <path d="M1 6h2v16q7-1 12 3h2q5-4 12-3V6h2v18q-8-1-13 3h-4Q9 23 1 24Z"/>
        <path fill-rule="evenodd" d="M4.5 2q6-1 11 3v18q-5-3.5-11-2.5ZM10 6l-3.5 5 3.5 5 3.5-5Zm0 3 1.4 2-1.4 2-1.4-2Z"/>
        <path d="M16.5 5q2-1.6 4-2.3V14l2.5-2 2.5 2V1.8l2 .2v18.5q-6-1-11 2.5ZM22 2.3l2-.4v9l-1-.9-1 .9Z"/>
    </svg>`;
    button.addEventListener('click', () => {
        if (!requireSafeMenuAccess()) return;
        if (button.getAttribute('aria-pressed') === 'true') {
            preparePlayerMenu(null);
        } else if (getStageAccess().admin) {
            window.dispatchEvent(new CustomEvent('adminEntityCodexRequested', { detail: { entityId: button.value } }));
        } else {
            EntityCodexDetails(button.value);
        }
    });
    menuIcons.append(button);
    syncCodexShortcut();
}

function PlayerArmyCodex(menuIcons) {
    if (!getStageAccess().menusAllowed) return;
    if (!menuIcons) {
              return;
    }

    // Vérifier si l'icône existe déjà
    if (menuIcons.querySelector('.army-codex-icon')) {
        console.log("L'icône du Codex de l'armée existe déjà.");
        return;
    }

    const button = createPlayerMenuButton('army-codex-icon', 'Vos Entités', './media/assets/ui/picto-banner.svg');
    button.addEventListener('click', () => {
        toggleWindowInMenuMap('army-codex-list', (MenuMapContainer) => {
            window.dispatchEvent(new Event('armyCodexOpening'));
            createCodex(MenuMapContainer);
        });
    });
    menuIcons.append(button);
    function createCodex(MenuMapContainer) {

  let codexDiv = MenuMapContainer.querySelector('.army-codex-list');
    if (!codexDiv) {
        codexDiv = document.createElement('div');
        codexDiv.classList.add('army-codex-list');
        MenuMapContainer.appendChild(codexDiv);
		reorderMenuMapChildren();
    }

        // Récupération des entités enrichies de l'armée A
        const selectedArmyA = loadFromLocalStorage('selectedArmyA', []).filter(entity => isEntityAvailableInMode(entity, isAdminMode()));
        if (selectedArmyA.length === 0) {
            const emptyMessage = document.createElement('p');
            emptyMessage.textContent = 'Aucune entité trouvée dans votre armée.';
            emptyMessage.classList.add('codex-empty-message');
            codexDiv.appendChild(emptyMessage);
            return;
        }

        // Création du titre pour la liste des entités
        const heading = document.createElement('h2');
        heading.textContent = 'Vos Entités';
        heading.classList.add('codex-entity-title');
        codexDiv.appendChild(heading);

        // Remplir la div codex avec les noms, sprites, et détails des entités
        selectedArmyA.forEach(entite => createEntityCodex(entite, codexDiv));
        refreshArmyFormationMarks(codexDiv, selectedArmyA);

    }
}

function EntityCodexDetails(entiteId, shiftKey = false) {
    if (!requireSafeMenuAccess()) return;
	const armyCodex = document.querySelector('.army-codex-list');
    const enrichedArmyA = loadFromLocalStorage('selectedArmyA', []);
    const entite = enrichedArmyA.find(e => String(e?.id) === String(entiteId));
    if (!isEntityAvailableInMode(entite, isAdminMode())) return;

    const GameUiContainer = document.querySelector('.Game-UI');
    let MenuMapContainer = GameUiContainer.querySelector('.menu-map-container');

    if (!MenuMapContainer) {
        MenuMapContainer = document.createElement('div');
        MenuMapContainer.classList.add('menu-map-container');
        GameUiContainer.appendChild(MenuMapContainer);
    }

    const allCodex = Array.from(MenuMapContainer.querySelectorAll('.codex-entity-scan'));
    const codexForThisEntity = allCodex.filter(c => c.id === `codex-entity_${entiteId}`);
    const isAlreadyOpen = codexForThisEntity.length > 0;
    if (shiftKey && (isAlreadyOpen || allCodex.length === 0)) return;
    rememberRosterPosition(armyCodex, entiteId);

    // ⇧ SHIFT + CLIC
    if (shiftKey) {
        if (allCodex.length === 1) {
            // Un seul codex affiché → passer en double vue
            allCodex[0].classList.remove('right', 'left');
            allCodex[0].classList.add('left');

            createCodexEntityScan(entite, MenuMapContainer, `codex-entity_${entiteId}`, 'right');
        }

        else if (allCodex.length === 2) {
            // Deux codex affichés → faire glisser le right en left et ajouter un nouveau right
            const leftCodex = allCodex.find(c => c.classList.contains('left'));
            const rightCodex = allCodex.find(c => c.classList.contains('right'));

            if (leftCodex) leftCodex.remove();
            if (rightCodex) {
                rightCodex.classList.remove('right');
                rightCodex.classList.add('left');
            }

            createCodexEntityScan(entite, MenuMapContainer, `codex-entity_${entiteId}`, 'right');
        }
   // Mise à jour des classes .dual-view army-codex-list

const codexNow = Array.from(MenuMapContainer.querySelectorAll('.codex-entity-scan'));

if (codexNow.length === 2) {
    codexNow.forEach(c => c.classList.add('dual-view'));
    if (armyCodex) armyCodex.classList.add('dual');
} else {
    codexNow.forEach(c => c.classList.remove('dual-view'));
    if (armyCodex) armyCodex.classList.remove('dual');
}

// Marquer tous les codex affichés comme actifs dans la liste
const allDisplayedCodex = Array.from(MenuMapContainer.querySelectorAll('.codex-entity-scan'));
document.querySelectorAll('.codex-entity-list').forEach(el => el.classList.remove('active'));
allDisplayedCodex.forEach(codex => {
    const id = codex.id.split('_')[1];
    const listItem = document.getElementById(`CodexEntityList_${id}`);
    if (listItem) listItem.classList.add('active');
});

        reorderMenuMapChildren();
        MenuContainerDisplayRules();
        return;
    }

    // CLIC NORMAL (non-shift)
if (isAlreadyOpen) {
    closeAttackEssenceSocketPopups();
    closeCodexCards(MenuMapContainer, entiteId);

    MenuContainerDisplayRules();
    return;
}

    // Sinon : fermer tous les codex, puis ouvrir celui demandé
    closeCodexCards(MenuMapContainer);

    createCodexEntityScan(entite, MenuMapContainer, `codex-entity_${entiteId}`);

    requestAnimationFrame(() => {
        reorderMenuMapChildren();
        MenuContainerDisplayRules();
    });

    const selected = document.getElementById(`CodexEntityList_${entiteId}`);
    if (selected) selected.classList.add('active');
}

export {
  createEntityCodex,
  createCodexEntityScan,
  closePlayerArmyCodex,
  PlayerArmyCodex,
  EntityCodexDetails,
  openInventoryEntityCodexTarget,
};

// Register shared handlers once, after the complete module graph is initialized.
let initialized = false;
export function initializeCodex() {
  if (initialized) return;
  initialized = true;
  document.addEventListener('click', (event) => {
      const targetElement = event.target.closest('[id^="CodexEntityList_"]');
      if (targetElement) {
          EntityCodexDetails(targetElement.dataset.armyId, event.shiftKey);
          return;
      }
      const target = event.target.closest('.entite-box, .headsup-container, .entite-details, #hexGrid .hex');
      if (!target || !document.querySelector('.menu-player-icons')) return;
      const source = target.matches('.hex') ? getFootprintOccupant(target) : target;
      const id = source?.id.match(/^(?:Box_Entite_|headsup-container_|ScanEntity_)(.+)$/)?.[1];
      if (!id) return syncCodexShortcut();
      const entity = getStageAccess().admin
          ? entites.find(unit => String(unit.id) === id)
          : loadFromLocalStorage('selectedArmyA', []).find(unit => String(unit.id) === id);
      syncCodexShortcut(isEntityAvailableInMode(entity, isAdminMode()) ? entity : null);
  });
}

// Recruitment commits its data first; only the Codex renders the new entry.
function appendRecruitedEntity({ detail: { entity, addedEntity } }) {
    // DOM : affichage dans le Codex
    const armyCodexList = document.querySelector('.army-codex-list');
    if (!armyCodexList) {
        console.log("📭 Codex non affiché, affichage annulé.");
        return addedEntity;
    }

    console.log("📦 Codex détecté, tentative d'ajout visuel…");

    const enrichedArmyA = loadFromLocalStorage('selectedArmyA', []);
    console.log("🧠 Armée A enrichie chargée :", enrichedArmyA);

    const entitesMatch = enrichedArmyA.filter(e => e.serial === entity.serial && e.level.current === 1);
    const entite = entitesMatch.at(-1); // Dernière entité ajoutée

    if (!entite) {
        console.warn(`❌ Entité avec ID ${entity.id} non trouvée dans selectedArmyA.`);
        return addedEntity;
    }

    if (armyCodexList.querySelector(`#CodexEntityList_${entite.id}`)) {
        console.log(`⛔ Entrée Codex déjà présente pour l'ID ${entite.id}, aucun doublon créé.`);
        return addedEntity;
    }

    console.log(`✅ Création visuelle du codex pour ${entite.name} (ID: ${entite.id})`);

    // The inventory's delegated click listener also handles freshly recruited entities.
    createEntityCodex(entite, armyCodexList);
    refreshArmyFormationMarks(armyCodexList, enrichedArmyA);
    console.log(`🆕 Entrée ajoutée dans le DOM pour ${entite.name} (ID: ${entite.id})`);
    return addedEntity;
}
window.addEventListener('entityRecruited', appendRecruitedEntity);

export { createEntityResourceSummary } from '../entityResources.js';

configureInventoryEntityNavigation(openInventoryEntityCodexTarget);

export function refreshResetDom(entity, oldStats) {
  if (typeof document === 'undefined') return;
  // Existing consumables only change HP/status immediately and leave cosmetic effects.
  document.getElementById(`spriteContainer_${entity.id}`)?.classList.remove('itemheal', 'itemdamage', 'itemrez');
  document.getElementById(`codex-entity-sprite-container_${entity.id}`)
    ?.querySelectorAll('.itemeffectVfx').forEach(node => node.remove());
  document.querySelectorAll('.entity-level, [data-stat="lvl"][data-entity-id]').forEach(node => {
    if (String(node.dataset?.entityId) === String(entity.id)) node.textContent = '1';
  });
  syncDOMWithStats(oldStats, entity.stats, entity.id, entity);
  updateBonusLifeCounters(entity);
  updateCurrentAttackDisplay(entity);
  const codex = document.getElementById(`codex-entity_${entity.id}`);
  if (codex?.parentElement) {
    const parent = codex.parentElement;
    const position = codex.classList.contains('right') ? 'right' : codex.classList.contains('left') ? 'left' : '';
    const dual = codex.classList.contains('dual-view');
    const id = codex.id;
    codex.remove();
    createCodexEntityScan(entity, parent, id, position);
    if (dual) document.getElementById(id)?.classList.add('dual-view');
  }
}

window.addEventListener('entityProgressionCommitted', ({ detail: { entity, oldStats } }) => {
  try { refreshResetDom(entity, oldStats); }
  catch (error) { console.warn('Entity reset: affichage a rafraichir.', error); }
});
