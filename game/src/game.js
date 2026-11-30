import { CONFIG } from './config.js';

export class Game {
  constructor(ctx) {
    this.ctx = ctx;
    this.world = ctx.world;
    this.view = ctx.view;
    this.player = ctx.player;
    this.hud = ctx.hud;
    this.audio = ctx.audio;
    this.creatures = ctx.creatures;
    this.sky = ctx.sky;
    this.petals = ctx.petals || [];
    this.resetWorld = ctx.reset || (() => {});
    this.state = 'title';
    this.collected = 0;
    this.goal = CONFIG.petalGoal || 9;
    this.blocksPlaced = 0;
    this.elapsed = 0;
    this.timerMax = (CONFIG.dayLength || 300);
    this.messageTimer = 0;
  }

  start() {
    if (this.state !== 'title') return;
    this.state = 'play';
    try { this.hud.hideTitle(); } catch (e) {}
    try { this.hud.setCrosshairVisible(true); } catch (e) {}
    try { this.hud.setPetals(this.collected); } catch (e) {}
    try { this.hud.setScore(this.score()); } catch (e) {}
    try { this.hud.setTime(this.timerMax - this.elapsed); } catch (e) {}
    try { this.audio.start(); } catch (e) {}
    try { this.hud.showMessage('Collect all 9 sakura petals!'); } catch (e) {}
  }

  score() { return this.collected * 100 + this.blocksPlaced * 5; }

  collectPetal(pos) {
    if (this.state !== 'play') return;
    const idx = this.petals.findIndex(p => p && p.x === pos.x && p.y === pos.y && p.z === pos.z);
    if (idx >= 0) this.petals.splice(idx, 1);
    this.collected = Math.min(this.goal, this.collected + 1);
    try { this.hud.setPetals(this.collected); } catch (e) {}
    try { this.hud.setScore(this.score()); } catch (e) {}
    try { this.audio.pickup(); } catch (e) {}
    if (this.collected >= this.goal) this.win();
  }

  win() {
    this.state = 'win';
    try { this.hud.setCrosshairVisible(false); } catch (e) {}
    try { this.audio.win(); } catch (e) {}
    try { this.hud.showEnd(true, { petals: this.collected, blocksPlaced: this.blocksPlaced, time: this.elapsed }); } catch (e) {}
    try { this.hud.showMessage('You flipped gravity and gathered every petal'); } catch (e) {}
  }

  lose(reason) {
    if (this.state !== 'play') return;
    this.state = 'lose';
    try { this.hud.setCrosshairVisible(false); } catch (e) {}
    try { this.audio.lose(); } catch (e) {}
    try { this.hud.showEnd(false, { petals: this.collected, blocksPlaced: this.blocksPlaced, time: this.elapsed, reason }); } catch (e) {}
  }

  update(dt) {
    if (this.state === 'title') {
      try { this.hud.showTitle(); } catch (e) {}
      return;
    }
    if (this.state !== 'play') return;
    this.elapsed += dt;
    const remaining = Math.max(0, this.timerMax - this.elapsed);
    try { this.hud.setTime(remaining); } catch (e) {}
    // proximity collection
    const p = this.player.pos;
    for (let i = this.petals.length - 1; i >= 0; i--) {
      const pet = this.petals[i];
      const dx = (p.x) - (pet.x + 0.5);
      const dy = (p.y + 0.9) - (pet.y + 0.5);
      const dz = (p.z) - (pet.z + 0.5);
      if (dx * dx + dy * dy + dz * dz < 6.25) {
        try { this.world.set(pet.x, pet.y, pet.z, 0); } catch (e) {}
        try { this.view.rebuildAt(pet.x, pet.z); } catch (e) {}
        this.collectPetal(pet);
      }
    }
    if (remaining <= 0) this.lose('time');
    if (this.player.pos.y < -5 || this.player.pos.y > (this.world.sy + 5)) this.lose('fall');
  }

  restart() {
    this.state = 'title';
    this.collected = 0;
    this.blocksPlaced = 0;
    this.elapsed = 0;
    try { this.resetWorld(); } catch (e) {}
    try { this.player.respawn(); } catch (e) {}
    try { this.hud.setPetals(0); } catch (e) {}
    try { this.hud.setScore(0); } catch (e) {}
    try { this.hud.setTime(this.timerMax); } catch (e) {}
    try { this.hud.setCrosshairVisible(false); } catch (e) {}
    try { this.hud.hideEnd && this.hud.hideEnd(); } catch (e) {}
    try { this.hud.showTitle(); } catch (e) {}
  }
}