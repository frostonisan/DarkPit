// Le Codex charge les planches à part, uniquement pour les classes animées.
export function entityVisuals(entityClass) {
    const base = `./media/entites/${entityClass}/`;
    return { class: entityClass, sprite: base + 'sprite.png', portrait: base + 'portrait.jpg' };
}

export const DEFAULT_DEAD_SPRITE = './media/entites/_commun/0-dead.png';
export const DEFAULT_PORTRAIT_SRC = './media/entites/_commun/unknown.jpg';
export const cockroachKingVisuals = entityVisuals('cockroach-king');
export const aberrationSprite = entityVisuals('aberration-profanee').sprite;
