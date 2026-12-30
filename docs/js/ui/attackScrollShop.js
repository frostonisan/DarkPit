import { attackScrolls, getScrollAttack } from '../data/attackScrolls.js';
import { cachedResourceUrl } from '../data/loaderList.js';
import { getAvailablePlayerExperience, isAdminMode } from '../storage/playerState.js';
import { getStageAccess } from '../app/stageAccess.js';
import { BuyItems, getBattleInventoryState, getIngameItemById, setupDragAndDropItem } from '../items/itemManager.js';
import { animateShopMerchant } from '../rendering/codexPortrait.js';
import { merchantPortrait } from '../rendering/portraits/catalog.js';

const formatXP = cost => cost.toLocaleString('fr-FR') + ' XP';
const normalize = text => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

function refreshStock(panel) {
    const serial = panel.dataset.selection;
    const owned = getBattleInventoryState().Playerinventory
        .map(entry => typeof entry === 'string' ? getIngameItemById(entry) : entry)
        .filter(item => item?.serial === serial && item.scrollAttackId);
    panel.querySelector('.scroll-wallet').textContent = isAdminMode() ? 'Mode admin' : formatXP(getAvailablePlayerExperience());
    const bag = panel.querySelector('.scroll-owned');
    bag.hidden = !owned.length;
    const previous = bag.querySelector('img');
    if (!owned.length) {
        previous?.remove();
        return;
    }
    const item = owned[0];
    bag.querySelector('strong').textContent = 'En inventaire × ' + owned.length;
    if (previous?.dataset.dragItemId === item.itemId) return;
    const icon = document.createElement('img');
    icon.className = 'inventory-item-icon attackScroll';
    icon.src = cachedResourceUrl(item.itemAsset);
    icon.alt = item.displayName;
    icon.dataset.dragItemId = item.itemId;
    setupDragAndDropItem(icon, item.itemId);
    previous?.remove();
    bag.prepend(icon);
}

// Only the visible shop has a stock preview. The inventory owns every copy.
for (const name of ['inventoryItemsUpdated', 'playerWalletChanged']) {
    window.addEventListener(name, () => {
        const panel = document.querySelector('.scroll-shop[data-selection]:not(.is-hidden)');
        if (panel) refreshStock(panel);
    });
}

export function openScrollShop(panel) {
    if (panel.dataset.selection) return refreshStock(panel);
    panel.innerHTML = `
      <div class="scroll-stock essenceur-panel">
        <div class="scroll-toolbar">
          <input type="search" aria-label="Chercher une attaque" placeholder="Chercher une attaque…">
          <span class="scroll-wallet"></span>
        </div>
        <div class="scroll-offers"></div>
        <p class="scroll-empty" hidden>Aucune attaque trouvée.</p>
      </div>
      <section class="scroll-detail essenceur-panel">
        <div class="scroll-stage">
          <div class="sellerimg-container"><img class="seller" alt="Marchand de parchemins"></div>
          <header><small class="scroll-kind"></small><h2></h2></header>
        </div>
        <div class="scroll-sheet">
          <p class="scroll-summary"></p>
          <button type="button" class="scroll-buy"></button>
          <p class="scroll-status" role="status"></p>
        </div>
        <div class="scroll-owned" hidden>
          <div><strong></strong><span>Glissez l’icône sur un allié vivant hors combat.</span></div>
          <button type="button">Armée</button>
        </div>
      </section>`;
    const stage = panel.querySelector('.scroll-stage');
    const list = panel.querySelector('.scroll-offers');
    const buy = panel.querySelector('.scroll-buy');
    const status = panel.querySelector('.scroll-status');
    const search = panel.querySelector('input');
    const detail = panel.querySelector('.scroll-detail');
    stage.querySelector('.seller').src = cachedResourceUrl(merchantPortrait.sources[0]);
    animateShopMerchant(stage.querySelector('.sellerimg-container'), stage);
    let selected;
    function select(scroll, button) {
        selected = scroll;
        panel.dataset.selection = scroll.serial;
        list.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
        button.setAttribute('aria-pressed', 'true');
        const attack = getScrollAttack(scroll);
        const range = attack.attackTarget.includes('self') ? 'Soi-même'
            : attack.attackRange.includes('melee') ? 'Contact' : 'Distance';
        stage.style.backgroundImage = `url("${cachedResourceUrl(attack.attackAssetHD || attack.attackAsset + '-hd.jpg')}")`;
        detail.querySelector('h2').textContent = attack.displayName;
        detail.querySelector('.scroll-kind').textContent = attack.combatFunction + ' · ' + range;
        detail.querySelector('.scroll-summary').textContent = scroll.itemDescription;
        buy.textContent = isAdminMode() ? 'Obtenir gratuitement' : 'Acheter · ' + formatXP(scroll.itemCost);
        status.textContent = 'À glisser sur un allié vivant hors combat.';
        refreshStock(panel);
    }
    for (const scroll of attackScrolls) {
        const attack = getScrollAttack(scroll);
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.attackId = attack.attackId;
        button.dataset.search = normalize(attack.displayName + ' ' + scroll.itemDescription);
        button.setAttribute('aria-pressed', 'false');
        button.innerHTML = '<span class="scroll-emblem"><img alt="" draggable="false"></span><strong></strong><small></small>';
        button.querySelector('img').src = cachedResourceUrl(scroll.itemAsset);
        button.querySelector('strong').textContent = attack.displayName;
        button.querySelector('small').textContent = formatXP(scroll.itemCost);
        button.addEventListener('click', () => select(scroll, button));
        button.addEventListener('dblclick', () => buy.click());
        list.append(button);
    }
    list.firstElementChild.click();
    search.addEventListener('input', () => {
        const query = normalize(search.value);
        for (const button of list.children) button.hidden = !button.dataset.search.includes(query);
        const first = list.querySelector('button:not([hidden])');
        panel.querySelector('.scroll-empty').hidden = !!first;
        detail.hidden = !first;
        if (first && !list.querySelector('[aria-pressed="true"]:not([hidden])')) first.click();
        list.scrollTop = 0;
    });
    buy.addEventListener('click', () => {
        if (detail.hidden || !selected || !panel.isConnected) return;
        if (getStageAccess().battleActive) {
            status.textContent = 'La vente est ouverte hors combat.';
            return;
        }
        if (!BuyItems(selected)) {
            status.textContent = 'Achat impossible. Vérifiez votre solde en XP.';
            return;
        }
        stage.dispatchEvent(new Event('shopPurchase'));
        status.textContent = 'Parchemin ajouté à l’inventaire.';
        refreshStock(panel);
    });
    panel.querySelector('.scroll-owned button').addEventListener('click', () => {
        if (!document.querySelector('.army-codex-list')) document.querySelector('.army-codex-icon')?.click();
    });
}
