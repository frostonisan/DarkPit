// The index is appended in creation order. A stage may be "visited" after
// either a defeat or an escape, so require a terminal entry in the report itself.
const outcomes = new Set(['battle_victory', 'battle_defeat', 'battle_draw', 'battle_escape_partial', 'battle_escape_total']);
const tiers = [
    new Set(['entity_move', 'entity_swap_move', 'entity_move_marathon', 'trail_move_generated',
        'entity_already_dead', 'attack_dead_body', 'attack_cancelled_dead_target']),
    new Set(['attack_missed', 'attack_reduced', 'attack_dodged', 'entity_battle_regen']),
    new Set(['attack_success', 'damage_resolution', 'attack_damage_with_armor']),
];

function parsed(raw) {
    try { return JSON.parse(raw); } catch { return null; }
}

// Called only after a real quota refusal. Yield after each smaller, atomic
// replacement so the caller retries the exact write before sacrificing more.
function* trimReports(storage, target) {
    const logs = parsed(storage.getItem('BattleLogsIndex'))?.logs;
    if (!Array.isArray(logs)) return;
    for (const [i, log] of logs.entries()) {
        const key = log?.key;
        if (typeof key !== 'string' || !key.startsWith('battleLog_') || key === target) continue;
        let raw = storage.getItem(key);
        const report = parsed(raw);
        if (report?.id !== key || !Array.isArray(report.entries)
            || !outcomes.has(report.entries.at(-1)?.type)) continue;
        const age = logs.length - i - 1;
        const limit = age >= 6 ? 3 : age >= 2 ? 2 : 1;
        for (const tier of tiers.slice(0, limit)) {
            const counts = { ...report.omitted };
            const entries = report.entries.filter(entry => {
                if (!tier.has(entry?.type)) return true;
                counts[entry.type] = (counts[entry.type] || 0) + 1;
                return false;
            });
            if (entries.length === report.entries.length) continue;
            report.entries = entries;
            report.omitted = counts;
            const shorter = JSON.stringify(report);
            if (shorter.length >= raw.length) continue;
            if (storage.getItem(key) !== raw) break;
            storage.setItem(key, shorter);
            raw = shorter;
            yield;
        }
    }
}

export function writeWithReportRelief(storage, key, value) {
    try { storage.setItem(key, value); }
    catch (error) {
        if (error.name !== 'QuotaExceededError') throw error;
        for (const _ of trimReports(storage, key)) {
            try { storage.setItem(key, value); return; }
            catch (retry) { if (retry.name !== 'QuotaExceededError') throw retry; }
        }
        throw error;
    }
}
