import { gameStarted, isBattleFinished } from '../combat/battleState.js';
import { clockNow, setTimeout, clearTimeout, registerCombatState, notifyCombatAction,
    isCombatInteractionBlocked, trackCombatOperation } from '../combat/clock.js';
import { ensureMovementState } from '../combat/movementCharges.js';
import { notifyCombatantMoved } from '../combat/movement.js';
import { entiteTurn } from '../combat/turnRequests.js';
import { reinforcementCellRule, reinforcementCells, reinforcementPlacements, reserveCells, restoreReservation } from '../board/reinforcementReservation.js';
import { refreshHexOccupancy } from '../board/occupancy.js';
import { entites, removedEntities } from '../entities/battleRoster.js';
import { isEntiteAlive } from '../entities/identity.js';
import { turnDuration } from '../entities/statAccess.js';
import { prepareSpawnResources, spawnEntiteIngame } from '../entities/spawn.js';
import { spawnCharge } from '../events/runtime.js';
import { isEntityAvailableInMode } from '../data/entityNest.js';
import { spendMovementCharges } from '../items/resourceStocks.js';
import { isAdminMode } from '../storage/playerState.js';
import { loadFromLocalStorage } from '../storage/valueStorage.js';
import { loadArmyComposition, reinforcementCapacity } from '../storage/gameSession.js';
import { saveEntityMovementState } from '../storage/entityStorage.js';
import { recordEntityCombatMovement } from '../storage/combatLedger.js';
import { updateMovementDisplay } from '../rendering/movementCounter.js';
import { mountReinforcements } from '../ui/battleReinforcements.js';
import { showGamePopupMessage } from '../ui/popups.js';

// A formation remains unchanged by the fight. Only the current battle owns
// the deadlines, reservations and the set of already committed units.
const roster = new Map(), pending = new Map(), deployed = new Set();
let view;
const active = () => gameStarted && !isBattleFinished();
const present = id => entites.some(unit => String(unit.id) === id)
    || removedEntities.some(unit => String(unit.id) === id);

function status(id) {
    const unit = roster.get(id)?.unit;
    if (!unit) return 'Libre';
    if (pending.has(id)) return 'En route';
    if (deployed.has(id) || present(id)) return 'Déjà appelé';
    if (unit.isDEAD || unit.hasFled || !isEntiteAlive(unit) || !isEntityAvailableInMode(unit, isAdminMode())) return 'Indisponible';
    if (ensureMovementState(unit).current < 1) return 'Aucun mouvement';
    return '';
}

function update(id) {
    const { slot, unit } = roster.get(id);
    view.update(slot, unit, status(id));
}

function availableUnit(id) {
    if (!active() || isCombatInteractionBlocked() || status(id)) return null;
    return roster.get(id).unit;
}

function preview(id) {
    const unit = availableUnit(id);
    return unit ? reinforcementPlacements(unit) : new Map();
}

function request(id, hex) {
    const unit = availableUnit(id);
    const cells = unit && reinforcementCells(unit, hex);
    if (!cells) {
        showGamePopupMessage({ mode: 'auto', tone: 'warning', key: 'reinforcement-call', duration: 1100, fadeMs: 300,
            message: status(id) || 'Choisissez un emplacement libre dans le camp du renfort.' });
        return;
    }
    const duration = 2 * turnDuration(unit);
    const position = hex.dataset.position;
    schedule({ id, duration, deadline: clockNow() + duration, position }, reserveCells(cells, position));
    showGamePopupMessage({ mode: 'auto', tone: 'passive', key: 'reinforcement-call', duration: 1500, fadeMs: 350,
        message: 'Vous avez demandé ' + (unit.nickname || unit.name) + ' en renfort.' });
    notifyCombatAction();
}

function schedule(order, release) {
    const { id } = order;
    // Load only called units and overlap the existing sprite preparation with
    // the march. On a failed preload, the normal spawn path gets another try.
    const resourcesReady = prepareSpawnResources(roster.get(id).unit).catch(error => {
        console.warn('[Renfort] Préchargement interrompu', error);
        return false;
    });
    const timer = setTimeout(() => trackCombatOperation(arrive(order, resourcesReady)), Math.max(0, order.deadline - clockNow()));
    pending.set(id, { order, timer, release });
    view.add(order, roster.get(id).unit);
    update(id);
}

async function arrive(order, resourcesReady) {
    const { id, position } = order;
    const current = () => pending.get(id)?.order === order && active();
    if (!current()) return;
    const { unit } = roster.get(id);
    const entity = { ...structuredClone(unit), position, status: 'active', battleStopped: false };
    try {
        const spawned = await spawnEntiteIngame(entity, {
            resourcesReady, restoreHP: false, displaceOccupant: true, allowGroundConsumables: true,
            allowedCell: reinforcementCellRule(entity),
            claimReservation(hex) {
                if (!current() || !hex || present(id)) return false;
                pending.get(id).release();
                return true;
            }
        });
        if (!spawned) return;
        const element = document.getElementById('Box_Entite_' + id);
        element?.style.removeProperty('visibility');
        if (!current()) return;
        deployed.add(id);
        spendMovementCharges(entity, 1);
        saveEntityMovementState(entity);
        updateMovementDisplay(entity);
        recordEntityCombatMovement(entity);
        notifyCombatantMoved(entity, null, 'player');
        void spawnCharge({ entity, element, side: entity.side }).catch(error => console.warn('[Renfort] Animation', error));
        // The march already started the first turn. Its initial refill would
        // otherwise immediately refund the movement just spent on arrival.
        entity.turnCount = 1;
        void entiteTurn(entity, null, { resume: true });
    } catch (error) {
        if (current()) {
            console.warn('[Renfort] Arrivée interrompue', error);
            showGamePopupMessage({ mode: 'auto', tone: 'warning', key: 'reinforcement-failed-' + id,
                message: 'Impossible de faire arriver ' + (unit.nickname || unit.name) + ' sur cette case.' });
        }
    } finally {
        if (pending.get(id)?.order === order) {
            pending.get(id).release();
            pending.delete(id);
            view.remove(order);
            update(id);
        }
    }
}

function clear() {
    for (const { timer, release } of pending.values()) {
        clearTimeout(timer);
        release();
    }
    pending.clear();
    deployed.clear();
    roster.clear();
    view?.destroy();
    view = null;
}

function start(snapshot) {
    clear();
    if (!active() || ['admin', 'composition'].includes(window.levelRunning)) return;
    if (snapshot) {
        // The pause snapshot also contains a copy of the board's visual nodes.
        for (const cell of document.querySelectorAll('#hexGrid :is(.reinforcement-available, .reinforcement-target)')) {
            cell.classList.remove('reinforcement-available', 'reinforcement-target');
        }
        for (const marker of document.querySelectorAll('#hexGrid .reinforcement-marker')) {
            const cell = marker.parentElement;
            marker.remove();
            refreshHexOccupancy(cell);
        }
    }
    const capacity = reinforcementCapacity();
    if (!capacity) return;
    const slots = loadArmyComposition()?.reinforcements || {};
    const army = loadFromLocalStorage('selectedArmyA', []);
    const admin = isAdminMode();
    for (const unit of army) {
        const id = String(unit.id), slot = slots[id];
        if (slot != null && isEntityAvailableInMode(unit, admin)) roster.set(id, { unit, slot });
    }
    view = mountReinforcements(capacity, preview, request);
    for (let i = 0; i < capacity; i++) view.update(i, null, 'Libre');
    for (const id of snapshot?.deployed || []) deployed.add(id);
    for (const id of roster.keys()) update(id);
    for (const order of snapshot?.orders || []) {
        if (status(order.id)) continue;
        const release = restoreReservation(roster.get(order.id).unit, order.position);
        if (release) schedule(order, release);
    }
}

export function configureReinforcements() {
    window.addEventListener('battleStarted', () => start());
    for (const event of ['battleEnding', 'battleStopped', 'battleResolved', 'stageInterfaceClosing']) {
        window.addEventListener(event, clear);
    }
    registerCombatState('reinforcements', () => view
        ? { deployed: [...deployed], orders: [...pending.values()].map(({ order }) => order) } : null,
    snapshot => { if (snapshot) start(snapshot); });
}
