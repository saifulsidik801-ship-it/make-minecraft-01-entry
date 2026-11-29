import { BLOCKS, HOTBAR, MODE_TITLE, MODE_PAUSED, MODE_LOST, MODE_WON } from './config.js';

export function createHud() {
  const root = document.createElement('div');
  root.style.cssText = 'position:fixed;inset:0;pointer-events:none;font-family:system-ui,sans-serif;color:#fff;';
  document.body.appendChild(root);

  const cross = document.createElement('div');
  cross.style.cssText = 'position:absolute;left:50%;top:50%;width:14px;height:14px;margin:-7px 0 0 -7px;border:2px solid #fff;border-radius:2px;box-shadow:0 0 4px #000;';
  root.appendChild(cross);

  const info = document.createElement('div');
  info.style.cssText = 'position:absolute;left:12px;top:12px;background:rgba(0,0,0,0.45);padding:8px 12px;border-radius:6px;font-size:14px;line-height:1.5;';
  root.appendChild(info);

  const msg = document.createElement('div');
  msg.style.cssText = 'position:absolute;left:50%;top:18%;transform:translateX(-50%);font-size:20px;font-weight:700;text-shadow:0 2px 6px #000;';
  root.appendChild(msg);

  const hotbar = document.createElement('div');
  hotbar.style.cssText = 'position:absolute;left:50%;bottom:18px;transform:translateX(-50%);display:flex;gap:6px;';
  root.appendChild(hotbar);
  const slots = HOTBAR.map((id, i) => {
    const el = document.createElement('div');
    el.style.cssText = 'width:58px;height:58px;background:rgba(0,0,0,0.55);border:2px solid #555;border-radius:6px;display:flex;flex-direction:column;align-items:center;justify-content:center;';
    const sw = document.createElement('div');
    sw.style.cssText = `width:28px;height:28px;background:#${BLOCKS[id].color.toString(16).padStart(6,'0')};border:1px solid #000;`;
    el.appendChild(sw);
    const num = document.createElement('div');
    num.textContent = i + 1;
    num.style.cssText = 'font-size:11px;margin-top:2px;';
    el.appendChild(num);
    hotbar.appendChild(el);
    return el;
  });

  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:rgba(0,0,0,0.55);text-align:center;padding:20px;';
  root.appendChild(overlay);

  return {
    update(game, gravitySign) {
      const { run, player } = game;
      const b = player.body;
      info.innerHTML = `Pos ${b.x.toFixed(1)}, ${b.y.toFixed(1)}, ${b.z.toFixed(1)}<br>Gravity ${gravitySign > 0 ? 'Down' : 'Up'}<br>Score ${run.score || 0}<br>F flip gravity, LMB break, RMB place, 1-5 select`;
      msg.textContent = run.message || '';
      slots.forEach((el, i) => {
        el.style.borderColor = (i === run.slot) ? '#fff' : '#555';
      });
      // overlay screens
      if (run.mode === MODE_TITLE) {
        overlay.style.display = 'flex';
        overlay.innerHTML = `<h1 style="font-size:56px;margin:0;">Sakura Hollow</h1><p style="font-size:20px;max-width:720px;">A floating sky-island village. Mine blocks, build homes, flip gravity with F. Break and place, jump, explore shrines and the pagoda.</p><p style="font-size:18px;">Press Space or click to start</p>`;
      } else if (run.mode === MODE_PAUSED) {
        overlay.style.display = 'flex';
        overlay.innerHTML = `<h1>Paused</h1><p>Press P to continue</p>`;
      } else if (run.mode === MODE_LOST) {
        overlay.style.display = 'flex';
        overlay.innerHTML = `<h1>Lost</h1><p>${run.message || ''}</p><p>Press Space to restart</p>`;
      } else if (run.mode === MODE_WON) {
        overlay.style.display = 'flex';
        overlay.innerHTML = `<h1>You Win</h1><p>Press Space to play again</p>`;
      } else {
        overlay.style.display = 'none';
      }
    },
  };
}