// Shared menu placement and navigation memory. No screen construction.
import { isAdminMode } from '../storage/playerState.js';
import { loadFromLocalStorage, saveToLocalStorage, purgeStatPreview } from '../storage/valueStorage.js';
import { isEntityAvailableInMode } from '../data/entityNest.js';
import { attackSelectionKey } from "../combat/attackResolution.js";
import { closeAttackEssenceSocketPopups } from "../items/essences.js";
import { clearItemDescriptions } from '../items/itemManager.js';
import { closeOpenHelpers } from './statistics/helpers.js';
import { requireSafeMenuAccess } from '../app/stageAccess.js';

const CODEX_MENU_KEY = 'CodexMenuIndex';

const CODEX_SUBMENU_KEY = 'CodexSubmenuIndex';

const CODEX_SUBSTAT_MODE_KEY = "CodexSubstatMode";

const CODEX_FOCUSED_ATTACKS_KEY = 'CodexFocusedAttacks';

const codexNavigationViews = new Map();

const lastCodexNavigationViews = new Map();

function bindCodexNavigationMemory(root, entityId) {
  const owner = String(entityId);
  if (!codexNavigationViews.has(owner)) codexNavigationViews.set(owner, new Map());
  const views = codexNavigationViews.get(owner);
  let section = '', restoring = false, replaying = false, generation = 0;
  const pathFor = node => {
    const path = [];
    while (node && node !== root) {
      const tag = node.tagName.toLowerCase();
      const siblings = [...node.parentElement.children].filter(child => child.tagName === node.tagName);
      path.unshift(`${tag}:nth-of-type(${siblings.indexOf(node) + 1})`);
      node = node.parentElement;
    }
    return path.join(' > ');
  };
  const capture = () => {
    if (!section || restoring || !root.isConnected) return;
    const previous = views.get(section);
    const scrolls = {};
    for (const path of Object.keys(previous?.scrolls || {})) {
      const node = root.querySelector(path);
      if (node) scrolls[path] = [node.scrollLeft, node.scrollTop];
    }
    for (const node of root.querySelectorAll('*')) {
      if (node.scrollTop || node.scrollLeft) scrolls[pathFor(node)] = [node.scrollLeft, node.scrollTop];
    }
    const state = {
      scrolls,
      searches: [...root.querySelectorAll('input[type="search"]')].map(node => [pathFor(node), node.value]),
      filters: [...root.querySelectorAll('.umbra-filters input[data-group]')]
        .map(node => [pathFor(node), node.checked]),
      filterPanels: [...root.querySelectorAll('.umbra-filtres-container')]
        .map(node => [pathFor(node), node.style.display === 'block']),
      tabs: [...root.querySelectorAll('.section-content .codex-substat-toggle [data-mode].active')]
        .map(node => pathFor(node)),
      details: [...root.querySelectorAll('details')].map(node => [pathFor(node), node.open]),
    };
    views.set(section, state);
    lastCodexNavigationViews.set(section, state);
  };
  const restore = name => {
    section = name;
    root.dataset.navigationSection = name;
    const saved = views.get(name) || lastCodexNavigationViews.get(name);
    const ticket = ++generation;
    restoring = true;
    root.dataset.navigationRestoring = 'true';
    requestAnimationFrame(() => {
      if (!root.isConnected || ticket !== generation) return;
      if (saved) {
        for (const path of saved.tabs) {
          const tab = root.querySelector(path);
          if (tab?.matches('[data-mode]') && !tab.classList.contains('active')) {
            replaying = true;
            try { tab.click(); }
            finally { replaying = false; }
          }
        }
        for (const [path, value] of saved.searches) {
          const input = root.querySelector(path);
          if (input?.matches('input[type="search"]')) {
            input.value = value;
            input.dispatchEvent(new Event('input', { bubbles: true }));
          }
        }
        for (const [path, checked] of saved.filters) {
          const input = root.querySelector(path);
          if (input?.matches('.umbra-filters input[data-group]')) input.checked = checked;
        }
        root.querySelectorAll('.umbra-filters').forEach(bar => bar.dispatchEvent(new Event('change', { bubbles: true })));
        for (const [path, open] of saved.filterPanels) {
          const panel = root.querySelector(path);
          if (!panel?.matches('.umbra-filtres-container')) continue;
          panel.style.display = open ? 'block' : 'none';
          panel.parentElement.querySelector('.umbra-filtre-title')?.classList.toggle('active', open);
        }
        for (const [path, open] of saved.details) {
          const node = root.querySelector(path);
          if (node?.matches('details')) node.open = open;
        }
      }
      requestAnimationFrame(() => {
        if (!root.isConnected || ticket !== generation) return;
        for (const [path, [left, top]] of Object.entries(saved?.scrolls || {})) {
          const node = root.querySelector(path);
          if (node) { node.scrollLeft = left; node.scrollTop = top; }
        }
        restoring = false;
        root.dataset.navigationRestoring = 'false';
        capture();
      });
    });
  };
  root.addEventListener('scroll', capture, true);
  root.addEventListener('input', capture);
  root.addEventListener('change', capture);
  root.addEventListener('click', event => {
    // A fresh tab choice takes priority over a still-pending restoration.
    if (restoring && !replaying && event.target.closest('.codex-substat-toggle [data-mode]')) {
      generation++;
      restoring = false;
      root.dataset.navigationRestoring = 'false';
    }
    capture();
  });
  return { capture, restore };
}

function getCodexMenuIndex() {
  const v = loadFromLocalStorage(CODEX_MENU_KEY, 1);
  return Number.isInteger(v) && v >= 1 ? v : 1;
}

function setCodexMenuIndex(idx1) {
  if (!Number.isInteger(idx1) || idx1 < 1) idx1 = 1;
  saveToLocalStorage(CODEX_MENU_KEY, idx1);
}

function getCodexSubmenuIndex() {
  const v = loadFromLocalStorage(CODEX_SUBMENU_KEY, 1);
  return Number.isInteger(v) && v >= 1 ? v : 1;
}

function setCodexSubmenuIndex(idx1) {
  if (!Number.isInteger(idx1) || idx1 < 1) idx1 = 1;
  saveToLocalStorage(CODEX_SUBMENU_KEY, idx1);
}

function getCodexFocusedAttackKey(entite) {
  const saved = loadFromLocalStorage(CODEX_FOCUSED_ATTACKS_KEY, {});
  return saved && typeof saved === 'object' && !Array.isArray(saved)
    ? String(saved[entite?.id] || '') : '';
}

function setCodexFocusedAttackKey(entite, attack) {
  const key = attackSelectionKey(attack);
  if (!entite?.id || !key) return;
  const saved = loadFromLocalStorage(CODEX_FOCUSED_ATTACKS_KEY, {});
  const focused = saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  if (focused[entite.id] === key) return;
  saveToLocalStorage(CODEX_FOCUSED_ATTACKS_KEY, { ...focused, [entite.id]: key });
}

function getCodexSubstatMode() {
  const mode = loadFromLocalStorage(CODEX_SUBSTAT_MODE_KEY, "umbra");
  return ["stat", "umbra"].includes(mode) ? mode : "umbra";
}

function setCodexSubstatMode(mode) {
  if (!["stat", "umbra"].includes(mode)) mode = "umbra";
  saveToLocalStorage(CODEX_SUBSTAT_MODE_KEY, mode);
}

function createCodexSubstatTab({ mode, iconClass, title }) {
  const tab = document.createElement('button');
  tab.type = 'button';
  tab.className = `codex-substat-tab codex-substat-tab--${mode}`;
  tab.dataset.mode = mode;
  tab.title = title;
  tab.setAttribute('aria-label', title);
  const icon = document.createElement('span');
  icon.className = `codex-picto-menu-entity ${iconClass}`;
  icon.setAttribute('aria-hidden', 'true');
  tab.appendChild(icon);
  return tab;
}

function activeIndex1Based(parent, itemSelector, activeClass='active') {
  const items = Array.from(parent.querySelectorAll(itemSelector));
  const i0 = items.findIndex(el => el.classList.contains(activeClass));
  return i0 >= 0 ? i0 + 1 : 1;
}

const stackablePanels = ['shop-interface', 'scroll-shop', 'inventory-interface', 'essenceur-interface'];

// La cible appartient au bouton de la barre courante. Une fiche ouverte
// (y compris en comparaison) reste prioritaire sur toute autre sélection.
export function syncCodexShortcut(entity = null) {
    const button = document.querySelector('.menu-player-icons > .entity-codex-icon');
    if (!button) return;
    const open = !!document.querySelector('.menu-map-container > .codex-entity-scan');
    const id = open ? '' : String(entity?.id ?? '');
    const title = open ? 'Fermer le Codex' : entity
        ? 'Consulter le Codex de ' + (entity.nickname || entity.name)
        : 'Sélectionnez une entité pour consulter son Codex';
    if (button.value === id && button.title === title) return;
    button.value = id;
    button.disabled = !open && !id;
    button.setAttribute('aria-pressed', String(open));
    button.title = title;
}

// Une seule position par liste, entre la première mutation et la mise en page.
// Fermer la liste libère son repère, même si une fiche attend encore sa première image.
const rosterPositions = new WeakMap();

export function rememberRosterPosition(list, entityId) {
    if (!list || rosterPositions.has(list)) return;
    const top = list.scrollTop;
    if (top <= 0) return;
    const bottom = top + list.clientHeight;
    if (list.scrollHeight - bottom <= 1) {
        rosterPositions.set(list, { atEnd: true });
        return;
    }

    // Les lignes changent de hauteur entre la liste, la fiche et la comparaison.
    // Garder la ligne cliquée sous le pointeur, sinon la première ligne visible.
    let row = entityId != null ? document.getElementById(`CodexEntityList_${entityId}`) : null;
    if (row?.parentElement !== list || row.offsetTop >= bottom || row.offsetTop + row.offsetHeight <= top) {
        const rows = list.children;
        let lo = 0, hi = rows.length;
        while (lo < hi) {
            const mid = Math.floor((lo + hi) / 2);
            if (rows[mid].offsetTop <= top) lo = mid + 1;
            else hi = mid;
        }
        row = rows[Math.max(0, lo - 1)];
    }
    if (row) rosterPositions.set(list, { row, offset: row.offsetTop - top });
}

function restoreRosterPosition(list) {
    const saved = rosterPositions.get(list);
    if (!saved) return;
    rosterPositions.delete(list);
    if (saved.atEnd) list.scrollTop = list.scrollHeight;
    else if (saved.row.parentElement === list) list.scrollTop = saved.row.offsetTop - saved.offset;
}

export function closeCodexCards(container, entityId = null) {
    const cards = container.querySelectorAll('.codex-entity-scan');
    if (!cards.length) return;
    const roster = container.querySelector('.army-codex-list');
    rememberRosterPosition(roster, entityId);
    for (const card of cards) {
        if (entityId == null || card.id === `codex-entity_${entityId}`) card.remove();
        else card.classList.remove('left', 'right', 'dual-view');
    }
    purgeStatPreview(entityId);
    roster?.classList.remove('dual');
    for (const row of container.querySelectorAll('.codex-entity-list.active')) {
        if (entityId == null || row.id === `CodexEntityList_${entityId}`) row.classList.remove('active');
    }
    syncCodexShortcut();
}

// La liste de l'armée est indépendante. Seuls les panneaux de gestion
// peuvent partager l'écran avec Ctrl. Le Codex gère sa comparaison avec Maj.
export function preparePlayerMenu(target, ctrlKey = false) {
    if (target === 'army-codex-list') return;
    document.getElementById('battle-book-window')?.remove();
    closeAttackEssenceSocketPopups();
    clearItemDescriptions();
    closeOpenHelpers();
    const container = document.querySelector('.menu-map-container');
    if (!container) return;
    if (target === 'codex-entity-scan') rememberRosterPosition(container.querySelector('.army-codex-list'));
    const stackable = stackablePanels.includes(target);
    const panels = [...container.children].filter(node => stackablePanels.some(cls => node.classList.contains(cls)));
    // Au troisième Ctrl+clic, conserver le dernier panneau ouvert, même après
    // le tri visuel des boutiques, de l'inventaire et des essences.
    const keep = stackable && ctrlKey
        ? panels.find(node => node.classList.contains(container.dataset.lastPanel)) || panels[0]
        : null;
    for (const panel of panels) if (panel !== keep) panel.remove();
    if (stackable) container.dataset.lastPanel = target;

    if (target !== 'codex-entity-scan') closeCodexCards(container);
    if (!stackable && target !== 'codex-entity-scan') {
        if (!container.children.length) container.remove();
        else MenuContainerDisplayRules();
    }
}

function toggleWindowInMenuMap(selectorClass, createContentCallback, ctrlKey = false) {
    if (!requireSafeMenuAccess()) return;
    const GameUiContainer = document.querySelector('.Game-UI');
    let MenuMapContainer = GameUiContainer.querySelector('.menu-map-container');

    if (!MenuMapContainer) {
        MenuMapContainer = document.createElement('div');
        MenuMapContainer.classList.add('menu-map-container');
        GameUiContainer.appendChild(MenuMapContainer);
    }

    const existingContent = MenuMapContainer.querySelector(`.${selectorClass}`);

    if (existingContent) {
        closeAttackEssenceSocketPopups();
        existingContent.remove();

        if (MenuMapContainer.children.length === 0) {
            MenuMapContainer.remove();
        }

        // ✅ Mettre à jour l'état d'affichage même après suppression
        MenuContainerDisplayRules();
        return;
    }

    preparePlayerMenu(selectorClass, ctrlKey);
    createContentCallback(MenuMapContainer);
    if (selectorClass === 'army-codex-list') MenuContainerDisplayRules();
}

function reorderMenuMapChildren() {
    const container = document.querySelector('.menu-map-container');
    if (!container) return;

    // Déplacer les panneaux devant la liste. La réinsérer réinitialiserait son défilement.
    let next = container.querySelector(':scope > .army-codex-list');
    const order = [...stackablePanels, 'codex-entity-scan'];
    for (const name of order.reverse()) {
        const panels = container.querySelectorAll(`:scope > .${name}`);
        for (let i = panels.length - 1; i >= 0; i--) {
            const panel = panels[i];
            if (panel.nextElementSibling !== next) container.insertBefore(panel, next);
            next = panel;
        }
    }
}

function MenuContainerDisplayRules() {
    const menuMap = document.querySelector('.menu-map-container');
    if (!menuMap) return;

    // Supprimer toutes les classes existantes x-menus
    menuMap.classList.remove('one-menus', 'two-menus', 'three-menus', 'four-menus', 'five-menus', 'six-menus');

    // Compter tous les enfants visibles de menuMap (hors display: none)
    const visibleChildren = Array.from(menuMap.children).filter(el => {
        return el.offsetParent !== null;
    });

    const count = visibleChildren.length;

    const labelMap = ['zero', 'one', 'two', 'three', 'four', 'five', 'six'];
    if (count >= 1 && count <= 6) {
        menuMap.classList.add(`${labelMap[count]}-menus`);
    }
    restoreRosterPosition(menuMap.querySelector('.army-codex-list'));
	 const soulSection = document.querySelector('.soul-section');
    if (soulSection) {
        if (menuMap.classList.contains('three-menus')) {
            soulSection.style.transform = 'scale(0.8)';
        } else {
            soulSection.style.transform = '';
        }
    }
}

let pendingInventoryCodexAttackTarget = null;

function getInventoryEntityName(entity = {}) {
    return String(entity?.nickname || entity?.name || `Entité ${entity?.id ?? ''}`).trim();
}

function getPendingInventoryCodexAttackTarget(entite = {}) {
    if (!pendingInventoryCodexAttackTarget) return null;
    if (String(pendingInventoryCodexAttackTarget.entityId || '') !== String(entite?.id || '')) return null;
    return pendingInventoryCodexAttackTarget;
}

function clearPendingInventoryCodexAttackTarget(target = null) {
    if (!target || pendingInventoryCodexAttackTarget === target) {
        pendingInventoryCodexAttackTarget = null;
    }
}

function mergeInventoryArmySources(...sources) {
    const byId = new Map();
    const withoutId = [];

    sources.forEach(source => {
        if (!Array.isArray(source)) return;

        source.forEach(entity => {
            if (!entity || typeof entity !== 'object') return;

            const id = entity.id ?? entity.uid ?? entity.serial ?? null;
            if (id === null || id === undefined || id === '') {
                withoutId.push(entity);
                return;
            }

            byId.set(String(id), entity);
        });
    });

    return [
        ...byId.values(),
        ...withoutId,
    ];
}

function readInventoryArmy() {
    const storedArmy = loadFromLocalStorage('selectedArmyA', []);
    const liveArmy = typeof window !== 'undefined' && Array.isArray(window.selectedArmyA)
        ? window.selectedArmyA
        : [];

    return mergeInventoryArmySources(liveArmy, storedArmy).filter(entity => isEntityAvailableInMode(entity, isAdminMode()));
}

function findInventoryEntityById(entityId) {
    if (!entityId) return null;
    const id = String(entityId);
    return readInventoryArmy().find(entity => String(entity?.id) === id) || null;
}

function setPendingInventoryCodexAttackTarget(target) { pendingInventoryCodexAttackTarget = target; }

export {
  MenuContainerDisplayRules,
  bindCodexNavigationMemory,
  getCodexMenuIndex,
  setCodexMenuIndex,
  getCodexSubmenuIndex,
  setCodexSubmenuIndex,
  getCodexFocusedAttackKey,
  setCodexFocusedAttackKey,
  getCodexSubstatMode,
  setCodexSubstatMode,
  createCodexSubstatTab,
  activeIndex1Based,
  toggleWindowInMenuMap,
  reorderMenuMapChildren,
  pendingInventoryCodexAttackTarget,
  getInventoryEntityName,
  getPendingInventoryCodexAttackTarget,
  clearPendingInventoryCodexAttackTarget,
  readInventoryArmy,
  findInventoryEntityById,
  setPendingInventoryCodexAttackTarget,
};

// The embedded inventory requests navigation from the enclosing Codex.
let navigateToInventoryEntity = () => { throw new Error('Codex navigation is not initialized.'); };
export function configureInventoryEntityNavigation(open) {
  if (typeof open !== 'function') throw new TypeError('Missing Codex navigation.');
  navigateToInventoryEntity = open;
}
export async function openInventoryEntityCodexTarget(target) {
  await Promise.resolve();
  return navigateToInventoryEntity(target);
}
