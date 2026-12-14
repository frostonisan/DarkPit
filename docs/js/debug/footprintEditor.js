import { entityOffsets, entitySizeInCells, footprintError, mirrorAxialQ } from '../board/model.js';
import { getOriginalCombatSide } from '../combat/control.js';
import { boxFor } from '../board/occupancy.js';
import { setEntitySizeInCells } from '../board/placement.js';
import { getBoardGeometry } from '../rendering/boardAdapter.js';

function footprintLine(points) {
  return 'footprint:[' + points.map(pair => JSON.stringify(pair)).join(', ') + '],';
}

// Each button lives in its hex, so perspective, camera and mobile rotation follow the board.
// Only the active editor owns buttons and listeners. The regular planner validates every edit.
export function openFootprintEditor(form, target, draft, onClose) {
  const box = boxFor(target);
  const anchor = box?.closest('.hex');
  const grid = anchor?.closest('#hexGrid');
  if (!grid || box.dataset.footprintReleased === 'true') return 'Placez une entité vivante sur le plateau.';
  if (target._gigantismBaseSize != null) return 'Attendez la fin du Gigantisme pour modifier la forme.';
  const geometry = getBoardGeometry(grid);
  const origin = geometry.points.get(anchor);
  const initial = { size: entitySizeInCells(target), footprint: target.footprint ?? null };
  const panel = document.createElement('section');
  panel.className = 'admin-footprint-panel';
  panel.setAttribute('aria-label', 'Forme sur le plateau');
  // Keep the broad hit-testing rules out of combat style matching. Removing the
  // panel also removes its stylesheet, including on an external admin teardown.
  panel.innerHTML = `
    <style>
      #admin-combat-simulation { visibility: hidden; }
      #admin-entity-form.admin-editing-footprint > :not(.admin-footprint-panel) { display: none !important; }
      #hexGrid .hex > :not(.admin-footprint-cell), #hexGrid .hex > .entite-box * { pointer-events: none !important; }
      #hexGrid .hex > .entite-box { opacity: .46; }
    </style>
    <header><strong>Forme sur le plateau</strong><button type="button" data-action="side" title="Changer de côté" aria-label="Changer le menu de côté">⇄</button></header>
    <div class="footprint-summary"><span></span><output aria-live="polite"></output></div>
    <p>Clique sur les cases pour les ajouter ou les retirer. L’ancrage doré reste fixe.</p>
    <div class="footprint-actions">
      <button type="button" data-action="one">Une case</button>
      <button type="button" data-action="rotate">Tourner 60°</button>
      <button type="button" data-action="mirror">Miroir</button>
    </div>
    <label for="admin-footprint-offsets">Ligne pour <code>entityNest.js</code></label>
    <textarea id="admin-footprint-offsets" rows="3" spellcheck="false" autocomplete="off"></textarea>
    <div class="footprint-actions">
      <button type="button" data-action="decode">Décoder</button>
      <button type="button" data-action="copy">Copier</button>
    </div>
    <small role="status"></small>
    <footer><button type="button" data-action="undo">Annuler</button>
      <button type="button" data-action="done">Terminer</button></footer>`;
  panel.querySelector('.footprint-summary span').textContent = target.name;
  const count = panel.querySelector('output');
  const field = panel.querySelector('textarea');
  const status = panel.querySelector('small');
  const buttons = new Map();
  const controller = new AbortController();
  const { signal } = controller;
  const listener = (node, type, fn, capture = false) => node.addEventListener(type, fn, { signal, capture });
  const id = pair => pair.join(',');
  let points = entityOffsets(target);
  function display() {
    const active = new Set(points.map(id));
    for (const [button, pair] of buttons) {
      const selected = active.has(id(pair));
      if (button.getAttribute('aria-pressed') !== String(selected)) {
        button.setAttribute('aria-pressed', String(selected));
        if (selected || button.textContent) button.textContent = selected ? id(pair) : '';
      }
    }
    count.textContent = points.length + (points.length === 1 ? ' case' : ' cases');
    field.defaultValue = footprintLine(points);
    field.value = field.defaultValue;
    status.textContent = '';
  }
  function apply(footprint, size = footprint.length) {
    const result = setEntitySizeInCells(target, size, { footprint, push: false, animate: false });
    if (!result.valid) { status.textContent = result.reason; return false; }
    points = entityOffsets(target);
    if (target.footprint) draft.footprint = points.map(pair => [...pair]);
    else delete draft.footprint;
    draft.sizeInCells = points.length;
    draft.position = target.position;
    draft.battlePosition = target.battlePosition;
    draft.role = target.role;
    display();
    return true;
  }
  function readField() {
    let value;
    const raw = field.value.trim().replace(/^footprint\s*:\s*/, '').replace(/,$/, '');
    try { value = JSON.parse(raw); }
    catch { status.textContent = 'Exemple pour deux cases ' + footprintLine([[0,0],[1,0]]); return null; }
    const error = footprintError(value, buttons.size);
    if (error) { status.textContent = error; return null; }
    return value;
  }
  function decode() {
    const value = readField();
    return value && apply(value);
  }
  function close() {
    if (signal.aborted) return;
    controller.abort();
    observer.disconnect();
    for (const button of buttons.keys()) button.remove();
    buttons.clear();
    panel.remove();
    form.classList.remove('admin-editing-footprint', 'admin-footprint-left');
    delete form.closeFootprintEditor;
    onClose();
  }
  const observer = new MutationObserver(() => {
    if (!form.isConnected || !grid.isConnected || !anchor.isConnected || box.parentElement !== anchor
        || box.dataset.footprintReleased === 'true') close();
  });
  for (const parent of [form.parentElement, grid.parentElement, grid, anchor]) observer.observe(parent, { childList: true });
  observer.observe(box, { attributes: true, attributeFilter: ['data-footprint-released'] });
  form.closeFootprintEditor = close;
  for (const hex of geometry.cells) {
    const cell = geometry.points.get(hex);
    const q = cell.q - origin.q, r = cell.r - origin.r;
    const pair = [getOriginalCombatSide(target) === 'B' ? mirrorAxialQ(q, r) : q, r];
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'admin-footprint-cell';
    button.dataset.offset = id(pair);
    button.setAttribute('aria-label', (hex === anchor ? 'Ancrage ' : 'Case ') + id(pair));
    if (hex === anchor) button.setAttribute('aria-disabled','true');
    buttons.set(button, pair);
    hex.append(button);
  }
  for (const type of ['pointerdown','mousedown','touchstart','click','dblclick','contextmenu']) {
    listener(grid, type, event => {
      const pair = buttons.get(event.target);
      if (!pair) return;
      event.stopImmediatePropagation();
      if (type !== 'click' || event.target.getAttribute('aria-disabled') === 'true') return;
      const rest = points.filter(p => id(p) !== id(pair));
      apply(rest.length === points.length ? [...points, pair] : rest);
    }, true);
  }
  listener(panel, 'click', async event => {
    switch (event.target.dataset.action) {
      case 'one': apply([[0,0]]); break;
      case 'rotate': apply(points.map(([q,r]) => [-r, q+r])); break;
      case 'mirror': apply(points.map(([q,r]) => [mirrorAxialQ(q,r), r])); break;
      case 'side': form.classList.toggle('admin-footprint-left'); break;
      case 'decode': decode(); break;
      case 'copy': {
        const value = readField();
        if (!value) break;
        field.value = footprintLine(value);
        try {
          await navigator.clipboard.writeText(field.value);
          status.textContent = 'Ligne copiée pour entityNest.js.';
        } catch {
          field.select();
          status.textContent = 'Ligne sélectionnée. Utilise la commande Copier.';
        }
        break;
      }
      case 'undo': if (apply(initial.footprint, initial.size)) close(); break;
      case 'done': if (field.value === field.defaultValue || decode()) close(); break;
    }
  });
  listener(document, 'keydown', event => {
    if (event.key === 'Escape') {
      event.stopImmediatePropagation();
      event.preventDefault();
      if (apply(initial.footprint, initial.size)) close();
    }
  }, true);
  listener(window, 'battleStarted', close);
  listener(window, 'battleEnding', close);
  form.append(panel);
  form.classList.add('admin-editing-footprint');
  const maxColumn = geometry.model.cells.reduce((max, cell) => Math.max(max, cell.col), 0);
  form.classList.toggle('admin-footprint-left', origin.col > maxColumn / 2);
  display();
  return '';
}
