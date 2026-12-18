// The first marker keeps the board's original CSS clock, including pause and
// checkpoint restoration. Other markers join it only for their visible lifetime.
function rolePulse(icon) {
    return icon?.getAnimations().find(animation => animation.animationName === 'Pulsation');
}

export function revealHexRole(hex) {
    const icon = hex.querySelector('.image-role-hex-info[data-role-pulse="idle"]');
    if (!icon) return; // clock, already fading, or a standalone preview
    const grid = hex.closest('#hexGrid');
    icon.dataset.rolePulse = 'active';
    const clock = rolePulse(grid?.querySelector('[data-role-pulse="clock"]'));
    const pulse = rolePulse(icon);
    if (!clock || !pulse) return;
    if (clock.startTime !== null && clock.playState === 'running') {
        pulse.startTime = clock.startTime;
    } else if (clock.currentTime !== null) {
        // The tactical pause controller holds this new animation as well.
        pulse.currentTime = clock.currentTime;
    }
}

function finishRoleFade(event) {
    const icon = event.target;
    if (event.propertyName !== 'visibility' || icon.dataset.rolePulse !== 'active') return;
    if (!icon.closest('.hex.hovered')) icon.dataset.rolePulse = 'idle';
}

export function bindHexRoles(grid) {
    // One delegated listener per grid, including a new DOM after a reload.
    grid.addEventListener('transitionend', finishRoleFade);
    for (const icon of grid.querySelectorAll('[data-role-pulse="active"]')) {
        // A restored tactical fade has no pending CSS transition.
        if (!icon.closest('.hex.hovered') && getComputedStyle(icon).visibility === 'hidden') {
            icon.dataset.rolePulse = 'idle';
        }
    }
}
