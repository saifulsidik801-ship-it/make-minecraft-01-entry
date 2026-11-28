// The HUD and the overlay are plain DOM over the canvas: the goal, score, vitality, hotbar and the
// title / lost / won screens.

import { HOTBAR, START_STOCK, TITLE } from './config.js';
import { defOf, idOf } from './blocks.js';

const hex = (value) => `#${value.toString(16).padStart(6, '0')}`;

export function createHud() {
  const byId = (id) => document.getElementById(id);
  const els = {
    crystalCount: byId('crystal-count'),
    crystalGoal: byId('crystal-goal'),
    goalLine: byId('goal-line'),
    score: byId('score'),
    placed: byId('placed'),
    healthFill: byId('health-fill'),
    healthLabel: byId('health-label'),
    hotbar: byId('hotbar'),
    banner: byId('banner'),
    overlay: byId('overlay'),
    overlayTitle: byId('overlay-title'),
    overlayTagline: byId('overlay-tagline'),
    overlayKeys: byId('overlay-keys'),
    overlayButton: byId('overlay-button'),
    overlayMeta: byId('overlay-meta'),
    body: document.body,
  };

  const slots = HOTBAR.map((name, index) => {
    const id = idOf(name);
    const def = defOf(id);
    const slot = document.createElement('div');
    slot.className = 'slot';
    slot.innerHTML = `
      <div class="swatch" style="background:${hex(def.color)}"></div>
      <div class="label">${def.label || def.name}</div>
      <div class="count">${START_STOCK}</div>
    `;
    slot.dataset.index = String(index + 1);
    els.hotbar.appendChild(slot);
    return { slot, count: slot.querySelector('.count'), id };
  });

  let bannerTimer = 0;

  return {
    els,
    slots,
    setMode(mode) {
      els.body.dataset.mode = mode;
    },
    setSelected(index) {
      slots.forEach((entry, i) => entry.slot.classList.toggle('on', i === index));
    },
    update(state) {
      els.crystalCount.textContent = String(state.crystals);
      els.crystalGoal.textContent = `/ ${state.goal}`;
      els.score.textContent = String(state.score);
      els.placed.textContent = String(state.placed);
      const health = Math.max(0, Math.round(state.health));
      els.healthFill.style.width = `${health}%`;
      els.healthLabel.textContent = `${health} / 100`;
      els.healthFill.style.background = health > 55
        ? 'linear-gradient(90deg, #ff8a5c, #ffd479)'
        : health > 25
          ? 'linear-gradient(90deg, #ff6a4d, #ffab5e)'
          : 'linear-gradient(90deg, #ff4d4d, #ff7a6a)';
      els.goalLine.textContent = state.crystals >= state.goal
        ? 'Every crystal sings — the isles hold steady.'
        : state.crystals === 0
          ? 'Gather every crystal, then ride the sky home.'
          : `${state.goal - state.crystals} sky-crystals still adrift.`;
      slots.forEach((entry, i) => {
        const count = state.inventory.get(entry.id) ?? 0;
        entry.count.textContent = String(count);
        entry.slot.style.opacity = count > 0 ? '1' : '0.45';
        entry.slot.classList.toggle('on', i === state.slot);
      });
    },
    banner(text, seconds = 1.8) {
      els.banner.textContent = text;
      els.banner.classList.add('show');
      bannerTimer = seconds;
    },
    tick(dt) {
      if (bannerTimer > 0) {
        bannerTimer -= dt;
        if (bannerTimer <= 0) els.banner.classList.remove('show');
      }
    },
    showOverlay(kind, info = {}) {
      const { overlay } = els;
      overlay.hidden = false;
      els.body.dataset.mode = kind;
      if (kind === 'title') {
        els.overlayTitle.textContent = TITLE;
        els.overlayTitle.classList.remove('end');
        els.overlayTagline.innerHTML = info.tagline
          ?? 'Nine sky-crystals hang beneath a broken archipelago. <em>Flip your gravity</em>, fall up, and walk the underside of the world.';
        els.overlayKeys.hidden = false;
        els.overlayButton.textContent = 'Enter the isles';
        els.overlayMeta.textContent = 'Collect 9 · don\'t fall into the deep';
        return;
      }
      if (kind === 'won') {
        els.overlayTitle.textContent = 'Isles Steady';
        els.overlayTagline.innerHTML = 'All nine sky-crystals are yours, and the archipelago holds its breath.';
      } else {
        els.overlayTitle.textContent = 'The Deep Takes You';
        els.overlayTagline.innerHTML = info.reason ?? 'You slipped past the last island into the dark below.';
      }
      els.overlayKeys.hidden = true;
      els.overlayButton.textContent = 'Restart the isles';
      els.overlayMeta.textContent = info.summary ?? '';
    },
    hideOverlay() {
      els.overlay.hidden = true;
    },
  };
}
