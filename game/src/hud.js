export class Hud {
  constructor() {
    this.counter = document.getElementById('petal-count');
    this.timer = document.getElementById('timer');
    this.flip = document.getElementById('flip-indicator');
    this.crosshair = document.getElementById('crosshair');
    this.title = document.getElementById('title-screen');
    this.win = document.getElementById('win-screen');
    this.winText = document.getElementById('win-text');
  }
  setPetals(n, total) {
    if (this.counter) this.counter.textContent = `${n} / ${total}`;
  }
  setTimer(seconds) {
    if (this.timer) {
      const m = Math.floor(seconds / 60);
      const s = Math.floor(seconds % 60);
      this.timer.textContent = `${m}:${s.toString().padStart(2, '0')}`;
    }
  }
  setFlip(flipped) {
    if (this.flip) {
      this.flip.textContent = flipped ? 'GRAVITY: FLIPPED' : 'GRAVITY: NORMAL';
      this.flip.style.color = flipped ? '#b388ff' : '#ffd54f';
    }
  }
  showTitle(show) {
    if (this.title) this.title.style.display = show ? 'flex' : 'none';
  }
  showWin(show, text) {
    if (this.win) this.win.style.display = show ? 'flex' : 'none';
    if (this.winText && text) this.winText.textContent = text;
  }
}
