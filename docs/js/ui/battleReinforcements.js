import { createReinforcementSlot, displayReinforcementSlot } from './reinforcementSlots.js';
import { bindTouchDrag, cancelTouchDrag } from './touchDrag.js';
import { cachedResourceUrl } from '../data/loaderList.js';
import { clockNow, requestAnimationFrame, cancelAnimationFrame } from '../combat/clock.js';
import { setDisplayStyle } from '../rendering/displayBatch.js';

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
    let dragged = null, target = null, highlighted = [];
    function clearTarget() {
        for (const cell of highlighted) cell.classList.remove('reinforcement-target');
        highlighted = [];
        target = null;
    }
    function finish() {
        clearTarget();
        dragged = null;
    }
    panel.addEventListener('dragstart', event => {
        const source = event.target.closest('[data-unit]');
        if (!source?.draggable) return event.preventDefault();
        event.stopPropagation();
        dragged = source.dataset.unit;
        event.dataTransfer.setData('text/plain', dragged);
        event.dataTransfer.effectAllowed = 'move';
    });
    panel.addEventListener('dragend', finish);
    document.addEventListener('dragover', event => {
        if (!dragged) return;
        event.stopImmediatePropagation();
        const hex = event.target.closest('#hexGrid .hex');
        if (hex !== target) {
            clearTarget();
            target = hex;
            highlighted = hex && preview(dragged, hex) || [];
            for (const cell of highlighted) cell.classList.add('reinforcement-target');
        }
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
