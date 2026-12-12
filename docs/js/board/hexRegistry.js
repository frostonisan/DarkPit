import { projectBoardCell } from '../rendering/boardAdapter.js';
// Current board hex groups and available-cell queries, shared without importing scene setup.

let hexesSideA = [];

let hexesNeutral = [];

let hexesSideB = [];

export function getHexes() {
    return {
        hexesSideA,
        hexesNeutral,
        hexesSideB
    };
}

export function calculateHexes(side) {
    const allHexes = [...hexesSideA, ...hexesNeutral, ...hexesSideB];

    const availableHexes = allHexes.filter(hex => {
        const isOccupied = hex.classList.contains('occupied');
        const isSideA = hex.classList.contains('SideA');
        const isSideB = hex.classList.contains('SideB');
        const isNeutral = hex.classList.contains('Neutral');

        if (isOccupied) return false;
        if (side === 'A' && (isSideB || isNeutral)) return false;
        if (side === 'B' && (isSideA || isNeutral)) return false;
        if (side === 'neutral' && (isSideA || isSideB)) return false;

        return true;
    });

    const availableHexTypes = {};
    availableHexes.forEach(hex => {
        const role = hex.getAttribute('data-role');
        if (role) {
            if (!availableHexTypes[role]) {
                availableHexTypes[role] = [];
            }
            availableHexTypes[role].push(hex.getAttribute('data-position'));
        }
    });

    return { availableHexes, availableHexTypes };
}

export { hexesSideA, hexesNeutral, hexesSideB };

export function replaceHexGroups(groups) {
  if (groups.hexesSideA) hexesSideA = groups.hexesSideA;
  if (groups.hexesSideB) hexesSideB = groups.hexesSideB;
  if (groups.hexesNeutral) hexesNeutral = groups.hexesNeutral;
}

export function hexCoordonne(
    side,
    line = 'middle',
    column = 'center',
    count = 1
) {
    const normalizedSide = String(side ?? '').trim().toLowerCase();
    const sideClass = (() => {
        if (['a', 'sidea', 'armya'].includes(normalizedSide)) return 'SideA';
        if (['b', 'sideb', 'armyb'].includes(normalizedSide)) return 'SideB';
        if (['neutral', 'neutre', 'n'].includes(normalizedSide)) return 'Neutral';
        return null;
    })();

    if (!sideClass) {
        console.warn(`[board] hexCoordonne : side invalide "${side}".`);
        return [];
    }

    const requestedCount = Math.max(0, Math.floor(Number(count) || 0));
    if (requestedCount === 0) return [];

    const allSideHexes = [...document.querySelectorAll(`#hexGrid .hex.${sideClass}[data-position]`)];
    const candidates = allSideHexes.filter((hex) => !hex.classList.contains('occupied'));
    if (candidates.length === 0) return [];

    // Compatibilité avec une grille déjà créée avant l'ajout des datasets row/col.
    // On peut reconstruire row/col depuis le texte A1, B2... si nécessaire.
    const readCoordinate = (hex) => {
        let row = Number(hex.dataset.row);
        let col = Number(hex.dataset.col);

        if (!Number.isFinite(row) || !Number.isFinite(col)) {
            const label = hex.dataset.coordinate
                || hex.querySelector('.hex-coordinate')?.textContent?.trim()
                || '';
            const match = /^([A-Z]+)(\\d+)$/i.exec(label);
            if (match) {
                const letters = match[1].toUpperCase();
                col = [...letters].reduce((value, letter) => value * 26 + letter.charCodeAt(0) - 64, 0) - 1;
                row = Number(match[2]) - 1;
            }
        }

        return { row, col };
    };

    const sideGeometry = allSideHexes
        .map((hex) => ({ hex, ...readCoordinate(hex) }))
        .filter(({ row, col }) => Number.isFinite(row) && Number.isFinite(col));

    const candidateGeometry = candidates
        .map((hex) => ({ hex, ...readCoordinate(hex) }))
        .filter(({ row, col }) => Number.isFinite(row) && Number.isFinite(col));

    if (candidateGeometry.length === 0 || sideGeometry.length === 0) return [];

    const boardHexes = [...document.querySelectorAll('#hexGrid .hex[data-position]')]
        .map((hex) => ({ hex, ...readCoordinate(hex) }))
        .filter(({ row, col }) => Number.isFinite(row) && Number.isFinite(col));

    const rows = boardHexes.length
        ? Math.max(...boardHexes.map(({ row }) => row)) + 1
        : Math.max(...sideGeometry.map(({ row }) => row)) + 1;
    const cols = boardHexes.length
        ? Math.max(...boardHexes.map(({ col }) => col)) + 1
        : Math.max(...sideGeometry.map(({ col }) => col)) + 1;

    const sideMinCol = Math.min(...sideGeometry.map(({ col }) => col));
    const sideMaxCol = Math.max(...sideGeometry.map(({ col }) => col));
    const boardCenterRow = (rows - 1) / 2;
    const boardCenterCol = (cols - 1) / 2;

    const normalizedLine = String(line ?? 'middle').trim().toLowerCase();
    const normalizedColumn = String(column ?? 'center').trim().toLowerCase();

    const targetRow = (() => {
        if (['top', 'start'].includes(normalizedLine)) return 0;
        if (['bottom', 'end'].includes(normalizedLine)) return rows - 1;
        // `all` utilise le milieu comme point de tri sans exclure aucune ligne.
        return boardCenterRow;
    })();

    const targetCol = (() => {
        if (normalizedColumn === 'start') return sideMinCol;
        if (normalizedColumn === 'end') return sideMaxCol;
        // middle / center / all : centre horizontal du side demandé.
        return (sideMinCol + sideMaxCol) / 2;
    })();

    // Coordonnées 2D normalisées conformes au placement visuel de createHexGrid :
    // une ligne sur deux est décalée de 1/2 case et l'écart vertical vaut 0.75.
    const toPoint = projectBoardCell;

    const targetPoint = toPoint(targetRow, targetCol);
    const boardCenterPoint = toPoint(boardCenterRow, boardCenterCol);

    const scored = candidateGeometry.map(({ hex, row, col }) => {
        const point = toPoint(row, col);
        const distanceTarget = Math.hypot(point.x - targetPoint.x, point.y - targetPoint.y);
        const distanceBoardCenter = Math.hypot(
            point.x - boardCenterPoint.x,
            point.y - boardCenterPoint.y
        );

        return {
            hex,
            row,
            col,
            distanceTarget,
            distanceBoardCenter
        };
    });

    scored.sort((a, b) => {
        const targetDelta = a.distanceTarget - b.distanceTarget;
        if (Math.abs(targetDelta) > 1e-9) return targetDelta;

        // À pertinence égale, favoriser la case la plus proche du centre global.
        const centerDelta = a.distanceBoardCenter - b.distanceBoardCenter;
        if (Math.abs(centerDelta) > 1e-9) return centerDelta;

        // Départage stable et déterministe.
        if (a.row !== b.row) return a.row - b.row;
        return a.col - b.col;
    });

    return scored
        .slice(0, requestedCount)
        .map(({ hex }) => hex.dataset.position)
        .filter(Boolean);
}
