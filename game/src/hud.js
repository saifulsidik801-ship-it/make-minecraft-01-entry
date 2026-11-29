// hud.js — the DOM overlay for Sakura Hollow.
// The 3D world is Three.js; everything the player reads (crystals, score,
// blocks placed, hotbar, prompts, title card) is plain DOM on top of the
// canvas so it stays crisp at any resolution and costs nothing to render.

import { HOTBAR, TITLE, GOAL_PETALS } from './config.js';
import { cssColor, idOf, nameOf } from './blocks.js';

export function createHud(root) {
  const el = document.createElement('div');
  el.id = 'hud';
  el.innerHTML = `
    <div id="hud-top">
      <div id="hud-crystals" class="hud-pill">🌸 SKY-CRYSTALS <b>0/${GOAL_PETALS}</b></div>
      <div id="hud-score" class="hud-pill">SCORE <b>0</b></div>
      <div id="hud-blocks" class="hud-pill">BLOCKS <b>0</b></div>
    </div>
    <div id="hud-crosshair">+</div>
    <div id="hud-prompt"></div>
    <div id="hud-toast"></div>
    <div id="hud-hotbar"></div>
    <div id="hud-help">WASD walk &nbsp;·&nbsp; Mouse look &nbsp;·&nbsp; LMB break &nbsp;·&nbsp; RMB place &nbsp;·&nbsp; Space jump &nbsp;·&nbsp; F / G flip gravity &nbsp;·&nbsp; V camera &nbsp;·&nbsp; 1–7 blocks &nbsp;·&nbsp; R restart</div>
    <div id="hud-title">
      <div id="hud-title-main">${TITLE}</div>
      <div id="hud-title-sub">a floating sakura village · flip the sky · gather 9 sky-crystals</div>
      <div id="hud-title-cta">click to play</div>
    </div>
    <div id="hud-banner"></div>
  `;
  root.appendChild(el);

  const crystalsEl = el.querySelector('#hud-crystals');
  const scoreEl = el.querySelector('#hud-score');
  const blocksEl = el.querySelector('#hud-blocks');
  const promptEl = el.querySelector('#hud-prompt');
  const toastEl = el.querySelector('#hud-toast');
  const hotbarEl = el.querySelector('#hud-hotbar');
  const titleEl = el.querySelector('#hud-title');
  const bannerEl = el.querySelector('#hud-banner');
  const crosshairEl = el.querySelector('#hud-crosshair');
  const helpEl = el.querySelector('#hud-help');

  const hotbarSlots = [];
  HOTBAR.forEach((name, i) => {
    const id = idOf(name);
    const slot = document.createElement('div');
    slot.className = 'hud-slot' + (i === 0 ? ' active' : '');
    slot.innerHTML = `<span class="hud-swatch" style="background:${cssColor(id)}"></span><span class="hud-key">${i + 1}</span><span class="hud-name">${nameOf(id)}</span><span class="hud-count"></span>`;
    hotbarEl.appendChild(slot);
    hotbarSlots.push(slot);
  });

  let toastTimer = null;
  let bannerTimer = null;

  function setCrystals(n) {
    crystalsEl.innerHTML = `🌸 SKY-CRYSTALS <b>${n}/${GOAL_PETALS}</b>`;
    crystalsEl.classList.toggle('done', n >= GOAL_PETALS);
  }

  function setScore(n) {
    scoreEl.innerHTML = `SCORE <b>${n}</b>`;
  }

  function setBlocks(n) {
    blocksEl.innerHTML = `BLOCKS <b>${n}</b>`;
  }

  function setHotbar(index) {
    hotbarSlots.forEach((s, i) => s.classList.toggle('active', i === index));
  }

  // Stock counter under a hotbar slot (game.js calls this on every
  // break/place/restart). Empty slots show "×0" in red-ish gold.
  function setHotbarStock(index, count) {
    const slot = hotbarSlots[index];
    if (!slot) return;
    const countEl = slot.querySelector('.hud-count');
    if (countEl) countEl.textContent = `×${count}`;
    slot.classList.toggle('empty', count <= 0);
  }

  function setPrompt(text) {
    promptEl.textContent = text || '';
    promptEl.style.opacity = text ? '1' : '0';
  }

  function toast(text, ms = 2600) {
    toastEl.textContent = text;
    toastEl.style.opacity = '1';
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.style.opacity = '0'; }, ms);
  }

  function banner(text, ms = 2200) {
    bannerEl.textContent = text;
    bannerEl.style.opacity = '1';
    if (bannerTimer) clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => { bannerEl.style.opacity = '0'; }, ms);
  }

  function showTitle() {
    titleEl.style.display = 'flex';
    crosshairEl.style.display = 'none';
    helpEl.style.display = 'block';
  }

  function hideTitle() {
    titleEl.style.display = 'none';
    crosshairEl.style.display = 'block';
  }

  // The big title card doubles as the win card: same element, new words.
  function showWin(score) {
    titleEl.querySelector('#hud-title-main').textContent = 'ALL 9 CRYSTALS!';
    titleEl.querySelector('#hud-title-sub').textContent = `the hollow is yours — final score ${score}`;
    titleEl.querySelector('#hud-title-cta').textContent = 'press R to play again';
    titleEl.style.display = 'flex';
    crosshairEl.style.display = 'none';
  }

  function showTitleCard(main, sub, cta) {
    titleEl.querySelector('#hud-title-main').textContent = main;
    titleEl.querySelector('#hud-title-sub').textContent = sub;
    titleEl.querySelector('#hud-title-cta').textContent = cta;
    titleEl.style.display = 'flex';
  }

  function setFlipped(flipped) {
    document.body.classList.toggle('flipped', flipped);
  }

  return {
    element: el,
    setCrystals, setScore, setBlocks, setHotbar, setHotbarStock, setPrompt, toast, banner,
    showTitle, hideTitle, showWin, showTitleCard, setFlipped,
  };
}
