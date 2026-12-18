import { campWidth, medium, dummyCell, dummyLimit, trainingSlot, placeDummy,
    specialRoles, roleLimit, setCellRole, moveUnit,
    appointCommander, compositionOccupants } from '../board/composition.js';
import { requireSafeMenuAccess } from '../app/stageAccess.js';
import { isEntityAvailableInMode, trainingDummy } from '../data/entityNest.js';
import { cachedResourceUrl } from '../data/loaderList.js';
import { setDOMText } from '../rendering/displayBatch.js';
import { loadFromLocalStorage } from '../storage/valueStorage.js';
import { isAdminMode } from '../storage/playerState.js';
import { formationArmy } from '../entities/armies.js';
import { isLord } from '../entities/identity.js';
import { mountFormationPicker } from './formationPicker.js';
import { createPlayerMenuButton } from './playerMenu.js';
import { createEntityCodex } from './codex/index.js';
import { ensureGameShell } from './viewport.js';
import { bindTouchDrag, cancelTouchDrag } from './touchDrag.js';

const labels = { gueux: 'Gueux', tank: 'Tank', mage: 'Mage', fantassin: 'Fantassin' };
const icons = {
    gueux: './media/assets/ui/picto-gueux.svg',
    tank: './media/assets/ui/picto-tank.svg',
    mage: './media/assets/ui/picto-mage.svg',
    fantassin: './media/assets/ui/picto-fantassin.svg',
    commander: './media/assets/ui/picto-crown.svg'
};
const explanations = {
    gueux: 'Les sbires adverses ciblent le Gueux en priorité.',
    tank: 'En première ligne, le Tank attire les attaques des sbires adverses.',
    mage: 'Protégé par la première ligne, le Mage cible les Fantassins.',
    fantassin: 'Le Fantassin cible d’abord les premières lignes, puis les lignes arrière.'
};
const commanderMessage = 'Le commandant doit rester dans l’armée.';
const hint = 'Glissez une entité sur le terrain ou cliquez sur une case pour changer son rôle.';
const coordinate = key => String.fromCharCode(65 + Number(key.split(':')[1])) + (Number(key.split(':')[0]) + 1);
const crest = `<svg viewBox="0 0 54 54" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true">
    <path d="M27 2 39 9v14l-12 7-12-7V9Z M15 23 3 30v14l12 7 12-7V30 M39 23l12 7v14l-12 7-12-7"/>
    <path fill="currentColor" stroke="none" d="M27 8l7 4v8l-7 4-7-4v-8Z M15 29l7 4v8l-7 4-7-4v-8Z M39 29l7 4v8l-7 4-7-4v-8Z"/>
</svg>`;

export function mountCompositionButton(host) {
    const button = createPlayerMenuButton('composition-icon', 'Formation', null, 'Formation militaire');
    button.innerHTML = crest;
    button.addEventListener('click', () => {
        if (requireSafeMenuAccess() && !document.getElementById('composition-menu')) openComposition(host);
    });
    host.append(button);
}

function stopPractice(root) {
    const frame = root.querySelector('iframe');
    if (!frame) return;
    frame.contentWindow.dispatchEvent(new Event('stopPractice'));
    frame.remove();
}

export function closeComposition() {
    const root = document.getElementById('composition-menu');
    if (!root) return;
    cancelTouchDrag();
    stopPractice(root);
    const menu = root.querySelector(':scope > .menu-player-icons');
    if (menu) document.querySelector('.Game-UI')?.append(menu);
    root.remove();
    document.querySelector('.menu-player-icons .composition-icon')?.focus({ preventScroll: true });
}

function practiceFrame(trial, ready, failed) {
    const frame = document.createElement('iframe');
    frame.title = 'Combat d’entraînement';
    frame.tabIndex = -1;
    const styles = [...document.querySelectorAll('link[rel="stylesheet"]')].map(link => link.outerHTML).join('');
    frame.srcdoc = `<!doctype html><html lang="fr"><head><meta charset="utf-8">${styles}</head>
        <body class="composition-training"><div id="game-shell"><div id="game-windows">
        <div id="game-container"><div class="Game-UI"></div><div class="Game-helper"></div></div>
        </div></div></body></html>`;
    // Reveal the scene only once the final camera and entity positions are set.
    frame.addEventListener('practiceReady', ({ detail }) => {
        frame.classList.add('ready');
        ready(detail.missingSheets);
    }, { once: true });
    frame.addEventListener('practiceError', failed, { once: true });
    frame.addEventListener('load', () => {
        const doc = frame.contentDocument;
        const script = doc.createElement('script');
        script.type = 'module';
        script.src = new URL('./compositionPractice.js', import.meta.url).href;
        script.onerror = failed;
        script.onload = () => {
            if (frame.isConnected) doc.dispatchEvent(new CustomEvent('beginPractice', { detail: trial }));
        };
        doc.head.append(script);
    }, { once: true });
    return frame;
}

function openComposition(menu) {
    bindTouchDrag();
    const admin = isAdminMode();
    const army = loadFromLocalStorage('selectedArmyA', []).filter(unit => isEntityAvailableInMode(unit, admin));
    const root = document.createElement('section');
    root.id = 'composition-menu';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-labelledby', 'composition-title');
    root.tabIndex = -1;
    root.innerHTML = `
        <header>
            <h1 id="composition-title">${crest}Formation militaire</h1>
            <button class="composition-close" aria-label="Fermer" title="Fermer">×</button>
        </header>
        <aside>
            <h2>Vos Entités <span></span></h2>
            <div class="composition-filters" role="group" aria-label="Afficher les entités">
                <button data-filter="all" aria-pressed="true">Tout voir</button>
                <button data-filter="deployed" aria-pressed="false">Déployées</button>
                <button data-filter="reserve" aria-pressed="false">Réserve</button>
            </div>
            <div class="composition-army"><p hidden></p></div>
            <nav aria-label="Menus de l’armée">
                <button data-menu="army-codex-icon"><img alt="Codex de l’armée" src="./media/assets/ui/picto-banner.svg"></button>
                <button aria-current="page" aria-label="Fermer la composition">${crest}</button>
                <button data-menu="battle-book-icon"><img alt="Journal des combats" src="./media/assets/ui/picto-battle-book.svg"></button>
            </nav>
        </aside>
        <main>
            <div class="composition-field">
                <div class="composition-camps"><span>Votre territoire</span><span>Territoire ennemi</span></div>
                <div class="composition-grid">
                    <div class="composition-choices" hidden></div>
                </div>
                <div class="composition-targets">
                    <span>Mannequins <b></b></span>
                    <button disabled aria-label="Supprimer le mannequin sélectionné" aria-keyshortcuts="Delete">Suppr.</button>
                </div>
            </div>
        </main>
        <footer>
            <img class="composition-role" alt="" hidden>
            <div role="status" aria-atomic="true"><span></span><b></b><span></span><small></small></div>
        </footer>
        <section class="composition-settings">
            <div class="formation-picker">
                <input aria-label="Nom de la formation" placeholder="Nom de la formation" maxlength="40"
                    role="combobox" aria-controls="formation-list" aria-expanded="false" autocomplete="off">
                <button aria-label="Choisir une formation" aria-controls="formation-list" aria-expanded="false">⌄</button>
                <div id="formation-list" role="listbox" aria-label="Formations enregistrées" hidden></div>
            </div>
            <div class="composition-command">
                <div class="codex-portrait-frame" aria-hidden="true">
                    ${['top-left', 'top-right', 'bottom-left', 'bottom-right'].map(corner =>
                        `<span class="codex-portrait-corner ${corner}"></span>`).join('')}
                </div>
                <div class="composition-portrait">
                    <img class="codex-portrait-pedestal" alt="" draggable="false">
                    <img class="composition-commander" alt="" draggable="false" hidden>
                    <div class="composition-crown" draggable="true" tabindex="0" role="button" aria-pressed="false"
                        aria-label="Nommer le commandant" title="Glissez la couronne sur une entité"></div>
                </div>
                <div><strong>Commandant</strong><span class="composition-commander-name"></span><small>Glissez la couronne sur une entité.</small></div>
            </div>
            <div class="composition-counts">
                ${specialRoles.map(role => `
                <div data-count="${role}" title="Cases disponibles"><img alt="" src="${icons[role]}">${labels[role]} <b></b></div>`).join('')}
            </div>
            <div class="composition-actions">
                <button class="composition-clear">Vider l’armée</button>
                <button class="composition-save">Enregistrer</button>
                <button class="composition-projectiles" title="Essai avec huit tireurs temporaires à Homecamp">Voir les 8 projectiles</button>
                <button class="composition-play">Tester la formation</button>
            </div>
        </section>`;
    const get = selector => root.querySelector(selector);
    const list = get('.composition-army'), grid = get('.composition-grid'), choices = get('.composition-choices');
    const play = get('.composition-play'), save = get('.composition-save'), clear = get('.composition-clear');
    const projectiles = get('.composition-projectiles');
    const sidebar = get('aside'), empty = list.querySelector('p');
    const filters = get('.composition-filters');
    const footer = get('footer'), icon = footer.querySelector('img');
    const [title, accent, details, description] = footer.querySelector('[role=status]').children;
    function status(message, role = '', info = '', help = '') {
        if (footer.dataset.role !== role) {
            footer.dataset.role = role;
            icon.hidden = !role;
            if (role) icon.src = icons[role];
        }
        setDOMText(title, message);
        setDOMText(accent, labels[role] || '');
        setDOMText(details, info);
        setDOMText(description, help);
    }
    const remindCommander = () => status(commanderMessage, 'commander');
    const picker = get('.formation-picker'), command = get('.composition-command');
    const crown = command.querySelector('.composition-crown');
    const portrait = command.querySelector('.composition-commander');
    const commanderName = command.querySelector('.composition-commander-name');
    command.querySelector('.codex-portrait-pedestal').src = cachedResourceUrl('./media/assets/misc/entity-socle.png');
    const battlefield = get('.composition-field');
    battlefield.style.setProperty('--columns', medium.cols);
    battlefield.style.setProperty('--rows', medium.rows);
    battlefield.style.setProperty('--allies', campWidth);
    const { draft, sync, close: closeList } = mountFormationPicker(picker, army, save, status, () => {
        dismissPicker();
        selected = null;
        refresh();
    });
    const entries = new Map(), tiles = new Map(), enemyTiles = new Map();
    const dummyCells = new Set([dummyCell.row + ':' + dummyCell.col]);
    const dummyCount = get('.composition-targets b'), removeDummy = get('.composition-targets button');
    const byId = new Map(army.map(unit => [String(unit.id), unit]));
    let selected = null, activeCell = null, dragging = null, hover = null;
    let filter = 'all';
    const name = unit => unit.nickname || unit.name;
    for (const unit of army) {
        const entry = createEntityCodex(unit, list, { composition: true });
        entry.draggable = true;
        entry.tabIndex = 0;
        entry.dataset.unit = unit.id;
        entry.setAttribute('role', 'button');
        const remove = document.createElement('button');
        remove.className = 'composition-remove';
        remove.addEventListener('click', event => {
            event.stopPropagation();
            place(unit, null);
        });
        entry.append(remove);
        entries.set(unit, { entry, remove });
    }
    for (let row = 0; row < medium.rows; row++) {
        for (let col = 0; col < medium.cols; col++) {
            const cell = row + ':' + col;
            const tile = document.createElement('div');
            tile.className = 'composition-hex';
            tile.style.left = `calc(${col + (row % 2) / 2} * var(--step-x))`;
            tile.style.top = `calc(${row} * var(--step-y))`;
            tile.setAttribute('role', 'button');
            tile.tabIndex = 0;
            tile.innerHTML = '<img class="composition-role" draggable="false" alt=""><img class="composition-unit" draggable="false" alt="" hidden>';
            if (col < campWidth) {
                tile.dataset.cell = cell;
                tiles.set(cell, tile);
            } else {
                tile.classList.add('enemy');
                tile.dataset.enemy = coordinate(cell);
                tile.dataset.slot = cell;
                tile.dataset.role = trainingSlot(cell).role;
                tile.firstElementChild.src = icons[tile.dataset.role];
                enemyTiles.set(cell, tile);
            }
            grid.append(tile);
        }
    }

    function remaining(role) {
        if (role === 'gueux') return Infinity;
        return roleLimit - Object.values(draft.roles).filter(value => value === role).length;
    }

    function syncTargets() {
        setDOMText(dummyCount, dummyCells.size + ' / ' + dummyLimit);
        removeDummy.disabled = !selected?.dataset?.slot;
        play.disabled = !dummyCells.size || !byId.has(String(draft.lordId));
        for (const [cell, tile] of enemyTiles) {
            const occupied = dummyCells.has(cell);
            const { enemy, role } = tile.dataset;
            tile.setAttribute('aria-pressed', String(tile === selected));
            if (tile.hasAttribute('aria-label') && occupied === tile.draggable) continue;
            tile.classList.toggle('dummy', occupied);
            tile.classList.toggle('occupied', occupied);
            tile.draggable = occupied;
            const sprite = tile.lastElementChild;
            sprite.hidden = !occupied;
            if (occupied && !sprite.src) sprite.src = cachedResourceUrl(trainingDummy.sprite);
            tile.setAttribute('aria-label', enemy + ' · ' + labels[role] + (occupied
                ? ' · Mannequin de frappe' : ' · Ajouter un mannequin'));
        }
    }

    function editTargets(source, destination) {
        const from = source?.dataset.slot, to = destination?.dataset.slot;
        if (!placeDummy(dummyCells, from, to)) {
            if (source === destination) return;
            status(from ? 'Cette case est déjà occupée.' : 'Six mannequins maximum. Déplacez ou supprimez un mannequin.');
            return;
        }
        selected = null;
        syncTargets();
        if (destination) showCell(destination);
        else status(dummyCells.size ? 'Mannequin retiré de la case ' + source.dataset.enemy + '.'
            : 'Ajoutez un mannequin sur le territoire ennemi pour tester la formation.');
    }

    function showCell(tile) {
        if (tile.dataset.enemy) {
            const prefix = 'Case ' + tile.dataset.enemy + ' · ';
            const occupied = dummyCells.has(tile.dataset.slot);
            const help = occupied ? 'Déplacez le mannequin par glisser-déposer ou sélectionnez-le puis appuyez sur Suppr.'
                : selected?.dataset?.slot ? 'Cliquez pour déplacer le mannequin sur cette case.'
                : dummyCells.size === dummyLimit ? 'Six mannequins maximum. Déplacez ou supprimez un mannequin.'
                : 'Cliquez pour ajouter un mannequin de frappe sur cette case.';
            status(prefix, tile.dataset.role, occupied ? ' · Mannequin de frappe · Invincible' : ' · Libre', help);
            return;
        }
        const { cell, role } = tile.dataset;
        const unit = byId.get(tile.dataset.unit);
        const prefix = 'Case ' + coordinate(cell) + ' · ';
        if (!unit) {
            status(prefix, role, ' · Libre', 'Placez une entité sur cette case pour lui donner le rôle de ' + labels[role] + '.');
            return;
        }
        const type = isLord(unit) ? 'Lord' : 'Sbire';
        const commandLabel = unit.id === draft.lordId ? ' · Commandant' : '';
        const hp = unit.stats?.HP;
        const health = hp ? ' · ' + hp.current + ' / ' + hp.max + ' PV' : '';
        status(prefix, role, ' · ' + name(unit) + ' · ' + type + commandLabel + health, explanations[role]);
    }

    function filterEntries() {
        let visible = 0;
        for (const [unit, { entry }] of entries) {
            const placed = !!draft.positions[unit.id];
            entry.hidden = filter === 'reserve' ? placed : filter === 'deployed' && !placed;
            if (!entry.hidden) visible++;
        }
        empty.hidden = visible > 0;
        if (!visible) setDOMText(empty, army.length ? 'Aucune entité en réserve.' : 'Aucune entité dans votre armée.');
    }

    filters.addEventListener('click', event => {
        const button = event.target.closest('[data-filter]');
        if (!button || filter === button.dataset.filter) return;
        filter = button.dataset.filter;
        for (const option of filters.children) option.setAttribute('aria-pressed', String(option === button));
        filterEntries();
        list.scrollTop = 0;
        const selectedEntry = entries.get(selected)?.entry;
        if (selectedEntry?.hidden) {
            selectedEntry.setAttribute('aria-pressed', 'false');
            selected = null;
        }
        if (!selected) status(hint);
    });
    sidebar.querySelector('nav').addEventListener('click', event => {
        const button = event.target.closest('button');
        if (!button) return;
        const menu = button.dataset.menu;
        closeComposition();
        if (menu) document.querySelector('.menu-player-icons .' + menu)?.click();
    });
    // La fermeture du sélecteur révèle une autre case sous le pointeur immobile.
    // Garder l’aide de la case modifiée jusqu’au prochain mouvement ou changement de focus.
    let inspected = null;
    function inspect(event) {
        if (dragging) return;
        const tile = event.target.closest('.composition-hex');
        if (tile === inspected && event.type === 'pointermove') return;
        inspected = tile;
        if (tile) showCell(tile);
    }
    grid.addEventListener('pointermove', inspect);
    grid.addEventListener('pointerleave', () => { inspected = null; });
    grid.addEventListener('pointerdown', inspect);
    grid.addEventListener('focusin', inspect);

    function refresh() {
        const occupants = compositionOccupants(draft, army);
        const count = Object.keys(draft.positions).length;
        setDOMText(get('aside h2 span'), count + ' / ' + army.length);
        const commander = byId.get(String(draft.lordId));
        clear.disabled = !commander;
        syncTargets();
        crown.setAttribute('aria-pressed', String(selected === crown));
        setDOMText(commanderName, commander ? name(commander) : 'Aucun commandant');
        if (commander && portrait.dataset.unit !== String(commander.id)) {
            portrait.dataset.unit = commander.id;
            portrait.src = cachedResourceUrl(commander.sprite || commander.portrait);
            portrait.hidden = false;
        }
        sync();
        for (const role of specialRoles) {
            setDOMText(get('[data-count="' + role + '"] b'), remaining(role) + ' / ' + roleLimit);
        }
        for (const [unit, { entry, remove }] of entries) {
            const anchor = draft.positions[unit.id];
            entry.classList.toggle('placed', !!anchor);
            entry.classList.toggle('commander', unit === commander);
            entry.setAttribute('aria-pressed', String(unit === selected));
            remove.hidden = !anchor;
            remove.disabled = unit === commander;
            remove.title = unit === commander ? commanderMessage : 'Retirer ' + name(unit) + ' du terrain';
            remove.setAttribute('aria-label', remove.title);
            if (anchor) setDOMText(remove, coordinate(anchor));
        }
        filterEntries();
        for (const [cell, tile] of tiles) {
            const role = draft.roles[cell] || 'gueux', unit = occupants.get(cell);
            const anchor = unit && draft.positions[unit.id] === cell;
            if (tile.dataset.role !== role) {
                tile.dataset.role = role;
                tile.firstElementChild.src = icons[role];
            }
            tile.classList.toggle('occupied', !!unit);
            tile.setAttribute('aria-label', coordinate(cell) + ' · ' + labels[role] + (unit ? ' · ' + name(unit) : '')
                + (unit && unit === commander ? ' · Commandant' : ''));
            if (unit) tile.dataset.unit = unit.id;
            else delete tile.dataset.unit;
            tile.draggable = !!unit;
            const sprite = tile.querySelector('.composition-unit');
            sprite.hidden = !anchor;
            if (anchor) sprite.src = cachedResourceUrl(unit.sprite || unit.portrait);
            const badge = tile.querySelector('.composition-crown');
            if (anchor && unit === commander) {
                if (!badge) {
                    const mark = crown.cloneNode(false);
                    mark.removeAttribute('tabindex');
                    mark.removeAttribute('aria-pressed');
                    tile.append(mark);
                }
            } else badge?.remove();
        }
    }
    function dismissPicker() {
        tiles.get(activeCell)?.classList.remove('editing');
        activeCell = null;
        choices.hidden = true;
    }

    function choose(cell) {
        const previous = activeCell;
        dismissPicker();
        if (previous === cell) return;
        activeCell = cell;
        const tile = tiles.get(cell);
        tile.classList.add('editing');
        choices.classList.toggle('above', cell.startsWith((medium.rows - 1) + ':'));
        choices.style.left = 'max(0px, ' + tile.style.left + ' + var(--step-x) / 2 - 76px)';
        choices.style.top = tile.style.top;
        choices.replaceChildren();
        choices.hidden = false;
        for (const role of ['gueux', ...specialRoles]) {
            if (role === tile.dataset.role) continue;
            const button = document.createElement('button');
            button.dataset.role = role;
            const available = remaining(role);
            button.innerHTML = `<img alt="${labels[role]}" src="${icons[role]}"><span>${available === Infinity ? '∞' : available}</span>`;
            button.disabled = available === 0;
            button.title = labels[role] + ' · ' + (available === Infinity ? 'Illimité' : available + ' / ' + roleLimit + ' disponibles');
            button.addEventListener('click', () => {
                if (setCellRole(draft, cell, role)) {
                    dismissPicker();
                    refresh();
                    showCell(tile);
                    tile.focus({ preventScroll: true });
                }
            });
            choices.append(button);
        }
        showCell(tile);
    }

    function place(unit, cell) {
        dismissPicker();
        selected = null;
        const removesCommander = unit.id === draft.lordId && cell == null
            || !draft.positions[unit.id] && tiles.get(cell)?.dataset.unit === String(draft.lordId);
        const moved = !removesCommander && moveUnit(draft, army, unit, cell);
        refresh();
        if (removesCommander) remindCommander();
        else if (!moved) status('Espace insuffisant pour cette entité.');
        else if (cell) showCell(tiles.get(cell));
        else status(name(unit) + ' a quitté le terrain.');
    }
    function promote(unit) {
        dismissPicker();
        selected = null;
        if (appointCommander(draft, army, unit)) status(name(unit) + ' commande cette formation.');
        else status('Libérez de la place pour déployer le nouveau commandant.');
        refresh();
    }
    root.addEventListener('click', event => {
        event.stopPropagation();
        if (picker.contains(event.target)) {
            dismissPicker();
            return;
        }
        closeList();
        const tile = event.target.closest('[data-cell]');
        const enemy = event.target.closest('[data-enemy]');
        const entry = event.target.closest('.codex-entity-list');
        if (enemy) {
            dismissPicker();
            if (selected && !selected.dataset?.slot) {
                status('Choisissez une case de votre territoire ou annulez la sélection avec Échap.');
            } else if (dummyCells.has(enemy.dataset.slot)) {
                selected = selected === enemy ? null : enemy;
                syncTargets();
                showCell(enemy);
            } else editTargets(selected, enemy);
        } else if (event.target.closest('.composition-crown')) {
            dismissPicker();
            selected = selected === crown ? null : crown;
            status(selected ? 'Choisissez le nouveau commandant sur le terrain ou dans la liste.' : hint);
            refresh();
        } else if (selected === crown && (entry || tile)) {
            const unit = byId.get((entry || tile).dataset.unit);
            if (unit) promote(unit);
            else status('Sélectionnez une entité pour lui donner la couronne.');
        } else if (tile) {
            if (selected?.dataset?.slot) status('Les mannequins restent sur le territoire ennemi.');
            else if (selected) place(selected, tile.dataset.cell);
            else choose(tile.dataset.cell);
        } else if (entry) {
            dismissPicker();
            const unit = byId.get(entry.dataset.unit);
            selected = selected === unit ? null : unit;
            status(selected ? 'Choisissez une case pour ' + name(unit) + '.' : hint);
            refresh();
        } else if (!event.target.closest('.composition-choices')) dismissPicker();
    });
    root.addEventListener('keydown', event => {
        event.stopPropagation();
        if (event.key === 'Delete' && !event.repeat && !picker.contains(event.target) && !battlefield.inert && !dragging) {
            const target = selected?.dataset?.slot ? selected : grid.querySelector('.dummy:hover') || event.target.closest('.dummy');
            if (target) {
                event.preventDefault();
                editTargets(target, null);
            }
        } else if (event.key === 'Escape') {
            if (!get('#formation-list').hidden) closeList();
            else if (activeCell) dismissPicker();
            else if (selected) { selected = null; refresh(); status(hint); }
            else if (root.querySelector('iframe')) play.click();
            else closeComposition();
        } else if (event.target.matches('[role="button"]') && ['Enter', ' '].includes(event.key)) {
            event.preventDefault();
            event.target.click();
        } else if (event.key === 'Tab') {
            const focusable = [...root.querySelectorAll('button:enabled, input:enabled, [tabindex="0"]')]
                .filter(node => !node.closest('[hidden], [inert]'));
            const first = focusable[0], last = focusable.at(-1);
            if (event.shiftKey && [root, first].includes(event.target) || !event.shiftKey && event.target === last) {
                event.preventDefault();
                (event.shiftKey ? last : first).focus();
            }
        }
    });
    function highlight(tile) {
        if (tile === hover) return;
        hover?.classList.remove('over');
        hover = tile;
        hover?.classList.add('over');
        if (hover?.classList.contains('composition-hex')) showCell(hover);
    }
    root.addEventListener('dragstart', event => {
        event.stopPropagation();
        closeList();
        dragging = event.target.closest('.dummy') || (event.target.closest('.composition-crown')
            ? crown : byId.get(event.target.closest('[data-unit]')?.dataset.unit));
        if (!dragging) return event.preventDefault();
        dismissPicker();
        event.dataTransfer.setData('text/plain', dragging.dataset?.slot || (dragging === crown ? 'commandant' : String(dragging.id)));
        event.dataTransfer.effectAllowed = 'move';
    });
    root.addEventListener('dragover', event => {
        if (!dragging) return;
        event.stopPropagation();
        const dummy = dragging.dataset?.slot;
        const target = dummy ? event.target.closest('[data-enemy]:not(.dummy)')
            : event.target.closest(dragging === crown ? '[data-unit]' : '[data-cell]');
        highlight(target);
        if (target || !dummy && dragging !== crown && list.contains(event.target)) {
            event.preventDefault();
            event.dataTransfer.dropEffect = 'move';
        }
    });
    root.addEventListener('drop', event => {
        if (!dragging) return;
        event.preventDefault();
        event.stopPropagation();
        // Touch starts a drag even for a tap. Keep the crown selected until a real drop.
        if (selected) { selected = null; refresh(); }
        const tile = event.target.closest('[data-cell]');
        if (dragging.dataset?.slot) {
            const enemy = event.target.closest('[data-enemy]');
            if (enemy) editTargets(dragging, enemy);
        } else if (dragging === crown) {
            const unit = byId.get(event.target.closest('[data-unit]')?.dataset.unit);
            if (unit) promote(unit);
        } else if (tile || list.contains(event.target)) place(dragging, tile?.dataset.cell ?? null);
        highlight(null);
        dragging = null;
    });
    root.addEventListener('dragend', () => { highlight(null); dragging = null; });
    removeDummy.onclick = () => editTargets(selected, null);
    get('.composition-close').onclick = closeComposition;
    clear.onclick = () => {
        draft.roles = {};
        draft.positions = { [draft.lordId]: draft.positions[draft.lordId] };
        selected = null;
        refresh();
        remindCommander();
    };
    function finishTrial(message) {
        stopPractice(root);
        root.classList.remove('testing');
        command.inert = picker.inert = sidebar.inert = battlefield.inert = clear.disabled = projectiles.disabled = false;
        setDOMText(play, 'Tester la formation');
        syncTargets();
        status(message);
    }
    function startTrial(showProjectiles) {
        if (root.querySelector('iframe')) return finishTrial('Essai terminé. Placement rétabli.');
        dismissPicker();
        selected = null;
        refresh();
        const trial = showProjectiles
            ? { showProjectiles, targets: [dummyCell.row + ':' + dummyCell.col] }
            : { army: formationArmy(army, { ...draft, automatic: false }), draft,
                targets: [...dummyCells].sort((a, b) => coordinate(a).localeCompare(coordinate(b))) };
        if (!showProjectiles && !trial.army.length) return;
        command.inert = picker.inert = sidebar.inert = battlefield.inert = clear.disabled = projectiles.disabled = true;
        root.classList.add('testing');
        status(showProjectiles ? 'Chargement des 8 projectiles…' : 'Préparation du combat…');
        play.disabled = false;
        setDOMText(play, 'Arrêter le combat');
        const { targets } = trial;
        const frame = practiceFrame(trial,
            missing => {
                const title = showProjectiles ? 'Les 8 natures · Tireurs d’essai'
                    : targets.length === 1 ? 'Entraînement · Mannequin invincible'
                    : 'Entraînement · ' + targets.length + ' mannequins invincibles';
                const warning = missing === 1 ? '1 image indisponible · Tir simplifié'
                    : missing ? missing + ' images indisponibles · Tirs simplifiés' : '';
                status(title, '', '', warning);
            },
            () => finishTrial('Impossible de lancer l’entraînement.'));
        if (!showProjectiles) frame.addEventListener('practiceDamage', ({ detail }) => {
            const summary = targets.length > 1 ? targets.map((cell, index) =>
                coordinate(cell) + ' · ' + detail.received[index]).join('     |     ') : '';
            status('Dégâts infligés · ' + detail.damage, '', '', summary);
        });
        get('main').append(frame);
    }
    play.onclick = () => startTrial(false);
    projectiles.onclick = () => startTrial(true);
    // Garder les six boutons d'origine dans le dialogue et son parcours clavier.
    // Le raccourci Formation ferme le dialogue, les autres poursuivent leur action.
    root.addEventListener('click', event => {
        const shortcut = event.target.closest('.menu-player-icons > button');
        if (!shortcut) return;
        closeComposition();
        if (shortcut.classList.contains('composition-icon')) event.stopPropagation();
        else shortcut.focus({ preventScroll: true });
    }, true);
    ensureGameShell().append(root);
    root.append(menu);
    refresh();
    status(hint);
    root.focus({ preventScroll: true });
}
