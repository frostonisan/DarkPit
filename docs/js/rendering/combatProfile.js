import { cachedResourceUrl } from '../data/loaderList.js';
import { getBattleEntityElement } from '../entities/identity.js';
import { resolveAttackDefinitionForEntity } from '../combat/attackResolution.js';
// Combat role and target preference labels, independent of HUD timers and counters.
import { setDOMAttribute, setDOMText, replaceDOMClassGroup } from './displayBatch.js';
import { attackDetails } from '../data/attackList.js';
import { isNonLordCombatant } from '../entities/identity.js';
import { readEntityCombatProfile } from '../combat/attackResolution.js';
import { loadArmyComposition } from '../storage/gameSession.js';

// Les créations groupées partagent l'identifiant de la formation. Une vue
// isolée (portrait ou résurrection) le relit uniquement à sa création.
export function applyCommanderBadge(element, entity, commanderId = loadArmyComposition()?.lordId) {
    if (commanderId == null || String(commanderId) !== String(entity.id)) return;
    element.dataset.deployment = 'commander';
    element.title = 'Commandant';
}

export function updateRoleInDOM(entite) {
    if (!isNonLordCombatant(entite)) {
        return;
    }

    const roleImg = document.getElementById(`role-img_${entite.id}`);
    const roleTitle = document.querySelector(`#entiteDetailsContainer_${entite.id} .entity-role-title`);
    const roleName = document.querySelector(`#entiteDetailsContainer_${entite.id} .entite-role-name`);
    const rolePicto = document.querySelector(`#entiteDetailsContainer_${entite.id} .entity-role-picto`);
    const entiteBox = document.getElementById(`Box_Entite_${entite.id}`);
    const rolePortrait = document.querySelector(`#rolePortrait_${entite.id}.hud-portrait-role`);

    if (roleImg) {
        roleImg.alt = `${entite.name} est un ${entite.role}`;
        roleImg.className = `role-img role-${entite.role}`;
    }

    if (roleTitle) {
        roleTitle.textContent = entite.role;
    }

    if (roleName) {
        roleName.textContent = entite.role;
    }

    if (rolePicto) {
        rolePicto.className = `entity-role-picto role-${entite.role}`;
    }

    if (rolePortrait) {
        rolePortrait.className = `hud-portrait-role role-${entite.role}`;
    }

    if (entiteBox) {
        for (const name of [...entiteBox.classList]) {
            if (name.startsWith('side-') || name.startsWith('role-')) entiteBox.classList.remove(name);
        }
        entiteBox.classList.add('entite-box', `side-${entite.side}`, `role-${entite.role}`);
    }
}

export function applyCombatProfileView(element, entity, { text = false, helper = false } = {}) {
    const profile = readEntityCombatProfile(entity, attackDetails);
    const previous = (element.dataset.combatProfileClasses || '').split(' ').filter(Boolean);
    replaceDOMClassGroup(element, previous, profile.classes);
    setDOMAttribute(element, 'data-combat-profile-classes', profile.classes.join(' '));
    setDOMAttribute(element, 'data-combat-profile-entity', entity.id);
    setDOMAttribute(element, 'data-combat-profile-text', text);
    setDOMAttribute(element, 'data-combat-profile-helper', helper);
    if (text) setDOMText(element, profile.label);
    if (element.classList.contains('entity-role-BadgeContainer')) {
        let icons = element.querySelector('.entity-domain-icons');
        if (!icons) {
            icons = document.createElement('div');
            icons.className = 'entity-domain-icons';
            element.appendChild(icons);
        }
        const labels = { necro: 'Nécro', invocateur: 'Invocateur', combattant: 'Combattant' };
        const unchanged = icons.childNodes.length === profile.domains.length && profile.domains.every((domain, index) => {
            const icon = icons.childNodes[index];
            return icon.nodeName === 'SPAN' && icon.attributes.length === 3 && icon.className === `entity-domain-picto domain-${domain}`
                && icon.title === labels[domain] && icon.getAttribute('aria-label') === labels[domain] && !icon.childNodes.length;
        });
        if (!unchanged) icons.replaceChildren(...profile.domains.map(domain => {
            const icon = document.createElement('span');
            icon.className = `entity-domain-picto domain-${domain}`;
            icon.title = labels[domain];
            icon.setAttribute('aria-label', icon.title);
            return icon;
        }));
    }
    if (helper) {
        setDOMAttribute(element, 'data-stat', 'battlefieldRole');
        setDOMAttribute(element, 'data-hover', 'true');
        setDOMAttribute(element, 'data-entity-id', entity.id);
        setDOMAttribute(element, 'data-helper-text', profile.helper);
    }
    return profile;
}

export function IngameListingFocus(role, priorities) {
    const priorityList = priorities[role] || [];
    let content = '';

    priorityList.forEach((role, index) => {
        content += `<div class="entite-role-detail-listing">
                        <div class="entity-role-listing role-${role}"></div>
                        <span class="role-name">${role}</span>
                        <div class="hexastone"></div>
                    </div>`;

        // Ajout de la transition sauf après le dernier élément
        if (index < priorityList.length - 1) {
            content += `<div class="hexastone-transition"></div>`;
        }
    });

    return content;
}

export function listingFocusLord(attackerId, allEntitiesAggro) {
    // Sélectionne le conteneur parent avec l'id 'lord listing_ID'
    const parentDiv = document.querySelector(`#listing_${attackerId}.flisting-lord`);

    if (!parentDiv) {
        console.warn(`Le conteneur avec l'id 'lord listing_${attackerId}' n'a pas été trouvé dans le DOM.`);
        return;
    }

    // Vide le contenu du parentDiv pour éviter les doublons
    parentDiv.innerHTML = '';

    // Itère sur les 4 premiers éléments du classement d'aggro
    for (let i = 0; i < 4; i++) {
        const entity = allEntitiesAggro[i];

        // Si l'entité n'existe pas, passe à l'itération suivante
        if (!entity) {
            continue;
        }

        // Crée la div extérieure avec id 'lord_ID_target-N'
        const outerDiv = document.createElement('div');
        outerDiv.id = `lord_${attackerId}_target-${i + 1}`;
        outerDiv.className = `lord-targets-listing`;
        outerDiv.dataset.dropable = 'true';
        outerDiv.dataset.entityId = entity.id;

        // Crée la div intérieure avec les classes et attributs spécifiés
        const innerDiv = document.createElement('div');
        innerDiv.className = `lord-target-pic focus-${i + 1}`;
        innerDiv.setAttribute('data-focus-target-id', entity.id);

        // Définit les styles de la div intérieure
        if (entity.portrait) {
            innerDiv.style.backgroundImage = `url('${entity.portrait}')`;
            innerDiv.style.backgroundSize = 'cover';
            innerDiv.style.backgroundPosition = 'center center';
        }

        // Ajoute la div intérieure à la div extérieure
        outerDiv.appendChild(innerDiv);

        // Pour la cible 1, ajoute la div supplémentaire
        if (i === 0) {
            const additionalDiv = document.createElement('div');
            additionalDiv.id = `lord_${attackerId}-focuslisting-activetarget`;
            additionalDiv.className = 'lord-focuslisting-target';

            // Ajoute la div supplémentaire à la div extérieure
            outerDiv.appendChild(additionalDiv);
        }

        // Ajoute la div extérieure au conteneur parent
        parentDiv.appendChild(outerDiv);
    }
}

export function updateCurrentAttackDisplay(entite) {
    const img = document.getElementById(`currentAttackImage_${entite.id}`);
    if (!img) return;

    const attack = resolveAttackDefinitionForEntity(
        entite,
        entite.currentAttackId || entite.attacks?.[0],
        attackDetails
    );

    if (attack) {
        if (entite.type === 'lord') {
            const root = getBattleEntityElement(entite);
            if (root) {
                setDOMAttribute(root, 'data-attack-function', attack.combatFunction);
                setDOMAttribute(root, 'data-attack-domain', attack.attackTarget[0] === 'hexa' ? 'invocateur'
                    : attack.deadTarget?.includes('yes') ? 'necro' : 'combattant');
            }
        }
        const visual = img.closest('.active-attack-visual');
        if (visual) {
            replaceDOMClassGroup(visual, ['Attaquant', 'Support', 'Arbitre', 'Necro', 'Invocateur'],
                [attack.combatFunction, ...(attack.deadTarget?.includes('yes') ? ['Necro'] : []),
                    ...(attack.attackTarget?.includes('hexa') ? ['Invocateur'] : [])]);
        }
        setDOMAttribute(img, 'src', cachedResourceUrl(attack.attackAsset
            ? `${attack.attackAsset}-ld.jpg`
            : ''));

        setDOMAttribute(img, 'alt', attack.displayName || 'Attaque en cours');
    } else {
        setDOMAttribute(img, 'src', cachedResourceUrl(''));
        setDOMAttribute(img, 'alt', 'Attaque inconnue');
    }
}
