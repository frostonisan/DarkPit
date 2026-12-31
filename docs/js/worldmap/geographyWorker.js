// Même générateur que l'atlas. Aucune lecture de la partie, du personnage
// ou du stockage ici. Les liens pointent sur les mêmes nœuds dans le graphe,
// les sentiers et les ponts, donc on transfère tout dans un seul message.
importScripts('./locationNest.js', './mapSettings.js', './geography.js');

self.onmessage = ({ data: seed }) => {
    const model = createGeography(locationNest, mapSettings, siteAtlas);
    const { nodes, world } = model.expedition(seed);
    const terrain = model.makeTerrain(nodes, world, seed);
    model.terrainCuts(terrain);
    // L'altitude est commune à world et terrain. Transférer chaque tampon
    // une seule fois évite de recopier les grandes grilles sur le fil UI.
    const buffers = new Set();
    for (const layer of [world, terrain]) {
        for (const value of Object.values(layer)) {
            if (ArrayBuffer.isView(value)) buffers.add(value.buffer);
        }
    }
    self.postMessage({ seed, nodes, world, terrain }, [...buffers]);
};
