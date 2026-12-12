// The shared selected army configuration loaded from storage.
import { loadFromLocalStorage, EMPTY_ARMY_CONFIG } from './valueStorage.js';

export const armyAConfig = loadFromLocalStorage('armyAConfig', { ...EMPTY_ARMY_CONFIG });
