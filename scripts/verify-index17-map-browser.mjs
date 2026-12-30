import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, hasTouch: true });
  page.setDefaultTimeout(8000);
  page.setDefaultNavigationTimeout(30000);
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    let seed = location.hash === '#grotte' ? 1218 : 1207;
    Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    // Observer les poses d'encre même en file://, où relire les pixels du
    // canvas après dessin de la planche locale est interdit.
    const { putImageData, drawImage, createPattern } = CanvasRenderingContext2D.prototype;
    CanvasRenderingContext2D.prototype.createPattern = function (source, repeat) {
      if (source.flagstones) this.canvas.paving = true;
      return createPattern.call(this, source, repeat);
    };
    CanvasRenderingContext2D.prototype.putImageData = function (...args) {
      putImageData.apply(this, args);
      this.canvas.hasWash = true;
      if (this.canvas.id === 'terrain' && args[2] === 0) {
        this.canvas.renders = (this.canvas.renders || 0) + 1;
        this.canvas.stamps = [];
      }
    };
    CanvasRenderingContext2D.prototype.drawImage = function (source, ...args) {
      drawImage.call(this, source, ...args);
      // Suivre le découpage de la planche jusque sur la liaison. Les
      // copies des marges de la bande sont internes à la même image.
      if (['trackArt','stoneTracks','earthTracks'].includes(source.id)) {
        this.canvas.strip = source.id + '/' + args[1];
      }
      if (source.strip && this.canvas !== source) {
        (this.canvas.materials ??= new Set()).add(source.strip);
      }
      if (source.id === 'wallArt') this.canvas.masonry = true;
      if (source.id === 'pavingArt') this.canvas.flagstones = true;
      if (source.masonry) {
        const [,sy] = args;
        (this.canvas.stoneBands ??= new Set()).add(sy);
      }
      if (source.id === 'coastArt') this.canvas.coastal = true;
      if (source.id === 'fractureArt') this.canvas.fractured = true;
      if (source.fractured) {
        const [x,y,w,h] = args;
        (this.canvas.rocks ??= new Set()).add(x/w+4*y/h);
      }
      if (source.coastal) {
        const [x,y,w,h] = args;
        (this.canvas.reefs ??= new Set()).add(x/w+4*y/h);
      }
      if (source.id === 'riverArt') {
        const [x,y,w,h] = args;
        (this.canvas.riverside ??= new Set()).add(x/w+4*y/h);
      }
      if (['viaductArt','northViaductArt','timberArt'].includes(source.id) && !this.canvas.dataset.link) {
        this.canvas.bridgeSheet = source.id;
      }
      const deck = source.bridgeSheet || source.id;
      if (this.canvas.dataset.link &&
          ['bridgeArt','northBridgeArt','footbridgeArt','viaductArt','northViaductArt','timberArt'].includes(deck)) {
        (this.canvas.decks ??= new Set()).add(deck);
        const ratio = source.bridgeSheet ? 2 : 1;
        this.canvas.firstSpan ??= [deck,args[0]*ratio,args[1]*ratio];
      }
      if (this.canvas.id === 'terrain') {
        const [x, y, w, h] = args;
        const offset = { engravings: 0, canopy: 32, nightCanopy: 32, scenery: 48, towns: 64, caverns: 80, ramparts: 96,
          climates: 112 }[source.id] ?? 16;
        this.canvas.stamps.push(offset + x / w + 4 * (y / h));
      }
    };
  });
  await page.goto(new URL('../docs/index-17.html', import.meta.url).href);
  const terrain = () => page.locator('#world > #terrain').evaluate(canvas => ({
    renders: canvas.renders,
    // Compter les gravures dans leurs deux supports sans perdre le contrôle
    // des motifs, des rechargements et des replis de l'ancien terrain.
    stamps: canvas.stamps.concat(Array.from(document.querySelectorAll('#decor [data-stamp]'),
      el => Number(el.dataset.stamp)).filter(id => id < 128)).sort((a,b) => a-b),
    abords: Array.from(document.querySelectorAll('#decor .court'), el => Number(el.dataset.stamp)).sort(),
    width: canvas.width, height: canvas.height,
    behind: canvas.previousElementSibling.id === 'lava' && canvas.nextElementSibling.id === 'decor' &&
      canvas.nextElementSibling.nextElementSibling.id === 'roads' && getComputedStyle(canvas).pointerEvents === 'none'
  }));
  const initialTerrain = await terrain();
  const originalInk = await page.locator('#engraving').elementHandle();
  const originalFringes = await page.locator('#fringes').elementHandle();
  const originalBelts = await page.locator('#ecotones').elementHandle();
  const originalTracks = await page.locator('#tracks').elementHandle();
  const originalStreams = await page.locator('#streams').elementHandle();
  const originalCoast = await page.locator('#littoral').elementHandle();
  const originalFractures = await page.locator('#fractures').elementHandle();
  const originalWall = await page.locator('#decor > canvas').first().elementHandle();
  const originalFloor = await page.locator('#paving canvas').first().elementHandle();
  const originalSpire = await page.locator('#decor .stalagmite').first().elementHandle();
  async function checkEnclosures(textured = true) {
    const details = await page.locator('#decor').evaluate(decor => {
      const stones = [...decor.querySelectorAll('[data-stamp="80"],[data-stamp="81"]')];
      const walls = [...decor.querySelectorAll(':scope > canvas')];
      const paving = [...decor.querySelectorAll('#paving canvas')];
      return {
        courts: paving.length, walls: walls.length,
        paved: paving.every(el => el.hasWash && el.paving && getComputedStyle(el).pointerEvents === 'none'),
        area: paving.reduce((sum,el) => sum + el.width * el.height,0),
        order: !!decor.querySelector('#engraving ~ #paving ~ #littoral ~ #tracks'),
        bands: [...new Set(walls.flatMap(el => [...(el.stoneBands || [])]))],
        variants: new Set(stones.map(el => el.style.getPropertyValue('--cut'))).size,
        spires: stones.filter(el => el.classList.contains('stalagmite')).length,
        square: stones.every(el => el.offsetHeight === el.offsetWidth),
        count: stones.length
      };
    });
    assert.ok(details.count >= 20, 'La bordure de la grotte a disparu');
    assert.equal(details.courts, textured ? details.walls : 0);
    assert.equal(details.order, textured);
    assert.ok(details.paved && details.area <= 4e6, 'Dallage absent, interactif ou trop grand');
    assert.equal(details.spires, textured ? details.count : 0);
    if (textured) {
      assert.ok(details.bands.length >= 2, 'Façade ou chemin de ronde absent');
      assert.ok(details.square && details.variants >= 8, 'Stalagmites étirées ou trop semblables');
    } else assert.deepEqual(details.bands, []);
  }
  await checkEnclosures();
  async function checkFractures(textured = true) {
    const info = await page.locator('#decor > #fractures').evaluate(layer => {
      const tiles = [...layer.querySelectorAll('canvas')];
      return {
        order: !!layer.parentNode.querySelector('#littoral ~ #fractures ~ #streams ~ #tracks'),
        painted: tiles.every(t => t.hasWash && getComputedStyle(t).pointerEvents === 'none'),
        area: tiles.reduce((sum,t) => sum+t.width*t.height,0),
        motifs: [...new Set(tiles.flatMap(t => [...(t.rocks || [])]))],
        rims: document.querySelectorAll('#banks path[stroke],#escarpments path:not([fill])').length,
        beds: [...document.querySelectorAll('#banks path')].map(p => p.getAttribute('fill')),
        impacts: document.querySelectorAll('#engraving pattern image[href$="gravures-impact.jpg"]').length
      };
    });
    assert.ok(info.order && info.painted && info.area > 0 && info.area <= 5e6);
    assert.equal(info.rims, 0, 'Retour des anciennes stries sur les parois');
    assert.equal(info.beds.length, 3, 'La graine 1207 comporte trois impacts secs');
    assert.equal(info.impacts, textured ? info.beds.length : 0);
    if (textured) {
      assert.ok(info.beds.every(fill => fill.startsWith('url(#basin')));
      for (const [min,max] of [[4,6],[8,11],[12,15]]) {
        assert.ok(info.motifs.some(id => id>=min && id<=max), 'Roches absentes de la série '+min);
      }
    } else assert.deepEqual(info.motifs, []);
  }
  await checkFractures();
  async function checkCoast(textured = true) {
    const info = await page.locator('#decor > #littoral').evaluate(layer => {
      const tiles = [...layer.querySelectorAll('canvas')];
      return {
        belowRivers: !!layer.parentNode.querySelector('#littoral ~ #streams'),
        passive: tiles.every(t => t.hasWash && getComputedStyle(t).pointerEvents === 'none'),
        area: tiles.reduce((sum,t) => sum+t.width*t.height,0),
        motifs: [...new Set(tiles.flatMap(t => [...(t.reefs || [])]))],
        sea: getComputedStyle(document.getElementById('map')).backgroundImage.includes('gravures-mer.jpg'),
        clipped: getComputedStyle(document.getElementById('lava')).clipPath.includes('magmaClip')
          && document.querySelector('#magmaClip path')?.getTotalLength() > 0
      };
    });
    assert.ok(info.belowRivers && info.passive && info.clipped, 'Superposition mer, lave et rivières');
    assert.ok(info.area > 0 && info.area <= 14e6);
    assert.equal(info.sea, textured);
    if (textured) {
      assert.ok([0,7,8,12,14,15].every(id => info.motifs.includes(id)),
        'Falaises, récifs ou bois flotté absents du littoral');
      // Les nouvelles salles modifient la place disponible pour les
      // falaises. Vérifier les motifs plus rares sur le cycle complet.
    } else assert.deepEqual(info.motifs, []);
  }
  await checkCoast();
  async function checkStreams(textured = true) {
    const info = await page.locator('#decor > #streams').evaluate(layer => {
      const tiles = [...layer.querySelectorAll('canvas')];
      return {
        underBridges: layer.nextElementSibling?.id === 'tracks',
        painted: tiles.length && tiles.every(t => t.hasWash && getComputedStyle(t).pointerEvents === 'none'),
        area: tiles.reduce((sum,t) => sum+t.width*t.height,0),
        motifs: [...new Set(tiles.flatMap(t => [...(t.riverside || [])]))]
      };
    });
    assert.ok(info.painted && info.underBridges && info.area > 0 && info.area <= 8e6);
    if (textured) {
      assert.ok([3,4,6,9,10,11,12].every(id => info.motifs.includes(id)),
        'Galets, roseaux, branches ou roches de biome absents des berges');
    } else assert.deepEqual(info.motifs, []);
  }
  await checkStreams();
  async function checkTracks(overview, textured = true) {
    const tracks = await page.locator('#tracks canvas').evaluateAll(nodes => nodes.map(n => ({
      hidden: n.hidden, link: n.dataset.link, bridges: n.dataset.bridges,
      decks: [...(n.decks || [])],
      w: n.width, h: n.height, textured: !!n.materials?.size, pointer: getComputedStyle(n).pointerEvents
    })));
    assert.ok(tracks.length && tracks.every(t => t.pointer === 'none' && t.w > 0 && t.h > 0 &&
      t.w <= 4000 && t.h <= 4000 && t.textured === textured));
    assert.ok(tracks.reduce((area,t) => area+t.w*t.h,0) <= 12e6);
    assert.ok(tracks.every(t => !!t.decks.length === (textured && !!t.bridges)),
      'Une gravure de pont doit apparaître uniquement sur les chemins franchissant un obstacle');
    assert.equal(new Set(tracks.map(t => t.link)).size, tracks.length);
    assert.equal(tracks.filter(t => !t.hidden).length, await page.locator('#roads .trail').count());
    assert.equal(tracks.every(t => !t.hidden), overview);
    return new Set(tracks.flatMap(t => t.decks));
  }
  assert.deepEqual(await checkTracks(false), new Set(['footbridgeArt','viaductArt','northViaductArt','timberArt']));
  async function checkMaterials(portrait = false) {
    const links = await page.locator('#tracks canvas').evaluateAll(nodes =>
      Object.fromEntries(nodes.map(el => [el.dataset.link, [...el.materials]])));
    const used = new Set(Object.values(links).flat());
    for (const [sheet, rows] of [['stoneTracks',[6,193,366,530,699,859]],['earthTracks',[12,187,356,526,697,867]]]) {
      for (const row of rows) assert.ok(used.has(sheet+'/'+row), 'Matière de chemin absente ' + sheet + '/' + row);
    }
    assert.deepEqual(links['10-12'], ['stoneTracks/193'], 'Dalles usées entre les deux prisons');
    assert.deepEqual(links['32-34'], ['stoneTracks/6'], 'Empreintes du glacier');
    assert.ok(Object.values(links).some(m => m.includes('stoneTracks/6') && m.includes('trackArt/285')),
      'Aucun sentier ne quitte la neige pour le gravier');
    assert.ok(links['0-1'].includes('trackArt/38') && links['0-1'].includes('earthTracks/12'),
      'Le chemin du camp doit se fondre dans la lande');
    const spans = await page.locator('#tracks canvas[data-bridges]:not([data-bridges=""])').evaluateAll(nodes =>
      Object.fromEntries(nodes.map(el => [el.dataset.link, el.firstSpan])));
    // Suivre les rectangles sources jusque sur le chemin, y compris les
    // demi-planches. La rotation change la vue, jamais le matériau.
    const stone = (side, north) => portrait ? ['viaductArt',0,side] : ['northViaductArt',north,0];
    assert.deepEqual(spans['4-10'], stone(280,291), 'Chaînes à la porte de la prison');
    assert.deepEqual(spans['34-40'], stone(1263,1260), 'Les deux berges sont en marbre, malgré le départ du glacier');
    assert.deepEqual(spans['29-35'], stone(1032,1021), 'Basalte sur la lave malgré le départ du désert');
    assert.deepEqual(spans['15-20'], portrait ? ['northViaductArt',538,0] : ['viaductArt',0,546], 'Pont de pierre au seuil de la grotte');
    assert.deepEqual(spans['20-48'], portrait ? ['timberArt',617,501] : ['timberArt',0,252], 'Rondins du marécage');
    assert.deepEqual(spans['24-26'], portrait ? ['timberArt',927,501] : ['timberArt',628,252], 'Planches de Zelen');
    assert.deepEqual(spans['16-18'], portrait ? ['timberArt',320,501] : ['timberArt',628,16], 'Racines de la forêt');
  }
  await checkMaterials();
  assert.ok(await page.locator('#tracks canvas[data-bridges~="river"]').count(), 'Aucun pont sur la rivière');
  let landscapeFringes, landscapeBelts;
  async function checkDecor() {
    const floors = await page.locator('#engraving #materials').evaluate(el => {
      const types = [];
      for (const rect of el.querySelectorAll('rect')) {
        const type = rect.getAttribute('fill').match(/^url\(#ground-(\w+)\)$/)?.[1];
        const art = document.querySelector('#ground-'+type+' image');
        const mask = document.querySelector('#fade-'+type+' image');
        if (art?.href.baseVal.endsWith('/decors/'+type+'/ground.jpg') &&
            rect.getAttribute('mask') === 'url(#fade-'+type+')' && mask?.href.baseVal.startsWith('data:image/png') &&
            rect.width.baseVal.value > 0 && rect.height.baseVal.value > 0) types.push(type);
      }
      return types.sort();
    });
    assert.deepEqual(floors, ['citadelle','desert','forest','glacier','grotte','homecamp',
      'lande','magma','marecage','throne','village','zelen']);
    const fringe = await page.locator('#materials > #transitions').evaluate(layer => {
      const beds = [...layer.querySelectorAll('rect')].map(rect => {
        const k = rect.getAttribute('fill').match(/^url\(#fringe-ground-(\d)\)$/)?.[1];
        const sheet = document.querySelector('#fringe-ground-'+k+'-piece image');
        const mask = document.querySelector('#fade-verge-'+k+' image');
        return sheet?.href.baseVal.endsWith('/gravures-confins-sol.jpg') &&
          rect.getAttribute('mask') === 'url(#fade-verge-'+k+')' &&
          mask?.href.baseVal.startsWith('data:image/png') && k;
      });
      const marks = [...layer.querySelectorAll('#fringes use')];
      const motifs = new Set(marks.map(m => m.href.baseVal));
      return {
        beds, count: marks.length, varieties: motifs.size,
        clipped: layer.parentNode.getAttribute('clip-path') === 'url(#dryLand)',
        passive: getComputedStyle(layer).pointerEvents === 'none',
        atlas: [...motifs].every(id => document.querySelector(id+' image')?.href.baseVal.endsWith('/gravures-lisieres.png')),
        // En portrait le tri en profondeur change, pas les tirages de la carte.
        stamps: marks.map(m => m.href.baseVal+'/'+m.getAttribute('width')).sort()
      };
    });
    assert.deepEqual(fringe.beds, ['0','1','2','3'], 'Éboulis, sable, humus ou vase absents');
    assert.ok(fringe.clipped && fringe.passive && fringe.atlas, 'Lisières hors sol, interactives ou sans planche');
    assert.ok(fringe.count > 100 && fringe.varieties >= 12, 'Lisières dégarnies ou uniformes');
    landscapeFringes ??= fringe.stamps;
    assert.deepEqual(fringe.stamps, landscapeFringes, 'Les motifs de la lisière changent en portrait');
    const patches = await page.locator('#transitions > #ecotones').evaluate(layer => {
      const tiles = [...layer.querySelectorAll('use')];
      return {
        passive: getComputedStyle(layer).pointerEvents === 'none',
        rows: [...new Set(tiles.map(el => Math.floor(Number(el.href.baseVal.split('-').at(-1))/4)))].sort(),
        stamps: tiles.map(el => el.href.baseVal+'/'+el.getAttribute('width')).sort(),
        art: document.querySelector('#ecotones-0 image')?.href.baseVal
      };
    });
    assert.ok(patches.passive && patches.art.endsWith('/gravures-ecotones.png'));
    assert.deepEqual(patches.rows, [0,1,2,3], 'Toundra, rochers, steppe ou prés humides absents');
    landscapeBelts ??= patches.stamps;
    assert.deepEqual(patches.stamps, landscapeBelts, 'Écotones différents en portrait');
    const layers = await page.evaluate(() => {
      const blocks = [...document.querySelectorAll('#decor .building')];
      const relief = [...document.querySelectorAll('#decor .landform')];
      const art = document.querySelector('#reliefArt');
      const ink = document.querySelector('#decor > #engraving:first-child');
      const bog = [...document.querySelectorAll('#decor .zelen[data-stamp]')];
      const walls = [...document.querySelectorAll('#decor > canvas')];
      const lava = [...document.querySelectorAll('#lava > *')];
      return {
        blocks: blocks.map(el => Number(el.dataset.stamp)),
        wetland: bog.length && ink?.querySelector('#backwaters path') && bog.every(el =>
          getComputedStyle(el).backgroundImage.includes('gravures-zelen.png') &&
          getComputedStyle(el).pointerEvents === 'none' && el.style.getPropertyValue('--waterline')),
        engraving: ink && getComputedStyle(ink).pointerEvents === 'none' &&
          ['hatching', 'banks', 'soundings', 'escarpments'].every(id =>
            ink.querySelector('#'+id+' path[d]')?.getTotalLength() > 0) &&
          ['grain','strata'].every((id,i) => {
            const file = 'gravures-'+(i ? 'falaise' : 'sol')+'.jpg';
            return ink.querySelector('#'+id+' image')?.href.baseVal.endsWith(file) &&
              ink.querySelector('path[fill="url(#'+id+')"]');
          }),
        relief: relief.map(el => Number(el.dataset.stamp)),
        size: [art.naturalWidth, art.naturalHeight],
        sharp: relief.every(el => {
          const ink = getComputedStyle(el);
          const file = el.classList.contains('stalagmite') ? 'stalagmites' :
            el.classList.contains('underbrush') ? 'paysage' :
            el.classList.contains('summit') ? 'sommets' : 'terroirs';
          return ink.backgroundImage.includes('gravures-'+file+'.png') &&
            !ink.backgroundPosition.includes('NaN') && el.offsetWidth > 0 && el.offsetHeight > 0;
        }),
        fallback: ['groves','engravings','towns','caverns','ramparts','climates'].some(id => document.getElementById(id).src),
        native: blocks.every(el => getComputedStyle(el).backgroundImage.includes('gravures-quartiers.png')),
        original: document.querySelector('#terrain').stamps,
        walls: walls.map(el => [el.width,el.height,el.offsetWidth,el.offsetHeight]),
        lava: lava.length && lava.every(el => getComputedStyle(el).backgroundImage.includes('coulees.jpg')),
        passive: [...blocks,...walls,...lava,...relief].every(el => getComputedStyle(el).pointerEvents === 'none')
      };
    });
    const district = id => (id >= 64 && id <= 72) || id === 74 || id === 75 || (id >= 96 && id <= 99);
    assert.ok(layers.engraving, 'Gravure du terrain absente ou interactive');
    assert.ok(layers.wetland, 'Sol ou silhouettes de Zelen absents');
    assert.ok(await page.locator('#backwaters path').evaluateAll(paths =>
      paths.every(path => Number(path.getAttribute('stroke-width')) < 1)),
      'Le bord de Zelen doit rester sans cerne sous les roseaux');
    assert.ok(layers.passive && layers.native && layers.lava, 'Décor interactif ou texture absente');
    assert.deepEqual(layers.size,[2688,2688]);
    assert.ok(layers.sharp && !layers.fallback, 'Planche manquante ou ancien décor chargé en double');
    assert.ok(layers.relief.length>100 && layers.original.every(id=>id===30),
      'Seules les hachures de la mer doivent rester sur le fond réduit');
    assert.ok(layers.blocks.every(id => district(id) || id === 82 || id === 83));
    assert.ok(layers.blocks.some(id => id >= 64 && id < 72), 'Village sans maisons');
    assert.ok(layers.blocks.some(id => id >= 96 && id <= 99), 'Prison sans tours');
    assert.ok(!layers.original.some(district), 'Décor dessiné en double sur le fond réduit');
    assert.ok(layers.walls.length && layers.walls.every(([w,h,x,y]) => w>x && h>y && w<=4000 && h<=4000));
    assert.ok(layers.walls.reduce((sum,[w,h]) => sum+w*h,0) <= 6e6);
  }
  await checkDecor();
  assert.ok(await page.locator('#decor .summit').count(), 'Grands sommets absents');
  for (const id of [128,132,134]) assert.ok(initialTerrain.abords.includes(id), 'Abords du lieu absents '+id);
  // La prison de cette Pangée forme une enclave fortifiée dans la forêt.
  assert.ok(initialTerrain.stamps.filter(id => id >= 96 && id < 100).length >= 5, 'Tours de la prison absentes');
  assert.ok(initialTerrain.stamps.filter(id => id === 80 || id === 81).length >= 20, 'Enceinte de stalagmites absente');
  assert.ok(!initialTerrain.stamps.some(id => id >= 104 && id < 112), 'Ancienne corniche suspendue');
  assert.ok(initialTerrain.behind);
  assert.equal(initialTerrain.renders, 1);
  assert.ok(initialTerrain.width <= 4000 && initialTerrain.height <= 4000
    && initialTerrain.width * initialTerrain.height <= 9e6);
  assert.ok(!initialTerrain.stamps.some(id => [0, 1, 2, 3, 10, 11, 12, 59, 60, 61, 62, 63, 73].includes(id)),
    'Illustration de lieu isolée dans le décor');
  const entrances = initialTerrain.stamps.filter(id => id === 4).length;
  assert.ok(entrances >= 2, 'Entrées et sorties de grotte absentes');
  const openings = await page.getAttribute('#tunnelOpenings', 'd');
  assert.equal(openings.split('M').length - 2, entrances, 'Découpe des chemins désynchronisée');
  assert.ok(await page.locator('#roads g[clip-path="url(#tunnels)"] .trail').count());
  assert.ok(!initialTerrain.stamps.some(id => id >= 124), 'Ancien décor de sorcière dans Zelen');
  let marshLandscape = initialTerrain.stamps.includes(6);
  assert.ok(initialTerrain.stamps.some(id => id >= 16 && id <= 20), 'Arbres à la plume absents');
  const groves = initialTerrain.stamps.filter(id => id >= 32 && id < 48);
  assert.equal(new Set(groves).size, 16, 'Planche de forêt incomplète');
  assert.ok(groves.length > 100, 'Forêt clairsemée');
  assert.ok(new Set(initialTerrain.stamps.filter(id => id >= 48 && id <= 58)).size >= 9, 'Décor naturel incomplet');
  for (const [low, high, name] of [[64, 72, 'village'], [72, 76, 'prison'], [76, 80, 'désert'],
    [80, 88, 'grotte'], [88, 96, 'marécage'], [112, 116, 'magma'], [116, 120, 'glacier'],
    [120, 124, 'jungle'], [92, 96, 'Zelen']]) {
    const motifs = initialTerrain.stamps.filter(id => id >= low && id < high);
    assert.ok(new Set(motifs).size >= 3 && motifs.length >= 5, 'Décor insuffisant dans le biome ' + name);
  }
  const scale = () => page.locator('#world').evaluate(el => new DOMMatrix(getComputedStyle(el).transform).a);
  const read = selector => page.locator(selector).innerText();
  const hp = async () => parseInt(await read('#hp'), 10);
  const light = () => page.locator('#forecast .on').count();
  const current = () => read('#biome');
  async function crossGate(to) {
    const state=()=>page.evaluate(()=>['day','hp','count','progress','event','message','enemyXP','scale']
      .map(id=>document.getElementById(id).textContent).concat(document.querySelectorAll('#forecast .on').length));
    const before=await state();
    const gate=page.locator('.passage[data-to="'+to+'"]');
    assert.equal(await gate.locator('.outcomes, .details, [data-act]').count(),0);
    await gate.click();
    assert.deepEqual(await state(),before,'Une flèche a consommé un jour ou déclenché une rencontre');
  }
  const inspect = async site => {
    const panel = site.locator('.details');
    if (!await panel.isVisible()) await site.locator('button.place').click();
    assert.ok(await panel.isVisible(), 'Fiche du lieu absente');
    return panel;
  };
  const actAt = async (selector, act) => {
    const site = page.locator(selector).filter({ has: page.locator(`[data-act="${act}"]`) }).first();
    const panel = await inspect(site);
    await panel.locator(`[data-act="${act}"]`).click();
  };
  const play = (act, id = 1) => actAt(`.site[data-id="${id}"]`, act);
  const checkButtons = async () => {
    const sites = await page.locator('.site:has(.outcomes)').all();
    for (const site of sites) {
      const panel = await inspect(site);
      const accessible = await panel.locator('.outcomes button').evaluateAll(buttons =>
        buttons.length === 3 && buttons.every(button => {
          const { x, y, width, height } = button.getBoundingClientRect();
          const hit = document.elementFromPoint(x + width / 2, y + height / 2);
          return x >= 0 && x + width <= innerWidth && y >= 0 && y + height <= innerHeight && button.contains(hit);
        }));
      if (!accessible) return false;
      await panel.locator('.close').click();
    }
    return sites.length > 0;
  };
  // La génération et les rotations repeignent toutes les couches du relief.
  const generation = { timeout: 25000 };
  const choose = name => page.locator(`#modal [data-choice="${name}"]`).click(name==='start' ? generation : {});
  const restart = async () => {
    await page.click('#restart', generation);
    if (await page.locator('#modal').isVisible()) await choose('start');
    assert.equal(await hp(), 100);
    assert.equal(await read('#day'), 'Jour 1');
  };
  assert.equal(await current(), 'Homecamp');
  assert.ok(await page.isHidden('#returns'));
  assert.ok(await page.isVisible('#biome'));
  assert.equal(await page.locator('.site .name').count(),0);
  assert.ok(await page.isVisible('[data-id="1"] .pin use[href="#cross"]'));
  assert.equal(await read('[data-id="2"] .pin'),'!');
  assert.equal(await read('[data-id="3"] .pin'),'?');
  assert.equal(await page.locator('.place').evaluateAll(els=>els.every(el=>/^[!?]?$/.test(el.textContent.trim()))),true);
  assert.equal(await hp(), 100);
  assert.equal(await light(), 4);
  assert.equal(await page.locator('.outcomes button').count(), 6);
  assert.ok(await page.locator('.blocked').count());
  assert.equal(await page.locator('.blocked [data-act]').count(), 0);
  assert.equal(await page.locator('.outcomes:visible').count(), 0);
  const firstSite = page.locator('.site[data-id="1"]');
  const unaltered = await page.getAttribute('#world', 'style');
  const picture = firstSite.locator(':scope > .art');
  const frame = await picture.boundingBox();
  const caption = await firstSite.locator('button.place').boundingBox();
  assert.ok(caption.y > frame.y && caption.y < frame.y + frame.height, 'Bouton hors de la gravure');
  const filter = await picture.evaluate(el => getComputedStyle(el).filter);
  const xTree = frame.x + frame.width / 2, yTree = frame.y + frame.height / 3;
  await page.mouse.move(xTree, yTree);
  assert.equal(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.id, [xTree, yTree]), 'map');
  assert.equal(await page.locator('#mist.inspect, .place:hover').count(), 0);
  await page.mouse.click(xTree, yTree);
  assert.equal(await page.locator('.details:popover-open').count(), 0);
  await firstSite.locator('.place').hover();
  assert.equal(await picture.evaluate(el => getComputedStyle(el).filter), filter);
  const firstPanel = await inspect(firstSite);
  assert.equal(await firstPanel.locator('h3').innerText(), 'Bosquet des pins');
  assert.equal(await picture.evaluate(el => getComputedStyle(el).filter), filter);
  assert.equal(await current(), 'Homecamp');
  assert.equal(await hp(), 100);
  assert.equal(await read('#day'), 'Jour 1');
  assert.equal(await page.getAttribute('#world', 'style'), unaltered);
  await page.keyboard.press('Escape');
  assert.ok(await firstPanel.isHidden());
  await firstSite.locator('.place').press('Enter');
  assert.ok(await firstPanel.isVisible());
  await firstPanel.locator('.close').click();
  assert.ok(await firstPanel.isHidden());
  const wind = () => page.locator('#mist').evaluate(mist =>
    mist.getAnimations({ subtree: true }).filter(a => a.animationName).map(a => a.currentTime));
  const initial = await wind();
  assert.equal(initial.length, 2);
  await page.waitForFunction(t => document.getElementById('mist').getAnimations({ subtree: true })
    .filter(a => a.animationName).every((a, i) => a.currentTime > t[i]), initial);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  assert.deepEqual(await wind(), []);
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  // Le déplacement de la caméra ne révèle aucun stage et ne lance pas de combat.
  const startView = await page.locator('#world').getAttribute('style');
  const known = await page.locator('.site').count();
  await page.click('#out');
  const chosenScale = await scale();
  // Selon le relief, les deux premières cases peuvent exiger un décalage
  // au zoom initial qui n'est plus nécessaire à l'échelle choisie.
  await page.click('#center');
  const zoomed = await page.locator('#world').getAttribute('style');
  assert.notEqual(zoomed, startView);
  await page.mouse.move(75, 235);
  await page.mouse.down();
  await page.mouse.move(260, 350, { steps: 5 });
  await page.mouse.up();
  assert.notEqual(await page.locator('#world').getAttribute('style'), zoomed);
  await page.click('#center');
  assert.equal(await scale(), chosenScale);
  assert.equal(await page.locator('#world').getAttribute('style'), zoomed);
  assert.equal(await page.locator('.site').count(), known);

  await play('flee');
  assert.equal(await hp(), 97);
  assert.equal(await current(), 'Homecamp');
  assert.equal(await light(), 3);
  assert.match(await read('#progress'), /^0 /);
  assert.match(await firstSite.locator('.details').textContent(), /Ennemi 92 PV/);
  await page.click('#anima');
  assert.equal(await page.locator('[data-choice="restore"]').count(), 0);
  await choose('close');
  await page.click('#night');
  assert.equal(await hp(), 100);
  assert.equal(await light(), 2);
  assert.deepEqual(await terrain(), initialTerrain, 'Caméra, combat et nuit doivent conserver la gravure');
  assert.ok(await originalInk.evaluate(el => el.isConnected), 'La caméra a reconstruit les tracés du terrain');
  await originalInk.dispose();
  assert.ok(await originalStreams.evaluate(el => el.isConnected), 'Les rivières ont été repeintes en voyageant');
  await originalStreams.dispose();
  assert.ok(await originalCoast.evaluate(el => el.isConnected), 'Le voyage a reconstruit le littoral');
  await originalCoast.dispose();
  assert.ok(await originalFractures.evaluate(el => el.isConnected), 'Le voyage a reconstruit les failles');
  await originalFractures.dispose();
  for (const el of [originalWall, originalSpire, originalFloor]) {
    assert.ok(await el.evaluate(node => node.isConnected), 'Le voyage a reconstruit les enceintes');
    await el.dispose();
  }
  assert.ok(await originalTracks.evaluate(el => el.isConnected), 'Les pistes ont été repeintes en voyageant');
  await originalTracks.dispose();
  assert.ok(await originalFringes.evaluate(el => el.isConnected), 'Les lisières ont été repeintes en voyageant');
  await originalFringes.dispose();
  assert.ok(await originalBelts.evaluate(el => el.isConnected), 'Les écotones ont été repeints en voyageant');
  await originalBelts.dispose();
  assert.equal(await scale(), chosenScale);

  // Le voile passe devant les cartes, sans capter les clics, même à zéro.
  await restart();
  const nextTerrain = await terrain();
  assert.equal(nextTerrain.renders, 2);
  assert.notDeepEqual(nextTerrain.stamps, initialTerrain.stamps);
  for (let i = 0; i < 3; i++) await page.click('#night');
  assert.equal(await light(), 1);
  assert.equal(await read('#weather'), 'Brouillard proche');
  assert.equal(await page.locator('.fringe .outcomes').count(), 2);
  assert.ok(await page.locator('.fringe').first().evaluate(site =>
    getComputedStyle(site).maskImage.includes('linear-gradient')));
  assert.ok(await page.locator('#mist').evaluate(mist =>
    mist.previousElementSibling.id === 'world' && getComputedStyle(mist).pointerEvents === 'none'
      && getComputedStyle(mist).maskImage.includes('radial-gradient')));
  assert.ok(await checkButtons());
  await inspect(firstSite);
  await page.hover('[data-id="1"] [data-act="flee"]');
  assert.equal(await page.locator('#mist.inspect').count(), 1);
  await play('flee');
  assert.equal(await light(), 0);
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mist'))
    .getPropertyValue('--clear').trim() === '0');
  assert.equal(await page.locator('#map.lost .outcomes button').count(), 6);
  assert.equal(await page.locator('.site').count(), 3);
  assert.ok(await checkButtons());
  await play('win');
  assert.equal(await light(), 2);
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mist'))
    .getPropertyValue('--clear').trim() === '1');
  assert.equal(await current(), 'Lande');
  assert.equal(await scale(), chosenScale);
  await actAt('.visited.camp', 'travel');
  assert.equal(await scale(), chosenScale);
  await play('win', 2);
  assert.equal(await current(), 'Lande');
  await restart();
  await play('win');
  for (let i = 0; i < 6; i++) await page.click('#night');
  assert.equal(await read('#weather'), 'Brouillard épais');
  assert.equal(await page.locator('[data-id="2"]').count(), 0);
  await actAt('.visited.camp', 'travel');
  assert.equal(await current(), 'Homecamp');
  assert.equal(await light(), 0);
  await play('win', 2);
  assert.equal(await read('#weather'), 'Refuge de balise');

  // La seconde défaite plonge dans la brume avant la régénération du jour.
  await restart();
  await play('lose');
  assert.equal(await hp(), 71);
  assert.equal(await light(), 2);
  await choose('close');
  await play('lose');
  await choose('close');
  assert.equal(await light(), 0);
  assert.equal(await hp(), 40);
  assert.equal(await read('#weather'), 'Brouillard épais');
  assert.equal(await page.locator('.site').count(), 3);
  assert.equal(await read('#regen'), '0 PV/j');
  await page.click('#night');
  assert.equal(await hp(), 40);
  assert.match(await firstSite.locator('.details').textContent(), /Ennemi 60 PV/);
  await page.click('#anima');
  await choose('restore');
  assert.equal(await hp(), 71);
  assert.equal(await read('#count'), '0');
  assert.equal(await light(), 0);
  assert.equal(await read('#day'), 'Jour 4');
  assert.match(await firstSite.locator('.details').textContent(), /Ennemi 60 PV/);
  await play('win');
  assert.equal(await current(), 'Lande');
  assert.equal(await light(), 2);
  assert.equal(await hp(), 69);
  assert.match(await read('#message'), /Sortie du brouillard.*\+6 PV/);
  assert.equal(await read('#enemy'), 'Ennemis niv. 2');
  assert.equal(await read('#day'), 'Jour 5');

  // Vitalisation est utilisable sous le brouillard, sans avancer le temps.
  await restart();
  for (let i = 0; i < 2; i++) { await play('lose'); await choose('close'); }
  await page.click('#anima');
  await choose('heal');
  assert.equal(await hp(), 90);
  assert.equal(await read('#day'), 'Jour 3');
  assert.equal(await light(), 0);
  for (let i = 0; i < 8 && await hp(); i++) await play('lose');
  assert.equal(await read('#modalHeading'), 'Fin de l’expédition');
  assert.equal(await hp(), 0);
  assert.equal(await page.isDisabled('#night'), true);
  await choose('close');

  // La chute de la dernière entité impose un choix explicite.
  await restart();
  for (let i = 0; i < 8; i++) {
    const before = await hp();
    await play('lose');
    if (await hp() === 0) {
      await page.keyboard.press('Escape');
      assert.ok(await page.locator('#modal').isVisible());
      await choose('restore');
      assert.equal(await hp(), before);
      break;
    }
    await choose('close');
  }
  assert.equal(await read('#count'), '0');

  // Une balise donne une seule charge et protège aussi les voisins.
  await restart();
  await play('win', 2);
  assert.equal(await read('#count'), '2');
  await actAt('.visited.camp', 'travel');
  await actAt('.visited.beacon', 'travel');
  assert.equal(await read('#day'), 'Jour 4');
  assert.match(await read('#message'), /1 jour de marche/);
  assert.equal(await hp(), 100);
  assert.equal(await read('#count'), '2');
  await actAt('.visited.camp', 'travel');
  for (let i = 0; i < 6; i++) await page.click('#night');
  assert.equal(await light(), 0);
  assert.equal(await read('#weather'), 'Refuge de balise');
  await play('lose');
  await choose('close');
  assert.match(await read('#message'), /\+6 PV/);
  const wounded = await hp();
  await page.click('#night');
  assert.equal(await hp(), Math.min(100, wounded + 30));
  await play('win');
  await page.click('#anima');
  assert.equal(await page.locator('[data-choice="restore"]').count(), 0);
  await choose('close');

  // Reconstituer le graphe depuis les chemins effectivement affichés. Chaque
  // case principale doit rester sur un parcours complet de treize étapes,
  // si une vallée se resserre ou si plusieurs branches se rejoignent.
  async function inspectRoutes() {
    const graph = await page.locator('#map').evaluate(map => {
      const positions = new Map([...map.querySelectorAll('#sites .site')].map(el => [
        parseFloat(el.style.left) + ',' + parseFloat(el.style.top), Number(el.dataset.id)
      ]));
      const edges = [...map.querySelectorAll('#roads .trail')].map(path =>
        [0, path.getTotalLength()].map(distance => {
          const { x, y } = path.getPointAtLength(distance);
          return positions.get(Math.round(x) + ',' + Math.round(y));
        }));
      const boss = Number(map.querySelector('.boss').dataset.id);
      const points = [...positions.keys()].filter(key => positions.get(key) <= boss).map(key => key.split(',').map(Number));
      const unit = axis => parseFloat(map.style.getPropertyValue('--unit-' + axis));
      const middle = values => (Math.max(...values) + Math.min(...values)) / 2;
      const cx = middle(points.map(p => p[0])), cy = middle(points.map(p => p[1]));
      const center = Math.min(...points.map(([x, y]) => Math.hypot((x-cx)/unit('x'), (y-cy)/unit('y'))));
      const excursions = [...map.querySelectorAll('.site.excursion')].map(el => Number(el.dataset.id));
      return { size: positions.size, edges, center, boss, excursions };
    });
    const links = Array.from({ length: graph.size }, () => new Set());
    for (const [a, b] of graph.edges) {
      assert.ok(links[a] && links[b] && a !== b && !links[a].has(b));
      links[a].add(b);
      links[b].add(a);
    }
    // Retirer seulement les branches optionnelles après vérification de
    // leurs liens affichés pour contrôler aussi l'ancien parcours intégral.
    assert.equal(graph.excursions.length, graph.size - graph.boss - 1);
    assert.ok(graph.excursions.length);
    for (const id of graph.excursions.sort((a,b) => b-a)) {
      assert.ok([...links[id]].some(next => next < id));
      for (const next of links[id]) links[next].delete(id);
    }
    links.length = graph.boss + 1;
    function distances(from) {
      const result = Array(links.length).fill(Infinity), queue = [from];
      result[from] = 0;
      for (const id of queue) {
        for (const next of links[id]) if (result[next] === Infinity) {
          result[next] = result[id] + 1;
          queue.push(next);
        }
      }
      return result;
    }
    const depth = distances(0), left = distances(graph.boss);
    assert.ok(depth.every((d, id) => d + left[id] === 13), 'Étape isolée, cul-de-sac ou raccourci');
    const widths = Array.from({ length: 14 }, (_, s) => depth.filter(d => d === s).length);
    return { widths, arrivals: links[graph.boss].size, edges: links.reduce((sum,row) => sum + row.size, 0) / 2, center: graph.center };
  }

  // Avancer à chaque intersection sans libérer de balise, sur plusieurs cartes.
  const layouts = new Set();
  const branches = new Set(), approaches = new Set();
  let central = 0, narrow = false;
  const directions = new Set();
  for (let run = 0; run < 4; run++) {
    await restart();
    layouts.add(await read('#progress'));
    await page.click('#overview');
    const graph = await inspectRoutes();
    const routeSteps=await page.locator('.site:not(.beacon,.excursion)').evaluateAll(els=>
      Object.fromEntries(els.map(el=>[el.dataset.id,Number(el.dataset.step)])));
    await checkTracks(true);
    const pockets = await page.locator('.site[data-extent="enclave"]').evaluateAll(sites => {
      const byRank = {};
      for (const {dataset:{rank, bonus, id}} of sites) {
        const area = byRank[rank] ??= { ids: [], award: Number(bonus) >= 25 ? 2 : 1 };
        area.ids.push(id);
      }
      return Object.values(byRank);
    });
    const captured = new Set();
    branches.add(graph.widths.join(','));
    approaches.add(graph.arrivals);
    if (graph.center < 1.5) central++;
    if (graph.widths.slice(3, 12).includes(1)) narrow = true;
    await page.click('#overview');
    for (let step = 0; step < 13; step++) {
      const from=await page.locator('.current').evaluate(el=>[parseFloat(el.style.left),parseFloat(el.style.top)]);
      const gates=await page.locator('.passage').evaluateAll(els=>els.map(el=>el.dataset.to));
      const forward=gates.find(id=>routeSteps[id]===step+1);
      if (forward) await crossGate(forward);
      const next = await page.locator('.site:not(.beacon,.excursion) [data-act="win"]').evaluateAll((buttons,from) => {
        const sites = buttons.map(button => button.closest('.site'));
        const rank = s => Number(s.dataset.step);
        sites.sort((a, b) => rank(b) - rank(a) || Number(b.matches('.exit')) - Number(a.matches('.exit')));
        if (!sites.length) return null;
        const to = sites[0].style;
        const dx = parseFloat(to.left) - from[0];
        const dy = parseFloat(to.top) - from[1];
        return { id: sites[0].dataset.id, dx, dy };
      },from);
      assert.ok(next, 'Aucune étape accessible vers le Trône');
      if (Math.abs(next.dx) > 80) directions.add(next.dx > 0 ? 'est' : 'ouest');
      if (Math.abs(next.dy) > 80) directions.add(next.dy > 0 ? 'sud' : 'nord');
      assert.ok(await page.locator('.site').evaluateAll(sites => {
        const boxes = sites.map(s => s.getBoundingClientRect());
        return boxes.every((a, i) => boxes.slice(i + 1).every(b =>
          a.right <= b.left || a.left >= b.right || a.top >= b.bottom || a.bottom <= b.top));
      }), 'Deux stages se recouvrent');
      await play('win', next.id);
      captured.add(next.id);
      const award = pockets.filter(p => p.ids.every(id => captured.has(id))).reduce((sum,p) => sum + p.award,0);
      assert.equal(await read('#count'), String(1 + award), 'Récompense d’enclave prématurée ou perdue');
      assert.equal(await scale(), chosenScale, 'La victoire a changé le zoom');
    }
    assert.equal(await current(), 'Trône');
    const arrivals = await page.locator('.site.current').evaluate(boss =>
      [...document.querySelectorAll('#roads .trail')].filter(path => {
        const end = path.getPointAtLength(path.getTotalLength());
        return Math.round(end.x) === parseFloat(boss.style.left) && Math.round(end.y) === parseFloat(boss.style.top);
      }).length);
    assert.equal(arrivals, graph.arrivals, 'Une arrivée au Trône a disparu');
    assert.equal(await read('#modalHeading'), 'Le Trône est à vous');
    assert.equal(await read('#day'), 'Jour 14');
    await choose('close');
    assert.equal(await page.locator('.outcomes').count(), 0);
  }
  assert.ok(layouts.size > 1, 'Les expéditions doivent varier');
  assert.ok(branches.size > 1 && approaches.size > 1, 'Les embranchements et les arrivées doivent varier');
  assert.ok(narrow && central >= 3, 'Les routes doivent aussi converger et occuper le centre de la carte');
  assert.equal(directions.size, 4, 'Les chemins doivent progresser dans toutes les directions');
  for (const [width, height] of [[390, 844], [844, 390], [360, 740]]) {
    await page.setViewportSize({ width, height });
    // La rotation reprojette le relief. Vérifier cette première carte avant
    // de tester le rechargement, qui en génère une seconde.
    await page.waitForSelector(width < height ? '#map.portrait' : '#map:not(.portrait)', generation);
    await page.reload();
    await restart();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.ok(await checkButtons());
    for (let i = 0; i < 4; i++) await page.tap('#night');
    assert.equal(await light(), 0);
    assert.ok(await checkButtons());
    // Même à zéro lumière, un voisin reste visible et directement jouable.
    assert.equal(await page.getAttribute('#neighbors', 'aria-pressed'), 'false');
    assert.ok(await page.locator('[data-id="1"]').evaluate(el => Number(getComputedStyle(el).opacity) > 0));
    await firstSite.locator('.place').tap();
    assert.equal(await current(), 'Homecamp');
    await page.tap('[data-id="1"] [data-act="win"]');
    assert.equal(await hp(), 95);
    assert.equal(await light(), 2);
    assert.equal(await current(), 'Lande');
  }

  // Les lieux conquis restent accessibles, mais les combats lointains restent bloqués.
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.waitForSelector('#map:not(.portrait)', generation);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await play('win', 2);
  const protectedIds = () => page.locator('.site.sheltered').evaluateAll(sites =>
    sites.map(site => site.dataset.id).sort());
  const refuge = await protectedIds();
  assert.ok(refuge.includes('0') && refuge.includes('2') && refuge.length >= 3);
  await actAt('.visited.camp', 'travel');
  await play('win');
  for (let i = 0; i < 6; i++) await page.click('#night');
  assert.equal(await read('#weather'), 'Brouillard épais');
  assert.equal(await read('#regen'), '0 PV/j');
  assert.deepEqual(await protectedIds(), refuge);
  assert.ok(await page.isEnabled('.remote.beacon [data-act="travel"]'));
  assert.match(await page.locator('.remote.beacon .details').textContent(), /Rejoindre · 2 jours/);
  assert.equal(await page.locator('.remote .outcomes').count(), 0);
  assert.ok(await page.isEnabled('.visited.camp [data-act="travel"]'));
  for (let i = 0; i < 3; i++) await page.click('#out');
  await page.mouse.move(160, 310);
  await page.mouse.down();
  await page.mouse.move(80, 260, { steps: 4 });
  await page.mouse.up();
  await page.mouse.move(5, 5);

  // Isoler la brume sur un fond uni. La retirer change les pixels sur l'armée
  // engloutie, mais ni dans la clairière, ni sur le voisin direct de la balise.
  async function hasFog(selector, offset = 0) {
    const box = await page.locator(selector).boundingBox();
    const clip = { x: Math.round(box.x + box.width / 2 + offset) - 5,
      y: Math.round(box.y + box.height / 2) - 5, width: 10, height: 10 };
    const style = '#world { visibility:hidden } #map { background:#dad3c8 !important }';
    const withFog = await page.screenshot({ clip, style });
    const withoutFog = await page.screenshot({ clip, style: style + '#mist { visibility:hidden }' });
    return !withFog.equals(withoutFog);
  }
  assert.equal(await hasFog('.current'), true);
  assert.equal(await hasFog('.remote.beacon', 47), false);
  assert.equal(await hasFog('.visited.camp'), false);
  assert.equal(await current(), 'Lande');
  assert.equal(await read('#count'), '2');
  // Dans la brume, le camp voisin de la balise soigne, la Lande I non.
  await actAt('.exit', 'flee');
  const beforeRefuge = await hp();
  await actAt('.remote.beacon', 'travel');
  assert.equal(await hp(), Math.min(100, beforeRefuge + 12));
  await page.click('#returns');
  await page.click('#modal [data-return="1"]');
  assert.equal(await current(), 'Lande');
  assert.equal(await hp(), Math.min(100, beforeRefuge + 18));
  assert.equal(await light(), 0);
  assert.equal(await read('#count'), '2');
  await actAt('.exit', 'win');
  await actAt('.beacon', 'win');
  assert.equal(await read('#count'), '3');
  assert.equal(await page.locator('#roads .halo').count(), 2);
  const both = await protectedIds();
  assert.ok(both.length > refuge.length && refuge.every(id => both.includes(id)));
  await restart();
  assert.equal(await page.locator('#clearings circle').count(), 0);
  assert.equal(await page.locator('.site.sheltered').count(), 0);

  // Les lieux conquis restent en mémoire, les lieux seulement aperçus non.
  await page.reload();
  await play('win');
  await actAt('.exit', 'win');
  const origin = await current();
  for (let i = 0; i < 4; i++) await page.click('#night');
  assert.equal(await light(), 2);
  assert.equal(await read('#weather'), 'Brouillard proche');
  assert.equal(await page.locator('[data-id="0"]').count(), 0);
  assert.equal(await page.locator('[data-memory]').count(), 1);
  const camp = page.locator('[data-memory="0"]');
  assert.equal((await camp.textContent()).trim(), '');
  assert.equal(await camp.locator('rect').count(),1);
  assert.ok(await page.isEnabled('.site.visited[data-id="1"] [data-act="travel"]'));
  assert.ok(await camp.evaluate(el => getComputedStyle(el).pointerEvents === 'none'));
  assert.ok(await page.locator('#memory').evaluate(el => {
    const opacity = Number(getComputedStyle(el).opacity);
    return opacity > 0 && opacity < 0.5;
  }));
  for (let i = 0; i < 5; i++) await page.click('#out');
  const box = await camp.boundingBox();
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  assert.ok(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.id === 'map', [x, y]));
  await page.mouse.click(x, y);
  assert.equal(await current(), origin);
  await page.click('#night');
  assert.equal(await camp.count(), 1);
  await page.click('#night');
  await page.mouse.move(5, 5);
  assert.equal(await light(), 0);
  assert.equal(await camp.count(), 1);
  assert.ok(await page.locator('.site').evaluateAll(sites =>
    sites.every(site => Number(getComputedStyle(site).opacity) > 0)));
  const day = await read('#day');
  await page.click('#neighbors');
  assert.equal(await read('#day'), day);
  assert.equal(await light(), 0);
  assert.equal(await camp.count(), 1);
  assert.ok(await page.locator('#landmarks .site').evaluateAll(sites =>
    sites.length && sites.every(site => Number(getComputedStyle(site).opacity) > 0.8)));
  await actAt('.fight', 'win');
  assert.equal(await light(), 2);
  assert.equal(await camp.count(), 1);
  assert.equal(await page.locator('[data-memory="1"]').count(), 1);
  assert.ok(await page.isHidden('#neighbors'));

  // Les deux niveaux existent simultanément. En avançant, le camp passe
  // dans le brouillard lointain, sans effacer les souvenirs plus proches.
  await actAt('.exit', 'win');
  assert.equal(await camp.count(), 0);
  const memories = () => page.locator('[data-memory]').evaluateAll(nodes =>
    nodes.map(n => Number(n.dataset.memory)));
  assert.equal(await light(), 4);
  // Depuis Lande VI, le camp (5,41) est déjà derrière la seconde bande
  // (5,17). Tester les souvenirs ici avant que le massif masque la surface.
  assert.equal(await camp.count(), 0);
  assert.deepEqual(await memories(), [1]);
  assert.ok(await page.locator('#deepFog').evaluate(el =>
    getComputedStyle(el).backgroundImage.startsWith('radial-gradient')));
  const survey = () => page.locator('#uncharted').evaluate(canvas => canvas.toDataURL());
  const knownLand = await survey();
  await page.click('#night');
  assert.equal(await light(), 3);
  assert.deepEqual(await memories(), [1]);
  assert.equal(await page.locator('#memory path').count(), 1);
  await page.click('#night');
  assert.deepEqual(await memories(), [3]);
  assert.equal(await page.locator('#memory path').count(), 1);
  for (let i = 0; i < 2; i++) await page.click('#night');
  assert.equal(await light(), 0);
  assert.deepEqual(await memories(), []);
  assert.ok(await survey() === knownLand, 'La brume nocive a changé le terrain exploré');
  await crossGate(14);
  assert.equal(await current(),'Grotte');
  assert.equal(await page.locator('.site[data-id="14"] .outcomes').count(),1);
  await play('win',14);
  assert.equal(await current(),'Grotte');
  assert.equal(await light(),2);
  for (let i = 0; i < 2; i++) await page.click('#night');
  assert.equal(await light(),0);
  assert.equal(await page.locator('#map.inside-cave .site:not(.passage)').count(),2);
  assert.equal(await page.locator('#memory path').count(),0);
  assert.equal(await page.locator('[data-id="0"]').count(), 0);
  const landscape = await terrain();
  for (let i = 0; i < 6; i++) await page.click('#out');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForSelector('#map.portrait', generation);
  const portrait = await terrain();
  assert.equal(portrait.renders, landscape.renders + 1);
  assert.deepEqual(portrait.stamps, landscape.stamps);
  await checkTracks(false);
  await checkStreams();
  await checkCoast();
  await checkFractures();
  await checkEnclosures();
  await checkMaterials(true);
  await checkDecor();
  assert.deepEqual(await memories(), [], 'Un souvenir de surface fuit dans la grotte en portrait');
  assert.equal(await page.locator('#map.inside-cave .passage[data-to="7"]').count(),1);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.waitForSelector('#map:not(.portrait)', generation);
  assert.deepEqual(await terrain(), { ...landscape, renders: landscape.renders + 2 });
  await page.click('#center');
  const lastDay = Number((await read('#day')).split(' ')[1]);
  const lastStage = await page.getAttribute('.site.current', 'data-id');
  const returnScale = await scale(), returnHP = await hp();
  await crossGate(7);
  await play('travel',7);
  assert.equal(await camp.count(), 0);
  await play('travel',5);
  assert.equal(await camp.count(), 0);
  await play('travel',3);
  assert.equal(await camp.count(), 1);
  assert.equal(await read('#day'), 'Jour ' + (lastDay + 3));
  assert.equal(await light(), 0);

  // Le choix ne montre que les conquêtes. Trois jours d'un coup, puis
  // retour direct au camp, même masqué par le brouillard lointain.
  await page.click('#returns');
  assert.equal(await page.locator('#modal [data-return]').count(), 5);
  assert.match(await read('#modal [data-return="0"]'), /Homecamp · 2 jours/);
  const remoteStage = page.locator('#modal [data-return="' + lastStage + '"]');
  assert.match(await remoteStage.innerText(), /3 jours/);
  await choose('close');
  assert.equal(await read('#day'), 'Jour ' + (lastDay + 3));
  await page.click('#returns');
  await remoteStage.click();
  assert.equal(await page.getAttribute('.site.current', 'data-id'), lastStage);
  assert.equal(await read('#day'), 'Jour ' + (lastDay + 6));
  assert.match(await read('#message'), /3 jours de marche · \+0 PV · Ennemis \+75 XP/);
  assert.equal(await page.locator('[data-id="0"], [data-memory="0"]').count(), 0);
  await page.click('#overview');
  assert.match(await page.locator('.visited.camp .details').textContent(), /Rejoindre · 5 jours/);
  await actAt('.visited.camp', 'travel');
  await page.click('#overview');
  assert.equal(await current(), 'Homecamp');
  const end = lastDay + 11;
  assert.equal(await read('#day'), 'Jour ' + end);
  assert.equal(await read('#enemy'), 'Ennemis niv. ' + (1 + Math.floor((end - 1) / 4)));
  assert.equal(await read('#enemyXP'), ((end - 1) * 25 % 100) + ' / 100 XP · +25 par jour');
  assert.equal(await hp(), returnHP);
  assert.equal(await scale(), returnScale);
  assert.equal(await light(), 0);
  await restart();
  assert.equal(await page.locator('[data-memory]').count(), 0);

  // La vue complète est réservée à l'affichage. Elle doit cadrer toutes les
  // étapes, même en portrait et avec une portée de jeu réduite à un voisin.
  const prisonPlaces = new Set(), reefs=new Set(), rocks=new Set();
  const checkOverview = async () => {
    assert.equal(await page.getAttribute('#overview', 'aria-pressed'), 'true');
    assert.ok(await page.isHidden('#mist'));
    assert.equal(await page.locator('.fringe, [data-memory], .remote .outcomes').count(), 0);
    const total = Number((await page.textContent('#progress')).match(/\/ (\d+)/)[1]) + 1;
    assert.equal(await page.locator('#sites .pin:visible').count(), total);
    for (const [selector,key,seen] of [['#littoral','reefs',reefs],['#fractures','rocks',rocks]]) {
      const tiles=await page.locator(selector+' canvas').evaluateAll((els,key)=>els.flatMap(el=>[...(el[key] || [])]),key);
      for (const id of tiles) seen.add(id);
    }
    const locations = await page.locator('#sites .place').evaluateAll(buttons => buttons.map(button => {
      const { poi, rank, extent, host, bonus, classe, combat } = button.parentElement.dataset;
      const art = getComputedStyle(button.previousElementSibling);
      return { poi, rank, extent, host, bonus, classe, combat, title: button.popoverTargetElement.querySelector('.title').textContent,
        sheet: art.backgroundImage, position: art.backgroundPosition };
    }));
    assert.equal(new Set(locations.map(p => p.title)).size, total);
    assert.equal(new Set(locations.map(p => p.sheet + p.position)).size, total);
    assert.equal(new Set(locations.map(p => p.poi)).size, total);
    assert.ok(locations.some(p => p.extent === 'solo'));
    assert.ok(locations.some(p => p.extent === 'enclave'));
    for (const p of locations) {
      if (p.rank === '3') prisonPlaces.add(p.title);
      assert.ok(p.classe && p.combat === p.classe);
      if (p.extent === 'solo') assert.ok(['village','prison','grotte'].includes(p.classe));
      assert.match(p.sheet,/gravures-(sites|terroirs|quartiers|zelen)\.png/, 'Gravure de lieu manquante');
      assert.equal(Number(p.bonus) > 0, p.rank !== p.host);
    }
    assert.equal(await page.locator('.sites-missing').count(), 0);
    if (locations.some(p => p.rank === '3' && p.extent === 'region')) {
      assert.ok((await terrain()).stamps.filter(id => id >= 96 && id < 100).length >= 5, 'Tours de la prison absentes');
    }
    assert.ok(await page.locator('#map').evaluate(map => {
      const bounds = map.getBoundingClientRect();
      return [...map.querySelectorAll('.site')].every(site => {
        const box = site.getBoundingClientRect();
        return box.left >= bounds.left && box.top >= bounds.top &&
          box.right <= bounds.right && box.bottom <= bounds.bottom;
      });
    }), 'Une case est hors cadre');
    return inspectRoutes();
  };
  await page.reload();
  await page.click('#out');
  await page.focus('#map');
  await page.keyboard.press('ArrowLeft');
  const saved = await page.getAttribute('#world', 'style');
  const savedScale = await scale();
  await page.click('#overview');
  assert.equal((await checkOverview()).edges, 53);
  const overviewScale = await scale();
  const cave = await inspect(page.locator('.site[data-poi="grotte-isolee"]'));
  assert.equal(await cave.locator('.title').innerText(), 'Grotte de la source');
  assert.ok(await cave.evaluate(el => getComputedStyle(el, '::before').backgroundImage.includes('gravures-sites.png')));
  assert.match(await cave.innerText(), /Hors de portée/);
  assert.match(await cave.innerText(), /Solitaire · Détour · \+37 %/);
  assert.match(await cave.innerText(), /Niv. 6,85/);
  assert.equal(await cave.locator('[data-act]').count(), 0);
  assert.equal(await scale(), overviewScale);
  await page.click('#in');
  assert.ok(await cave.isHidden());
  assert.equal(await read('#landscape'), 'Pangée');
  for (let i = 0; i < 12 && await scale() < .48; i++) await page.click('#in');
  assert.ok(await page.isVisible('.boss .pin'));
  assert.equal(await page.locator('.outcomes button').count(), 6);
  await page.click('#overview');
  assert.equal(await page.getAttribute('#world', 'style'), saved);
  assert.deepEqual(await terrain(), initialTerrain);
  assert.ok(await page.isVisible('#mist'));
  assert.equal(await page.locator('.site').count(), known);
  await page.click('#overview');
  const cycle = new Set([await read('#landscape')]);
  for (let i = 0; i < 6; i++) {
    const previous = await read('#landscape');
    await page.click('#restart', generation);
    assert.notEqual(await read('#landscape'), previous);
    cycle.add(await read('#landscape'));
    marshLandscape ||= (await terrain()).stamps.includes(6);
    assert.ok(await page.isHidden('#modal'));
    assert.equal((await terrain()).renders, 2 + i);
    await checkOverview();
  }
  assert.ok(reefs.has(6),'Falaise enneigée absente sur sept générations');
  assert.ok([0,1,2,3].some(id=>rocks.has(id)),'Série rocheuse absente sur sept générations');
  assert.equal(cycle.size, 7, 'Modèle répété avant la fin du cycle');
  assert.ok(marshLandscape, 'Paysage de marais absent sur les sept générations');
  for (const title of ['Tour de garde', 'Cachot de fer', 'Forteresse de la Herse']) {
    assert.ok(prisonPlaces.has(title), title + ' absent sur sept cartes');
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForSelector('#map.portrait', generation);
  await checkOverview();
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.waitForSelector('#map:not(.portrait)', generation);
  for (let i = 0; i < 4; i++) await page.click('#night');
  assert.equal(await light(), 0);
  await checkOverview();
  await page.click('#restart');
  await choose('close');
  await page.click('#overview');
  assert.equal(await scale(), savedScale);
  assert.equal(await read('#day'), 'Jour 5');
  assert.equal(await page.locator('.site').count(), 3);
  assert.equal(await page.locator('#landmarks .outcomes').count(), 2);

  // Sur la Pangée témoin, une prison s'étend sur deux étapes en forêt.
  // L’auberge solitaire est accessible après la balise et la sortie.
  await page.reload();
  await page.click('#overview');
  for (const id of [1,4,10]) await play('win',id);
  assert.equal(await read('#count'), '1', 'Enclave incomplète');
  const second = await inspect(page.locator('.site[data-id="12"]'));
  assert.match(await second.innerText(), /Enclave · \+29 %/);
  assert.match(await second.innerText(), /Forêt sombre niv. 5/);
  assert.match(await second.innerText(), /Niv. 6,45/);
  await second.locator('[data-act="win"]').click();
  assert.equal(await read('#count'), '3');
  assert.match(await read('#message'), /Enclave conquise/);
  await play('travel',10);
  await play('travel',12);
  assert.equal(await read('#count'), '3');
  await play('win',17);
  assert.equal(await read('#count'), '4', 'Balise libérée');
  await play('win',19);
  const cottage = page.locator('.excursion[data-poi="auberge-du-renard"]');
  const panel = await inspect(cottage);
  assert.match(await panel.innerText(), /Niv. 6,75/);
  assert.match(await panel.innerText(), /Solitaire · Détour · \+35 %/);
  assert.match(await panel.innerText(), /Forêt sombre niv. 5 · Victoire \+1 Anima/);
  await panel.locator('[data-act="win"]').click();
  assert.equal(await read('#count'), '5');
  assert.equal(await read('#day'), 'Jour 10');
  await play('travel',17);
  assert.equal(await read('#count'), '5');
  assert.equal(await cottage.locator('.outcomes').count(), 0);
  assert.deepEqual(await terrain(),initialTerrain);

  // Deux bouches sur la même lisière, trois salles, deux sorties. Le mode
  // de contrôle permet de comparer le labyrinthe avant et après le passage.
  await page.evaluate(() => { location.hash = 'grotte'; });
  await page.reload();
  await page.evaluate(() => { location.hash = ''; });
  await page.click('#overview');
  const rooms = () => page.locator('.site[data-classe="grotte"]:not(.passage,[data-extent="solo"])')
    .evaluateAll(els => els.map(el => [el.dataset.id,el.dataset.poi,el.style.left,el.style.top]).sort());
  const underground = await rooms();
  assert.equal(underground.length,3);
  const roof = () => page.locator('#massif').evaluate(el => getComputedStyle(el).opacity);
  await page.click('#overview');
  const initialScale = await scale();
  await play('win',1);
  assert.deepEqual(await rooms(),[]);
  assert.equal(await page.locator('.passage,.site[data-id="9"]').count(),0,'Vue au-delà du biome');
  await play('win',4);
  assert.equal(await roof(),'1');
  assert.equal(await page.locator('.passage').count(),2);
  assert.equal(await page.locator('.passage .art,.site[data-id="13"]').count(),0);
  assert.ok(await page.locator('.frontier[data-id="9"]').count(),'Lisière invisible depuis la sortie');
  const previous = await page.locator('.current').evaluate(el => [parseFloat(el.style.left),parseFloat(el.style.top)]);
  await crossGate(11);
  assert.equal(await current(),'Grotte');
  assert.deepEqual(await rooms(),underground);
  assert.equal(await page.locator('.site .outcomes').count(),1);
  await crossGate(4);
  assert.equal(await current(),'Lande');
  assert.equal(await roof(),'1');
  await crossGate(11);
  await play('flee',11);
  assert.equal(await roof(),'0');
  await play('win',11);
  assert.equal(await roof(),'0');
  assert.deepEqual(await rooms(),underground);
  assert.equal(await page.locator('.site:not(.passage,[data-classe="grotte"]),[data-memory]').count(),0);
  assert.equal(await page.locator('#uncharted').evaluate((canvas,point) => {
    const world = document.querySelector('#world').getBoundingClientRect();
    const area = canvas.getBoundingClientRect();
    const z = new DOMMatrix(getComputedStyle(document.querySelector('#world')).transform).a;
    const x = (world.left + point[0]*z - area.left) * canvas.width / area.width;
    const y = (world.top + point[1]*z - area.top) * canvas.height / area.height;
    return canvas.getContext('2d').getImageData(x,y,1,1).data.join(',');
  },previous),'0,0,0,255','La surface doit être noire dans la grotte');
  await play('win',13);
  assert.equal(await page.locator('.passage').count(),2);
  await crossGate(17);
  assert.equal(await current(),'Marécage');
  assert.equal(await roof(),'1');
  await play('win',17);
  assert.deepEqual(await rooms(),[]);
  assert.equal(await page.locator('.site[data-extent="solo"][data-classe="grotte"] .art').count(),1);
  await crossGate(13);
  await play('travel',13);
  assert.equal(await roof(),'0');
  await page.click('#overview');
  assert.deepEqual(await rooms(),underground);
  await page.click('#overview');
  assert.equal(await scale(),initialScale);
  assert.equal(await roof(),'0');

  // Chaque planche dispose d’un repli. Conserver les emplacements et
  // vérifier aussi le cas du fichier HTML copié sans le dossier media.
  await page.route('**/gravures-sommets.png', route => route.abort());
  await page.route('**/gravures-remparts.png', route => route.abort());
  await page.route('**/gravures-dallage.jpg', route => route.abort());
  await page.route('**/gravures-pistes.png', route => route.abort());
  await page.route('**/gravures-sentiers.png', route => route.abort());
  await page.route('**/gravures-viaducs*.png', route => route.abort());
  await page.route('**/gravures-pontons.png', route => route.abort());
  await page.route('**/gravures-lisieres.png', route => route.abort());
  await page.route('**/gravures-confins-sol.jpg', route => route.abort());
  await page.route('**/gravures-ecotones.png', route => route.abort());
  await page.route('**/decors/glacier/ground.jpg', route => route.abort());
  await page.route('**/gravures-stalagmites.png', route => route.abort());
  await page.reload();
  await checkEnclosures(false);
  const fallbackDecks = await checkTracks(false);
  assert.ok(await page.locator('#tracks canvas').evaluateAll(nodes =>
    nodes.every(el => [...el.materials].every(id => id.startsWith('trackArt/')))),
    'Les pistes de secours doivent rester texturées avec la planche de terre');
  assert.equal(await page.locator('#ground-glacier').count(),0);
  assert.equal(await page.locator('#transitions').count(),0);
  assert.equal(await page.locator('#materials rect').count(),11);
  assert.deepEqual(await terrain(),initialTerrain, 'Les montagnes doivent garder leur emplacement');
  assert.equal(await page.locator('#decor .summit').count(),0);
  // Les grands biomes déplacent les traversées. Vérifier les deux angles
  // du pont de secours en faisant pivoter la même carte.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForSelector('#map.portrait', generation);
  for (const deck of await checkTracks(false)) fallbackDecks.add(deck);
  assert.deepEqual(fallbackDecks, new Set(['bridgeArt','northBridgeArt','footbridgeArt']));
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.waitForSelector('#map:not(.portrait)', generation);
  await page.route('**/gravures-terroirs.png', route => route.abort());
  await page.reload();
  const legacy = await terrain();
  assert.deepEqual(legacy.stamps,initialTerrain.stamps, 'Le repli a perdu des motifs');
  assert.deepEqual(legacy.abords,[]);
  assert.equal(await page.locator('#decor .landform').count(),0);
  await page.route('**/gravures-forets.png', route => route.abort());
  await page.reload();
  const noForest = await terrain();
  assert.equal(noForest.stamps.length, initialTerrain.stamps.length);
  assert.ok(noForest.stamps.every(id => id < 32 || id >= 48));
  assert.ok(noForest.stamps.filter(id => id === 7 || id === 15).length >= groves.length);
  assert.ok(noForest.stamps.some(id => id >= 48 && id < 64));
  await page.route('**/gravures-quartiers.png', route => route.abort());
  await page.route('**/coulees.jpg', route => route.abort());
  await page.reload();
  const classic = await terrain();
  assert.deepEqual(classic.stamps, noForest.stamps, 'Le repli doit reprendre les mêmes dessins et emplacements');
  assert.equal(await page.locator('#lava > *,#decor .building').count(),0);
  await page.route('**/gravures-bourgs.png', route => route.abort());
  await page.route('**/gravures-cavernes.png', route => route.abort());
  await page.route('**/gravures-enceintes.png', route => route.abort());
  await page.route('**/gravures-climats.png', route => route.abort());
  await page.reload();
  const noDistricts = await terrain();
  assert.equal(noDistricts.stamps.length, initialTerrain.stamps.length);
  assert.ok(noDistricts.stamps.every(id => id < 64));
  // Bloquer toutes les gravures, y compris la mer et le littoral, pour
  // simuler une copie sans planches, même si d'autres sont ajoutées.
  await page.route('**/gravures-*.{png,jpg}', route => route.abort());
  await page.route('**/decors/*/ground.jpg', route => route.abort());
  await page.reload({ waitUntil: 'domcontentloaded' });
  // Sans aucune planche, le navigateur redessine aussi les milliers de
  // motifs de secours sur le fond. La régénération fait le même travail.
  await page.waitForLoadState('load', { timeout: 15000 });
  const standalone = await terrain();
  assert.equal(standalone.renders, 1, 'Plusieurs dessins du terrain de secours');
  await checkTracks(false, false);
  await checkStreams(false);
  await checkCoast(false);
  await checkFractures(false);
  assert.equal(await page.locator('#engraving pattern').count(), 0);
  assert.equal(await page.locator('#decor .zelen').count(), 0);
  for (const id of ['banks', 'hatching', 'escarpments', 'soundings']) {
    assert.ok(await page.locator('#engraving #'+id+' path').count(), 'Repli sans tracé de terrain ' + id);
  }
  assert.equal(standalone.stamps.length, initialTerrain.stamps.length);
  assert.ok(standalone.stamps.every(id => id >= 16 && id < 32));
  assert.ok(standalone.stamps.includes(16), 'Pins de repli absents');
  assert.ok(!standalone.stamps.includes(27), 'Palais de repli hors des cases');
  await page.waitForSelector('#map.sites-missing');
  assert.ok(await firstSite.locator('.art .icon').isVisible());
  await page.click('#overview');
  assert.ok(await page.locator('[data-poi="grotte-isolee"] .art .icon').isVisible());
  await page.click('#restart', generation);
  assert.ok((await terrain()).stamps.includes(26), 'Remparts de repli absents sur l’île basse');
  await page.click('#overview');
  await play('win');
  assert.equal(await current(), 'Lande');
  assert.deepEqual(errors, []);
  console.log('index-17 OK – carte, gravures, caméra, brouillard, PV, balises, Anima, fin de partie et mobile');
} finally {
  await browser.close();
}
