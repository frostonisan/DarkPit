// Enriched entity catalogue, initialized once independently of scene creation.
import { enrichEntityStats } from './model.js';
import { entitesNest } from '../data/entityNest.js';

export const entitesNestUp = entitesNest.map(ent => enrichEntityStats({ ...ent }));

window.entitesNestUp = entitesNestUp;
