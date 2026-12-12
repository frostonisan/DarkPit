// Combat feedback messages and healing presentation; no panels or game lifecycle.
import { removeCombatVisualAfter } from '../combat/clock.js';
import { showDamagePopup, showEffectPopup, formatEffectPopup } from './popups.js';
import { playCachedGif } from '../data/loaderList.js';

const HEALING_FEEDBACK_DURATION = 1000;

export function showHealingFeedback(target, restoredHP, { critical = false, nature = '' } = {}) {
    const amount = Math.max(0, Math.round(Number(restoredHP) || 0));
    if (!target?.id || amount <= 0) return false;

    const effectsContainer = document.getElementById(`effectsContainer_${target.id}`)
        || document.getElementById(`codex-entity-sprite-container_${target.id}`);
    if (effectsContainer) {
        const vfx = document.createElement('img');
        vfx.dataset.effectAsset = 'heal-green.gif';
        vfx.className = 'effect-vfx heal healing-feedback-vfx';
        vfx.alt = '';
        vfx.setAttribute('aria-hidden', 'true');
        effectsContainer.appendChild(vfx);
        const remove = () => {
            vfx.remove();
        };
        const timeout = removeCombatVisualAfter(vfx, 10000);
        vfx.addEventListener('load', () => {
            timeout.cancel();
            removeCombatVisualAfter(vfx, HEALING_FEEDBACK_DURATION);
        }, { once: true });
        vfx.addEventListener('error', () => { timeout.cancel(); remove(); }, { once: true });
        // Fetch once, but use an independent decoded GIF for each impact.
        playCachedGif(vfx, './media/assets/effects/heal-green.gif');
    }

    const line = document.createElement('div');
    line.className = `healing-feedback-line${critical ? ' support-properties' : ''}`;

    const icon = document.createElement('span');
    icon.className = critical ? `picto-stat criticalHit ${nature}` : 'healing-feedback-icon';
    icon.setAttribute('aria-hidden', 'true');

    const text = document.createElement('span');
    text.className = 'healing-feedback-value';
    text.textContent = `+${amount} HP`;

    line.append(icon, text);
    EffectMessage(target, line, 'heal healing-feedback');

    return true;
}

export function EffectMessage(target, customText = "MISS", messageType = "normal", options = {}) {
    const { container = null } = options;
    if (!target?.id || typeof document === 'undefined') return null;
    const isContentNode = customText instanceof Node;
    if (customText === 'OVERKILL !' && !container) {
        const damageHost = document.getElementById(`PopUp_${target.id}`);
        if (damageHost) return showDamagePopup(damageHost, {
            className: 'damage-popup damage-popup--overkill', iconClass: 'picto-stat overkill',
            valueClass: 'damage-popup-value', label: customText,
        }, 2);
    }
    const healingMatch = !isContentNode && String(customText).match(/^\+(\d+)\s*HP$/i);
    if (healingMatch) {
        showHealingFeedback(target, Number(healingMatch[1]));
        return;
    }

    const id = CSS.escape(String(target.id));
    const battleHost = document.getElementById(`PopDow_${target.id}`);
    const directHost = container || (battleHost?.classList.contains('combat-popup-status') && battleHost);
    const potentialContainers = directHost ? [] : [...document.querySelectorAll(`[id="PopDow_${id}"], [id="codex-entity-sprite-container_${id}"]`)];
    const foundContainer = directHost
        || potentialContainers.find(node => node.getClientRects().length && getComputedStyle(node).visibility !== 'hidden')
        || potentialContainers[0];

    if (!foundContainer) {
        console.error(`🚨 Aucun conteneur PopUp trouvé pour target.id: ${target.id}.`);
        return;
    }

    const messageDiv = document.createElement("div");
    messageDiv.className = "BattleText";
    if (!isContentNode) messageDiv.id = `message_${target.id}`;
    messageDiv.classList.add("absolute");
    messageDiv.dataset.entityId = String(target.id);

    if (formatEffectPopup(messageDiv, options)) {
        messageDiv.classList.add('combat-effect-text');
    } else if (isContentNode) {
        messageDiv.classList.add(...messageType.split(/\s+/).filter(Boolean));
        messageDiv.appendChild(customText);
    } else switch (customText) {
        case "MISS":
            messageDiv.classList.add("miss");
            messageDiv.textContent = customText;
            break;

        case "Raté !":
            messageDiv.classList.add("miss");

            {
                const missLine = document.createElement("div");
                missLine.className = "effect-message-line miss";

                const missIcon = document.createElement("div");
                missIcon.className = "picto-stat miss-shot";

                const missText = document.createElement("span");
                missText.textContent = customText;

                missLine.appendChild(missIcon);
                missLine.appendChild(missText);
                messageDiv.appendChild(missLine);
            }
            break;

case "Esquive !":
case "Esquive partielle !":
    messageDiv.classList.add("dodge");

    {
        const dodgeLine = document.createElement("div");
        dodgeLine.className = "effect-message-line dodge";

        const dodgeIcon = document.createElement("div");
        dodgeIcon.className = "picto-stat dodge";

        const dodgeText = document.createElement("span");
        dodgeText.textContent = customText;

        dodgeLine.appendChild(dodgeIcon);
        dodgeLine.appendChild(dodgeText);
        messageDiv.appendChild(dodgeLine);
    }
    break;
        case "Éxecution !":
            messageDiv.classList.add("bloodFury");

            {
                const execText = document.createElement("p");
                execText.textContent = customText;
                messageDiv.appendChild(execText);
            }
            break;

        case "Indestructible !":
            messageDiv.classList.add("indestructibility");
            messageDiv.textContent = customText;
            break;

        case "Ambidextrie !":
            messageDiv.classList.add("ambidextry");
            messageDiv.textContent = customText;
            break;

        case "Ésotérisme !":
            messageDiv.classList.add("esoterism");
            messageDiv.textContent = customText;
            break;

        case "Astralité !":
            messageDiv.classList.add("astrality");
            messageDiv.textContent = customText;
            break;

        case "Transe mystique !":
            messageDiv.classList.add("mysticism");

            {
                const mysticismLine = document.createElement("div");
                mysticismLine.className = "effect-message-line mysticism";

                const mysticismIcon = document.createElement("div");
                mysticismIcon.className = "picto-stat mysticism";

                const mysticismText = document.createElement("span");
                mysticismText.textContent = customText;

                mysticismLine.appendChild(mysticismIcon);
                mysticismLine.appendChild(mysticismText);
                messageDiv.appendChild(mysticismLine);
            }
            break;
case "Fragilité !":
    messageDiv.classList.add("fragility");

    {
        const fragilityLine = document.createElement("div");
        fragilityLine.className = "effect-message-line fragility";

        const fragilityIcon = document.createElement("div");
        fragilityIcon.className = "picto-stat fragility";

        const fragilityText = document.createElement("span");
        fragilityText.textContent = customText;

        fragilityLine.appendChild(fragilityIcon);
        fragilityLine.appendChild(fragilityText);
        messageDiv.appendChild(fragilityLine);
    }
    break;
	case "Perseption équilibrée !":
    messageDiv.classList.add("balance-view");

    {
        const balanceLine = document.createElement("div");
        balanceLine.className = "effect-message-line balance-view";

        const balanceIcon = document.createElement("div");
        balanceIcon.className = "picto-stat balance-view";

        const balanceText = document.createElement("span");
        balanceText.className = "effect-txt balance-view";
        balanceText.textContent = customText;

        balanceLine.appendChild(balanceIcon);
        balanceLine.appendChild(balanceText);
        messageDiv.appendChild(balanceLine);
    }
    break;
        case "Déplacement !":
            messageDiv.classList.add("move");

            {
                const moveLine = document.createElement("div");
                moveLine.className = "effect-message-line move";

                const moveIcon = document.createElement("div");
                moveIcon.className = "picto-stat move";

                const moveText = document.createElement("span");
                moveText.textContent = customText;

                moveLine.appendChild(moveIcon);
                moveLine.appendChild(moveText);
                messageDiv.appendChild(moveLine);
            }
            break;

   case "Déplacement impossible !":
            messageDiv.classList.add("nomove");

            {
                const noMoveLine = document.createElement("div");
                noMoveLine.className = "effect-message-line nomove";

                const noMoveIcon = document.createElement("div");
                noMoveIcon.className = "picto-stat nomove";

                const noMoveText = document.createElement("span");
                noMoveText.textContent = customText;
				noMoveText.className = "effect-txt";

                noMoveLine.appendChild(noMoveIcon);
                noMoveLine.appendChild(noMoveText);
                messageDiv.appendChild(noMoveLine);
            }
            break;
	case "Marathon !":
            messageDiv.classList.add("marathon");

            {
                const marathonLine = document.createElement("div");
                marathonLine.className = "effect-message-line marathon";

                const marathonIcon = document.createElement("div");
                marathonIcon.className = "picto-stat marathon";

                const marathonText = document.createElement("span");
                marathonText.textContent = customText;

                marathonLine.appendChild(marathonIcon);
                marathonLine.appendChild(marathonText);
                messageDiv.appendChild(marathonLine);
            }
            break;
	case "OVERKILL !":
    messageDiv.classList.add("overkill");

    {
        const overkillLine = document.createElement("div");
        overkillLine.className = "effect-message-line overkill";

        const overkillIcon = document.createElement("div");
        overkillIcon.className = "picto-stat overkill";

        overkillLine.appendChild(overkillIcon);
        messageDiv.appendChild(overkillLine);
    }

    break;
case messageType === "execution-critical" ? customText : null:
    messageDiv.classList.add("execution-critical");

    {
        const execCritLine = document.createElement("div");
        execCritLine.className = "effect-message-line execution-critical";

        const execCritIcon = document.createElement("div");
        execCritIcon.className = "picto-stat execution-critical big-exec-critical";

        const execCritText = document.createElement("span");
        execCritText.className = "effect-txt execution-critical-text";

        const damageMatch = String(customText).match(/(\d+)/);
        const damageValue = damageMatch ? damageMatch[1] : "0";

        const execCritDamage = document.createElement("span");
        execCritDamage.className = "critical-exec-dmg";
        execCritDamage.textContent = ` ${damageValue} !!!`;

        execCritText.appendChild(execCritDamage);

        execCritLine.appendChild(execCritIcon);
        execCritLine.appendChild(execCritDamage);
        messageDiv.appendChild(execCritLine);
    }

    break;
case messageType === "blood-glutony" ? customText : null:
    messageDiv.classList.add("blood-glutony");

{
    const bloodGlutonyLine = document.createElement("div");
    bloodGlutonyLine.className = "effect-message-line blood-glutony";

    const bloodGlutonyIcon = document.createElement("div");
    bloodGlutonyIcon.className = "picto-stat bloodGlutony";

    const [, healPart] = String(customText).split("|");

    const bloodGlutonyHeal = document.createElement("span");
    bloodGlutonyHeal.className = "blood-glutony-heal-text heal";
    bloodGlutonyHeal.textContent = `${healPart || ""} !`;

    bloodGlutonyLine.appendChild(bloodGlutonyIcon);
    bloodGlutonyLine.appendChild(bloodGlutonyHeal);
    messageDiv.appendChild(bloodGlutonyLine);
}

    break;
        default:
            messageDiv.classList.add("generic");
            messageDiv.textContent = customText;
            break;
    }

    if (foundContainer.classList.contains('combat-popup-status')) {
        messageDiv.removeAttribute('id');
        return showEffectPopup(foundContainer, messageDiv);
    }
    foundContainer.appendChild(messageDiv);

const duration =
    customText === "OVERKILL !" || messageType === "execution-critical"
        ? 1500
        : HEALING_FEEDBACK_DURATION;

removeCombatVisualAfter(messageDiv, duration);
    return messageDiv;
}
