import { EntityNewGameStarter, initializeArmyConfig, ResetGameStages, ResetEntitesB, ResetXp, ResetGameDay } from './armySetup.js';
import { detectPageReload, markPageLoaded, getOrCreateWorldMapID } from '../storage/gameSession.js';
import { ensureGameShell, layoutGameShell, scheduleGameLayout } from './viewport.js';
import { mountCompositionButton, closeComposition } from './composition.js';
import { createPlayerMenuButton } from './playerMenu.js';
import { preparePlayerMenu, syncCodexShortcut } from './navigation.js';

import { gameStorage as localStorage } from "../storage/sessionStorage.js";
import { cachedResourceUrl } from '../data/loaderList.js';

import { canRecoverWorldMap, recoverWorldMap, resetFullGame } from '../app/state.js';
import { loadPlayerInfo, savePlayerInfo } from '../storage/playerState.js';

import { loadFromLocalStorage, saveToLocalStorage } from '../storage/valueStorage.js';

import { hideCombatAttackControlPanel } from './attacks.js';

import { createSoundControls } from "../rendering/sound.js";

import { clearItemDescriptions, setLastDraggedItemId } from '../items/itemManager.js';
import { resetParallaxView, createBattleLogUi } from './display.js';
import { dismissGamePopups, showGamePopupMessage } from './popups.js';
import {
  getBattleLogsIndex,
  renderBattleBookList,
  renderBattleBookReport,
  clearAllBattleLogs,
} from "../combat/journal.js";
import { endDragHelperCleanup } from "./drag.js";
import { closeAttackEssenceSocketPopups } from "../items/essences.js";
import { getStageAccess, refreshStageAccess, requireSafeMenuAccess } from '../app/stageAccess.js';
import { createBattleSatchelView, PlayerInventory, MapShop } from './inventory.js';

import { PlayerEssenceur } from "./essences.js";
import { mountEntityCodexButton, PlayerArmyCodex } from './codex/index.js';

import { updateDayValue, updateExperienceDisplay } from '../rendering/playerCounters.js';

const isTouchScreen = () => window.matchMedia('(pointer: coarse)').matches;
let landscapeLockPending = false;
let landscapeLockAttempted = false;
async function requestLandscapeLock() {
    if (!isTouchScreen() || landscapeLockPending || typeof screen.orientation?.lock !== 'function') return;
    landscapeLockPending = true;
    landscapeLockAttempted = true;
    try {
        if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
            await document.documentElement.requestFullscreen();
        }
        await screen.orientation.lock('landscape');
    } catch {
        // CSS rotation already displays the landscape frame when native locking is unavailable.
    } finally {
        landscapeLockPending = false;
        scheduleGameLayout();
    }
}

function createGameContainer() {
    document.body.classList.add('game-viewport');
    const shell = ensureGameShell();
    let gameWindows = document.getElementById('game-windows');
    if (!gameWindows) {
        gameWindows = document.createElement('div');
        gameWindows.id = 'game-windows';
    }
    if (gameWindows.parentElement !== shell) shell.prepend(gameWindows);
    let gameHelper = document.querySelector('.Game-helper');
    if (!gameHelper) {
        gameHelper = document.createElement('div');
        gameHelper.className = 'Game-helper';
    }
    if (gameHelper.parentElement !== shell) shell.append(gameHelper);

    let gameContainer = gameWindows.querySelector(':scope > #game-container');

    if (!gameContainer) {
        const misplacedContainer = document.getElementById('game-container');

        if (misplacedContainer) {
            gameWindows.appendChild(misplacedContainer);
            gameContainer = misplacedContainer;
        } else {
            gameContainer = document.createElement('div');
            gameContainer.id = 'game-container';
            gameWindows.appendChild(gameContainer);
        }
    }

    // Une seule worldmap, uniquement dans #game-container.
    let worldmap = gameContainer.querySelector(':scope > .worldmap');
    if (!worldmap) {
        worldmap = document.createElement('img');
        worldmap.src = cachedResourceUrl('./media/worldmap.jpg');
        worldmap.classList.add('worldmap');
        gameContainer.prepend(worldmap);
    }

    layoutGameShell();
    return gameContainer;
}

const gameUI = document.querySelector('.Game-UI');

function GameUi() {

    if (loadFromLocalStorage('playerInfo.json', {}).battleSlotCount == null) savePlayerInfo(loadPlayerInfo());

    const GameContainer = document.querySelector('#game-container');
    if (!GameContainer) {
        console.error("⚠️ Erreur : '#game-container' est introuvable !");
        return;
    }

    // Vérifier ou créer .Game-UI dans son parent canonique.
    let GameUI = GameContainer.querySelector(':scope > .Game-UI');

    if (!GameUI) {
        const misplacedGameUI = document.querySelector('.Game-UI');

        if (misplacedGameUI) {
            GameContainer.appendChild(misplacedGameUI);
            GameUI = misplacedGameUI;
        } else {
            GameUI = document.createElement('div');
            GameUI.className = 'Game-UI';
            GameContainer.appendChild(GameUI);
        }
    }

    // Supprimer les anciens éléments pour éviter la duplication
    const bar = playerBar(GameUI);
    const oldScoringUI = bar.querySelector('.scoring-ui');
    const adminResetLevelButton = document.getElementById('admin-reset-level-button');
    if (oldScoringUI) oldScoringUI.remove();

    // Création du scoring
    const scoringUiDiv = document.createElement('div');
    scoringUiDiv.className = 'scoring-ui';

	const xpPic = document.createElement('div');
    xpPic.className = 'scoring-experience';

    const xpimg1 = document.createElement('img');
    xpimg1.src = cachedResourceUrl('./media/assets/ui/experience-01.png');
    xpimg1.className = 'experience-01';

    const xpimg2 = document.createElement('img');
    xpimg2.src = cachedResourceUrl('./media/assets/ui/experience-02.png');
    xpimg2.className = 'experience-02';

    const scoringDiv = document.createElement('div');
    scoringDiv.className = 'scoring';
    scoringDiv.id = 'score';

    xpPic.appendChild(xpimg1);
    xpPic.appendChild(xpimg2);
    scoringUiDiv.appendChild(xpPic);
    scoringUiDiv.appendChild(scoringDiv);
    if (adminResetLevelButton) scoringUiDiv.appendChild(adminResetLevelButton);
    createDayCounter(bar);
    bar.appendChild(scoringUiDiv);
    if (document.querySelector('.board-ui')) createBattleLogUi();

    // Groupe unique des contrôles de vue : voir les hex, masquer les hex,
    // restaurer la perspective.
    let viewControls = GameUI.querySelector(':scope > .view-controls');
    if (!viewControls) {
        viewControls = document.createElement('div');
        viewControls.className = 'view-controls';
        GameUI.appendChild(viewControls);
    }

    // Garantit qu'il n'existe qu'un seul groupe, sous .Game-UI.
    document.querySelectorAll('.view-controls').forEach(other => {
        if (other === viewControls) return;

        other.querySelectorAll('.seehex-button, .hidehex-button, .reset-view-button')
            .forEach(control => {
                const className = control.classList[0];
                if (!viewControls.querySelector(`.${className}`)) {
                    viewControls.appendChild(control);
                }
            });

        other.remove();
    });

    if (!viewControls.querySelector('.reset-view-button')) {
        createResetViewButton(viewControls);
    }

    // Le reset de perspective doit toujours être tout à droite.
    const resetViewControl = viewControls.querySelector('.reset-view-button');
    if (resetViewControl) {
        viewControls.appendChild(resetViewControl);
    }

    createSettingsMenu();
    syncStagePlayerInterface();
}

const restrictedMenuSelectors = '.inventory-interface, .shop-interface, .essenceur-interface, .army-codex-list, .codex-entity-scan, #battle-book-window, .attack-essence-popup';

function closeStagePlayerMenus() {
    closeComposition();
    closeAttackEssenceSocketPopups();
    clearItemDescriptions();
    dismissGamePopups();
    endDragHelperCleanup();
    setLastDraggedItemId(null);
    document.querySelectorAll(`${restrictedMenuSelectors}, .stat-hover`).forEach(node => node.remove());
    document.querySelectorAll('.menu-map-container:empty').forEach(node => node.remove());
    syncCodexShortcut();
}

// Formation temporarily owns this same group, including the live counters.
function playerBar(host) {
    let bar = host.querySelector(':scope > .player-bar') || document.querySelector('#composition-menu > .player-bar');
    if (!bar) {
        bar = document.createElement('div');
        bar.className = 'player-bar';
        host.append(bar);
    }
    return bar;
}

function syncStagePlayerInterface() {
    const access = getStageAccess();
    syncMapRecovery(access);
    const host = document.querySelector('.Game-UI');
    const existingBag = document.querySelector('.battle-satchel--combat');
    const bagWasRevealedInStage = Boolean(existingBag && access.inStage);
    const showBag = host && !access.unavailable && !document.getElementById('loadingScreen')
        && (access.battleActive || bagWasRevealedInStage);
    if (showBag) {
        const bag = existingBag || createBattleSatchelView(true);
        if (bag.parentElement !== host) host.appendChild(bag);
        if (!existingBag) bag.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 2000, easing: 'ease' });
    } else existingBag?.remove();
    if (!host) return;
    const bar = playerBar(host);
    let icons = bar.querySelector('.menu-player-icons');
    const refreshCounters = !bar.querySelector('.scoring')?.hasChildNodes() || (access.menusAllowed && !icons);
    if (!access.menusAllowed) {
        icons?.remove();
        closeStagePlayerMenus();
    } else {
        if (!icons) {
            icons = document.createElement('nav');
            icons.className = 'menu-player-icons';
            icons.setAttribute('aria-label', 'Menu du joueur');
            bar.appendChild(icons);
        }
        if (!icons.querySelector('.shop-icon')) MapShop(icons);
        if (!icons.querySelector('.player-inventory-icon')) PlayerInventory(icons);
        if (!icons.querySelector('.essenceur-icon')) PlayerEssenceur(icons);
        if (!icons.querySelector('.battle-book-icon')) createBattleBook(icons);
        if (!icons.querySelector('.composition-icon')) mountCompositionButton(icons);
        if (!icons.querySelector('.entity-codex-icon')) mountEntityCodexButton(icons);
        if (!icons.querySelector('.army-codex-icon')) PlayerArmyCodex(icons);
    }
    if (refreshCounters) {
        updateExperienceDisplay();
        updateDayValue(bar.querySelector('.day-value'));
    }
}

function createResetViewButton(parent) {
    const button = document.createElement('div');

   button.className = 'reset-view-button picto-ui';
    button.style.opacity = '0';
    button.style.transition = 'opacity 180ms ease';
    button.style.pointerEvents = 'none';
    const resetView = () => resetParallaxView();
    button.addEventListener('click', resetView);
    button.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            resetView();
        }
    });

    parent.appendChild(button);
}

function createBattleBook(menuIcons) {
    if (!getStageAccess().menusAllowed) return;
    const battleBookIcon = createPlayerMenuButton('battle-book-icon', 'Journal',
        './media/assets/ui/picto-battle-book.svg', 'Journal des combats');
    battleBookIcon.id = 'battle-book-display';
    battleBookIcon.addEventListener('click', toggleBattleBookWindow);
    menuIcons.append(battleBookIcon);
}

function toggleBattleBookWindow() {
    let existingWindow = document.getElementById('battle-book-window');

    if (existingWindow) {
        existingWindow.remove();
        return;
    }

    createBattleBookWindow({
        openLastBattleLog: true
    });
}

function createBattleBookWindow(options = {}) {
    if (!requireSafeMenuAccess()) return;
    const {
        openLastBattleLog = false
    } = options;

    const gameUI = document.querySelector('.Game-helper');

    if (!gameUI) {
        console.warn("Aucune div .Game-UI trouvée pour BattleBook.");
        return;
    }

    preparePlayerMenu('battle-book-window');
    const battleBookWindow = document.createElement('div');
    battleBookWindow.id = 'battle-book-window';
    battleBookWindow.className = 'battle-book-window';

    battleBookWindow.innerHTML = `
        <button type="button" class="close-helper window-close" id="close-battle-book-button" aria-label="Fermer le journal"></button>

        <div class="battle-book-content">
            <div class="battle-book-left-column">
                <div class="battle-book-title">Journaux</div>
                <div class="battle-book-list"></div>
            </div>

            <div class="battle-book-right-column">
                <div class="battle-book-title">Rapport</div>
                <div class="battle-book-report-content">
                    Sélectionnez un journal.
                </div>
            </div>
        </div>
    `;

    gameUI.appendChild(battleBookWindow);

    document
        .getElementById('close-battle-book-button')
        .addEventListener('click', () => {
            battleBookWindow.remove();
        });

    renderBattleBookList();

    if (openLastBattleLog) {
        openLastBattleLogReport();
    }
}

function openLastBattleLogReport() {
    const index = getBattleLogsIndex();

    if (!index?.logs?.length) return;

    const lastLog = index.logs[index.logs.length - 1];

    renderBattleBookReport(lastLog.key);

    const lastButton = document.querySelector(
        `.battle-book-log-item[data-log-key="${lastLog.key}"]`
    );

    if (lastButton) {
        lastButton.classList.add('active');
    }
}

function createDayCounter(GameUI) {
    const currentDay = Number.parseInt(localStorage.getItem('gameDay'), 10) || 1;

    const dayCounters = [...GameUI.querySelectorAll(':scope > .day-counter')];
    const dayCounter = dayCounters[0] || document.createElement('div');
    dayCounter.className = 'day-counter';
    dayCounters.slice(1).forEach((element) => element.remove());
    dayCounter.replaceChildren();

    // si tu veux garder ton inline style de transition
    dayCounter.style.transition = 'opacity 0.8s, transform 0.8s';
    dayCounter.style.opacity = '1';
    dayCounter.style.transform = 'scale(1)';

    const daySigil = document.createElement('div');
    daySigil.className = 'day-sigil';

    const dayStack = document.createElement('div');
    dayStack.className = 'day-stack';

    const dayLabel = document.createElement('div');
    dayLabel.className = 'day-label';
    dayLabel.textContent = 'Jour';

    const dayValue = document.createElement('div');
    dayValue.className = 'day-value';
    dayValue.textContent = String(currentDay);

    dayStack.appendChild(dayLabel);
    dayStack.appendChild(dayValue);

    dayCounter.appendChild(daySigil);
    dayCounter.appendChild(dayStack);

    GameUI.appendChild(dayCounter);
}

const updateNicknameInBrowser = (id, nickname) => {
    // Trouver l'entité dans selectedArmyA
    const selectedArmy = Array.isArray(window.selectedArmyA)
        ? window.selectedArmyA
        : [];
    const entity = selectedArmy.find(ent => ent.id === id);
    if (entity) {
        // Mettre à jour uniquement le nickname
        entity.nickname = nickname;
        console.log(`Surnom mis à jour : ${entity.name} est maintenant "${entity.nickname}"`, entity);

        // Sauvegarder selectedArmyA directement dans le localStorage
        saveToLocalStorage('selectedArmyA', selectedArmy);

        console.log('Nickname mis à jour et sauvegardé dans le localStorage.');
    } else {
        console.warn(`Aucune entité trouvée avec l'ID ${id}.`);
    }
};

function playLoadingAnimation(type) {
    localStorage.setItem('loadingAnimation', type);
    createBlackOverlay(type); // On peut passer le type pour adapter le comportement
    window.location.reload();
}

function triggerAnimation(type) {
    const settings = {
        newgame: {
            showSkull: true,
            showAbandon: true,
            abandonText: 'Nouvelle partie',
            abandonDelay: 1500
        },
        reset: {
            showSkull: false,
            showAbandon: true,
            abandonText: 'Partie abandonnée',
            abandonDelay: 500 // plus rapide pour le reset
        },
        gameover: {
            showSkull: true,
            showAbandon: false
        }
        // Tu peux ajouter ici autant de types que tu veux
    };

    const config = settings[type];

    if (!config) {
        console.warn('Type d’animation inconnu :', type);
        return;
    }

    if (config.showSkull) createSkullElement();
    if (config.showAbandon) createAbandonMessage(config.abandonText, config.abandonDelay);
}

function createBlackOverlay(type) {
    const overlay = document.createElement('div');
    overlay.id = 'black-overlay';
    ensureGameShell().appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add('fade-in'));

    const baseDuration = (type === 'reset') ? 3000 : 9000;

    setTimeout(() => overlay.classList.remove('fade-in'), baseDuration);
    setTimeout(() => overlay.remove(), baseDuration + 3000);
}

function createSkullElement() {
    const skull = document.createElement('div');
    skull.id = 'skull-animation';
    ensureGameShell().appendChild(skull);

    requestAnimationFrame(() => skull.classList.add('fade-in'));

    setTimeout(() => {
        skull.classList.remove('fade-in');
        skull.classList.add('fade-out');
    }, 3500);

    setTimeout(() => skull.remove(), 8500);
}

function createAbandonMessage(text = 'Partie abandonnée', delay = 1500) {
    const abandonMsg = document.createElement('div');
    abandonMsg.className = 'abandon-message';
    abandonMsg.textContent = text;
    ensureGameShell().appendChild(abandonMsg);

    setTimeout(() => abandonMsg.classList.add('fade-in'), delay);
    setTimeout(() => abandonMsg.classList.remove('fade-in'), delay + 2500);
    setTimeout(() => abandonMsg.remove(), delay + 4500);
}

async function requestMapRecovery(event) {
    const button = event.currentTarget;
    const menu = button.closest('.settings-menu');
    if (menu) {
        const confirmed = await showGamePopupMessage({
            mode: 'manual', key: 'stage-recovery', tone: 'warning',
            title: 'Niveau bloqué ?',
            message: 'Revenir à la carte interrompra le niveau. Les actions non sauvegardées seront perdues.',
            actions: [{ label: 'Annuler', value: false }, { label: 'Retour à la carte', value: true, primary: true }],
            focusSelector: 'button',
        });
        if (!confirmed || !button.isConnected) return;
    }
    try {
        recoverWorldMap();
    } catch (error) {
        console.error('Retour à la carte impossible', error);
        showGamePopupMessage({ tone: 'warning', title: 'Retour à la carte impossible', message: error.message });
    }
}

// Un échec explicite expose directement le bouton, même sans écran de
// chargement. Un blocage silencieux reste récupérable dans les réglages.
function syncMapRecovery(access) {
    const master = document.querySelector('#game-shell > .master-menu');
    if (!master) return;
    let button = master.querySelector('.stage-return-map');
    if (!canRecoverWorldMap()) {
        button?.remove();
        return;
    }
    const parent = access.unavailable && !access.loading ? master : master.querySelector('.settings-menu');
    if (!parent) return;
    if (!button) {
        button = document.createElement('button');
        button.type = 'button';
        button.className = 'stage-return-map';
        button.textContent = 'Retour à la carte';
        button.addEventListener('click', requestMapRecovery);
    }
    if (button.parentElement !== parent) parent.append(button);
}

function createSettingsMenu() {
    let masterMenu = document.querySelector('#game-shell > .master-menu');
    if (!masterMenu) {
        masterMenu = document.createElement('div');
        masterMenu.className = 'master-menu';
        ensureGameShell().appendChild(masterMenu);
    }

    let settingsIcon = masterMenu.querySelector(':scope > .settings-icon');
    if (!settingsIcon) {
        settingsIcon = document.createElement('button');
        settingsIcon.type = 'button';
        settingsIcon.setAttribute('aria-label', 'Réglages');
        settingsIcon.className = 'settings-icon';
        masterMenu.appendChild(settingsIcon);
    }

    let settingsMenu = masterMenu.querySelector(':scope > .settings-menu');

    if (!settingsMenu) {
        settingsMenu = document.createElement('div');
        settingsMenu.className = 'settings-menu';
        settingsMenu.style.display = 'none';

        const closeButton = document.createElement('button');
        closeButton.type = 'button';
        closeButton.setAttribute('aria-label', 'Fermer les paramètres');
        closeButton.className = 'settings-menu-close window-close';
        closeButton.onclick = () => {
            const currentMenu = document.querySelector('#game-shell > .master-menu > .settings-menu');
            if (currentMenu) currentMenu.style.display = 'none';
        };

        settingsMenu.appendChild(closeButton);

        const options = [
            { text: 'Nouvelle partie', id: 'new-game' },
            { text: 'Charger une partie', id: 'load-game' },
        ];

        options.forEach(option => {
            const optionButton = document.createElement('div');
            optionButton.className = 'option-button';
            optionButton.id = option.id;
            optionButton.innerText = option.text;
            settingsMenu.appendChild(optionButton);
        });

        createSoundControls(settingsMenu);
        masterMenu.appendChild(settingsMenu);
    }

    // Le plateau et .Game-UI peuvent être absents pendant la transition.
    settingsIcon.onclick = () => {
        closeAttackEssenceSocketPopups();
        const currentMenu = masterMenu.querySelector(':scope > .settings-menu') || createSettingsMenu();
        syncMapRecovery(getStageAccess());
        currentMenu.style.display = currentMenu.style.display === 'none' ? 'flex' : 'none';
    };
    return settingsMenu;
}

export {
  detectPageReload,
  markPageLoaded,
  createGameContainer,
  getOrCreateWorldMapID,
  GameUi,
  closeStagePlayerMenus,
  syncStagePlayerInterface,
  createResetViewButton,
  createBattleBook,
  EntityNewGameStarter,
  initializeArmyConfig,
  ResetGameStages,
  ResetEntitesB,
  ResetXp,
  ResetGameDay,
  playLoadingAnimation,
  triggerAnimation,
};

// Register shared handlers once, after the complete module graph is initialized.
let initialized = false;
export function initializePlayerMenus() {
  if (initialized) return;
  initialized = true;
  window.addEventListener('resize', scheduleGameLayout);
  window.addEventListener('orientationchange', scheduleGameLayout);
  window.addEventListener('pageshow', scheduleGameLayout);
  screen.orientation?.addEventListener('change', scheduleGameLayout);
  document.addEventListener('fullscreenchange', () => {
      if (!document.fullscreenElement) landscapeLockAttempted = false;
      scheduleGameLayout();
  });
  document.addEventListener('click', event => {
      if (!landscapeLockAttempted) void requestLandscapeLock();
  }, { capture: true });
  window.visualViewport?.addEventListener('resize', scheduleGameLayout);
  window.visualViewport?.addEventListener('scroll', scheduleGameLayout);
  window.updateExperienceDisplay = updateExperienceDisplay;

  window.addEventListener('stageInterfaceClosing', () => {
      closeStagePlayerMenus();
      hideCombatAttackControlPanel();
      document.querySelector('.battle-satchel--combat')?.remove();
      document.querySelectorAll('.entite-details').forEach(node => node.remove());
      document.querySelectorAll('.settings-menu').forEach(node => { node.style.display = 'none'; });
  });

  window.addEventListener('stageAccessChanged', syncStagePlayerInterface);

  window.addEventListener('stageBattleControlsReady', syncStagePlayerInterface);

  window.addEventListener('battleStarted', syncStagePlayerInterface);

  window.addEventListener('battleResolved', refreshStageAccess);

  window.addEventListener('battleStopped', () => queueMicrotask(refreshStageAccess));

  for (const name of ['click', 'dblclick', 'dragstart', 'drop', 'change', 'keydown']) {
      document.addEventListener(name, event => {
          if (getStageAccess().menusAllowed || !event.target.closest?.(restrictedMenuSelectors)) return;
          event.preventDefault();
          event.stopImmediatePropagation();
          closeStagePlayerMenus();
          requireSafeMenuAccess();
      }, true);
  }

  window.updateNicknameInBrowser = updateNicknameInBrowser;

  // WebKit mobile needs a click listener on body to emit clicks for delegated
  // controls such as the Codex rows. Reuse the settings handler for that root.
  document.body.addEventListener('click', function (event) {
      if (event.target && event.target.id === 'new-game') {
          console.log("Clic détecté sur Nouvelle Partie");

          const selectedArmyA = loadFromLocalStorage('selectedArmyA', []);

          if (selectedArmyA && selectedArmyA.length > 0) {
              console.log("Armée A existante. Affichage du modal.");

              const confirmationModal = document.createElement('div');
              confirmationModal.id = 'confirmation-modal';
              confirmationModal.className = 'confirmation-Modal';

              const confirmationContent = document.createElement('div');
              confirmationContent.className = 'confirmation-content';
              confirmationContent.innerHTML = `
                  <p class="confirm-question">Si vous démarrez une nouvelle partie, toute votre progression sera perdue.<br>Confirmez-vous votre choix ?</p>
                  <span id="confirm-new-game" class="confirm-button yes">Oui</span>
                  <span id="cancel-new-game" class="confirm-button no">Non</span>
              `;

              confirmationModal.appendChild(confirmationContent);

              let masterMenu = document.querySelector('#game-shell > .master-menu');
              if (!masterMenu) {
                  masterMenu = document.createElement('div');
                  masterMenu.className = 'master-menu';
                  ensureGameShell().appendChild(masterMenu);
              }

              const confirmationBackdrop = document.createElement('div');
              confirmationBackdrop.id = 'confirmation-backdrop';
              masterMenu.appendChild(confirmationBackdrop);

              setTimeout(() => {
                  confirmationBackdrop.classList.add('visible');
              }, 500);

              masterMenu.appendChild(confirmationModal);

              requestAnimationFrame(() => {
        document.getElementById('confirm-new-game')?.addEventListener('click', function () {
      console.log("Nouvelle partie confirmée.");

      clearAllBattleLogs();
      resetFullGame();

      confirmationModal.remove();
      confirmationBackdrop.remove();

      playLoadingAnimation('reset');
  });

                  document.getElementById('cancel-new-game')?.addEventListener('click', function () {
                      console.log("Nouvelle partie annulée.");
                      confirmationModal.remove();
                      confirmationBackdrop.remove();
                  });
              });

         } else {
      console.log("Aucune armée détectée. Démarrage direct.");

      clearAllBattleLogs();
      initializeArmyConfig();
  }
      }
  });
}
