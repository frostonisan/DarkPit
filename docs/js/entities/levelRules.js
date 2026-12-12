// Level costs and Will-based level bounds shared by creation, progression and previews.
import { balanceData } from '../data/balanceData.js';

const levelProgressionBalance = balanceData.level.progression;

const levelWillBalance = balanceData.level.will;

const baseValue = levelProgressionBalance.baseXpCost;

const increaseRate = levelProgressionBalance.increaseRatePercent;

export const BASE_MAX_LEVEL = levelWillBalance.baseMaxLevel;

export const WILL_MAX_BONUS = levelWillBalance.targetMaxLevelAtWillCap;

export const maxLevel = levelProgressionBalance.tableMaxLevel;

export const levelDetails = calculateLevelCosts(baseValue, maxLevel, increaseRate);

export function calculateLvlMaxBonus(willValue, config = {}) {
  const cfg = {
    ...levelWillBalance,
    ...config,
  };
  const base = cfg.baseMaxLevel ?? BASE_MAX_LEVEL;
  const wMax = config.willCap ?? config.willMaxBonus ?? cfg.willCap;
  const pivotWill = cfg.pivotWill;
  const targetMaxLevelAtWillCap = cfg.targetMaxLevelAtWillCap ?? WILL_MAX_BONUS;

  const w = Math.max(1, Math.min(Math.floor(Number(willValue) || 0), wMax));

  const lvlMin = Math.round(base * cfg.minLevelRatioAtWillOne);

  let lvlMaxFromWill;

  if (w <= pivotWill) {
    const t = (w - 1) / cfg.prePivotSpan;
    lvlMaxFromWill = lvlMin + (base - lvlMin) * t;
  } else {
    const t = (w - pivotWill) / cfg.postPivotSpan;
    const eased = 1 - (1 - t) * (1 - t); // easeOutQuad
    lvlMaxFromWill = base + (targetMaxLevelAtWillCap - base) * eased;
  }

  return Math.round(lvlMaxFromWill - base);
}

function calculateLevelCosts(baseValue, maxLevel, increaseRate) {
    let levels = [];
    let cumulative = 0;
    let current = baseValue;

    for (let lvl = 2; lvl <= maxLevel; lvl++) {
        const cost = Math.ceil(current);
        cumulative += cost;
        levels.push({ level: lvl, cost, totalExperience: cumulative });
        current *= 1 + increaseRate / 100;
    }

    return levels;
}
