import { generateWildSpecies, wildArchetypeChoices } from '../entities/wildGeneration.js';
import { getClassLabel } from '../entities/archetypeRules.js';
import { entitesNest } from '../data/entityNest.js';
import { calculateEntityPower } from '../combat/statCalculations.js';
import { isPowerCalculationAllowed } from '../procedural/proc-bareme.js';

const increment = (map, name) => map.set(name, (map.get(name) || 0) + 1);
const frequencies = (map, count) => [...map].sort((a,b) => b[1] - a[1])
    .map(([name,n]) => name + ' ' + Math.round(1000 * n / count) / 10 + ' %').join(', ');

// A single bounded sample, with no board writes or retained entities. Stop on
// navigation, combat start, closing the panel or an explicit cancellation.
export function createWildSimulationRow(serial, readLevel) {
    const template = entitesNest.find(t => t.serial === Number(serial));
    const element = document.createElement('details');
    element.className = 'admin-wild-simulation';
    const title = document.createElement('summary');
    title.textContent = 'Simulateur d’espèce';
    const count = document.createElement('input');
    Object.assign(count, { type: 'number', min: '1', max: '1000', value: '100', step: '1' });
    count.setAttribute('aria-label', 'Nombre de générations');
    const run = document.createElement('button');
    run.className = 'admin-wild-button';
    run.type = 'button';
    run.textContent = 'Simuler';
    const report = document.createElement('div');
    report.setAttribute('role', 'status');
    const settings = document.createElement('div');
    settings.append(count, ' individus ', run);
    const description = document.createElement('p');
    if (template) {
        const choices = wildArchetypeChoices(template).close.map(c => getClassLabel(c.key)).join(', ');
        const habitats = Object.entries(template.biome).map(([name, weight]) => name + ' ×' + weight).join(', ');
        description.textContent = [
            'Niveau de référence ' + (template['p-lvl'] ?? 'libre'),
            template.spawn.join(' / ') || 'Hors tirage', habitats, 'Cibles proches — ' + choices
        ].filter(Boolean).join('\n');
    }
    element.append(title, description, settings, report);
    let running = false;
    run.onclick = async () => {
        if (running) { running = false; run.disabled = true; return; }
        if (!count.value || !count.reportValidity()) return;
        const total = count.valueAsNumber, requested = readLevel();
        const classes = new Map(), attacks = new Map();
        let sum = 0, smallest = Infinity, highest = 0, ordinary = 0;
        let alpha = 0, exceptions = 0, unpriced = 0, actual;
        running = true;
        count.disabled = true;
        run.textContent = 'Arrêter';
        try {
            let start = performance.now();
            for (let i = 0; i < total; i++) {
                if (!running || !element.isConnected || !element.open) {
                    report.textContent = 'Simulation arrêtée.';
                    return;
                }
                if (!isPowerCalculationAllowed()) {
                    report.textContent = 'Simulation disponible hors combat.';
                    return;
                }
                const entity = generateWildSpecies(serial, { level: requested });
                actual = entity.level.current;
                const power = calculateEntityPower(entity, { equipment: [] });
                if (power.incomplete || !power.eligibleForGeneration) unpriced++;
                else {
                    smallest = Math.min(smallest, power.score);
                    highest = Math.max(highest, power.score);
                    if (!entity.isAlpha) ordinary = Math.max(ordinary, power.score);
                    sum += power.score;
                }
                if (entity.isAlpha) alpha++;
                if (entity.wild.exception) exceptions++;
                increment(classes, getClassLabel(entity.wild.target));
                for (const attack of entity.attackDetails) {
                    if (!template.attacks?.includes(attack.functionName)) increment(attacks, attack.displayName);
                }
                if (performance.now() - start > 32) {
                    report.textContent = (i + 1) + ' / ' + total;
                    await new Promise(resolve => setTimeout(resolve, 0));
                    start = performance.now();
                }
            }
            const priced = total - unpriced;
            report.textContent = [
                total + ' individus au niveau ' + actual + (actual !== requested ? ' (plafond atteint)' : ''),
                priced ? 'Hidden Power min / moyen / max\n' + [smallest, Math.round(sum / priced), highest].join(' / ') : '',
                ordinary ? 'Maximum hors Alpha ' + ordinary : '',
                'Alpha ' + alpha + ' · Exceptions ' + exceptions + ' · Hors barème ' + unpriced,
                'Archétypes visés\n' + frequencies(classes, total),
                attacks.size ? 'Attaques apprises\n' + frequencies(attacks, total) : 'Aucune attaque supplémentaire'
            ].filter(Boolean).join('\n');
        } catch (error) {
            report.textContent = 'Simulation interrompue. ' + error.message;
        } finally {
            run.textContent = 'Simuler';
            run.disabled = count.disabled = running = false;
        }
    };
    return {element, searchText: 'simulateur espèce sauvage alpha génération hidden power'};
}
