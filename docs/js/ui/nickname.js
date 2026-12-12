import { loadFromLocalStorage, saveUpgradedEntity } from '../storage/valueStorage.js';
import { validateAndSetNickname } from '../entities/names.js';

export function createNicknameForm(entite, codexColumn) {
    const name = codexColumn.querySelector('.codex-scan-name');
    const nameText = name?.firstChild;
    if (!nameText) return;
    // Keep the power indicator mounted while the name changes.
    nameText.textContent = entite.nickname || entite.name;
    name.setAttribute('role', 'button');
    name.setAttribute('aria-label', 'Modifier le surnom');
    name.setAttribute('aria-expanded', 'false');
    name.tabIndex = 0;

    const form = document.createElement('div');
    form.className = 'nickname-form-container';
    const prompt = document.createElement('button');
    prompt.type = 'button';
    prompt.className = 'new-nickname';
    prompt.textContent = 'Donner un surnom';
    const editor = document.createElement('div');
    editor.className = 'nickname-editor';
    editor.hidden = true;
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'nickname-input';
    input.maxLength = 55;
    input.setAttribute('aria-label', 'Surnom de l’entité');
    input.placeholder = 'Donner un surnom';
    const validate = document.createElement('button');
    validate.type = 'button';
    validate.className = 'icon validate-icon';
    validate.textContent = '✓';
    validate.setAttribute('aria-label', 'Valider le surnom');
    const clear = document.createElement('button');
    clear.type = 'button';
    clear.className = 'icon clear-icon';
    clear.textContent = '×';
    clear.setAttribute('aria-label', 'Effacer le surnom');
    editor.append(input, validate, clear);
    form.append(prompt, editor);
    codexColumn.appendChild(form);

    let editing = false;
    const currentEntity = () => loadFromLocalStorage('selectedArmyA', [])
        .find(entity => String(entity.id) === String(entite.id)) || entite;
    const close = () => {
        editing = false;
        form.classList.remove('is-editing');
        editor.hidden = true;
        prompt.hidden = false;
        name.setAttribute('aria-expanded', 'false');
        nameText.textContent = entite.nickname || entite.name;
        const label = document.getElementById('CodexEntityList_' + entite.id)?.querySelector('.codex-entity-name');
        if (label) label.textContent = entite.nickname || entite.name;
    };
    const open = () => {
        if (editing) { input.focus(); return; }
        editing = true;
        form.classList.add('is-editing');
        prompt.hidden = true;
        editor.hidden = false;
        name.setAttribute('aria-expanded', 'true');
        input.value = currentEntity().nickname || '';
        input.focus();
    };
    const save = () => {
        if (!editing) return;
        const current = currentEntity();
        if (validateAndSetNickname(current, input, nameText)) {
            entite.nickname = current.nickname;
            close();
        }
    };
    name.addEventListener('click', open);
    name.addEventListener('keydown', event => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        open();
    });
    prompt.addEventListener('click', open);
    validate.addEventListener('click', save);
    clear.addEventListener('click', () => {
        const current = currentEntity();
        current.nickname = entite.nickname = null;
        saveUpgradedEntity(current);
        close();
        name.focus();
    });
    input.addEventListener('keydown', event => {
        if (event.key === 'Enter') { event.preventDefault(); save(); }
        else if (event.key === 'Escape') {
            event.preventDefault();
            close();
            name.focus();
        }
    });
    form.addEventListener('focusout', event => {
        if (form.contains(event.relatedTarget)) return;
        queueMicrotask(() => {
            if (!editing || !form.isConnected || form.contains(document.activeElement)) return;
            if (input.value.trim()) save();
            else close();
        });
    });
}
