import { cachedResourceUrl } from '../data/loaderList.js';

// Each shortcut keeps a full button target, independent of the artwork's aspect ratio.
export function createPlayerMenuButton(className, label, source, accessibleName = label) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.dataset.label = label;
    button.setAttribute('aria-label', accessibleName);
    if (source) {
        const icon = document.createElement('img');
        icon.alt = '';
        icon.draggable = false;
        icon.src = cachedResourceUrl(source);
        button.append(icon);
    }
    return button;
}
