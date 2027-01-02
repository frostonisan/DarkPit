import { createReinforcementSlot, displayReinforcementSlot } from './reinforcementSlots.js';
import { bindTouchDrag, cancelTouchDrag } from './touchDrag.js';
import { cachedResourceUrl } from '../data/loaderList.js';
import { clockNow, requestAnimationFrame, cancelAnimationFrame } from '../combat/clock.js';
import { setDisplayStyle, toggleDisplayClass } from '../rendering/displayBatch.js';

export function mountReinforcements(capacity, preview, request) {
    const host = document.querySelector('.Game-UI');
    const control = document.createElement('div');
    control.className = 'battle-reinforcements';
    control.innerHTML = '<button type="button" class="war-horn" title="Renforts" aria-label="Renforts" aria-expanded="false"></button>'
        + '<div class="reinforcement-slots" hidden></div>';
    const [toggle, panel] = control.children;
    const slots = Array.from({ length: capacity }, (_, i) => createReinforcementSlot(i));
    panel.append(...slots);
    toggle.onclick = () => {
        panel.hidden = !panel.hidden;
        toggle.setAttribute('aria-expanded', String(!panel.hidden));
    };
    const gauges = document.createElement('div');
    gauges.className = 'reinforcement-gauges';
    host.append(control, gauges);
    bindTouchDrag();
    const events = new AbortController();
    const options = { capture: true, signal: events.signal };
    let dragged = null, target = null, placements = new Map();
    function showTarget(hex, next = placements) {
        const before = placements.get(target) || [];
        const after = next.get(hex) || [];
        for (const cell of before) if (!after.includes(cell)) toggleDisplayClass(cell, 'reinforcement-target', false);
        for (const cell of after) if (!before.includes(cell)) toggleDisplayClass(cell, 'reinforcement-target', true);
        target = hex;
    }
    function showPlacements(next) {
        for (const [hex, cells] of placements) {
            if (cells && !next.get(hex)) toggleDisplayClass(hex, 'reinforcement-available', false);
        }
        for (const [hex, cells] of next) {
            if (cells && !placements.get(hex)) toggleDisplayClass(hex, 'reinforcement-available', true);
        }
        showTarget(target, next);
        placements = next;
    }
    // Observe only the camp's cells during a drag, without watching HUD or sprite updates.
    const occupancy = new MutationObserver(changes => {
        if (dragged && changes.some(change => change.type === 'attributes'
            || [...change.addedNodes, ...change.removedNodes].some(node =>
                node.matches?.('.entite-box, .battle-element, [data-occupies-hex]')))) {
            showPlacements(preview(dragged));
        }
    });
    function finish() {
        occupancy.disconnect();
        showPlacements(new Map());
        target = null;
        dragged = null;
    }
    panel.addEventListener('dragstart', event => {
        const source = event.target.closest('[data-unit]');
        if (!source?.draggable) return event.preventDefault();
        event.stopPropagation();
        dragged = source.dataset.unit;
        event.dataTransfer.setData('text/plain', dragged);
        event.dataTransfer.effectAllowed = 'move';
        showPlacements(preview(dragged));
        for (const hex of placements.keys()) {
            occupancy.observe(hex, { childList: true, attributeFilter: ['data-footprint-owner'] });
        }
    });
    panel.addEventListener('dragend', finish);
    document.addEventListener('dragover', event => {
        if (!dragged) return;
        event.stopImmediatePropagation();
        const hex = event.target.closest('#hexGrid .hex');
        if (hex !== target) showTarget(hex);
        if (hex) event.preventDefault();
    }, options);
    document.addEventListener('drop', event => {
        if (!dragged) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        const id = dragged;
        finish();
        const hex = event.target.closest('#hexGrid .hex');
        if (hex) request(id, hex);
    }, options);

    const tracks = new Map();
    let frame = null;
    function paint() {
        const now = clockNow();
        for (const [order, bar] of tracks) {
            const fraction = Math.max(0, Math.min(1, 1 - (order.deadline - now) / order.duration));
            setDisplayStyle(bar, 'transform', 'scaleX(' + fraction.toFixed(4) + ')');
        }
        frame = tracks.size ? requestAnimationFrame(paint) : null;
    }
    return {
        update(index, unit, state) { displayReinforcementSlot(slots[index], unit, state); },
        add(order, unit) {
            const row = document.createElement('div');
            row.className = 'reinforcement-progress';
            row.innerHTML = '<img alt=""><span><i></i></span>';
            row.firstElementChild.src = cachedResourceUrl(unit.portrait || unit.sprite);
            row.firstElementChild.alt = unit.nickname || unit.name;
            gauges.append(row);
            tracks.set(order, row.lastElementChild.firstElementChild);
            if (frame == null) paint();
        },
        remove(order) {
            tracks.get(order)?.closest('.reinforcement-progress').remove();
            tracks.delete(order);
            if (!tracks.size && frame != null) {
                cancelAnimationFrame(frame);
                frame = null;
            }
        },
        destroy() {
            events.abort();
            if (dragged) cancelTouchDrag();
            finish();
            if (frame != null) cancelAnimationFrame(frame);
            tracks.clear();
            control.remove();
            gauges.remove();
        }
    };
}
