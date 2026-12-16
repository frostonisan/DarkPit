import { campWidth, medium, dummyCell, specialRoles, roleLimit, setCellRole, moveUnit,
    appointLord, compositionOccupants } from '../board/composition.js';
import { requireSafeMenuAccess } from '../app/stageAccess.js';
import { entitesNest, isEntityAvailableInMode } from '../data/entityNest.js';
import { cachedResourceUrl } from '../data/loaderList.js';
import { setDOMText } from '../rendering/displayBatch.js';
import { loadFromLocalStorage } from '../storage/valueStorage.js';
import { isAdminMode } from '../storage/playerState.js';
import { formationArmy } from '../entities/armies.js';
import { showGamePopupMessage } from './popups.js';
import { mountFormationPicker } from './formationPicker.js';
import { createEntityCodex } from './codex/index.js';
import { ensureGameShell } from './viewport.js';
import { bindTouchDrag, cancelTouchDrag } from './touchDrag.js';

const labels = { gueux: 'Gueux', tank: 'Tank', mage: 'Mage', fantassin: 'Fantassin' };
const icons = {
    gueux: './media/assets/ui/picto-gueux.svg',
    tank: './media/assets/ui/picto-tank.svg',
    mage: './media/assets/ui/picto-mage.svg',
    fantassin: './media/assets/ui/picto-fantassin.svg'
};
const commanderMessage = "Votre commandant doit rester dans l'armée.";
const coordinate = key => String.fromCharCode(65 + Number(key.split(':')[1])) + (Number(key.split(':')[0]) + 1);
const crest = `<svg viewBox="0 0 54 54" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true">
    <path d="M27 2 39 9v14l-12 7-12-7V9Z M15 23 3 30v14l12 7 12-7V30 M39 23l12 7v14l-12 7-12-7"/>
    <path fill="currentColor" stroke="none" d="M27 8l7 4v8l-7 4-7-4v-8Z M15 29l7 4v8l-7 4-7-4v-8Z M39 29l7 4v8l-7 4-7-4v-8Z"/>
</svg>`;

export function mountCompositionButton(host) {
    const button = document.createElement('button');
    button.className = 'composition-icon';
    button.title = 'Composition';
    button.setAttribute('aria-label', button.title);
    button.innerHTML = crest;
    button.addEventListener('click', () => {
        if (requireSafeMenuAccess() && !document.getElementById('composition-menu')) openComposition();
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
    root.remove();
    document.querySelector('.menu-player-icons .composition-icon')?.focus({ preventScroll: true });
}

function practiceFrame(army, draft, ready, failed) {
    const frame = document.createElement('iframe');
    frame.title = 'Combat d’entraînement';
    frame.tabIndex = -1;
    const styles = [...document.querySelectorAll('link[rel="stylesheet"]')].map(link => link.outerHTML).join('');
    frame.srcdoc = `<!doctype html><html lang="fr"><head><meta charset="utf-8">${styles}</head>
        <body class="composition-training"><div id="game-shell"><div id="game-windows">
        <div id="game-container"><div class="Game-UI"></div><div class="Game-helper"></div></div>
        </div></div></body></html>`;
    frame.addEventListener('practiceReady', ready, { once: true });
    frame.addEventListener('practiceError', failed, { once: true });
    frame.addEventListener('load', () => {
        const doc = frame.contentDocument;
        const script = doc.createElement('script');
        script.type = 'module';
        script.src = new URL('./compositionPractice.js', import.meta.url).href;
        script.onerror = failed;
        script.onload = () => {
            if (frame.isConnected) doc.dispatchEvent(new CustomEvent('beginPractice', { detail: { army, draft } }));
        };
        doc.head.append(script);
    }, { once: true });
    return frame;
}

function openComposition() {
    bindTouchDrag();
    const admin = isAdminMode();
    const army = loadFromLocalStorage('selectedArmyA', []).filter(unit => isEntityAvailableInMode(unit, admin));
    const root = document.createElement('section');
    root.id = 'composition-menu';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'Composition');
    root.tabIndex = -1;
    root.innerHTML = `
        <header><h1>${crest}Composition</h1>
            <div class="formation-picker">
                <input aria-label="Nom de la formation" placeholder="Nom de la formation" maxlength="40"
                    role="combobox" aria-controls="formation-list" aria-expanded="false" autocomplete="off">
                <button aria-label="Choisir une formation" aria-controls="formation-list" aria-expanded="false">⌄</button>
                <div id="formation-list" role="listbox" aria-label="Formations enregistrées" hidden></div>
            </div>
            <div class="composition-counts">
                <div class="composition-terrain">${crest}Terrain moyen</div>
                ${specialRoles.map(role => `
                <div data-count="${role}" title="Cases disponibles"><img alt="" src="${icons[role]}">${labels[role]} <b></b></div>`).join('')}
            </div>
            <button class="composition-close" aria-label="Fermer" title="Fermer">×</button>
        </header>
        <aside>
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
            <h2>Mon armée <span></span></h2>
            <div class="composition-army"></div>
            <p>Glissez vos unités sur le terrain. Les autres restent en réserve.</p>
            <button class="composition-clear">Vider les troupes</button>
        </aside>
        <main>
            <div class="composition-field">
                <div class="composition-camps"><span>Votre armée</span><span>Armée ennemie</span></div>
                <div class="composition-grid">
                    <div class="composition-choices" hidden></div>
                    <span class="composition-target">Mannequin de frappe<small>Invincible</small></span>
                </div>
            </div>
        </main>
        <footer>
            <span role="status"></span>
            <button class="composition-save">Enregistrer</button>
            <button class="composition-play">Lancer le combat</button>
        </footer>`;
    const get = selector => root.querySelector(selector);
    const list = get('.composition-army'), grid = get('.composition-grid'), choices = get('.composition-choices');
    const play = get('.composition-play'), save = get('.composition-save'), clear = get('.composition-clear');
    const feedback = get('footer [role="status"]');
    const status = message => setDOMText(feedback, message);
    const remindCommander = () => showGamePopupMessage({
        host: root, key: 'composition-commander', message: commanderMessage, duration: 2100, fadeMs: 300
    });
    const picker = get('.formation-picker'), command = get('.composition-command');
    const crown = command.querySelector('.composition-crown');
    const portrait = command.querySelector('.composition-commander');
    const commanderName = command.querySelector('.composition-commander-name');
    command.querySelector('.codex-portrait-pedestal').src = cachedResourceUrl('./media/assets/misc/entity-socle.png');
    const battlefield = get('.composition-field');
    battlefield.style.setProperty('--columns', medium.cols);
    battlefield.style.setProperty('--allies', campWidth);
    const { draft, sync, close: closeList } = mountFormationPicker(picker, army, save, status, () => {
        dismissPicker();
        selected = null;
        refresh();
    });
    const entries = new Map(), tiles = new Map();
    const byId = new Map(army.map(unit => [String(unit.id), unit]));
    let selected = null, activeCell = null, dragging = null, hover = null;
    const hint = 'Cliquez sur une case de votre armée pour changer son rôle.';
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
    if (!army.length) list.textContent = 'Aucune entité dans votre armée.';
    for (let row = 0; row < medium.rows; row++) {
        for (let col = 0; col < medium.cols; col++) {
            const cell = row + ':' + col;
            const tile = document.createElement('div');
            tile.className = 'composition-hex';
            tile.style.left = `calc(${col + (row % 2) / 2} * var(--step-x))`;
            tile.style.top = `calc(${row} * var(--step-y))`;
            if (col < campWidth) {
                tile.dataset.cell = cell;
                tile.setAttribute('role', 'button');
                tile.tabIndex = 0;
                tile.innerHTML = '<img class="composition-role" draggable="false" alt=""><img class="composition-unit" draggable="false" alt="" hidden>';
                tiles.set(cell, tile);
            } else {
                tile.classList.add('enemy');
                if (row === dummyCell.row && col === dummyCell.col) {
                    tile.classList.add('dummy');
                    const target = get('.composition-target');
                    target.style.left = tile.style.left;
                    target.style.top = tile.style.top;
                    const sprite = document.createElement('img');
                    sprite.alt = 'Mannequin de frappe';
                    sprite.draggable = false;
                    sprite.src = cachedResourceUrl(entitesNest.find(unit => unit.serial === 2).sprite);
                    tile.append(sprite);
                }
            }
            grid.append(tile);
        }
    }

    function remaining(role) {
        if (role === 'gueux') return Infinity;
        return roleLimit - Object.values(draft.roles).filter(value => value === role).length;
    }

    function refresh() {
        const occupants = compositionOccupants(draft, army);
        const count = Object.keys(draft.positions).length;
        setDOMText(get('aside h2 span'), count + ' / ' + army.length);
        const commander = byId.get(String(draft.lordId));
        play.disabled = clear.disabled = !commander;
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
            if (anchor) setDOMText(remove, coordinate(anchor) + (unit === commander ? '' : ' ×'));
        }
        for (const [cell, tile] of tiles) {
            const role = draft.roles[cell] || 'gueux', unit = occupants.get(cell);
            const anchor = unit && draft.positions[unit.id] === cell;
            if (tile.dataset.role !== role) {
                tile.dataset.role = role;
                tile.firstElementChild.src = icons[role];
            }
            tile.classList.toggle('occupied', !!unit);
            tile.title = coordinate(cell) + ' · ' + labels[role] + (unit ? ' · ' + name(unit) : '')
                + (unit && unit === commander ? ' · Commandant' : '');
            tile.setAttribute('aria-label', tile.title);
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
        choices.style.left = tile.style.left;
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
                    status(coordinate(cell) + ' · ' + labels[role]);
                    tile.focus({ preventScroll: true });
                }
            });
            choices.append(button);
        }
        status('Choisissez le rôle de la case ' + coordinate(cell) + '.');
    }

    function place(unit, cell) {
        dismissPicker();
        selected = null;
        if (unit.id === draft.lordId && cell == null
            || !draft.positions[unit.id] && tiles.get(cell)?.dataset.unit === String(draft.lordId)) {
            remindCommander();
            status('Glissez la couronne sur une autre unité pour changer de commandant.');
        } else if (!moveUnit(draft, army, unit, cell)) status('Espace insuffisant pour cette entité.');
        else status(name(unit) + (cell ? ' · ' + coordinate(cell) : ' a quitté le terrain.'));
        refresh();
    }
    function promote(unit) {
        dismissPicker();
        selected = null;
        if (appointLord(draft, army, unit)) status(name(unit) + ' commande cette formation.');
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
        const entry = event.target.closest('.codex-entity-list');
        if (event.target.closest('.composition-crown')) {
            dismissPicker();
            selected = selected === crown ? null : crown;
            status(selected ? 'Choisissez le nouveau commandant sur le terrain ou dans la liste.' : hint);
            refresh();
        } else if (selected === crown && (entry || tile)) {
            const unit = byId.get((entry || tile).dataset.unit);
            if (unit) promote(unit);
            else status('Sélectionnez une entité pour lui donner la couronne.');
        } else if (tile) {
            if (selected) place(selected, tile.dataset.cell);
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
        if (event.key === 'Escape') {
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
    }
    root.addEventListener('dragstart', event => {
        event.stopPropagation();
        closeList();
        dragging = event.target.closest('.composition-crown') ? crown : byId.get(event.target.closest('[data-unit]')?.dataset.unit);
        if (!dragging) return event.preventDefault();
        event.dataTransfer.setData('text/plain', dragging === crown ? 'commandant' : String(dragging.id));
        event.dataTransfer.effectAllowed = 'move';
    });
    root.addEventListener('dragover', event => {
        if (!dragging) return;
        event.stopPropagation();
        const tile = event.target.closest('[data-cell]');
        const target = dragging === crown ? event.target.closest('[data-unit]') : tile;
        highlight(target);
        if (target || dragging !== crown && list.contains(event.target)) {
            event.preventDefault();
            event.dataTransfer.dropEffect = 'move';
        }
    });
    root.addEventListener('drop', event => {
        if (!dragging) return;
        event.preventDefault();
        event.stopPropagation();
        const tile = event.target.closest('[data-cell]');
        if (dragging === crown) {
            const unit = byId.get(event.target.closest('[data-unit]')?.dataset.unit);
            if (unit) promote(unit);
        } else if (tile || list.contains(event.target)) place(dragging, tile?.dataset.cell ?? null);
        highlight(null);
        dragging = null;
    });
    root.addEventListener('dragend', () => { highlight(null); dragging = null; });
    get('.composition-close').onclick = closeComposition;
    clear.onclick = () => {
        draft.roles = {};
        draft.positions = { [draft.lordId]: draft.positions[draft.lordId] };
        selected = null;
        refresh();
        status('Les autres unités sont en réserve. Les cases ont retrouvé le rôle Gueux.');
        remindCommander();
    };
    function finishTrial(message) {
        stopPractice(root);
        root.classList.remove('testing');
        command.inert = picker.inert = list.inert = grid.inert = clear.disabled = false;
        setDOMText(play, 'Lancer le combat');
        status(message);
    }
    play.onclick = () => {
        if (root.querySelector('iframe')) return finishTrial('Essai terminé. Placement rétabli.');
        dismissPicker();
        selected = null;
        refresh();
        const squad = formationArmy(army, { ...draft, automatic: false });
        if (!squad.length) return;
        command.inert = picker.inert = list.inert = grid.inert = clear.disabled = true;
        root.classList.add('testing');
        status('Préparation du combat…');
        setDOMText(play, 'Arrêter le combat');
        const frame = practiceFrame(squad, draft,
            () => status('Entraînement · Mannequin invincible'),
            () => finishTrial('Impossible de lancer l’entraînement.'));
        frame.addEventListener('practiceDamage', event => status('Dégâts infligés · ' + event.detail));
        get('main').append(frame);
    };
    ensureGameShell().append(root);
    refresh();
    status(hint);
    root.focus({ preventScroll: true });
}
