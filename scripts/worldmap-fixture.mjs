// Playwright only, in an isolated browser context. Place the party on a
// conquered route to a known biome, retaining the game's own stage configs.
export async function positionCampaign({ seed, here, conquered = [here] }) {
    const { openCampaign, readStages, writeStages } = await import('/js/worldmap/campaign.js');
    const { getOrCreateWorldMapID } = await import('/js/storage/gameSession.js');
    writeStages({ stages: [] });
    const mapId = String(getOrCreateWorldMapID());
    const model = createGeography(locationNest, mapSettings, siteAtlas);
    openCampaign(mapId, model, seed);
    const data = readStages();
    data.campaign.here = here;
    for (const id of conquered) {
        if (!id) continue;
        const stage = data.stages.find(s => s.id === data.campaign.ids[id]);
        stage.victory = new Date().toISOString();
        stage.statut = 'finished';
    }
    writeStages(data);
}
