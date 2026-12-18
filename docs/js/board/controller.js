import { replaceHexGroups } from './hexRegistry.js';
import { hexesSideA, hexesNeutral, hexesSideB } from './hexRegistry.js';
import { syncEntityFootprints, clearFootprintAnimations } from '../rendering/footprints.js';
import { occupancyRegistries } from './occupancy.js';

import { positionnerEntites } from './deployment.js';
import { prepareComposition } from './compositionDeployment.js';
import { campWidth, medium } from './composition.js';

import { invalidateBoardGeometry, projectBoardCell } from '../rendering/boardAdapter.js';
import { boardCameraMode, configureBoardCamera, hasBoardCamera } from '../rendering/boardCamera.js';
import { registerCombatState } from '../combat/clock.js';
import { scenarios, BOARD_SIZE_OPTIONS, getScenario, getDecorSize } from "../data/boardList.js";
import { entites } from '../entities/battleRoster.js';
import { cachedResourceUrl } from "../data/loaderList.js";
import { levelBiome } from "../biome/level.js";
import {
  LevelUi, getOrCreateGameContainer, syncDeepParallax, parallaxEffect, restoreClassicCamera,
} from "../ui/display.js";
import { clearBiomeEffects, handleMeteo, handleGroundFx } from '../biome/meteo.js';
import { createSoundManager } from "../rendering/sound.js";

import { hexRoles } from '../rendering/boardElements.js';
import { bindHexRoles } from '../rendering/hexRoles.js';

let matchingBiome = null;  
let currentAudioElement = null;

export { BOARD_SIZE_OPTIONS, getScenario };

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

    const selectedBiome = levelBiome.find(
        biome => biome.classe === biomeClass
    );

    if (!selectedBiome) {
        console.warn(`Biome admin introuvable : ${biomeClass}`);
        return false;
    }

    const previousBiome = matchingBiome;

    const gameContainer = getOrCreateGameContainer();
    const board = document.querySelector('.board');
    const hexGrid = document.getElementById('hexGrid');

    if (!board || !hexGrid) {
        console.warn('Plateau introuvable.');
        return false;
    }

    const requestedScenario = getBoardSizeScenario(options.size);

    const scenario =
        requestedScenario ||
        getScenarioForCurrentBoard() ||
        scenarios.find(s => s.hexagons === 150);

    const previousHLimit = Number(
        hexGrid.dataset.boardHLimit || 0
    );

    matchingBiome = selectedBiome;

    const gridConfig = getGridConfigForScenario(scenario);

    const shouldRebuild =
        Boolean(requestedScenario) ||
        previousHLimit !== gridConfig.hLimit;

    const refreshBackdrop = () => {

        clearBiomeEffects();

        const previousForeground = !hasBoardCamera(hexGrid) && boardCameraMode(matchingBiome) === 1
            ? gameContainer.querySelector(':scope > .foreground') : null;
        document.querySelectorAll(
            '.background, .deepBackground, .foreground'
        ).forEach(element => element.remove());

        addBackground(board);

        applyBoardDecorLayout(scenario);

        generateDecor(gameContainer, null, null, scenario);
        // Le nouveau premier plan reprend le cadrage et le rythme de la caméra classique.
        const foreground = gameContainer.querySelector(':scope > .foreground');
        if (previousForeground && foreground) {
            const { top, transform, transformOrigin, transition } = previousForeground.style;
            Object.assign(foreground.style, { top, transform, transformOrigin, transition });
        }
    };

    if (shouldRebuild) {

        const success = createHexGrid(gridConfig, {
            beforeDecor: refreshBackdrop
        });

        if (!success) {

            matchingBiome = previousBiome;

            console.warn(
                'Changement de biome annulé : placement impossible.'
            );

            return false;
        }

    } else {

        refreshBackdrop();

       document.querySelectorAll(
    '#hexGrid > :is(.ground, .underground, .borderGround)'
).forEach(element => element.remove());

        generateDecor(null, null, hexGrid, scenario);

        frameBoard(hexGrid);
    }

    playBiomeSound();

    document.dispatchEvent(new CustomEvent('adminBiomeChanged', {
        detail: {
            biome: selectedBiome,

            ...(requestedScenario
                ? {
                    size: options.size,
                    scenario: requestedScenario
                }
                : {})
        }
    }));

    return true;
}

function syncDecorSize(scenario) {
    const scene = document.getElementById('game-windows');
    if (!scene) return;

    const size = getDecorSize(scenario);
    const layers = scene.querySelectorAll(
        '.board > .background, .board-global > .deepBackground, #game-container > .foreground, .foreground > :is(.foreground-img, .foreground-color), ' +
        '#hexGrid > :is(.ground, .underground, .borderGround), #ground-fx, #ground-fx > .ground-fx, ' +
        '#meteo-fx, #meteo-fx > .meteo, :scope > .magma-smoke-fx'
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
        foreGroundImage.className = `foreground-img ${matchingBiome.classe}`;
        foreGroundImage.src = cachedResourceUrl(matchingBiome.foreground);
        foreGround.appendChild(foreGroundImage);

        if (hasValue(matchingBiome.foreground_color)) {

            const foreGroundColor = document.createElement('div');
            foreGroundColor.className = `foreground-color ${matchingBiome.classe}`;
            foreGroundColor.style.backgroundColor = matchingBiome.foreground_color;
            foreGround.appendChild(foreGroundColor);
        }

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

        // GROUND
        if (hasValue(matchingBiome.ground)) {

            const Ground = document.createElement('div');
            Ground.className = `ground ${matchingBiome.classe}`;
            Ground.style.backgroundImage = `url('${cachedResourceUrl(matchingBiome.ground)}')`;

            hexGrid.appendChild(Ground);
        }

        // BORDER GROUND — COUCHE AUTONOME
        if (hasValue(matchingBiome.borderGround)) {

            const borderGround = document.createElement('div');
            borderGround.className = `borderGround ${matchingBiome.classe}`;
            borderGround.style.backgroundImage = `url('${cachedResourceUrl(matchingBiome.borderGround)}')`;

            hexGrid.appendChild(borderGround);
        }

        // GROUND FX
        if (matchingBiome.ground_fx) {
            handleGroundFx(matchingBiome.ground_fx, matchingBiome.classe);
        }

        // METEO
        if (matchingBiome.meteo) {
            handleMeteo(matchingBiome.meteo, matchingBiome.classe);
        }
    }

    syncDecorSize(scenario);
}

// Seule une grille acceptée par le placement peut remplacer la vue courante.
function frameBoard(grid) {
    const wasProjected = hasBoardCamera(grid);
    configureBoardCamera(grid, matchingBiome);
    if (!hasBoardCamera(grid)) {
        if (wasProjected) restoreClassicCamera(grid);
        centerHexesOnGround(grid);
        applyHLimitFraming(grid);
        document.dispatchEvent(new Event('projectileTargetsMoved'));
    }
    syncDeepParallax(grid);
}

// Fonction pour ajouter le background dans .board

export function addBackground(board) {

    const backgroundUrl = matchingBiome?.background;

    if (
        !board ||
        typeof backgroundUrl !== 'string' ||
        !backgroundUrl.trim()
    ) return;

    const backGround = document.createElement('div');

    backGround.className = `background ${matchingBiome.classe}`;

    backGround.style.backgroundImage = `url('${cachedResourceUrl(backgroundUrl)}')`;

    const deepBackgroundUrl = matchingBiome.deepBackground;
    if (typeof deepBackgroundUrl === 'string' && deepBackgroundUrl.trim()) {
        const deepBackground = document.createElement('div');
        deepBackground.className = `deepBackground ${matchingBiome.classe}`;
        deepBackground.style.backgroundImage = `url('${cachedResourceUrl(deepBackgroundUrl.trim())}')`;
        const isThrone = matchingBiome.classe === 'throne';
        const usePillars = isThrone && boardCameraMode(matchingBiome) === 2;
        for (const index of [1, 2]) {
            const url = matchingBiome.decors?.[`element-${index}`];
            if (typeof url !== 'string' || !url.trim()) continue;
            if (usePillars) {
                const pillar = document.createElement('div');
                pillar.className = `camera-pillar pillar-${index}`;
                const texture = cachedResourceUrl(url.trim());
                for (const part of ['front', 'corner', 'inner']) {
                    const face = document.createElement('div');
                    face.className = `pillar-${part}`;
                    face.style.backgroundImage = `url('${texture}')`;
                    pillar.appendChild(face);
                }
                deepBackground.appendChild(pillar);
                continue;
            }
            const rock = document.createElement('img');
            rock.className = `deep-horizontal deep-horizontal-${index}`;
            if (isThrone) rock.classList.add('deep-vertical');
            rock.alt = '';
            rock.draggable = false;
            rock.src = cachedResourceUrl(url.trim());
            deepBackground.appendChild(rock);
        }
        board.before(deepBackground);
    }

    const hexGrid = board.querySelector(':scope > #hexGrid');

    if (hexGrid) {
        board.insertBefore(backGround, hexGrid);
    } else {
        board.appendChild(backGround);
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

export function createHexGrid(
    forcedGridConfig = null,
    { beforeDecor = null, initialDeployment = false } = {}
) {
    const hexGrid = document.getElementById('hexGrid');

    if (!hexGrid) {
        console.error("L'élément #hexGrid est introuvable.");
        return false;
    }

    hexGrid.style.overflow = 'visible';

    const {
        rows,
        cols,
        hexWidth,
        hexHeight,
        staggeredRowHeight,
        totalHexagons,
        scale,
        scenario,
        baseRows = rows,
        baseCols = cols,
        hLimit = 0,
        rowCounts = null
    } = forcedGridConfig || calculateRowsAndCols();

    const effectiveHexWidth = hexWidth;
    const effectiveHexHeight = hexHeight;

    const previousCoordinates = new Map(
        [...hexGrid.querySelectorAll('.hex[data-position]')]
            .map(hex => [
                hex.dataset.position,
                {
                    row: Number(hex.dataset.row),
                    col: Number(hex.dataset.col),
                    side: hex.classList.contains('Neutral')
                        ? 'Neutral'
                        : hex.classList.contains('SideA')
                            ? 'SideA'
                            : 'SideB'
                }
            ])
    );

    const previousHLimit = Number(
        hexGrid.dataset.boardHLimit || 0
    );

    const preserveCoordinates =
        previousCoordinates.size > 0 &&
        (previousHLimit > 0 || hLimit > 0);

    const previousBoxes = [
        ...hexGrid.querySelectorAll('[id^="Box_Entite_"]')
    ].map(box => ({
        box,
        parent: box.parentElement
    }));

    const previousNodes = [...hexGrid.childNodes];

    clearFootprintAnimations();

    // Conservation des sprites, canvas et listeners.
    hexGrid.querySelectorAll('[id^="Box_Entite_"]')
        .forEach(box => hexGrid.parentElement.appendChild(box));

    hexGrid.innerHTML = '';
    bindHexRoles(hexGrid);

    const practice = window.levelRunning === 'composition' && rows === medium.rows && cols === medium.cols;
    let hexIdCounter = 1;

    replaceHexGroups({ hexesSideA: [] });
    replaceHexGroups({ hexesNeutral: [] });
    replaceHexGroups({ hexesSideB: [] });

    for (let row = 0; row < rows; row++) {

        // Nombre réel de colonnes de cette rangée.
        const rowCols = rowCounts
            ? rowCounts[row]
            : cols;

        // Répartition symétrique lorsque hLimit est actif.
        const sideAWidth = hLimit > 0
            ? Math.round(rowCols * 0.4)
            : Math.floor(cols * 0.4);

        const neutralWidth = hLimit > 0
            ? rowCols - sideAWidth * 2
            : Math.floor(cols * 0.2);

        const limitedLayout = hLimit > 0
            ? {
                baseRows,
                baseCols,
                rowCols,
                sideWidth: sideAWidth
            }
            : null;

        for (let col = 0; col < rowCols; col++) {

            if (hexIdCounter > totalHexagons) break;

            // Coordonnées alphabétiques.
            let columnLabel = String.fromCharCode(65 + col);

            // Gestion des colonnes AA, AB, AC...
            // pour les plateaux élargis.
            if (hLimit > 0) {
                let index = col + 1;
                columnLabel = '';

                while (index > 0) {
                    index--;

                    columnLabel =
                        String.fromCharCode(65 + index % 26)
                        + columnLabel;

                    index = Math.floor(index / 26);
                }
            }

            const hexCoordinate = `${columnLabel}${row + 1}`;

            const hex = document.createElement('div');

            hex.classList.add('hex');

            hex.setAttribute(
                'data-position',
                `hex_${hexIdCounter}`
            );

            hex.dataset.coordinate = hexCoordinate;
            hex.dataset.row = String(row);
            hex.dataset.col = String(col);

            const { role, span: roleSpan } = hexRoles(
                row,
                col,
                rows,
                cols,
                hexIdCounter,
                hex,
                limitedLayout
            );

            hex.innerHTML = `
                <div class="socle ${role}">
                    <div class="image-role-hex-info" data-role-pulse="${hexIdCounter === 1 ? 'clock' : 'idle'}"></div>
                    <div class="hex-details">
                        ${roleSpan}
                        <span class="hex-number">${hexIdCounter}</span>
                        -
                        <span class="hex-coordinate">${hexCoordinate}</span>
                    </div>
                </div>
            `;

            hex.setAttribute('data-role', role);

            hexIdCounter++;

            // GEOMETRIE ORIGINALE DU PLATEAU.
            const {
                x: hexLeft,
                y: hexTop
            } = projectBoardCell(
                row,
                col,
                effectiveHexWidth,
                staggeredRowHeight
            );

            hex.style.position = 'absolute';
            hex.style.left = `${hexLeft}px`;
            hex.style.top = `${hexTop}px`;

            // Répartition des camps.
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

    const formation = initialDeployment ? prepareComposition(hexGrid, entites) : null;
    if (formation?.required && !formation.positions) return false;
    const placed = positionnerEntites(null, {
        preferredPositions: formation?.positions,
        previousCoordinates,
        preserveCoordinates: preserveCoordinates && !formation?.required
    });
    if (initialDeployment && placed.length !== entites.length) {
        if (formation?.required) return false;
        if (positionnerEntites(null, { compact: true }).length !== entites.length) return false;
    }

    // Restauration du plateau si les entités ne tiennent pas.
    if (previousBoxes.length && placed.length < previousBoxes.length) {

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

    // Mémorisation de la configuration réellement appliquée.
    hexGrid.style.setProperty('--last-row-top', lastRowTop);
    hexGrid.dataset.boardHLimit = String(hLimit);
    hexGrid.dataset.boardRows = String(rows);
    hexGrid.dataset.boardCols = String(cols);

    const scenarioIndex = scenarios.indexOf(scenario);

    if (scenarioIndex >= 0) {
        hexGrid.dataset.boardScenarioIndex =
            String(scenarioIndex);
    }

    if (typeof beforeDecor === 'function') {
        beforeDecor();
    }

    generateDecor(null, null, hexGrid, scenario ?? scenarios.find(s => s.rows === rows && s.cols === cols));

    frameBoard(hexGrid);
    document.dispatchEvent(
        new Event('hexGridCreated')
    );

    return true;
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

    // L'essai garde les coordonnées A1–M6 de la composition, quel que soit le décor.
    const layout = window.levelRunning === 'composition' ? medium : scenario;
    const baseRows = layout.rows;
    const baseCols = layout.cols;
    const baseTotal = baseRows * baseCols;

    let rows = baseRows;
    let cols = baseCols;
    let hexagons = Math.max(layout.hexagons, baseTotal);

    const scale = scenario.scale;

    const requestedLimit = Number(matchingBiome?.hLimit ?? 0);

    const hLimit = Number.isInteger(requestedLimit)
        ? Math.max(0, Math.min(requestedLimit, baseRows - 2))
        : 0;

    let rowCounts = null;

    // Redistribution horizontale uniquement si hLimit est actif.
    if (hLimit > 0) {

        rows = baseRows - hLimit;

        const minCols = Math.floor(baseTotal / rows);
        const remainingHexagons = baseTotal % rows;

        rowCounts = Array(rows).fill(minCols);

        // Priorité aux rangées paires pour conserver
        // une disposition régulière en nid d'abeille.
        const rowOrder = [];

        for (let row = 0; row < rows; row += 2) {
            rowOrder.push(row);
        }

        for (let row = 1; row < rows; row += 2) {
            rowOrder.push(row);
        }

        for (let i = 0; i < remainingHexagons; i++) {
            rowCounts[rowOrder[i]]++;
        }

        cols = Math.max(...rowCounts);
        hexagons = baseTotal;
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
        scale,

        // Informations de configuration du plateau.
        scenario,
        baseRows,
        baseCols,
        hLimit,
        rowCounts
    };
}

function getScenarioForCurrentBoard() {

    const hexGrid = document.getElementById('hexGrid');

    const storedIndex = hexGrid?.dataset.boardScenarioIndex;

    if (
        storedIndex !== undefined &&
        scenarios[Number(storedIndex)]
    ) {
        return scenarios[Number(storedIndex)];
    }

    const hexCount = document.querySelectorAll(
        '#hexGrid > .hex'
    ).length;

    if (hexCount > 0) {

        const countScenario = scenarios.find(scenario =>
            Number(scenario.rows) *
            Number(scenario.cols) === hexCount
        );

        if (countScenario) return countScenario;
    }

    const boardGlobal = document.getElementsByClassName(
        'board-global'
    )[0];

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

    const entityCount = document.querySelectorAll(
        '[id^="Box_Entite_"]'
    ).length;

    return getScenario(entityCount);
}

function centerHexesOnGround(hexGrid) {

    if (!hexGrid) return false;

    const ground = hexGrid.querySelector(':scope > .ground.magma');
    const hexes = [...hexGrid.querySelectorAll(':scope > .hex')];

    if (!hexes.length) return false;

    // Ne pas intervenir sur les autres biomes,
    // sauf pour restaurer les positions originales.
    if (!ground && !hexes.some(hex =>
        hex.dataset.groundBaseX !== undefined
    )) return false;

    const cells = hexes.map(hex => ({
        hex,
        x: parseFloat(hex.dataset.groundBaseX ?? hex.style.left),
        y: parseFloat(hex.dataset.groundBaseY ?? hex.style.top),
        width: hex.offsetWidth,
        height: hex.offsetHeight
    }));

    let offsetX = 0;
    let offsetY = 0;

    if (ground) {

        // Dimensions réelles définies dans le CSS.
        const groundWidth = ground.offsetWidth;
        const groundHeight = ground.offsetHeight;

        if (!groundWidth || !groundHeight) return false;

        const css = getComputedStyle(ground);

        const matrix = css.transform === 'none'
            ? new DOMMatrixReadOnly()
            : new DOMMatrixReadOnly(css.transform);

        // Centre réel du ground, en tenant compte
        // de son translateX(-50%).
        const groundCenterX =
            ground.offsetLeft + groundWidth / 2 + matrix.m41;

        const groundCenterY =
            ground.offsetTop + groundHeight / 2 + matrix.m42;

        // Limites réelles de la grille hexagonale.
        const minX = Math.min(...cells.map(cell => cell.x));
        const maxX = Math.max(...cells.map(cell => cell.x + cell.width));

        const minY = Math.min(...cells.map(cell => cell.y));
        const maxY = Math.max(...cells.map(cell => cell.y + cell.height));

        const gridCenterX = (minX + maxX) / 2;
        const gridCenterY = (minY + maxY) / 2;

        offsetX = groundCenterX - gridCenterX;
        offsetY = groundCenterY - gridCenterY;
    }

    let changed = false;

    // Translation uniforme de toutes les cases.
    for (const { hex, x, y } of cells) {

        if (ground) {
            hex.dataset.groundBaseX = String(x);
            hex.dataset.groundBaseY = String(y);
        } else {
            delete hex.dataset.groundBaseX;
            delete hex.dataset.groundBaseY;
        }

        const left = `${x + offsetX}px`;
        const top = `${y + offsetY}px`;

        if (hex.style.left !== left || hex.style.top !== top) {

            hex.style.left = left;
            hex.style.top = top;

            changed = true;
        }
    }

    if (changed) {
        invalidateFootprintGeometry(hexGrid);
        syncEntityFootprints(hexGrid);
    }

    return changed;
}

function applyHLimitFraming(hexGrid) {

    if (!hexGrid) return;

    // Restauration du cadrage normal.
    hexGrid.style.removeProperty('scale');
    hexGrid.style.removeProperty('translate');
    hexGrid.style.removeProperty('transform-origin');

    if (Number(hexGrid.dataset.boardHLimit || 0) <= 0) return;

    const board = hexGrid.closest('.board');
    const boardGlobal = board?.closest('.board-global');
    const gameContainer = boardGlobal?.closest('#game-container');

    if (!board || !boardGlobal || !gameContainer) return;

    // Récupération de la géométrie réellement générée.
    const cells = [...hexGrid.querySelectorAll(':scope > .hex')]
        .map(hex => ({
            x: parseFloat(hex.style.left),
            y: parseFloat(hex.style.top),
            width: hex.offsetWidth,
            height: hex.offsetHeight
        }));

    if (!cells.length || !gameContainer.clientWidth) return;

// Calcul du véritable centre horizontal du plateau.
const minCellX = Math.min(
    ...cells.map(cell => cell.x)
);

const maxCellX = Math.max(
    ...cells.map(cell => cell.x + cell.width)
);

const gridCenterX = (minCellX + maxCellX) / 2;

// Recentrage de l'origine horizontale de la perspective.
// Conservation de l'origine verticale existante.
hexGrid.style.transformOrigin = `${gridCenterX}px 50%`;

const [originX, originY] = getComputedStyle(hexGrid)
    .transformOrigin.split(' ').map(parseFloat);

    // Calcul des limites horizontales après perspective.
    const boundsAt = angle => {

        const sin = Math.sin(angle * Math.PI / 180);

        let minX = Infinity;
        let maxX = -Infinity;

        for (const cell of cells) {

            for (const y of [cell.y, cell.y + cell.height]) {

                const w = 1 - (y - originY) * sin / 2000;

                if (w <= 0) return null;

                for (const x of [cell.x, cell.x + cell.width]) {

                    const projectedX = originX + (x - originX) / w;

                    minX = Math.min(minX, projectedX);
                    maxX = Math.max(maxX, projectedX);
                }
            }
        }

        return { minX, maxX };
    };

    const normal = boundsAt(50);
    const shallow = boundsAt(10);
    const steep = boundsAt(75);

    if (!normal || !shallow || !steep) {
        console.warn(
            'hLimit : cadrage impossible avec la perspective actuelle.'
        );
        return;
    }

    const centerX = (normal.minX + normal.maxX) / 2;

    const radius = Math.max(
        centerX - Math.min(
            normal.minX,
            shallow.minX,
            steep.minX
        ),
        Math.max(
            normal.maxX,
            shallow.maxX,
            steep.maxX
        ) - centerX
    );

    // Prise en compte du scénario existant.
    const matrix = getComputedStyle(boardGlobal).transform;

    const scenarioScale = matrix === 'none'
        ? 1
        : new DOMMatrixReadOnly(matrix).a;

    const boardOriginX = board.offsetWidth / 2;
    const globalOriginX = boardGlobal.offsetWidth / 2;

    const pivotX =
        boardGlobal.offsetLeft +
        globalOriginX +
        scenarioScale * (
            board.offsetLeft +
            boardOriginX -
            globalOriginX
        );

    // Paramètres de la caméra existante.
    const cameraScale = 0.7;
    const viewportCenter = gameContainer.clientWidth / 2;

    // Marge de sécurité latérale.
    const margin = 40;

    const drift =
        Math.abs(viewportCenter - pivotX) *
        (1 - 0.65 / cameraScale);

    const available = viewportCenter - margin - drift;

    if (!(scenarioScale > 0 && radius > 0 && available > 0)) {
        return;
    }

    // Zoom uniforme : aucune déformation des hexagones.
    const fitScale = Math.min(
        1,
        available / (scenarioScale * cameraScale * radius)
    );

    // Recentrage horizontal.
    const targetX =
        boardOriginX -
        hexGrid.offsetLeft +
        (viewportCenter - pivotX) /
        (scenarioScale * cameraScale);

    const offsetX =
        targetX -
        originX -
        fitScale * (centerX - originX);

    // Transformations indépendantes de la perspective.
    hexGrid.style.scale = String(fitScale);
    hexGrid.style.translate = `${offsetX}px 0px`;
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
    if (hasBoardCamera(document.getElementById('hexGrid'))) return true;
    let scenario = getScenarioForCurrentBoard();

    if (!scenario) {
        console.warn("Aucun scénario trouvé pour le plateau courant. Application du scénario par défaut.");
        scenario = scenarios.find(s => s.hexagons === 150);
    }

    return applyBoardDecorLayout(scenario);
}

// Fonction calculateRowsAndCols

export function calculateRowsAndCols() {

    const entityCount = document.querySelectorAll(
        '[id^="Box_Entite_"]'
    ).length;

    console.log("Nombre total d'entités :", entityCount);

    let scenario = getScenario(entityCount);

    if (!scenario) {
        console.warn(
            "Aucun scénario trouvé pour le nombre d'entités donné. Application du scénario par défaut."
        );

        scenario = scenarios.find(s => s.hexagons === 150);
    }

    return getGridConfigForScenario(scenario);
}

// Fonction getHexes

// Fonction setupBoard
export function setupBoard(entityCount) {
    let scenario = getScenario(entityCount);

    if (!scenario) {
        console.warn("Aucun scénario trouvé pour le nombre d'entités donné. Application du scénario par défaut.");
        scenario = scenarios.find(s => s.hexagons === 150);
    }

    const boardGlobal = document.getElementsByClassName('board-global')[0];
    if (!boardGlobal) {
        console.error("L'élément .board-global est introuvable.");
        return;
    }
    // Try the smallest preset that fits the saved drawing and both armies.
    const candidates = window.levelRunning === 'composition' ? [scenario] : scenarios.slice(scenarios.indexOf(scenario));
    for (const candidate of candidates) {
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
    const grid = document.getElementById('hexGrid');
    if (grid) bindHexRoles(grid);
    if (grid && boardCameraMode(matchingBiome) === 2) {
        configureBoardCamera(grid, matchingBiome);
        parallaxEffect({ applyInitialState: false, enableDelay: 0 });
    }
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
