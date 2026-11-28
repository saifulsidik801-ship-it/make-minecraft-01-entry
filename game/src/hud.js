// The flat layer above the canvas: petal tally, spirit, the hotbar and the overlays. Real DOM, so
// the text stays sharp at any size.

import { HOTBAR, START_STOCK, TITLE } from './config.js';
import { defOf, idOf } from './blocks.js';

const swatchCss = (n) => `#${n.toString(16).padStart(6, '0')}`;
const INTRO = 'Carry nine petals to the pagoda bell.';

export function createHud() {
  const byId = (id) => document.getElementById(id);
  const els = {
    petalCount: byId('petal-count'),
    petalGoal: byId('petal-goal'),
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
    const cell = document.createElement('div');
    cell.className = 'slot';
    cell.dataset.index = String(index + 1);

    const tint = document.createElement('div');
    tint.className = 'swatch';
    tint.style.background = swatchCss(def.color);

    const caption = document.createElement('div');
    caption.className = 'label';
    caption.textContent = def.label || def.name;

    const count = document.createElement('div');
    count.className = 'count';
    count.textContent = String(START_STOCK);

    cell.append(tint, caption, count);
    els.hotbar.appendChild(cell);
    return { cell, count, id };
  });

  let bannerClock = 0;

  const vitalityTint = (hp) => {
    if (hp > 55) return 'linear-gradient(90deg, #d46686, #f2b9c9)';
    if (hp > 25) return 'linear-gradient(90deg, #b64a63, #e290a6)';
    return 'linear-gradient(90deg, #8f2f45, #cf6a80)';
  };

  return {
    els,
    slots,

    setMode(mode) {
      els.body.dataset.mode = mode;
    },

    setSelected(index) {
      slots.forEach((entry, i) => entry.cell.classList.toggle('on', i === index));
    },

    update(state) {
      els.petalCount.textContent = String(state.petals);
      els.petalGoal.textContent = `/ ${state.goal}`;
      els.score.textContent = String(state.score);
      els.placed.textContent = String(state.placed);

      const hp = Math.max(0, Math.round(state.health));
      els.healthFill.style.width = `${hp}%`;
      els.healthFill.style.background = vitalityTint(hp);
      els.healthLabel.textContent = `${hp} / 100`;

      if (state.petals >= state.goal) {
        els.goalLine.textContent = 'The bell is ringing — climb the last steps.';
      } else if (state.petals === 0) {
        els.goalLine.textContent = INTRO;
      } else {
        els.goalLine.textContent = `${state.goal - state.petals} petals still adrift.`;
      }

      for (let i = 0; i < slots.length; i += 1) {
        const entry = slots[i];
        const left = state.inventory.get(entry.id) ?? 0;
        entry.count.textContent = String(left);
        entry.cell.style.opacity = left > 0 ? '1' : '0.42';
        entry.cell.classList.toggle('on', i === state.slot);
      }
    },

    banner(text, seconds = 1.8) {
      els.banner.textContent = text;
      els.banner.classList.add('show');
      bannerClock = seconds;
    },

    tick(dt) {
      if (bannerClock <= 0) return;
      bannerClock -= dt;
      if (bannerClock <= 0) els.banner.classList.remove('show');
    },

    showOverlay(kind, info = {}) {
      els.overlay.hidden = false;
      els.body.dataset.mode = kind;

      if (kind === 'title') {
        els.overlayTitle.textContent = TITLE;
        els.overlayTitle.classList.remove('end');
        els.overlayTagline.innerHTML = info.tagline
          ?? 'A floating shrine island of red pagodas, stepped green hills and cherry blossom. <em>Turn gravity over</em>, walk beneath the cliffs, and carry nine petals back to the bell.';
        els.overlayKeys.hidden = false;
        els.overlayButton.textContent = 'Climb the path';
        els.overlayMeta.textContent = 'Nine petals · the clouds are not a floor';
        return;
      }

      if (kind === 'won') {
        els.overlayTitle.textContent = 'The Bell Answers';
        els.overlayTitle.classList.add('end');
        els.overlayTagline.innerHTML = 'One last petal settles on the bell, and the whole hollow rings. Sakura Hollow lets you go.';
      } else {
        els.overlayTitle.textContent = 'Lost in the Clouds';
        els.overlayTitle.classList.add('end');
        els.overlayTagline.innerHTML = info.reason ?? 'The wind took you under the cloud sea.';
      }
      els.overlayKeys.hidden = true;
      els.overlayButton.textContent = 'Return to the path';
      els.overlayMeta.textContent = info.summary ?? '';
    },

    hideOverlay() {
      els.overlay.hidden = true;
    },
  };
}
