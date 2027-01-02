import { createFormation } from '../board/composition.js';
import { loadArmyFormations, saveArmyComposition, selectArmyFormation } from '../storage/gameSession.js';
import { isAdminSessionActive } from '../storage/sessionStorage.js';

function sameEntries(a, b) {
    return Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(key => a[key] === b[key]);
}

export function mountFormationPicker(host, army, save, status, onLoad) {
    const field = host.querySelector('input'), toggle = host.querySelector('button');
    const list = host.querySelector('[role=listbox]');
    let book = loadArmyFormations(army);
    let initial = createFormation(book.formations[book.active], army);
    const draft = structuredClone(initial);
    field.value = draft.name;
    let cursor = 0;

    function sync() {
        const name = field.value.trim();
        const modified = name !== initial.name || draft.lordId !== initial.lordId
            || !sameEntries(draft.reinforcements, initial.reinforcements)
            || !sameEntries(draft.roles, initial.roles) || !sameEntries(draft.positions, initial.positions);
        save.disabled = !name || !modified || draft.lordId == null || !draft.positions[draft.lordId];
        toggle.disabled = !book.formations.length;
    }

    function close() {
        list.hidden = true;
        field.setAttribute('aria-expanded', 'false');
        field.removeAttribute('aria-activedescendant');
        toggle.setAttribute('aria-expanded', 'false');
    }

    function focusOption(index) {
        cursor = Math.max(0, Math.min(index, book.formations.length - 1));
        const option = list.children[cursor];
        list.querySelector('.highlight')?.classList.remove('highlight');
        option.classList.add('highlight');
        field.setAttribute('aria-activedescendant', option.id);
        option.scrollIntoView({ block: 'nearest' });
    }

    function open() {
        if (!book.formations.length) return;
        list.replaceChildren(...book.formations.map((item, index) => {
            const option = document.createElement('div');
            option.id = 'formation-option-' + index;
            option.setAttribute('role', 'option');
            option.setAttribute('aria-selected', String(index === book.active));
            const label = document.createElement('span');
            label.textContent = item.name;
            option.title = item.name;
            const size = document.createElement('small');
            const formation = index === book.active ? initial : createFormation(item, army);
            const count = Object.keys(formation.positions).length;
            size.textContent = count + (count === 1 ? ' unité' : ' unités');
            option.append(label, size);
            option.addEventListener('click', () => select(index));
            return option;
        }));
        list.hidden = false;
        field.setAttribute('aria-expanded', 'true');
        toggle.setAttribute('aria-expanded', 'true');
        focusOption(book.active);
    }

    function select(index) {
        try {
            book = selectArmyFormation(index);
        } catch {
            status('Impossible de charger cette formation.');
            return;
        }
        initial = createFormation(book.formations[index], army);
        Object.assign(draft, structuredClone(initial));
        field.value = draft.name;
        close();
        onLoad();
        status('« ' + draft.name + ' » est active.');
    }

    toggle.onclick = () => list.hidden ? open() : close();
    host.addEventListener('keydown', event => {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            if (list.hidden) open();
            else focusOption(cursor + (event.key === 'ArrowDown' ? 1 : -1));
        } else if (event.key === 'Escape' && !list.hidden) {
            event.stopPropagation();
            close();
        } else if (event.key === 'Enter' && !event.isComposing) {
            event.preventDefault();
            if (!list.hidden) select(cursor);
            else if (event.target === field) save.click();
            else open();
        }
    });
    field.addEventListener('input', () => {
        close();
        sync();
        const found = book.formations.some(item => item.name.toLocaleLowerCase('fr') === field.value.trim().toLocaleLowerCase('fr'));
        status(!field.value.trim() ? 'Donnez un nom à la formation.' : found
            ? 'Enregistrer met à jour cette formation.' : 'Enregistrer ajoutera cette formation à la liste.');
    });
    save.onclick = () => {
        if (save.disabled) return;
        try {
            book = saveArmyComposition({ ...draft, name: field.value });
        } catch {
            status('Sauvegarde impossible. Vérifiez le stockage du navigateur.');
            return;
        }
        draft.name = field.value = book.formations[book.active].name;
        draft.automatic = false;
        initial = structuredClone(draft);
        sync();
        status(isAdminSessionActive() ? 'Formation enregistrée pour la session admin.' : '« ' + draft.name + ' » enregistrée et active.');
    };
    return { draft, sync, close };
}
