import { replaceHexGroups } from './hexRegistry.js';
import { hexesSideA, hexesNeutral, hexesSideB } from './hexRegistry.js';
import { syncEntityFootprints, clearFootprintAnimations } from '../rendering/footprints.js';
import { occupancyRegistries } from './occupancy.js';

import { positionnerEntites } from './deployment.js';
import { prepareComposition } from './compositionDeployment.js';
import { campWidth, medium } from './composition.js';

import { invalidateBoardGeometry, projectBoardCell } from '../rendering/boardAdapter.js';
import { registerCombatState } from '../combat/clock.js';
import { scenarios } from "../data/boardList.js";
import { entites } from '../entities/battleRoster.js';
import { cachedResourceUrl } from "../data/loaderList.js";
import { levelBiome } from "../biome/level.js";
import {
  LevelUi, getOrCreateGameContainer, syncDeepParallax,
} from "../ui/display.js";
import { clearBiomeEffects, handleMeteo, handleGroundFx } from '../biome/meteo.js';
import { createSoundManager } from "../rendering/sound.js";

import { hexRoles } from '../rendering/boardElements.js';

let matchingBiome = null;  
let currentAudioElement = null;

export const BOARD_SIZE_OPTIONS = Object.freeze([
    Object.freeze({ key: 'small', label: 'Small', scenarioIndex: 0 }),
    Object.freeze({ key: 'medium', label: 'Medium', scenarioIndex: 1 }),
    Object.freeze({ key: 'large', label: 'Large', scenarioIndex: 2 })
]);

function playBiomeSound() {
    if (currentAudioElement) {
        currentAudioElement.remove(); // Supprimer l'ancien son avant d'en charger un nouveau
    }

    if (matchingBiome && matchingBiome.sound) {
        currentAudioElement = createSoundManager(matchingBiome.sound);
    } else {
        console.log("Aucun son d'ambiance défini pour ce biome.");
    }
}

document.addEventListener('biomeUpdated', (event) => {
    const selectedBiome = event.detail;
    matchingBiome = levelBiome.find(biome => biome.classe === selectedBiome);
    // StageLoading starts playback after the level resources are ready.
});

document.addEventListener('biomeUpdated', (event) => {
    const selectedBiome = event.detail;
    // console.log('Le biome mis à jour est :', selectedBiome);

    // Chercher un niveau avec une classe correspondante
    matchingBiome = levelBiome.find(biome => biome.classe === selectedBiome);

    if (matchingBiome) {
        // console.log('Le biome correspondant dans levelBiome est :', matchingBiome);
    } else {
        console.log('Aucun biome correspondant trouvé dans levelBiome.');
    }
});

export function applyBiomeRealtime(biomeClass, options = {}) {
    const selectedBiome = levelBiome.find(biome => biome.classe === biomeClass);
    if (!selectedBiome) {
        console.warn(`Biome admin introuvable : ${biomeClass}`);
        return false;
    }

    matchingBiome = selectedBiome;
    clearBiomeEffects();

    document.querySelectorAll('.background, .deepBackground, .foreground').forEach(element => element.remove());
    document.querySelectorAll('#hexGrid > :is(.ground, .underground, .borderGround)').forEach(element => element.remove());

    const gameContainer = getOrCreateGameContainer();
    const board = document.querySelector('.board');
    const hexGrid = document.getElementById('hexGrid');
    const requestedScenario = getBoardSizeScenario(options.size);

    addBackground(board);
    if (requestedScenario) {
        applyBoardDecorLayout(requestedScenario);
        createHexGrid(getGridConfigForScenario(requestedScenario));
        generateDecor(gameContainer, null, null, requestedScenario);
    } else {
        applyCurrentBoardDecorLayout();
        generateDecor(gameContainer, null, hexGrid);
    }
    playBiomeSound();

    document.dispatchEvent(new CustomEvent('adminBiomeChanged', {
        detail: {
            biome: selectedBiome,
            ...(requestedScenario ? { size: options.size, scenario: requestedScenario } : {})
        }
    }));

    return true;
}

// Le quatrième scénario automatique partage le cadrage du plus grand plateau.
function syncDecorSize(scenario) {
    const scene = document.getElementById('game-windows');
    if (!scene) return;

    const size = BOARD_SIZE_OPTIONS.find(option => scenarios[option.scenarioIndex] === scenario)
        ?? BOARD_SIZE_OPTIONS.at(-1);
    const layers = scene.querySelectorAll(
        '.board > .background, .board-global > .deepBackground, #game-container > .foreground, .foreground > :is(.foreground-img, .foreground-color), ' +
        '#hexGrid > :is(.ground, .underground, .borderGround), #ground-fx, #ground-fx > .ground-fx, ' +
        '#meteo-fx, #meteo-fx > .meteo'
    );
    for (const layer of layers) {
        for (const { key } of BOARD_SIZE_OPTIONS) {
            layer.classList.toggle(key, key === size.key);
        }
    }
}

export function generateDecor(gameContainer, board, hexGrid, scenario = getScenarioForCurrentBoard()) {

    if (!matchingBiome) return;

    const hasValue = value =>
        typeof value === 'string' && value.trim() !== '';

    // FOREGROUND
    if (gameContainer && hasValue(matchingBiome.foreground)) {

    const foreGround = document.createElement('div');
    foreGround.className = `foreground ${matchingBiome.classe}`;

    const foreGroundImage = document.createElement('img');
    foreGroundImage.className = `foreground-img ${matchingBiome.classe}`;  // Corriger la classe CSS dynamique
    // Utiliser la valeur de matchingBiome.foreground
    foreGroundImage.src = cachedResourceUrl(matchingBiome.foreground);
    foreGround.appendChild(foreGroundImage);

    const foreGroundColor = document.createElement('div');
    foreGroundColor.className = `foreground-color ${matchingBiome.classe}`;  // Corriger la classe CSS dynamique
    // Utiliser la couleur du foreground
    foreGroundColor.style.backgroundColor = matchingBiome.foreground_color || 'defaultColor';
    foreGround.appendChild(foreGroundColor);

    gameContainer.appendChild(foreGround);
}

    if (hexGrid) {
        // UNDERGROUND
        if (hasValue(matchingBiome.underground)) {

            const UnderGround = document.createElement('div');
            UnderGround.className = `underground ${matchingBiome.classe}`;
            UnderGround.style.backgroundImage = `url('${cachedResourceUrl(matchingBiome.underground)}')`;

            hexGrid.appendChild(UnderGround);
        }

    // Création de l'élément ground
    const Ground = document.createElement('div');
    Ground.className = `ground ${matchingBiome.classe}`;
    hexGrid.appendChild(Ground);

    // Appliquer l'image de fond avec l'URL du biome
    const imageUrl = matchingBiome.ground;
    Ground.style.backgroundImage = `url('${cachedResourceUrl(imageUrl)}')`;

        // BORDER GROUND — COUCHE AUTONOME
        if (hasValue(matchingBiome.borderGround)) {

            const borderGround = document.createElement('div');
            borderGround.className = `borderGround ${matchingBiome.classe}`;
            borderGround.style.backgroundImage = `url('${cachedResourceUrl(matchingBiome.borderGround)}')`;

            hexGrid.appendChild(borderGround);
        }

      // GROUND FX
    if (matchingBiome.ground_fx) {
        // Appliquer les effets "ground_fx" spécifiquement
        handleGroundFx(matchingBiome.ground_fx, matchingBiome.classe);
    }

    // METEO
    if (matchingBiome.meteo) {
        // Appliquer la météo spécifiquement
        handleMeteo(matchingBiome.meteo, matchingBiome.classe);
    }
}

    syncDecorSize(scenario);
    if (hexGrid) syncDeepParallax(hexGrid);
}

// Fonction pour ajouter le background dans .board
export function addBackground(board) {
    // DECORS BACKGROUND
    if (matchingBiome && board) {
   const backGround = document.createElement('div');
backGround.className = `background ${matchingBiome.classe}`;

// matchingBiome.background contient l'URL de l'image
const backgroundUrl = matchingBiome.background;

// Appliquer l'image de fond avec l'URL du biome
backGround.style.backgroundImage = `url('${cachedResourceUrl(backgroundUrl)}')`;

    const deepBackgroundUrl = matchingBiome.deepBackground;
    if (typeof deepBackgroundUrl === 'string' && deepBackgroundUrl.trim()) {
        const deepBackground = document.createElement('div');
        deepBackground.className = 'deepBackground';
        deepBackground.style.backgroundImage = `url('${cachedResourceUrl(deepBackgroundUrl.trim())}')`;
        for (const index of [1, 2]) {
            const url = matchingBiome.decors?.[`element-${index}`];
            if (typeof url !== 'string' || !url.trim()) continue;
            const rock = document.createElement('img');
            rock.className = `deep-horizontal deep-horizontal-${index}`;
            if (matchingBiome.classe === 'ruines') rock.classList.add('deep-vertical');
            rock.alt = '';
            rock.draggable = false;
            rock.src = cachedResourceUrl(url.trim());
            deepBackground.appendChild(rock);
        }
        board.before(deepBackground);
    }

        const hexGrid = board.querySelector(':scope > #hexGrid');
        if (hexGrid) board.insertBefore(backGround, hexGrid);
        else board.appendChild(backGround);
    }
}

// Fonction StageLoading
export function StageLoading() {
    const gameContainer = getOrCreateGameContainer();
    LevelUi();
    
    const boardGlobal = document.createElement('div');
    boardGlobal.className = 'board-global';

    const board = document.createElement('div');
    board.className = 'board';

    boardGlobal.appendChild(board);
    addBackground(board);

    const hexGrid = document.createElement('div');
	 hexGrid.id = 'hexGrid';
    hexGrid.className = 'hex-grid';
    board.appendChild(hexGrid); // hexGrid est ajouté après le background
    gameContainer.appendChild(boardGlobal);

    // Appeler generateDecor pour ajouter les autres décors (foreground, ground)
    generateDecor(gameContainer, board, hexGrid, getScenario(entites.length));

    // Appeler playBiomeSound pour jouer le son du biome
    playBiomeSound();
}

// Fonction createHexGrid
export function createHexGrid(forcedGridConfig = null, { initialDeployment = false } = {}) {
    const hexGrid = document.getElementById('hexGrid');
    if (!hexGrid) {
        console.error("L'élément #hexGrid est introuvable.");
        return;
    }
    hexGrid.style.overflow = 'visible';

    const { rows, cols, hexWidth, hexHeight, staggeredRowHeight, totalHexagons, scale } = forcedGridConfig || calculateRowsAndCols();

    const effectiveHexWidth = hexWidth;
    const effectiveHexHeight = hexHeight;

    const previousCoordinates = new Map([...hexGrid.querySelectorAll('.hex[data-position]')]
        .map(hex => [hex.dataset.position, { row: Number(hex.dataset.row), col: Number(hex.dataset.col),
            side: hex.classList.contains('Neutral') ? 'Neutral' : hex.classList.contains('SideA') ? 'SideA' : 'SideB' }]));
    const previousBoxes = [...hexGrid.querySelectorAll('[id^="Box_Entite_"]')].map(box => ({box,parent:box.parentElement}));
    const previousNodes = [...hexGrid.childNodes];
    clearFootprintAnimations();
    // Keep sprites, canvases and listeners alive while replacing their old hexes.
    hexGrid.querySelectorAll('[id^="Box_Entite_"]').forEach(box => hexGrid.parentElement.appendChild(box));
    hexGrid.innerHTML = '';

    const practice = window.levelRunning === 'composition' && rows === medium.rows && cols === medium.cols;
    let hexIdCounter = 1; // Commencer la numérotation à 1

    replaceHexGroups({ hexesSideA: [] });
    replaceHexGroups({ hexesNeutral: [] });
    replaceHexGroups({ hexesSideB: [] });

    for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
            if (hexIdCounter > totalHexagons) break;

            const hexCoordinate = `${String.fromCharCode(65 + col)}${row + 1}`;
            const hex = document.createElement('div');
            hex.classList.add('hex');
            hex.setAttribute('data-position', `hex_${hexIdCounter}`);
            // Coordonnées logiques conservées sur le DOM pour les sélections spatiales.
            hex.dataset.coordinate = hexCoordinate;
            hex.dataset.row = String(row);
            hex.dataset.col = String(col);

            const { role, span: roleSpan } = hexRoles(row, col, rows, cols, hexIdCounter, hex);
            hex.innerHTML = `<div class="socle ${role}"><div class="image-role-hex-info" ></div><div class="hex-details">${roleSpan}<span class="hex-number">${hexIdCounter}</span> - <span class="hex-coordinate">${hexCoordinate}</span></div></div>`;
            hex.setAttribute('data-role', `${role}`);
            hexIdCounter++;

            const {x:hexLeft,y:hexTop}=projectBoardCell(row,col,effectiveHexWidth,staggeredRowHeight);

            hex.style.position = 'absolute';
            hex.style.left = `${hexLeft}px`;
            hex.style.top = `${hexTop}px`;

            const sideAWidth = Math.floor(cols * 0.4);
            const neutralWidth = Math.floor(cols * 0.2);

            if (col < (practice ? campWidth : sideAWidth)) {
                hex.classList.add('SideA');
                hexesSideA.push(hex);
            } else if (!practice && col < sideAWidth + neutralWidth) {
                hex.classList.add('Neutral');
                hexesNeutral.push(hex);
            } else {
                hex.classList.add('SideB');
                hexesSideB.push(hex);
            }

            hexGrid.appendChild(hex);
        }
    }

    // Avant l’ajout des décors, la dernière case donne la limite du tapis sans mesurer l’écran.
    const lastRowTop = hexGrid.lastElementChild?.style.top || '0px';
    invalidateFootprintGeometry(hexGrid);
    const placed = positionnerEntites(null, {
        preferredPositions: initialDeployment ? prepareComposition(hexGrid, entites) : null,
        previousCoordinates
    });
    if (initialDeployment && placed.length !== entites.length) {
        if (positionnerEntites(null, { compact: true }).length !== entites.length) return false;
    }
    if (previousBoxes.length && placed.length < previousBoxes.length) {
        // A smaller terrain must not strand a large entity outside its cells.
        hexGrid.replaceChildren(...previousNodes);

        for (const { box, parent } of previousBoxes) {
            parent.append(box);
        }

        invalidateFootprintGeometry(hexGrid);
        syncEntityFootprints(hexGrid);

        replaceHexGroups({ hexesSideA: [
            ...hexGrid.querySelectorAll('.hex.SideA')
        ] });

        replaceHexGroups({ hexesSideB: [
            ...hexGrid.querySelectorAll('.hex.SideB')
        ] });

        replaceHexGroups({ hexesNeutral: [
            ...hexGrid.querySelectorAll('.hex.Neutral')
        ] });

        console.warn(
            'Taille du terrain conservée : les entités ne tiennent pas entièrement.'
        );

        return false;
    }
    hexGrid.style.setProperty('--last-row-top', lastRowTop);
    generateDecor(null, null, hexGrid, scenarios.find(s => s.rows === rows && s.cols === cols));

    // Une reconstruction peut déplacer plusieurs cibles d'un seul coup.
    // Une notification unique recalcule seulement les projectiles encore actifs.
    document.dispatchEvent(new Event('projectileTargetsMoved'));

    const event = new Event('hexGridCreated');
    document.dispatchEvent(event);
}

// Fonction getStyleProperties
export function getStyleProperties() {
    const style = getComputedStyle(document.documentElement);
    const r = parseFloat(style.getPropertyValue('--r')) || 1;
    const ow = parseFloat(style.getPropertyValue('--ow')) || 130;
    const oh = parseFloat(style.getPropertyValue('--oh')) || 150;
    const spacing = parseFloat(style.getPropertyValue('--s')) || 0;
    const strokeColor = style.getPropertyValue('--stroke-color').trim() || 'red';
    const strokeWidth = style.getPropertyValue('--stroke-width').trim() || '2px';
    const fillColor = style.getPropertyValue('--fill-color').trim() || 'none';
	const screenHeight = parseFloat(style.getPropertyValue('--screen-h')) || '1080px';
	const screenWidth = parseFloat(style.getPropertyValue('--screen-w')) || '1920px';

    return { r, ow, oh, spacing, strokeColor, strokeWidth, fillColor, screenHeight, screenWidth };
}

// Fonction calculerPointsHexagone
export function calculerPointsHexagone(width, height) {
    const points = [
        width / 2, 0,
        width, height / 4,
        width, 3 * height / 4,
        width / 2, height,
        0, 3 * height / 4,
        0, height / 4
    ].join(' ');
    return points;
}

// Fonction genererSvgHexagone
export function genererSvgHexagone() {
    const { r, ow, oh, strokeColor, strokeWidth, fillColor } = getStyleProperties();
    const width = ow * r;
    const height = oh * r;
    const pointsHexagone = calculerPointsHexagone(width, height);
    const svgData = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><polygon points="${pointsHexagone}" stroke="${strokeColor}" stroke-width="${strokeWidth}" fill="${fillColor}"/></svg>`;
    return `url('data:image/svg+xml;utf8,${svgData}')`;
}

// Fonction getScenario
export function getScenario(entityCount) {
    return scenarios.find(scenario => entityCount >= scenario.minEntities && entityCount <= scenario.maxEntities);
}

export function getBoardSizeOptions() {
    return BOARD_SIZE_OPTIONS.map(option => ({
        ...option,
        scenario: scenarios[option.scenarioIndex] || null
    })).filter(option => option.scenario);
}

function getBoardSizeScenario(sizeKey) {
    if (!sizeKey) return null;
    const option = BOARD_SIZE_OPTIONS.find(candidate => candidate.key === sizeKey);
    return option ? scenarios[option.scenarioIndex] || null : null;
}

function getGridConfigForScenario(scenario) {
    const { r, ow, oh, spacing } = getStyleProperties();
    let { hexagons, rows, cols, scale } = scenario;
    const totalNeededHexagons = rows * cols;
    if (totalNeededHexagons > hexagons) {
        hexagons = totalNeededHexagons;
    }

    const hexWidth = ow * r + spacing;
    const hexHeight = oh * r + spacing;
    const staggeredRowHeight = hexHeight * 0.75;

    return {
        rows,
        cols,
        hexWidth,
        hexHeight,
        staggeredRowHeight,
        totalHexagons: hexagons,
        scale
    };
}

function getScenarioForCurrentBoard() {
    const boardGlobal = document.getElementsByClassName('board-global')[0];
    if (boardGlobal) {
        const currentTransform = boardGlobal.style.transform;
        const currentLeft = boardGlobal.style.left;
        const currentTop = boardGlobal.style.top;
        const layoutScenario = scenarios.find(scenario => (
            scenario.boardGlobalTransform === currentTransform &&
            scenario.boardGlobalLeft === currentLeft &&
            scenario.boardGlobalTop === currentTop
        ));
        if (layoutScenario) return layoutScenario;
    }

    const hexCount = document.querySelectorAll('#hexGrid > .hex').length;
    if (hexCount > 0) {
        return scenarios.find(scenario => (
            Math.min(Number(scenario.hexagons) || 0, Number(scenario.rows) * Number(scenario.cols)) === hexCount
        ));
    }

    const entityCount = document.querySelectorAll('[id^="Box_Entite_"]').length;
    return getScenario(entityCount);
}

function applyBoardDecorLayout(scenario) {
    if (!scenario) return false;

    const backgroundTop = document.getElementsByClassName('background')[0];
    if (backgroundTop) {
        backgroundTop.style.top = scenario.backgroundTop;
        backgroundTop.style['background-size'] = scenario.backgroundSize;
    }

    const boardGlobal = document.getElementsByClassName('board-global')[0];
    if (boardGlobal) {
        boardGlobal.style.transform = scenario.boardGlobalTransform;
        boardGlobal.style.left = scenario.boardGlobalLeft;
        boardGlobal.style.top = scenario.boardGlobalTop;
    }

    return Boolean(backgroundTop || boardGlobal);
}

export function applyCurrentBoardDecorLayout() {
    let scenario = getScenarioForCurrentBoard();

    if (!scenario) {
        console.warn("Aucun scénario trouvé pour le plateau courant. Application du scénario par défaut.");
        scenario = scenarios.find(s => s.hexagons === 150);
    }

    return applyBoardDecorLayout(scenario);
}

// Fonction calculateRowsAndCols
export function calculateRowsAndCols() {
    const { r, ow, oh, spacing, screenHeight, screenWidth } = getStyleProperties();
    
    const entityCount = document.querySelectorAll('[id^="Box_Entite_"]').length;
    console.log("Nombre total d'entités :", entityCount);
    let scenario = getScenario(entityCount);

    if (!scenario) {
        console.warn("Aucun scénario trouvé pour le nombre d'entités donné. Application du scénario par défaut.");
        scenario = scenarios.find(s => s.hexagons === 150);
    }

    let { hexagons, rows, cols, scale } = scenario;

    const totalNeededHexagons = rows * cols;
    if (totalNeededHexagons > hexagons) {
        hexagons = totalNeededHexagons;
        console.log("Nombre total de hexagons :", hexagons); 
    }

    const hexWidth = ow * r + spacing;
    const hexHeight = oh * r + spacing;
    const staggeredRowHeight = hexHeight * 0.75;

    return {
        rows,
        cols,
        hexWidth,
        hexHeight,
        staggeredRowHeight,
        totalHexagons: hexagons,
        scale
    };
}

// Fonction getHexes

// Fonction setupBoard
export function setupBoard(entityCount) {
    let scenario = getScenario(entityCount);

    if (!scenario) {
        console.warn("Aucun scénario trouvé pour le nombre d'entités donné. Application du scénario par défaut.");
        scenario = scenarios.find(s => s.hexagons === 150);
    }

    const backgroundTop = document.getElementsByClassName('background')[0];
    if (!backgroundTop) {
        console.error("L'élément .background est introuvable.");
        return;
    }
    const boardGlobal = document.getElementsByClassName('board-global')[0];
    if (!boardGlobal) {
        console.error("L'élément .board-global est introuvable.");
        return;
    }
    // A failed initial formation has no old board to restore. Retry on the
    // smallest larger preset only after both layouts on this board failed.
    for (const candidate of scenarios.slice(scenarios.indexOf(scenario))) {
        applyBoardDecorLayout(candidate);
        if (createHexGrid(getGridConfigForScenario(candidate), { initialDeployment: true }) !== false) return;
    }
    throw new Error('Impossible de placer toutes les entités sur les terrains disponibles.');
}

// Fonction calculateHexes

/**
 * Retourne les positions des hexagones disponibles les plus pertinentes pour
 * une zone donnée du plateau. Le résultat utilise le format interne `hex_N`,
 * directement compatible avec `createEntityIngame({ position })`.
 *
 * @param {'A'|'B'|'sideA'|'sideB'|'neutral'|'neutre'} side
 * @param {'top'|'middle'|'bottom'|'start'|'center'|'end'|'all'} line
 * @param {'start'|'middle'|'center'|'end'|'all'} column
 * @param {number} count
 * @returns {string[]} positions `hex_N`, triées de la plus pertinente à la moins pertinente
 */

registerCombatState('board', () => ({ matchingBiome }), saved => {
    matchingBiome = saved.matchingBiome;
    replaceHexGroups({ hexesSideA: [...document.querySelectorAll('#hexGrid .hex.SideA')] });
    replaceHexGroups({ hexesSideB: [...document.querySelectorAll('#hexGrid .hex.SideB')] });
    replaceHexGroups({ hexesNeutral: [...document.querySelectorAll('#hexGrid .hex.Neutral')] });
});

// Tailles, groupements, occupation et placement des entités.
// Elementary hexes stay in the existing board. A footprint is one logical occupant.
export { ENTITY_SIZE_OPTIONS, entitySizeInCells } from "./model.js";

export function invalidateFootprintGeometry(grid) {
  if(grid) { invalidateBoardGeometry(grid); occupancyRegistries.delete(grid); }
}

// Runtime-only occupancy, rebuilt once from the restored board. All spatial
// mutations update this index synchronously, before their gameplay notifications.

// Called by object/consumable creation, relocation and removal. Only this cell's

// Déplacements provoqués par les effets : Grab, mouvement aléatoire et swap.

export {
  entityFootprint, rebuildBoardOccupancy, getAdjacentEntities, refreshHexOccupancy, getBoardHex,
  getFootprintOccupants, getFootprintOccupant, footprintRole, planEntityPlacements, getBoardSnapshot,
  groupedHexDistance, footprintDistance, hexDistance,
} from './occupancy.js';

export { applyEntitySizeVisual, syncEntityFootprints, clearFootprintAnimations, releaseEntityFootprint } from '../rendering/footprints.js';

export { getHexes, calculateHexes } from './hexRegistry.js';

export { hexCoordonne } from './hexRegistry.js';

export {
  commitEntityPlacements, setEntitySizeInCells, pullEntityToward, moveEntityRandomly, swapEntitiesFromEffect,
} from './placement.js';
