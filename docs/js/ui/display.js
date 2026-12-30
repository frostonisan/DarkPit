import { showStatGainFeedback } from '../rendering/statFeedback.js';
import { hasBoardCamera, isBoardCameraOffset, moveBoardCamera, releaseBoardCamera, stepBoardCamera } from '../rendering/boardCamera.js';
import { showGamePopupMessage } from './popups.js';

import { effectViewport, overlayRect } from './viewport.js';
import { HelpText } from '../data/helpers.js';

import { createEntiteScanInDOM, createHeadUpInDom } from './entityInspection.js';
import { renderCurrentBattleLog } from "../combat/journal.js";
import { getVisibleHexes, setVisibleHexes } from '../storage/gameSession.js';
import { hideCombatAttackControlPanel, isCombatAttackControlPanelOpenFor, showCombatAttackControlPanel } from "./attacks.js";

export function getOrCreateGameContainer() {
    const gameWindows = document.getElementById('game-windows');
    if (!gameWindows) {
        console.error("❌ 'game-windows' introuvable, impossible de créer 'game-container'.");
        return null;
    }

    let gameContainer = document.getElementById('game-container');
    if (!gameContainer) {
        console.warn("⚠️ #game-container manquant, création automatique.");
        gameContainer = document.createElement('div');
        gameContainer.id = 'game-container';
        gameWindows.appendChild(gameContainer); // ✅ Correct : enfant de #game-windows
    }
    return gameContainer;
}

let openWindows = [];

// MASQUER LE BOUTON LVL
export function HideGenerateLevelButton() {
    // Supprimer tous les boutons avec la classe 'GenerateLevelButton'
    document.querySelectorAll('.LevelButton').forEach(button => button.remove());

    // Supprimer tous les éléments avec la classe 'worldmap'
    document.querySelectorAll('.worldmap').forEach(worldmap => worldmap.remove());

    // Supprimer tous les éléments avec la classe 'ingame-msg'
    document.querySelectorAll('.ingame-msg').forEach(msg => msg.remove());
}

// AFFICHAGE MASQUAGE HELPER DISPLAY
// Fonction pour remplacer les anciens écouteurs et ajouter les nouveaux
const eventListenersMap = new WeakMap();
const ENTITY_FOCUS_HOLD_MS = 2000;
const ENTITY_FOCUS_MOVE_TOLERANCE = 10;
let outsideEntityClickBound = false;

function resetBattlefieldFocusStyles() {
    document.querySelectorAll('.hex .hud-ingame, .hex .drag-box, .hex .socle').forEach((element) => {
        element.style.filter = '';
        element.style.opacity = '';
    });

    document.querySelectorAll('.background, .deepBackground, .foreground, .ground, .underground').forEach((element) => {
        element.style.filter = '';
    });

    document.querySelectorAll('#hexGrid .hex').forEach((hex) => {
        hex.classList.remove('targetable', 'supportable', 'summonable');
        hex.querySelector('.sprite-container')?.classList.remove('targetable', 'supportable', 'summonable');
    });

    applySoclesVisibility(soclesVisible);
}

function clearBattlefieldFocus() {
    document.querySelectorAll('[id^="spriteContainer_"]').forEach((sprite) => {
        sprite.classList.remove('focused', 'targetable', 'supportable');
        sprite.closest('.hex')?.classList.remove('focused', 'targetable', 'supportable');
        const entityId = sprite.id.split('_')[1];
        document.getElementById(`TargetInfos_${entityId}`)?.classList.remove('focused', 'targetable', 'supportable');
    });
    resetBattlefieldFocusStyles();
}

function applyBattlefieldFocus(element, entityId) {
    clearBattlefieldFocus();
    element.classList.add('focused', 'targetable', 'supportable');
    element.closest('.hex')?.classList.add('focused', 'targetable', 'supportable');
    document.getElementById(`TargetInfos_${entityId}`)?.classList.add('focused', 'targetable', 'supportable');
    checkFocused();
}

export function toggleScanEntityListener(event) {
    const createdId = event?.detail?.entity?.id;
    const sprites = createdId == null ? document.querySelectorAll('[id^="spriteContainer_"]')
        : [document.getElementById(`spriteContainer_${createdId}`)];
    sprites.forEach(element => {
        if (!element) return;
        if (eventListenersMap.has(element)) {
            const {
                clickHandler,
                dblclickHandler,
                pointerDownHandler,
                pointerMoveHandler,
                pointerUpHandler,
                pointerCancelHandler,
                dragStartHandler,
            } = eventListenersMap.get(element);
            element.removeEventListener('click', clickHandler);
            element.removeEventListener('dblclick', dblclickHandler);
            element.removeEventListener('pointerdown', pointerDownHandler);
            element.removeEventListener('pointermove', pointerMoveHandler);
            element.removeEventListener('pointerup', pointerUpHandler);
            element.removeEventListener('pointercancel', pointerCancelHandler);
            element.removeEventListener('dragstart', dragStartHandler);
        }

        let clickTimeout = null;
        let holdTimer = null;
        let holdPointerId = null;
        let holdStart = null;
        let holdActivated = false;
        let suppressClickUntil = 0;

        const entityIdFromElement = () => element.id.split('_')[1] || null;
        const cancelHoldTimer = () => {
            if (holdTimer) window.clearTimeout(holdTimer);
            holdTimer = null;
        };
        const releaseHold = (event = null) => {
            cancelHoldTimer();
            if (holdActivated) {
                clearBattlefieldFocus();
                suppressClickUntil = Date.now() + 500;
            }
            if (holdPointerId !== null && element.hasPointerCapture?.(holdPointerId)) {
                element.releasePointerCapture(holdPointerId);
            }
            holdPointerId = null;
            holdStart = null;
            holdActivated = false;
            if (event?.type === 'pointercancel') suppressClickUntil = Date.now() + 500;
        };

        const pointerDownHandler = (event) => {
            if (event.button !== 0 && event.pointerType !== 'touch') return;
            cancelHoldTimer();
            holdPointerId = event.pointerId;
            holdStart = { x: event.clientX, y: event.clientY };
            holdActivated = false;
            try {
                element.setPointerCapture?.(event.pointerId);
            } catch {
                // Les événements synthétiques de test n'enregistrent pas toujours le pointeur.
            }
            holdTimer = window.setTimeout(() => {
                const entityId = entityIdFromElement();
                if (!entityId || holdPointerId !== event.pointerId) return;
                holdActivated = true;
                applyBattlefieldFocus(element, entityId);
            }, ENTITY_FOCUS_HOLD_MS);
        };
        const pointerMoveHandler = (event) => {
            if (holdPointerId !== event.pointerId || !holdStart || holdActivated) return;
            if (Math.hypot(event.clientX - holdStart.x, event.clientY - holdStart.y) > ENTITY_FOCUS_MOVE_TOLERANCE) {
                releaseHold(event);
            }
        };
        const pointerUpHandler = (event) => {
            if (holdPointerId === event.pointerId) releaseHold(event);
        };
        const pointerCancelHandler = (event) => {
            if (holdPointerId === event.pointerId) releaseHold(event);
        };
        const dragStartHandler = (event) => {
            releaseHold(event);
            clearBattlefieldFocus();
        };

        const clickHandler = function(event) {
            if (Date.now() < suppressClickUntil) {
                event.preventDefault();
                event.stopPropagation();
                return;
            }
            clearTimeout(clickTimeout);

            clickTimeout = setTimeout(() => {
                if (!element.isConnected) return;
                const entityId = entityIdFromElement();
                if (!entityId) return;

                if (!event.shiftKey) {
                    document.querySelectorAll('[id^="headsup-container_"]').forEach(headsupContainer => {
                        headsupContainer.remove();
                    });
                }

                clearBattlefieldFocus();
                if (isCombatAttackControlPanelOpenFor(entityId)) {
                    hideCombatAttackControlPanel();
                    return;
                }

                applyBattlefieldFocus(element, entityId);
                const alliedPanel = showCombatAttackControlPanel(entityId);
                if (alliedPanel) return;

                const headsupContainerId = `headsup-container_${entityId}`;
                let currentHeadsupContainer = document.getElementById(headsupContainerId);
                if (!currentHeadsupContainer) {
                    createHeadUpInDom(entityId);
                } else {
                    currentHeadsupContainer.style.display =
                        currentHeadsupContainer.style.display === 'none' ? 'flex' : 'none';
                    if (currentHeadsupContainer.style.display === 'none') clearBattlefieldFocus();
                }
            }, 200);
        };

        const dblclickHandler = function(event) {
            clearTimeout(clickTimeout);

            const idParts = this.id.split('_');
            if (idParts.length < 2) return;
            const entityId = Number(idParts[1]);
            toggleScanEntity(`ScanEntity_${entityId}`, event.shiftKey);
            applyBattlefieldFocus(element, entityId);
            showCombatAttackControlPanel(entityId);
        };

        element.addEventListener('click', clickHandler);
        element.addEventListener('dblclick', dblclickHandler);
        element.addEventListener('pointerdown', pointerDownHandler);
        element.addEventListener('pointermove', pointerMoveHandler);
        element.addEventListener('pointerup', pointerUpHandler);
        element.addEventListener('pointercancel', pointerCancelHandler);
        element.addEventListener('dragstart', dragStartHandler);

        eventListenersMap.set(element, {
            clickHandler,
            dblclickHandler,
            pointerDownHandler,
            pointerMoveHandler,
            pointerUpHandler,
            pointerCancelHandler,
            dragStartHandler,
        });
    });

    if (outsideEntityClickBound) return;
    outsideEntityClickBound = true;
    document.addEventListener('click', function(event) {
        if (
            !event.target.closest('[id^="headsup-container_"]') &&
            !event.target.closest('[id^="ScanEntity_"]') &&
            !event.target.closest('[class^="board-ui"]') &&
            !event.target.closest('.combat-attack-control-panel') &&
            !event.target.closest('[id^="globalhelper"]') &&
            !event.target.closest('[id^="spriteContainer_"]')
        ) {
            document.querySelectorAll('[id^="headsup-container_"]').forEach(headsupContainer => {
                headsupContainer.remove();
            });

            clearBattlefieldFocus();
            hideCombatAttackControlPanel();
        }
    });
}
export function createBattleLogUi(boardUI) {
    const GameUI = document.querySelector('.Game-UI');
    const scoring = GameUI?.querySelector('.scoring-ui');
    if (!scoring) return;

    const existingBattleLogButton = document.querySelector('.battle-log-button');
    if (existingBattleLogButton) {
        if (existingBattleLogButton.parentElement !== scoring) {
            scoring.prepend(existingBattleLogButton);
        }
        syncBattleLogButton();
        return;
    }

    const battleLogButton = document.createElement('button');
    battleLogButton.type = 'button';
    battleLogButton.id = 'battle-log-button';
    battleLogButton.className = 'battle-log-button';
    battleLogButton.title = 'Rapport de bataille';
    battleLogButton.setAttribute('aria-label', 'Rapport de bataille');
    battleLogButton.setAttribute('aria-controls', 'battle-log-helper');

    const battleLogIcon = document.createElement('div');
    battleLogIcon.className = 'battleLogs picto-ui';
    battleLogIcon.setAttribute('aria-hidden', 'true');

    battleLogButton.appendChild(battleLogIcon);
    scoring.prepend(battleLogButton);
    syncBattleLogButton();

    battleLogButton.addEventListener('click', () => {
        toggleBattleLogHelper();
        syncBattleLogButton();
    });
}

function syncBattleLogButton() {
    const button = document.getElementById('battle-log-button');
    const open = Boolean(document.getElementById('battle-log-helper'));
    button?.classList.toggle('active', open);
    button?.setAttribute('aria-expanded', String(open));
}

function toggleBattleLogHelper() {
    const gameHelper = document.querySelector('.board-ui');

    if (!gameHelper) {
        console.warn('Aucune div .Game-helper trouvée pour le rapport de bataille.');
        return;
    }

    let battleLogHelper = document.getElementById('battle-log-helper');

    if (battleLogHelper) {
        battleLogHelper.remove();
        return;
    }

    battleLogHelper = document.createElement('div');
    battleLogHelper.id = 'battle-log-helper';
    battleLogHelper.className = 'battle-log-helper';

battleLogHelper.innerHTML = `
    <button type="button" class="close-helper window-close" id="close-battlelog-button" aria-label="Fermer le journal du combat"></button>

    <div class="battle-log-header">
        <span class="battle-log-title">Rapport de bataille</span>
    </div>

    <div class="battle-log-list"></div>
`;

    gameHelper.appendChild(battleLogHelper);
	renderCurrentBattleLog();
	const closeBattleLogButton = document.getElementById('close-battlelog-button');

closeBattleLogButton.addEventListener('click', () => {
    battleLogHelper.remove();

    syncBattleLogButton();
});
}
let globalListingState = false;

function updateGlobalListingState(newState) {
    globalListingState = newState;
    
    // Appliquer l'état à tous les listingTab
    document.querySelectorAll("[id^='targetScan_']").forEach(tab => {
        if (newState) {
            tab.classList.add('active');
        } else {
            tab.classList.remove('active');
        }
    });

    // Appliquer l'état à tous les listingContent
    document.querySelectorAll("[id^='listing_']").forEach(content => {
        if (newState) {
            content.style.opacity = "1";
            content.style.display = "grid"; 
        } else {
            content.style.opacity = "0";
            content.style.display = "none";
        }
    });
}

export function toggleScanEntity(entityId, shiftKey) {
    let allEntitiesHud = document.querySelector('.AllEntitiesHud');
    if (!allEntitiesHud) {
        allEntitiesHud = document.createElement('div');
        allEntitiesHud.className = 'AllEntitiesHud';
        document.getElementById('game-container').appendChild(allEntitiesHud);
    }

    let allEntitiesScan = document.querySelector('.AllEntitiesHud .AllEntitiesScan');
    if (!allEntitiesScan) {
        allEntitiesScan = document.createElement('div');
        allEntitiesScan.className = 'AllEntitiesScan';
        allEntitiesHud.appendChild(allEntitiesScan);
    }

    const uniqueId = entityId.replace('ScanEntity_', ''); 
    const numericId = parseInt(uniqueId);
    let currentScanEntity = document.getElementById(entityId);

    // 🔥 Création forcée de l'entité si elle n'existe pas
    if (!currentScanEntity) {
        console.log(`🛠️ Création de ScanEntity_${numericId}`);
        createEntiteScanInDOM(numericId);
        currentScanEntity = document.getElementById(entityId);
		
    }

    const headsupContainerId = `headsup-container_${numericId}`;
    let currentHeadsupContainer = document.getElementById(headsupContainerId);
    const usesFusedCombatHud = Boolean(showCombatAttackControlPanel(numericId));

    // En combat, le side A utilise le panneau fusionné ; le HUD historique reste au side B.
    if (!currentHeadsupContainer && !usesFusedCombatHud) {
        console.log(`🛠️ Création forcée de headsup-container_${numericId}`);
        createHeadUpInDom(numericId);
        currentHeadsupContainer = document.getElementById(headsupContainerId);

        if (!currentHeadsupContainer) {
            console.error(`🚨 ERREUR : headsup-container_${numericId} n'a pas été créé.`);
        }
    }

  if (typeof numericId === "undefined") {
        console.error("❌ numericId est indéfini !");
        return;
    }

// Sélection et gestion des onglets
const detailTab = document.getElementById(`detailScan_${numericId}`);
const loreTab = document.getElementById(`loreScan_${numericId}`);
const detailContent = document.getElementById(`entiteDetailsContainer_${numericId}`);
const loreContent = document.getElementById(`entiteLoreContainer_${numericId}`);
const listingTab = document.getElementById(`targetScan_${numericId}`);
const listingContent = document.getElementById(`listing_${numericId}`);

if (detailTab && loreTab && detailContent && loreContent && listingTab && listingContent) {
    if (!detailTab.classList.contains('event-added')) {
        detailTab.addEventListener('click', function () {
            detailTab.classList.add('active');
            loreTab.classList.remove('active');
            detailContent.classList.add('active');
            loreContent.classList.remove('active');
        });
        detailTab.classList.add('event-added');
    }

    if (!loreTab.classList.contains('event-added')) {
        loreTab.addEventListener('click', function () {
            loreTab.classList.add('active');
            detailTab.classList.remove('active');
            loreContent.classList.add('active');
            detailContent.classList.remove('active');
        });
        loreTab.classList.add('event-added');
    }

    if (!listingTab.classList.contains('event-added')) {
        listingTab.addEventListener('click', function () {
            // 🔄 Inverser l'état global
            const newState = !globalListingState;
            updateGlobalListingState(newState);
        });

        // Appliquer l'état initial global
        if (globalListingState) {
            listingTab.classList.add('active');
            listingContent.style.opacity = "1";
			 listingContent.style.display = "grid";
         
        } else {
            listingTab.classList.remove('active');
            listingContent.style.opacity = "0";
            listingContent.style.display = "none";
        }

        listingTab.classList.add('event-added');
		// ON OFF LISTING PRIO PHRASE
		const entitePrioPhrase = document.getElementById(`entitePrioPhrase_${numericId}`);
if (entitePrioPhrase && listingTab && listingContent) {
    if (!entitePrioPhrase.classList.contains('event-added')) {
        entitePrioPhrase.addEventListener('click', function () {
            const newState = !globalListingState;
            updateGlobalListingState(newState);
        });
        entitePrioPhrase.classList.add('event-added');
    }
}
    }
} else {
    console.warn(`⚠️ Les éléments pour l'entité ${numericId} n'ont pas été trouvés pour le système d'onglets.`);
}

if (listingTab && listingContent) {
    if (!listingTab.classList.contains('event-added')) {
        listingTab.addEventListener('click', function () {
            listingTab.classList.toggle('active');
            listingContent.style.opacity = listingTab.classList.contains('active') ? "1" : "0";
        });
        listingTab.classList.add('event-added');
    }
}

    if (!shiftKey) {
        document.querySelectorAll('.entite-details').forEach(scanEntity => {
            if (scanEntity !== currentScanEntity) {
                scanEntity.remove();
            }
        });

        document.querySelectorAll('[id^="headsup-container_"]').forEach(headsupContainer => {
            if (headsupContainer !== currentHeadsupContainer) {
                headsupContainer.remove();
            }
        });

        openWindows = [];
    }

    if (currentScanEntity.style.display === 'block') {
        currentScanEntity.remove();
        if (currentHeadsupContainer) currentHeadsupContainer.remove(); // Suppression complète
        openWindows = openWindows.filter(id => id !== entityId);
    } else {
        currentScanEntity.style.display = 'block';
        if (currentHeadsupContainer) currentHeadsupContainer.style.display = 'flex';

        openWindows.push(entityId);

        if (detailTab && loreTab && detailContent && loreContent) {
            detailTab.classList.add('active');
            loreTab.classList.remove('active');
            detailContent.classList.add('active');
            loreContent.classList.remove('active');
        }
        CloseScan();
        positionWindows();
    }

    if (openWindows.length > 2) {
        const oldestWindow = openWindows.shift();
        const oldestScanEntity = document.getElementById(oldestWindow);
        if (oldestScanEntity) {
            oldestScanEntity.remove();
        }
    }

}

export function checkFocused() {
    const focusedSprite = document.querySelector('.sprite-container.focused');

    if (focusedSprite) {
        const parent = focusedSprite.parentElement;
        const targetZone = parent.getAttribute('data-targetzone');
        const side = parent.classList.contains('A') ? 'A' : parent.classList.contains('B') ? 'B' : 'Unknown';
        const classe = parent.dataset.attackDomain === 'invocateur' ? 'Invocateur'
            : parent.dataset.attackFunction || 'Unknown';

        const elementsToFilter = document.querySelectorAll(
            '.hex .hud-ingame, .hex .drag-box, .foreground, .ground, .underground, .background, .deepBackground, .socle'
        );

        elementsToFilter.forEach((el) => {
            el.style.filter = 'brightness(0.5)';
        });

        const elementsToSetOpacity = document.querySelectorAll(
            '.hex .hud-ingame, .hex .drag-box, .hex .socle'
        );

        elementsToSetOpacity.forEach((el) => {
            el.style.opacity = '0.2';
        });

        const elementsToReset = document.querySelectorAll(
            '.hex.focused .hud-ingame, .hex.focused .drag-box, .hex.focused .socle'
        );

        elementsToReset.forEach((el) => {
            el.style.filter = 'none';
            el.style.opacity = '1';
        });

        const allHexElements = document.querySelectorAll('#hexGrid .hex');

        allHexElements.forEach(element => {
            element.classList.remove('targetable', 'supportable', 'summonable');

            const sprite = element.querySelector('.sprite-container');

            if (sprite) {
                sprite.classList.remove('targetable', 'supportable', 'summonable');
            }
        });

        let TargetSide;

        if (classe === 'Attaquant') {
            TargetSide = side === 'A' ? 'B' : 'A';

            const hexElements = document.querySelectorAll('#hexGrid .hex.occupied');

            hexElements.forEach(element => {
                if (element.classList.contains(`Side${TargetSide}`)) {
                    const role = element.dataset.footprintRole || element.dataset.role;

                    if (role === targetZone || (role === 'neutre' && targetZone === 'gueux')) {
                        element.classList.add('targetable');

                        const sprite = element.querySelector('.sprite-container');

                        if (sprite) {
                            sprite.classList.add('targetable');
                        }

                        element.querySelectorAll('.drag-box, .hud-ingame, .socle').forEach(node => {
                            node.style.filter = 'none';
                            node.style.opacity = '1';
                        });
                    }
                }
            });

        } else if (classe === 'Support') {
            TargetSide = side;

            const hexElements = document.querySelectorAll('#hexGrid .hex.occupied');

            hexElements.forEach(element => {
                if (element.classList.contains(`Side${TargetSide}`) && element !== parent) {
                    const role = element.dataset.footprintRole || element.dataset.role;

                    if (role === targetZone || (role === 'neutre' && targetZone === 'gueux')) {
                        element.classList.add('supportable');

                        const sprite = element.querySelector('.sprite-container');

                        if (sprite) {
                            sprite.classList.add('supportable');
                        }

                        element.querySelectorAll('.drag-box, .hud-ingame, .socle').forEach(node => {
                            node.style.filter = 'none';
                            node.style.opacity = '1';
                        });
                    }
                }
            });

        } else if (classe === 'Invocateur') {
            TargetSide = side;

            const hexElements = document.querySelectorAll('#hexGrid .hex');

            hexElements.forEach(element => {
                const isOccupied = element.classList.contains('occupied');
                const isSideMatch = element.classList.contains(`Side${TargetSide}`) || element.classList.contains('Neutral');

                if (!isOccupied && isSideMatch) {
                    element.classList.add('summonable');

                    const socle = element.querySelector('.socle');

                    if (socle) {
                        socle.style.filter = 'none';
                        socle.style.opacity = '1';
                    }
                }
            });
        }

    } else {
        resetBattlefieldFocusStyles();
    }
}

// Observer les changements de classe sur les éléments .hex
const hexElements = document.querySelectorAll('.hex');
hexElements.forEach((hex) => {
    const observer = new MutationObserver(() => {
        checkFocused();
    });
    observer.observe(hex, { attributes: true, attributeFilter: ['class'] });
});

function CloseScan() {
  // Sélectionne tous les éléments dont l’ID commence par "closeScan_"
  const closeButtons = document.querySelectorAll("[id^='closeScan_']");
  
  closeButtons.forEach(button => {
    // Pour éviter d'ajouter plusieurs fois le même listener, on peut recréer le bouton :
    const newButton = button.cloneNode(true);
    button.parentNode.replaceChild(newButton, button);

    // Maintenant on attache un seul écouteur
    newButton.addEventListener("click", () => {
      // Récupère le suffixe (nombre) de l'ID, ex: "closeScan_1" => "1"
      const suffix = newButton.id.replace('closeScan_', '');
      
      // Construit l'ID correspondant à la div à supprimer : "ScanEntity_1"
      const targetId = 'ScanEntity_' + suffix;
      const targetElement = document.getElementById(targetId);
      
      if (targetElement) {
        // Supprime l'élément du DOM
        targetElement.remove();

        // Mise à jour de la liste des fenêtres ouvertes
        openWindows = openWindows.filter(id => id !== targetId);

        // Si, après la fermeture, il ne reste plus qu'une fenêtre,
        // on lui applique la classe "solo"
        if (openWindows.length === 1) {
          const remainingWindow = document.getElementById(openWindows[0]);
          if (remainingWindow) {
            remainingWindow.classList.remove('duo-left', 'duo-right');
            remainingWindow.classList.add('solo');
          }
        }

      } else {
        // Si l'élément n'existe pas (au cas où)
        console.log(`Aucun élément avec l'ID "${targetId}" n'a été trouvé.`);
      }
    });
  });
}

function positionWindows() {
    if (openWindows.length === 2) {
        const scanEntity1 = document.getElementById(openWindows[0]);
        const scanEntity2 = document.getElementById(openWindows[1]);

        if (scanEntity1 && scanEntity2) {
            scanEntity1.classList.add('duo-left');
            scanEntity2.classList.add('duo-right');
        }
    }
}

let globalFoundEntity = null; // Variable globale pour stocker foundEntity

// HIDE SHOW HEX BUTTON
export let soclesVisible = false;
function applySoclesVisibility(visible) {
    soclesVisible = visible === true;
    const seeHexButton = document.getElementById('see-hex');
    const hideHexButton = document.getElementById('hide-hex');
    if (hideHexButton) hideHexButton.style.display = soclesVisible ? 'block' : 'none';
    if (seeHexButton) seeHexButton.style.display = soclesVisible ? 'none' : 'block';
    document.querySelectorAll('#hexGrid .hex:not(.occupied) .socle').forEach(socle => {
        socle.style.opacity = soclesVisible ? '1' : '0';
    });
}

function showSocles() { setVisibleHexes(true); }
function hideSocles() { setVisibleHexes(false); }

export function HexButtonVisibility(initialVisible = getVisibleHexes()) {
    document.getElementById('see-hex')?.addEventListener('click', showSocles);
    document.getElementById('hide-hex')?.addEventListener('click', hideSocles);
    applySoclesVisibility(initialVisible);
}

window.addEventListener('visibleHexesChanged', ({ detail }) => applySoclesVisibility(detail.visibleHexes));
document.addEventListener('hexGridCreated', () => HexButtonVisibility());

export function helperDisplay() {
    const helpDisplay = document.getElementById('help-display');

    if (helpDisplay) {
        helpDisplay.addEventListener('click', function() {
            // Vérifie si l'aide existe déjà
            let globalHelper = document.getElementById('globalhelper');
            if (!globalHelper) {
                const gameContainer = document.getElementById('game-container');

                globalHelper = document.createElement('div');
                globalHelper.className = 'global-help';
                globalHelper.id = 'globalhelper';

                const closeButton = document.createElement('button');
                closeButton.type = 'button';
                closeButton.className = 'close-helper window-close';
                closeButton.id = 'close-helper-button';
                closeButton.setAttribute('aria-label', 'Fermer l’aide');

                const scaleHelper = document.createElement('div');
                scaleHelper.className = 'scale-helper';
                scaleHelper.innerHTML = HelpText();

                // Ajout des éléments à globalHelper
                globalHelper.appendChild(closeButton);
                globalHelper.appendChild(scaleHelper);

                // Ajout à gameContainer
                gameContainer.appendChild(globalHelper);

                // Écouteur pour supprimer globalHelper au clic sur closeButton
                closeButton.addEventListener('click', function() {
                    globalHelper.remove();
                });
            }
        });
    }
}

export function syncAdminPhotoControl(viewControls = document.querySelector('#game-container > .Game-UI > .view-controls')) {
    let button = viewControls?.querySelector('#photomod');
    if (!document.body.classList.contains('admin-level-active')) {
        document.body.removeAttribute('data-photomod');
        button?.remove();
        return;
    }
    if (!viewControls) return;

    if (!button) {
        button = document.createElement('button');
        button.type = 'button';
        button.id = 'photomod';
        button.className = 'picto-ui';
        button.setAttribute('aria-label', 'Photomod');
        button.innerHTML = `
            <svg aria-hidden="true" viewBox="0 0 32 32" fill="currentColor">
                <path fill-rule="evenodd" d="M4 8h5l2-4h10l2 4h5a3 3 0 0 1 3 3v14a3 3 0 0 1-3 3H4a3 3 0 0 1-3-3V11a3 3 0 0 1 3-3m12 2a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15"/>
                <circle cx="16" cy="17.5" r="5"/>
            </svg>
            <span aria-hidden="true">OFF</span>`;
        button.addEventListener('click', event => {
            event.stopPropagation();
            document.body.toggleAttribute('data-photomod');
            updatePhotoButton(button);
        });
    }
    updatePhotoButton(button);
    viewControls.insertBefore(button, viewControls.querySelector('.reset-view-button'));
}

function updatePhotoButton(button) {
    const active = document.body.hasAttribute('data-photomod');
    button.setAttribute('aria-pressed', String(active));
    button.title = active ? 'Photomod OFF – Réafficher l’interface' : 'Photomod – Masquer l’interface';
}

export function LevelUi(){
    const gameContainer = getOrCreateGameContainer();

    // Une seule `.board-ui`, toujours enfant direct de `#game-container`.
    const boardUIs = [...document.querySelectorAll('.board-ui')];
    let boardUI = boardUIs.find((element) => element.parentElement === gameContainer)
        || boardUIs[0]
        || null;
    if (!boardUI) {
        boardUI = document.createElement('div');
        boardUI.className = 'board-ui';
    }
    if (boardUI.parentElement !== gameContainer || gameContainer.firstElementChild !== boardUI) {
        gameContainer.insertBefore(boardUI, gameContainer.firstChild);
    }
    boardUIs.forEach((element) => {
        if (element !== boardUI) element.remove();
    });

    document.querySelectorAll('#help-display').forEach((element) => {
        if (element.parentElement !== boardUI) element.remove();
    });

    let helpButton = boardUI.querySelector(':scope > #help-display');
    if (!helpButton) {
        helpButton = document.createElement('span');
        helpButton.className = 'help-button';
        helpButton.id = 'help-display';
        helpButton.textContent = '?';
        boardUI.appendChild(helpButton);
    }

    // Un seul parent de contrôles de vue, toujours enfant direct de .Game-UI.
    let gameUI = document.querySelector('.Game-UI');
    if (!gameUI) {
        gameUI = document.createElement('div');
        gameUI.className = 'Game-UI';
        gameContainer.appendChild(gameUI);
    }

    let viewControls = gameUI.querySelector(':scope > .view-controls');
    if (!viewControls) {
        viewControls = document.createElement('div');
        viewControls.className = 'view-controls';
        gameUI.appendChild(viewControls);
    }

    // Nettoyage défensif : aucun autre .view-controls ne doit survivre ailleurs.
    document.querySelectorAll('.view-controls').forEach(other => {
        if (other === viewControls) return;

        other.querySelectorAll('.seehex-button, .hidehex-button, .reset-view-button')
            .forEach(control => {
                if (!viewControls.querySelector(`.${control.classList[0]}`)) {
                    viewControls.appendChild(control);
                }
            });

        other.remove();
    });

    if (!viewControls.querySelector('.seehex-button')) {
        const seeHexButton = document.createElement('div');
        seeHexButton.id = 'see-hex';
        seeHexButton.className = 'seehex-button';
        seeHexButton.alt = 'voir les hexagones';

        const seeHexIcon = document.createElement('div');
        seeHexIcon.className = 'seeHex picto-ui';
        seeHexButton.appendChild(seeHexIcon);

        viewControls.appendChild(seeHexButton);
    }

    if (!viewControls.querySelector('.hidehex-button')) {
        const hideHexButton = document.createElement('div');
        hideHexButton.id = 'hide-hex';
        hideHexButton.className = 'hidehex-button';
        hideHexButton.alt = 'masquer les hexagones';

        const hideHexIcon = document.createElement('div');
        hideHexIcon.className = 'hideHex picto-ui';
        hideHexButton.appendChild(hideHexIcon);

        viewControls.appendChild(hideHexButton);
    }

    createBattleLogUi(boardUI);

    // Ordre fixe dans l'unique parent.
    const seeHexControl = viewControls.querySelector('.seehex-button');
    const hideHexControl = viewControls.querySelector('.hidehex-button');
    const resetViewControl = viewControls.querySelector('.reset-view-button');
    if (seeHexControl) viewControls.appendChild(seeHexControl);
    if (hideHexControl) viewControls.appendChild(hideHexControl);
    if (resetViewControl) viewControls.appendChild(resetViewControl);
    syncAdminPhotoControl(viewControls);

    // Une interface reconstruite doit retrouver exactement l'état normal
    // persisté des socles et de ses contrôles de vue.
    HexButtonVisibility(getVisibleHexes());
    setResetViewButtonVisible(isBoardCameraOffset(document.getElementById('hexGrid')));
}

// Une seule mise à jour pour les deux rochers, uniquement pendant les mouvements de caméra.
let deepParallaxFrame = null;

export function syncDeepParallax(hexGrid) {
    if (deepParallaxFrame !== null) {
        cancelAnimationFrame(deepParallaxFrame);
        deepParallaxFrame = null;
    }
    if (hasBoardCamera(hexGrid)) {
        setResetViewButtonVisible(isBoardCameraOffset(hexGrid));
        return;
    }
    const board = hexGrid.parentElement;
    const rocks = board?.parentElement?.querySelectorAll(':scope > .deepBackground > .deep-vertical');
    if (!rocks?.length) return;
    const ground = hexGrid.querySelector(':scope > .ground');
    if (!ground) return;

    const moving = animation => animation.playState === 'running' &&
        (animation.transitionProperty === 'transform' || animation.transitionProperty === 'top');
    function update() {
        deepParallaxFrame = null;
        if (!ground.isConnected || !rocks[0].isConnected) return;

        // Le bord projeté tient compte de l'inclinaison, de la hauteur et du zoom.
        // Compenser le zoom du panorama pour conserver la proportion du déplacement à l'écran.
        const panorama = rocks[0].parentElement;
        const height = overlayRect(hexGrid, panorama).height;
        if (!height) return;
        const delta = overlayRect(hexGrid, ground).bottom - effectViewport().height * .75;
        const offset = Number((delta * .1 * panorama.offsetHeight / height).toFixed(2));
        const translate = `0px ${offset}px`;
        const active = hexGrid.getAnimations().some(moving) || board.getAnimations().some(moving);
        for (const rock of rocks) {
            if (rock.style.translate !== translate) rock.style.translate = translate;
        }
        if (active) deepParallaxFrame = requestAnimationFrame(update);
    }
    deepParallaxFrame = requestAnimationFrame(update);
}

function setBoardIncline(hexGrid, angle) {
    hexGrid.style.transform = `perspective(2000px) rotateX(${angle}deg)`;
    syncDeepParallax(hexGrid);
}

export function setInitialParallaxValues() {
    if (moveBoardCamera(document.getElementById('hexGrid'), 'intro')) {
        document.querySelectorAll('.hud-ingame, .hex.occupied .socle').forEach(element => {
            element.style.opacity = '0';
            element.style.transition = 'none';
        });
        return;
    }
    // console.log("Définition des valeurs de base dans setInitialParallaxValues");

    document.querySelectorAll('.hud-ingame').forEach(element => {
        element.style.transform = 'rotateX(-75deg) scale(0.8)';
        element.style.transition = 'none';
        element.style.opacity = '0';
        // console.log("hud-ingame : transform = rotateX(-75deg) scale(0.8), opacity = 0");
    });
    document.querySelectorAll('.drag-box').forEach(box => {
        box.style.transform = 'rotateX(-75deg)';
        box.style.transition = 'none';
        // console.log("drag-box : transform = rotateX(-75deg)");
    });
    document.querySelectorAll('.consommable-container').forEach(box => {
        box.style.transform = 'rotateX(-75deg)';
        box.style.transition = 'none';
        // console.log("consommable-container : transform = rotateX(-75deg)");
    });

    const hexGrid = document.querySelector('#hexGrid');
    if (hexGrid) {
        setBoardIncline(hexGrid, 75);
        hexGrid.style.transition = 'none';
        // console.log("hexGrid : transform = perspective(2000px) rotateX(75deg)");
    }

    const backgroundBas = document.querySelector('.foreground');
    if (backgroundBas) {
        backgroundBas.style.transition = 'none';
        backgroundBas.style.top = '50%';
        backgroundBas.style.transform = 'scale(1.1)';
        backgroundBas.style.transformOrigin = 'center center 0px';
        // console.log("foreground : top = 50%, transform = scale(1.1)");
    }

    const board = document.querySelector('.board');
    if (board) {
        board.style.transition = 'none';
        board.style.transform = 'scale(0.65)';
        board.style.top = '10%';
        // console.log("board : top = 10%, transform = scale(0.65)");
    }

    const gameContainer = document.querySelector('#game-container');
    if (gameContainer) {
        gameContainer.style.transform = 'scale(1.3)';
        gameContainer.style.transformOrigin = 'center';
        gameContainer.style.transition = 'none';
        // console.log("#game-container : transform = scale(2.5), transform-origin = center");
    }

    // Initialisation des opacités pour .hex.occupied .socle et .board-ui
    document.querySelectorAll('.hex.occupied .socle').forEach(element => {
        element.style.opacity = '0';
        element.style.transition = 'none';
        // console.log(`${element.className} : opacity = 0`);
    });
	  document.querySelectorAll('.board-ui').forEach(element => {
        element.style.opacity = '1';
        element.style.transition = 'none';
        // console.log(`${element.className} : opacity = 0`);
    });
}

export function loadStageAnimation() {
    // La cinématique de chargement possède la priorité jusqu'à sa fin complète.
    stageLoadingAnimationActive = true;

    const loadingGrid = document.getElementById('hexGrid');
    setTimeout(() => {
        if (!loadingGrid || loadingGrid !== document.getElementById('hexGrid')) return;
        if (!moveBoardCamera(loadingGrid, 'normal', 4000)) animateClassicStage();
        revealStageInterface(loadingGrid);
    }, 1000);
}

function setClassicCameraMotion(grid, foreground) {
    const movement = 'top 4s ease, transform 4s ease';
    grid.style.transition = 'transform 4s ease';
    grid.parentElement.style.transition = movement;
    if (foreground) foreground.style.transition = movement;
}

export function restoreClassicCamera(grid) {
    resetParallaxView({ force: true });
    // Publier la pose à 50° sans interpoler depuis la projection de la caméra 2.
    // Cette lecture n'a lieu qu'au retour en caméra classique.
    void getComputedStyle(grid).transform;
    setClassicCameraMotion(grid, grid.closest('#game-container')?.querySelector(':scope > .foreground'));
    for (const actor of grid.querySelectorAll('.drag-box, .chest-container')) {
        actor.style.transition = 'none';
    }
}

function animateClassicStage() {
    document.querySelectorAll('.hud-ingame').forEach(element => {
        element.style.transition = 'transform 4s ease';
        element.style.transform = 'rotateX(-50deg) scale(0.8)';
    });
    document.querySelectorAll('.drag-box').forEach(box => {
        box.style.transition = 'transform 4s ease';
        box.style.transform = 'rotateX(-50deg)';
    });
    document.querySelectorAll('.consommable-container').forEach(box => {
        box.style.transition = 'transform 4s ease';
        box.style.transform = 'rotateX(-50deg)';
    });

    const hexGrid = document.querySelector('#hexGrid');
    const backgroundBas = document.querySelector('.foreground');
    setClassicCameraMotion(hexGrid, backgroundBas);
    setBoardIncline(hexGrid, 50);
    if (backgroundBas) {
        backgroundBas.style.top = '75%';
        backgroundBas.style.transform = 'scale(1)';
    }

    const board = document.querySelector('.board');
    if (board) {
        board.style.transform = 'scale(0.7)';
        board.style.top = '-8%';
    }

    const gameContainer = document.querySelector('#game-container');
    if (gameContainer) {
        gameContainer.style.transition = 'transform 4s ease';
        gameContainer.style.transform = 'scale(1)';
        gameContainer.style.transformOrigin = 'initial';
    }
}

function revealStageInterface(grid) {
    setTimeout(() => {
        if (grid !== document.getElementById('hexGrid')) return;
        document.querySelectorAll('.hud-ingame').forEach(element => {
            element.style.transition = 'opacity 2s ease';
            element.style.opacity = '1';
        });
        document.querySelectorAll('.hex.occupied .socle, .board-ui').forEach(element => {
            element.style.transition = 'opacity 3s ease';
            element.style.opacity = '1';
        });

        setTimeout(() => {
            if (grid !== document.getElementById('hexGrid')) return;
            document.querySelectorAll('.hud-ingame, .hex.occupied .socle, .board-ui').forEach(element => {
                element.style.transition = '';
            });
            stageLoadingAnimationActive = false;
            if (pendingCinematicViewAfterStageLoad) {
                pendingCinematicViewAfterStageLoad = false;
                requestAnimationFrame(() => {
                    if (grid.isConnected) cinematicView();
                });
            }
        }, 3000);
    }, 2000);
}

let parallaxResetHandler = null;
let parallaxIntermediateHandler = null;
let parallaxWheelTarget = null;
let parallaxWheelHandler = null;
let parallaxEnableTimer = null;

// La cinématique de chargement du niveau reste prioritaire sur cinematicView().
let stageLoadingAnimationActive = false;
let pendingCinematicViewAfterStageLoad = false;

const INTERMEDIATE_PARALLAX = Object.freeze({
    hudRotation: -55,
    dragRotation: -55,
    hexRotation: 55,
    consommablesRotation: -55,
    backgroundTop: 70,
    boardTop: '1%',
    boardScale: 0.675,
    foregroundScale: 1.05
});

function setResetViewButtonVisible(visible) {
    document.querySelectorAll('.reset-view-button').forEach(button => {
        button.style.opacity = visible ? '1' : '0';
        button.style.pointerEvents = visible ? 'auto' : 'none';
    });
}

/**
 * Applique une légère perspective intermédiaire.
 * Le palier de base reste à 50° ; ce palier léger est à 55°.
 *
 * Aucun élément du DOM n'est créé, déplacé ou supprimé ici.
 */
export function cinematicView() {
    if (document.getElementById('loadingScreen') || stageLoadingAnimationActive) {
        pendingCinematicViewAfterStageLoad = true;
        return { deferred: true, reason: 'stage-loading-cinematic' };
    }

    pendingCinematicViewAfterStageLoad = false;

    if (moveBoardCamera(document.getElementById('hexGrid'), 'cinematic', 2000)) {
        setResetViewButtonVisible(true);
        return true;
    }

    document.querySelectorAll('.hud-ingame').forEach(element => {
        element.style.transition = 'transform 2s ease';
    });

    document.querySelectorAll('.drag-box, .chest-container').forEach(element => {
        element.style.transition = 'transform 2s ease';
    });

    document.querySelectorAll('.consommable-container').forEach(element => {
        element.style.transition = 'transform 2s ease';
    });

    const hexGrid = document.querySelector('#hexGrid');
    const backgroundBas = document.querySelector('.foreground');
    const board = document.querySelector('.board');

    if (hexGrid) hexGrid.style.transition = 'transform 2s ease';
    if (backgroundBas) {
    backgroundBas.style.transition =
        'top 2s ease, transform 2s ease';
}
    if (board) board.style.transition = 'top 2s ease, transform 2s ease';

    if (typeof parallaxIntermediateHandler === 'function') {
        return parallaxIntermediateHandler();
    }

    document.querySelectorAll('.hud-ingame').forEach(element => {
        element.style.transform = `rotateX(${INTERMEDIATE_PARALLAX.hudRotation}deg) scale(0.8)`;
    });

    document.querySelectorAll('.drag-box, .chest-container').forEach(element => {
        element.style.transform = `rotateX(${INTERMEDIATE_PARALLAX.dragRotation}deg)`;
    });

    document.querySelectorAll('.consommable-container').forEach(element => {
        element.style.transform = `rotateX(${INTERMEDIATE_PARALLAX.consommablesRotation}deg)`;
    });

    if (hexGrid) {
        setBoardIncline(hexGrid, INTERMEDIATE_PARALLAX.hexRotation);
    }

    if (backgroundBas) {
        backgroundBas.style.top = `${INTERMEDIATE_PARALLAX.backgroundTop}%`;
        backgroundBas.style.transform = `scale(${INTERMEDIATE_PARALLAX.foregroundScale})`;
        backgroundBas.style.transformOrigin = 'center';
    }

    if (board) {
        board.style.top = INTERMEDIATE_PARALLAX.boardTop;
        board.style.transform = `scale(${INTERMEDIATE_PARALLAX.boardScale})`;
    }

    const gameContainer = document.querySelector('#game-container');

    if (gameContainer) {
        gameContainer.style.transform = 'scale(1)';
        gameContainer.style.transformOrigin = 'initial';
    }

    setResetViewButtonVisible(true);
    return true;
}
/**
 * Restaure la vue de jeu au palier de perspective normal.
 *
 * Valeurs de base :
 * - HUD / drag / consommables : rotateX(-50deg)
 * - hexGrid : perspective(2000px) rotateX(50deg)
 * - foreground : top 75%, scale(1)
 * - board : top -8%, scale(0.7)
 * - game-container : scale(1)
 *
 * Si parallaxEffect() est déjà actif, ses variables internes sont également
 * remises à zéro afin que la molette reparte exactement de ce palier.
 */
export function resetParallaxView({ force = false } = {}) {
    if (!force && (document.getElementById('loadingScreen') || stageLoadingAnimationActive)) {
        // L'event s'est terminé avant la fin du chargement :
        // on laisse la cinématique de stage finir normalement à 50°.
        pendingCinematicViewAfterStageLoad = false;
        return {
            deferred: true,
            reason: 'stage-loading-cinematic'
        };
    }

    pendingCinematicViewAfterStageLoad = false;

    if (moveBoardCamera(document.getElementById('hexGrid'), 'normal', force ? 0 : 500)) {
        setResetViewButtonVisible(false);
        return true;
    }

    if (typeof parallaxResetHandler === 'function') {
        return parallaxResetHandler();
    }

    // Fallback : permet au bouton de restaurer la vue même si
    // parallaxEffect() n'a pas encore installé son handler interne.
    document.querySelectorAll('.hud-ingame').forEach(element => {
        element.style.transform = 'rotateX(-50deg) scale(0.8)';
    });

    document
        .querySelectorAll('.drag-box, .chest-container')
        .forEach(element => {
            element.style.transform = 'rotateX(-50deg)';
        });

    document
        .querySelectorAll('.consommable-container')
        .forEach(element => {
            element.style.transform = 'rotateX(-50deg)';
        });

    const hexGrid = document.querySelector('#hexGrid');
    if (hexGrid) {
        setBoardIncline(hexGrid, 50);
    }

    const backgroundBas = document.querySelector('.foreground');
    if (backgroundBas) {
        backgroundBas.style.top = '75%';
        backgroundBas.style.transform = 'scale(1)';
        backgroundBas.style.transformOrigin = 'center';
    }

    const board = document.querySelector('.board');
    if (board) {
        board.style.top = '-8%';
        board.style.transform = 'scale(0.7)';
    }

    const gameContainer = document.querySelector('#game-container');
    if (gameContainer) {
        gameContainer.style.transform = 'scale(1)';
        gameContainer.style.transformOrigin = 'initial';
    }

    setResetViewButtonVisible(false);
    return true;
}

export function parallaxEffect({ applyInitialState = true, enableDelay = 6000 } = {}) {

    const hexGrid = document.querySelector('#hexGrid');
    const board = document.querySelector('.board');

    // Le premier plan peut être remplacé ou absent après un changement de biome.
    const setForegroundStyles = styles => {
        const foreground = board.closest('#game-container')?.querySelector(':scope > .foreground');
        if (foreground) Object.assign(foreground.style, styles);
    };

    if (hexGrid && board) {

        detachParallaxControls();

        if (applyInitialState) setInitialParallaxValues();

        const BASE_HUD_ROTATION = -50;
        const BASE_DRAG_ROTATION = -50;
        const BASE_HEX_ROTATION = 50;
        const BASE_CONSUMMABLE_ROTATION = -50;
        const BASE_BACKGROUND_TOP = 75;

        let hudIngameRotation = BASE_HUD_ROTATION;
        let dragBoxRotation = BASE_DRAG_ROTATION;
        let hexGridRotation = BASE_HEX_ROTATION;
        let consommablesRotation = BASE_CONSUMMABLE_ROTATION;

        const minRotation = -75;
        const maxRotation = -10;
        const minHexGridRotation = 10;
        const maxHexGridRotation = 75;

        let backgroundBasTop = BASE_BACKGROUND_TOP;

        const applyTransformations = () => {

            document.querySelectorAll('.hud-ingame').forEach(element => {
                element.style.transform =
                    `rotateX(${hudIngameRotation}deg) scale(0.8)`;
            });

            document
                .querySelectorAll('.drag-box, .chest-container')
                .forEach(element => {
                    element.style.transform =
                        `rotateX(${dragBoxRotation}deg)`;
                });

            document
                .querySelectorAll('.consommable-container')
                .forEach(element => {
                    element.style.transform =
                        `rotateX(${consommablesRotation}deg)`;
                });

            setBoardIncline(hexGrid, hexGridRotation);

            setForegroundStyles({
                top: `${backgroundBasTop}%`,
                transform: backgroundBasTop >= 75 && backgroundBasTop <= 90 ? 'scale(1)' : 'scale(1.1)',
                transformOrigin: 'center'
            });

            if (backgroundBasTop > 90) {
                board.style.top = '-20%';
            } else if (backgroundBasTop >= 75) {
                board.style.transform = 'scale(0.7)';
                board.style.top = '-8%';
            } else {
                board.style.transform = 'scale(0.65)';
                board.style.top = '10%';
            }
        };

        // Palier intermédiaire.
        parallaxIntermediateHandler = () => {

            hudIngameRotation = INTERMEDIATE_PARALLAX.hudRotation;
            dragBoxRotation = INTERMEDIATE_PARALLAX.dragRotation;
            hexGridRotation = INTERMEDIATE_PARALLAX.hexRotation;
            consommablesRotation = INTERMEDIATE_PARALLAX.consommablesRotation;
            backgroundBasTop = INTERMEDIATE_PARALLAX.backgroundTop;

            document.querySelectorAll('.hud-ingame').forEach(element => {
                element.style.transform =
                    `rotateX(${hudIngameRotation}deg) scale(0.8)`;
            });

            document
                .querySelectorAll('.drag-box, .chest-container')
                .forEach(element => {
                    element.style.transform =
                        `rotateX(${dragBoxRotation}deg)`;
                });

            document
                .querySelectorAll('.consommable-container')
                .forEach(element => {
                    element.style.transform =
                        `rotateX(${consommablesRotation}deg)`;
                });

            setBoardIncline(hexGrid, hexGridRotation);

            setForegroundStyles({
                top: `${backgroundBasTop}%`,
                transform: `scale(${INTERMEDIATE_PARALLAX.foregroundScale})`,
                transformOrigin: 'center'
            });

            board.style.top = INTERMEDIATE_PARALLAX.boardTop;

            board.style.transform =
                `scale(${INTERMEDIATE_PARALLAX.boardScale})`;

            const gameContainer = document.querySelector('#game-container');

            if (gameContainer) {
                gameContainer.style.transform = 'scale(1)';
                gameContainer.style.transformOrigin = 'initial';
            }

            setResetViewButtonVisible(true);

            return true;
        };

        // Reset du palier normal.
        parallaxResetHandler = () => {

            hudIngameRotation = BASE_HUD_ROTATION;
            dragBoxRotation = BASE_DRAG_ROTATION;
            hexGridRotation = BASE_HEX_ROTATION;
            consommablesRotation = BASE_CONSUMMABLE_ROTATION;
            backgroundBasTop = BASE_BACKGROUND_TOP;

            applyTransformations();

            const gameContainer = document.querySelector('#game-container');

            if (gameContainer) {
                gameContainer.style.transform = 'scale(1)';
                gameContainer.style.transformOrigin = 'initial';
            }

            setResetViewButtonVisible(false);

            return true;
        };

        if (!hasBoardCamera(hexGrid)) {
            board.style.transition = 'top 2s ease, transform 2s ease';
            setForegroundStyles({ transition: 'top 2s ease, transform 2s ease' });
        }

        let parallaxEnabled = false;

        const handleWheelEvent = event => {

            if (!parallaxEnabled) return;

            if (hasBoardCamera(hexGrid)) {
                if (!event.deltaY || event.ctrlKey) return;
                event.preventDefault();
                stepBoardCamera(hexGrid, event.deltaY, event.deltaMode);
                setResetViewButtonVisible(isBoardCameraOffset(hexGrid));
                return;
            }
            if (!hexGrid.contains(event.target)) return;
            event.preventDefault();

            if (event.deltaY > 0) {

                if (
                    hudIngameRotation > minRotation &&
                    dragBoxRotation > minRotation &&
                    hexGridRotation < maxHexGridRotation
                ) {

                    hudIngameRotation = Math.max(
                        hudIngameRotation - 1,
                        minRotation
                    );

                    consommablesRotation = Math.max(
                        consommablesRotation - 1,
                        minRotation
                    );

                    dragBoxRotation = Math.max(
                        dragBoxRotation - 1,
                        minRotation
                    );

                    hexGridRotation = Math.min(
                        hexGridRotation + 1,
                        maxHexGridRotation
                    );

                    backgroundBasTop = Math.max(
                        backgroundBasTop - 1,
                        45
                    );
                }

            } else if (event.deltaY < 0) {

                if (
                    hudIngameRotation < maxRotation &&
                    dragBoxRotation < maxRotation &&
                    hexGridRotation > minHexGridRotation
                ) {

                    hudIngameRotation = Math.min(
                        hudIngameRotation + 1,
                        maxRotation
                    );

                    consommablesRotation = Math.min(
                        consommablesRotation + 1,
                        maxRotation
                    );

                    dragBoxRotation = Math.min(
                        dragBoxRotation + 1,
                        maxRotation
                    );

                    hexGridRotation = Math.max(
                        hexGridRotation - 1,
                        minHexGridRotation
                    );

                    backgroundBasTop = Math.min(
                        backgroundBasTop + 1,
                        100
                    );
                }
            }

            if (hexGridRotation === BASE_HEX_ROTATION) {

                hudIngameRotation = BASE_HUD_ROTATION;
                dragBoxRotation = BASE_DRAG_ROTATION;
                consommablesRotation = BASE_CONSUMMABLE_ROTATION;
                backgroundBasTop = BASE_BACKGROUND_TOP;
            }

            applyTransformations();

            setResetViewButtonVisible(
                hexGridRotation !== BASE_HEX_ROTATION
            );
        };

        parallaxWheelTarget = board.closest('.board-global') || hexGrid;
        parallaxWheelHandler = handleWheelEvent;

        parallaxWheelTarget.addEventListener(
            'wheel',
            parallaxWheelHandler,
            { passive: false, capture: true }
        );

        const enableControls = () => {

            document
                .querySelectorAll('.drag-box, .chest-container')
                .forEach(element => {
                    element.style.transition = 'none';
                });

            parallaxEnabled = true;

            setResetViewButtonVisible(isBoardCameraOffset(hexGrid));

            parallaxEnableTimer = null;

        };
        if (enableDelay > 0) parallaxEnableTimer = setTimeout(enableControls, enableDelay);
        else enableControls();

    } else {

        console.error(
            'One or more elements could not be found in the DOM.'
        );
    }
}

function detachParallaxControls() {
    parallaxWheelTarget?.removeEventListener('wheel', parallaxWheelHandler, true);
    parallaxWheelTarget = parallaxWheelHandler = null;
    parallaxResetHandler = parallaxIntermediateHandler = null;
    clearTimeout(parallaxEnableTimer);
    parallaxEnableTimer = null;
}

window.addEventListener('stageInterfaceClosing', () => {
    releaseBoardCamera(document.getElementById('hexGrid'));
    detachParallaxControls();
    if (deepParallaxFrame !== null) cancelAnimationFrame(deepParallaxFrame);
    deepParallaxFrame = null;
    stageLoadingAnimationActive = pendingCinematicViewAfterStageLoad = false;
});

/**
 * Réinstalle la molette sur la grille actuellement présente dans le DOM et
 * restaure immédiatement le palier normal, sans rejouer l'animation de stage.
 */
export function restoreParallaxViewAndControls() {
    parallaxEffect({ applyInitialState: false, enableDelay: 0 });
    return resetParallaxView({ force: true });
}

export { isRegenKey, toNonNegInt } from '../entities/lifeReserve.js';

if (typeof window !== "undefined") {
  window.showGamePopupMessage = showGamePopupMessage;
  window.addEventListener('entityStatsGained', ({ detail }) => showStatGainFeedback(detail?.entity, detail?.gains));
}

export { showHealingFeedback, EffectMessage } from '../rendering/effectFeedback.js';

export { dismissGamePopups, showGamePopupMessage } from './popups.js';

export { adjustFontSize } from '../rendering/textLayout.js';

export { showStatGainFeedback, showStatGainsFromDiff } from '../rendering/statFeedback.js';

export { goldTitle, toRoman } from '../rendering/textLayout.js';

// The scene announces creation; inspection owns its interactive listeners.
window.addEventListener('entitySceneCreated', toggleScanEntityListener);
