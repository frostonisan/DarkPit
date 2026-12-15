import { applyCombatProfileView } from '../rendering/combatProfile.js';
import { ensureMovementState } from '../combat/movementCharges.js';
import { gameStorage as localStorage } from '../storage/sessionStorage.js';
import { cachedResourceUrl } from '../data/loaderList.js';
import { isEntityAvailableInMode } from '../data/entityNest.js';
import { isAdminMode } from '../storage/playerState.js';
import { loadArmyFormations } from '../storage/gameSession.js';
import { loadFromLocalStorage, saveToLocalStorage, getEquippedItemById } from '../storage/valueStorage.js';
import { getSafe } from '../entities/statAccess.js';
import { normalizeStatKey } from '../entities/statModifiers.js';
import { assertEntityType, isLord } from '../entities/identity.js';
import { stats as statDefinitions } from '../data/statsData.js';
import { withStatReadSnapshot } from '../entities/statReadContext.js';
import { getStatSystemResult } from '../entities/statRead.js';
import { entitesNestUp } from '../entities/catalog.js';
import { enrichEntityStats, getEquipmentSlotKeys } from '../entities/model.js';
import { createEntityAttackDisplay } from './attackSummary.js';
import { generateArmyA } from '../entities/armies.js';
import { createEntityPowerValue, createFullStatDom } from './statistics/components.js';
import { createEntityResourceSummary } from './entityResources.js';

function createStarterStats(entity) {
    ensureMovementState(entity);
    return withStatReadSnapshot(() => {
        const root = document.createElement('div');
        root.className = 'entity-details starter-stats';
        const numberFormat = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });
        const format = value => numberFormat.format(value);
        const appendGroup = (kind, label, entries) => {
            if (!entries.length) return;
            const group = document.createElement('section');
            group.className = `starter-stat-group starter-${kind}`;
            group.setAttribute('aria-label', label);
            for (const { key, name, value } of entries) {
                const row = createFullStatDom({ stat: key, label: name, value, entite: entity, showZero: true });
                row.tabIndex = 0;
                group.append(row);
            }
            root.append(group);
        };
        const resources = createEntityResourceSummary(entity);
        resources.classList.add('starter-resources');
        resources.setAttribute('aria-label', 'Ressources');
        root.append(resources);
        const powers = ['physicalDamage', 'magicalDamage', 'piercingDamage'];
        appendGroup('powers', 'Puissances d’attaque', powers.map((key, index) => ({
            key, name: ['Physique', 'Magique', 'Perçant'][index], value: format(getSafe(entity, key, 0)),
        })));
        // Rank positive scores only: capacities are above; mass and milliseconds
        // are not strengths. Catalogue order is the stable tie-breaker.
        const excluded = new Set([...powers, 'HP', 'armor', 'extraLife', 'shift', 'movement',
            'eternalLife', 'fadedLife', 'speed', 'weight']);
        const best = statDefinitions.filter(stat => !excluded.has(stat.key))
            .map(stat => ({ ...stat, value: getSafe(entity, stat.key, 0) }))
            .filter(stat => typeof stat.value === 'number' && Number.isFinite(stat.value) && stat.value > 0)
            .sort((a, b) => b.value - a.value).slice(0, 3);
        appendGroup('strengths', 'Trois meilleures statistiques', best.map(stat => ({
            ...stat, value: format(stat.value) + (getStatSystemResult(entity, normalizeStatKey(stat.key))?.unit || ''),
        })));
        return root;
    });
}

function createStarterSection(kind, label, content) {
    const section = document.createElement('section');
    section.className = `starter-section starter-section--${kind}`;
    section.setAttribute('aria-label', label);
    const title = document.createElement('h3');
    title.className = 'starter-section-title';
    title.textContent = label;
    section.append(title, content);
    return section;
}

function createStarterEquipment(entity) {
    // Read the normalized slots; this preview never equips or saves an item.
    // Slot count is bounded by the shared equipment rules, with no live updates.
    const keys = getEquipmentSlotKeys(entity);
    if (!keys.length) return null;
    const list = document.createElement('ul');
    list.className = 'starter-equipment';
    for (const key of keys) {
        const equippedId = entity.stuff[key]?.[0];
        const item = equippedId ? getEquippedItemById(equippedId) : null;
        const slot = document.createElement('li');
        slot.className = 'starter-equipment-slot';
        const label = item?.displayName || `Emplacement d’équipement ${key.slice(4)} disponible`;
        slot.title = label;
        slot.setAttribute('aria-label', label);
        if (item) {
            const icon = document.createElement('img');
            icon.src = cachedResourceUrl(item.itemAsset);
            icon.alt = '';
            icon.draggable = false;
            slot.append(icon);
        }
        list.append(slot);
    }
    return createStarterSection('equipment', 'Emplacements d’équipement', list);
}

function EntityNewGameStarter(entityIds, containerId) {
    // Cacher .settings-menu s'il existe

    const settingsMenu = document.querySelector('.settings-menu');
    const iconMenu = document.querySelector('.settings-icon');

    if (settingsMenu) {
        settingsMenu.style.display = 'none';
       }

    // Cacher .settings-icon s'il existe
    if (iconMenu) {
        iconMenu.style.display = 'none';
         }

    const container = document.getElementById(containerId);
    if (!container) {
        console.error(`Conteneur avec l'ID ${containerId} introuvable.`);
        return;
    }

    if (container.querySelector('.entitylootContainer')) {
        console.log("Conteneur entitylootContainer déjà existant. Exécution évitée.");
        return;
    }

    const entitylootContainer = document.createElement('div');
    entitylootContainer.className = 'entitylootContainer';
    container.appendChild(entitylootContainer);
    const paragraph = document.createElement('p');
    paragraph.className = 'starter-selection-title';
    paragraph.textContent = 'Nouvelle partie : sélectionnez un starter';
    entitylootContainer.appendChild(paragraph);
    // At startup the shared game window fades in for 3s: let it become visible
    // before revealing the details. Later openings need no extra delay or timer.
    const openingDelay = container.closest('#game-windows')?.classList.contains('fade-in') === false ? 1000 : 0;

    let validated = false;
    const syncStarterDetails = wrapper => {
        const expanded = wrapper.classList.contains('is-previewed');
        wrapper.querySelector('.entity-loot').setAttribute('aria-expanded', String(expanded));
        const detail = wrapper.querySelector('.entity-loot-detail');
        detail.inert = !expanded;
        detail.setAttribute('aria-hidden', String(!expanded));
    };
    const pinStarter = wrapper => {
        if (validated) return;
        entitylootContainer.querySelectorAll('.entity-loot-colomne').forEach(card => {
            const selected = card === wrapper;
            card.classList.toggle('is-selected', selected);
            card.classList.toggle('is-previewed', selected);
            card.querySelector('.entity-loot').setAttribute('aria-pressed', String(selected));
            card.querySelector('.starter-select-button').hidden = !selected;
            syncStarterDetails(card);
        });
    };
    entitylootContainer.addEventListener('click', event => {
        if (!event.target.closest('.entity-loot-colomne')) pinStarter(null);
    });
    const validateStarter = entity => {
        if (validated || !entitylootContainer.isConnected) return;
        validated = true;
        entitylootContainer.querySelectorAll('.starter-select-button').forEach(button => { button.disabled = true; });
        try {
            selectStarterEntity(entity);
            entitylootContainer.remove();
            document.querySelectorAll('.stat-hover').forEach(helper => helper.remove());
            if (iconMenu) iconMenu.style.display = 'block';
        } catch (error) {
            validated = false;
            entitylootContainer.querySelectorAll('.starter-select-button').forEach(button => { button.disabled = false; });
            paragraph.textContent = "La sélection n'a pas pu être enregistrée. Réessayez.";
            console.error('[Starter] Échec de la sélection.', error);
        }
    };

    entityIds.forEach((id, index) => {
        const template = entitesNestUp.find(e => e.id === id && isEntityAvailableInMode(e));
        if (!template) {
            console.warn(`Entité avec l'ID ${id} introuvable dans entitesNestUp.`);
            return;
        }
        const entity = enrichEntityStats(structuredClone(template));
        // Créer la structure de chaque entité
        const entityLootWrapper = document.createElement('div');
        entityLootWrapper.id = `entity-loot-${index + 1}`;
		entityLootWrapper.className = `entity-loot-colomne`;
        entityLootWrapper.style.setProperty('--starter-card-delay', `${openingDelay + Math.min(index, 4) * 100}ms`);

        const entityDiv = document.createElement('div');
        entityDiv.className = 'entity-loot';
        applyCombatProfileView(entityDiv, entity);
        entityDiv.id = `entity-loot_${entity.id}`;
        entityDiv.tabIndex = 0;
        entityDiv.setAttribute('role', 'button');
        entityDiv.setAttribute('aria-label', `Consulter ${entity.name}`);
        entityDiv.setAttribute('aria-pressed', 'false');
        entityDiv.setAttribute('aria-expanded', 'false');
        entityDiv.setAttribute('aria-controls', `entity-detail_${entity.id}`);

        const entityImgContainer = document.createElement('div');
        entityImgContainer.className = 'entityLoot-img-container';
        entityDiv.appendChild(entityImgContainer);

       const img = document.createElement('div');
		img.style.backgroundImage = `url('${entity.sprite}')`;
		img.className = `entite-loot-img ${entity.class}`;
		img.dataset.dropable = 'true';
		img.dataset.entityId = entity.id;
		img.style.top = 'auto';

        const nameSpan = document.createElement('h2');
        nameSpan.className = 'entite-loot-name';
        nameSpan.textContent = entity.name;
        nameSpan.appendChild(createEntityPowerValue(entity));

        entityImgContainer.appendChild(img);
        entityImgContainer.appendChild(nameSpan);
        entityLootWrapper.appendChild(entityDiv);

        // Conteneur de détails de l'entité
        const entityDetailDiv = document.createElement('div');
        entityDetailDiv.id = `entity-detail_${entity.id}`;
        entityDetailDiv.className = 'entity-loot-detail';
        entityDetailDiv.inert = true;
        entityDetailDiv.setAttribute('aria-hidden', 'true');

        const content = document.createElement('div');
        content.className = 'starter-card-content';
        content.append(
            createStarterSection('stats', 'Stats', createStarterStats(entity)),
            createStarterSection('attack', 'Attaque', createEntityAttackDisplay(entity, { presentation: 'starter' })),
        );
        const equipment = createStarterEquipment(entity);
        if (equipment) content.append(equipment);
        entityDetailDiv.append(content);

        const selectButton = document.createElement('button');
        selectButton.type = 'button';
        selectButton.className = 'starter-select-button';
        selectButton.textContent = 'Sélectionner';
        selectButton.setAttribute('aria-label', `Sélectionner ${entity.name}`);
        selectButton.hidden = true;
        selectButton.addEventListener('click', event => {
            event.stopPropagation();
            validateStarter(template);
        });
        entityDetailDiv.append(selectButton);

        // Ajouter les détails de l'entité au wrapper principal
        entityLootWrapper.appendChild(entityDetailDiv);
        entitylootContainer.appendChild(entityLootWrapper);
        entityLootWrapper.addEventListener('click', () => pinStarter(entityLootWrapper));
        entityDiv.addEventListener('dblclick', event => {
            event.preventDefault();
            event.stopPropagation();
            validateStarter(template);
        });
        entityDiv.addEventListener('keydown', event => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            pinStarter(entityLootWrapper);
        });
        const previewStarter = visible => {
            entityLootWrapper.classList.toggle('is-previewed', visible || entityLootWrapper.classList.contains('is-selected'));
            syncStarterDetails(entityLootWrapper);
        };
        entityLootWrapper.addEventListener('mouseenter', () => previewStarter(true));
        entityDiv.addEventListener('focus', () => previewStarter(true));
        entityLootWrapper.addEventListener('focusout', event => {
            if (!entityLootWrapper.contains(event.relatedTarget) && !entityLootWrapper.matches(':hover')) previewStarter(false);
        });
        entityLootWrapper.addEventListener('pointerleave', event => {
            // A finger lifting after a tap is not a hover exit.
            if (event.pointerType === 'touch') return;
            // A clicked card stays open; other cards can still be previewed.
            previewStarter(false);
        });
    });
}

function initializeArmyConfig() {
    if (Array.isArray(window.selectedArmyA)) {
        window.selectedArmyA = window.selectedArmyA.filter(entity => isEntityAvailableInMode(entity, isAdminMode()));
    }
    // ✅ Priorité : armée déjà en mémoire ?
    if (window.selectedArmyA && window.selectedArmyA.length > 0) {
        console.log("✅ Armée A déjà chargée en mémoire. Initialisation évitée.");
        return;
    }

    // 🧪 Tentative de chargement depuis le localStorage
    const selectedArmyA = loadFromLocalStorage('selectedArmyA', []).filter(entity => isEntityAvailableInMode(entity, isAdminMode()));
    if (selectedArmyA && selectedArmyA.length > 0) {
        window.selectedArmyA = selectedArmyA;
        console.log("✅ Armée A chargée depuis le localStorage. Initialisation évitée.");
        return;
    }

    // 🚨 Sinon, démarrage du processus de sélection
    console.log("❌ Aucune armée détectée. Démarrage de la sélection d'entités de départ.");

    // 🔢 Liste des serials disponibles (tu peux en mettre autant que tu veux)
    let defaultEntitySerials = [11,1];

    // 🧮 Sélection pondérée par le power
    if (defaultEntitySerials.length > 3) {
        // Récupère les entités correspondantes
        const entitiesPool = defaultEntitySerials
            .map(serial => entitesNestUp.find(e => e.serial === serial && isEntityAvailableInMode(e)))
            .filter(e => e);

        // Calcule un poids inversement proportionnel au power
        const weights = entitiesPool.map(e => 1 / Math.max(1, e.power));

        // Fonction pour choisir une entité selon le poids
        const pickWeighted = (pool, weights) => {
            const totalWeight = weights.reduce((a, b) => a + b, 0);
            const r = Math.random() * totalWeight;
            let cum = 0;
            for (let i = 0; i < pool.length; i++) {
                cum += weights[i];
                if (r <= cum) return pool[i];
            }
            return pool[pool.length - 1];
        };

        // Sélectionne 3 entités uniques selon le poids
        const chosenEntities = [];
        const chosenSerials = [];

        while (chosenEntities.length < 3 && entitiesPool.length > 0) {
            const entity = pickWeighted(entitiesPool, weights);
            chosenEntities.push(entity);
            chosenSerials.push(entity.serial);

            // Supprime l'entité choisie du pool
            const index = entitiesPool.indexOf(entity);
            entitiesPool.splice(index, 1);
            weights.splice(index, 1);
        }

        defaultEntitySerials = chosenSerials;
    }

    // 🧱 Création des entités
    if (!document.querySelector('.entitylootContainer')) {
        const defaultEntityIds = defaultEntitySerials
            .map(serial => {
                const entity = entitesNestUp.find(e => e.serial === serial && isEntityAvailableInMode(e));
                return entity ? entity.id : null;
            })
            .filter(id => id !== null);

        EntityNewGameStarter(defaultEntityIds, 'game-container');
        console.log("🎯 Starters choisis :", defaultEntitySerials);
    } else {
        console.log("ℹ️ Conteneur d'entités déjà présent. Exécution évitée.");
    }
}

function selectStarterEntity(entity) {
    if (!isEntityAvailableInMode(entity)) throw new Error('Profil réservé au mode administrateur.');
    const armyConfig = {
        lordId: null,
        lordNickname: null,
        unitIds: [],
        unitNicknames: {},
        experience: 0,
    };
    assertEntityType(entity);
    if (isLord(entity)) armyConfig.lordId = entity.id;
    else armyConfig.unitIds.push(entity.id);

    const army = generateArmyA(armyConfig, entitesNestUp);
    saveToLocalStorage('armyAConfig', armyConfig);
    saveToLocalStorage('selectedArmyA', army);
    loadArmyFormations(army);
    window.selectedArmyA = army;
}

function ResetGameStages() {
    // Charger les données actuelles des stages
    const gameStages = loadFromLocalStorage('GameStages', { stages: [] });

    // Vérifier s'il y a des stages à supprimer
    if (gameStages.stages.length > 0) {
        console.log(`Suppression de ${gameStages.stages.length} stages.`);
        // Réinitialiser les données GameStages uniquement si la fonction est appelée explicitement
        saveToLocalStorage('GameStages', { stages: [] });
        console.log("GameStages a été réinitialisé.");
    } else {
        console.log("Aucun stage à supprimer.");
    }
}

function ResetEntitesB() {
    // Supprimer la clé ArmyB du local storage
    localStorage.removeItem('ArmyB');

    // Recréer une structure vide pour ArmyB
    const emptyArmyBData = { armies: {} };
    saveToLocalStorage('ArmyB', emptyArmyBData);

    console.log('🔄 Toutes les armées B ont été réinitialisées et le cache a été nettoyé.');
}

function ResetXp() {
    // Supprimer la clé playerExperience du local storage
    localStorage.removeItem('playerExperience');

    // Recréer une structure dédiée pour l'expérience
    const playerXpData = { experience: 0 };
    saveToLocalStorage('playerExperience', playerXpData);

    console.log('🔄 Expérience du joueur réinitialisée à zéro.');

    // Mettre à jour l'affichage de l'expérience dans le jeu si nécessaire
    const scoringDiv = document.getElementById('score');
    if (scoringDiv) {
        scoringDiv.textContent = 'Experience : 0';
    }
}

function ResetGameDay() {
    localStorage.setItem('gameDay', 1);
    console.log('🔄 Compteur de jour réinitialisé à 1.');
}

export { EntityNewGameStarter, initializeArmyConfig, ResetGameStages, ResetEntitesB, ResetXp, ResetGameDay };
