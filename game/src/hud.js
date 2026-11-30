export function createHud() {
  const hudEl = document.getElementById('hud');
  const titleEl = document.getElementById('title-screen');
  const msgEl = document.getElementById('message');

  // inject styles
  const style = document.createElement('style');
  style.textContent = `
    #hud { top: 0; left: 0; right: 0; padding: 10px 14px; font-family: system-ui, sans-serif; color: #fff; z-index: 5; }
    .hud-bar { display: flex; gap: 18px; align-items: center; background: rgba(20,12,24,0.55); padding: 8px 14px; border-radius: 10px; backdrop-filter: blur(2px); border: 1px solid rgba(255,180,200,0.35); }
    .hud-item { font-size: 18px; font-weight: 700; }
    .hud-pink { color: #ff8fb8; }
    .crosshair { position: fixed; top: 50%; left: 50%; width: 10px; height: 10px; margin: -5px 0 0 -5px; border-radius: 50%; background: rgba(255,255,255,0.9); box-shadow: 0 0 6px rgba(255,120,160,0.8); z-index: 6; pointer-events: none; }
    #title-screen { inset: 0; display: flex; align-items: center; justify-content: center; background: linear-gradient(180deg, rgba(10,16,32,0.75), rgba(40,20,40,0.85)); z-index: 10; }
    .title-card { text-align: center; max-width: 640px; padding: 28px; color: #fff; }
    .title-card h1 { font-size: 44px; margin: 0 0 6px; color: #ffb6d0; text-shadow: 0 2px 8px rgba(0,0,0,0.6); }
    .title-card .sub { font-size: 16px; opacity: 0.85; margin-bottom: 16px; }
    .title-card .goal { font-size: 20px; font-weight: 700; color: #ffd27a; margin: 10px 0; }
    .title-card .twist { font-size: 15px; font-style: italic; color: #cfe; margin: 8px 0 16px; }
    .title-card .click { font-size: 18px; font-weight: 700; color: #fff; background: rgba(255,120,160,0.35); padding: 10px 18px; border-radius: 8px; display: inline-block; margin: 10px 0; }
    .title-card ul { text-align: left; display: inline-block; font-size: 15px; line-height: 1.7; }
    #message { top: 70px; left: 50%; transform: translateX(-50%); z-index: 7; font-size: 18px; font-weight: 700; color: #fff; text-shadow: 0 2px 6px rgba(0,0,0,0.7); pointer-events: none; }
    .end-card { position: fixed; inset: 0; display: flex; align-items: center; justify-content: center; background: rgba(10,16,32,0.85); z-index: 20; color: #fff; font-family: system-ui, sans-serif; }
    .end-inner { text-align: center; padding: 30px; }
    .end-inner h2 { font-size: 40px; color: #ffb6d0; }
    .end-inner .stats { font-size: 16px; margin: 12px 0; }
    .end-inner .hint { font-size: 14px; opacity: 0.8; }
  `;
  document.head.appendChild(style);

  let crosshair = null;

  function renderTitle() {
    titleEl.innerHTML = `
      <div class="title-card">
        <h1>Tumble Isles — Sakura Hollow</h1>
        <div class="sub">A voxel sandbox floating in a sakura sky</div>
        <div class="goal">Goal: Collect 9 sakura petals</div>
        <div class="twist">Twist: flip gravity (F / G) and walk on the upside-down island</div>
        <div class="click">Click to play</div>
        <ul>
          <li>WASD move · Mouse look</li>
          <li>Space jump</li>
          <li>Left-click break · Right-click place</li>
          <li>F / G flip gravity</li>
          <li>R restart</li>
        </ul>
      </div>
    `;
  }
  renderTitle();

  let hudBar = null;
  function buildHud() {
    hudEl.innerHTML = `
      <div class="hud-bar">
        <div class="hud-item">Petals <span class="hud-pink" id="hud-petals">0</span>/9</div>
        <div class="hud-item">Score <span class="hud-pink" id="hud-score">0</span></div>
        <div class="hud-item">Time <span class="hud-pink" id="hud-time">600</span>s</div>
      </div>
    `;
  }
  buildHud();

  let endEl = null;

  function setPetals(n) {
    const el = document.getElementById('hud-petals');
    if (el) el.textContent = String(n);
  }
  function setScore(n) {
    const el = document.getElementById('hud-score');
    if (el) el.textContent = String(n);
  }
  function setTime(s) {
    const el = document.getElementById('hud-time');
    if (el) el.textContent = String(Math.max(0, Math.ceil(s)));
  }
  function showMessage(t) {
    if (!msgEl) return;
    msgEl.textContent = t || '';
    if (t) {
      clearTimeout(msgEl._t);
      msgEl._t = setTimeout(() => { if (msgEl.textContent === t) msgEl.textContent = ''; }, 2600);
    }
  }
  function showTitle() {
    if (titleEl) titleEl.style.display = 'flex';
  }
  function hideTitle() {
    if (titleEl) titleEl.style.display = 'none';
  }
  function showEnd(win, stats) {
    if (endEl) endEl.remove();
    endEl = document.createElement('div');
    endEl.className = 'end-card';
    const title = win ? 'You Win!' : 'Game Over';
    const line = win ? 'You flipped gravity and gathered every petal' : (stats && stats.reason === 'time' ? 'Time ran out' : 'You fell off the world');
    endEl.innerHTML = `
      <div class="end-inner">
        <h2>${title}</h2>
        <div>${line}</div>
        <div class="stats">Petals: ${stats ? stats.petals : 0}/9 · Score: ${stats ? (stats.blocksPlaced || 0) : 0} · Time: ${stats ? Math.ceil(stats.time || 0) : 0}s</div>
        <div class="hint">Press R to restart</div>
      </div>
    `;
    document.body.appendChild(endEl);
  }
  function hideEnd() {
    if (endEl) { endEl.remove(); endEl = null; }
  }
  function setCrosshairVisible(b) {
    if (b) {
      if (!crosshair) {
        crosshair = document.createElement('div');
        crosshair.className = 'crosshair';
        document.body.appendChild(crosshair);
      }
      crosshair.style.display = 'block';
    } else if (crosshair) {
      crosshair.style.display = 'none';
    }
  }

  return { setPetals, setScore, setTime, showMessage, showTitle, showEnd, hideTitle, hideEnd, setCrosshairVisible };
}