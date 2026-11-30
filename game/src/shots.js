import * as THREE from 'three';

export const SHOT_NAMES = ['title', 'play', 'flip', 'hunt'];

export function stageShot(name, game) {
  const { view, player, hud, world } = game.ctx ? game.ctx : game;
  const ctx = game.ctx || game;
  const v = ctx.view;
  const p = ctx.player;
  const h = ctx.hud;
  const w = ctx.world;

  // helper to hide/show title
  function showTitle(b) { if (b) h.showTitle(); else h.hideTitle(); }

  if (name === 'title') {
    game.state = 'title';
    try { showTitle(true); } catch (e) {}
    try { h.setCrosshairVisible(false); } catch (e) {}
    v.setCamera(new THREE.Vector3(48, 38, 82), new THREE.Vector3(48, 15, 48));
    return;
  }

  if (name === 'play') {
    game.state = 'play';
    try { showTitle(false); } catch (e) {}
    try { h.setCrosshairVisible(true); } catch (e) {}
    // position player near plaza
    p.pos.set(52, 16, 52);
    p.respawn = p.respawn.bind(p);
    p.pos.set(52, 16, 52);
    p.vel.set(0, 0, 0);
    // break/place a few blocks nearby
    try { w.set(54, 15, 52, 0); v.rebuildAt(54, 52); } catch (e) {}
    try { w.set(56, 15, 52, 3); v.rebuildAt(56, 52); } catch (e) {}
    try { h.setPetals(2); game.collected = 2; } catch (e) {}
    try { h.setScore(game.score()); } catch (e) {}
    try { h.setTime(540); } catch (e) {}
    const eye = p.pos.clone().add(new THREE.Vector3(0, 1.6, 0));
    v.setCamera(new THREE.Vector3(p.pos.x + 4, p.pos.y + 2.2, p.pos.z + 4), new THREE.Vector3(p.pos.x, p.pos.y + 1.6, p.pos.z));
    return;
  }

  if (name === 'flip') {
    game.state = 'play';
    try { showTitle(false); } catch (e) {}
    try { h.setCrosshairVisible(true); } catch (e) {}
    // flip gravity
    p.flipped = true;
    try { p.view.camera.up.set(0, -1, 0); } catch (e) {}
    p.pos.set(48, 32, 48);
    p.vel.set(0, 0, 0);
    try { h.setPetals(4); game.collected = 4; } catch (e) {}
    try { h.setScore(game.score()); } catch (e) {}
    try { h.setTime(480); } catch (e) {}
    v.setCamera(new THREE.Vector3(48, 33, 56), new THREE.Vector3(48, 15, 48));
    return;
  }

  if (name === 'hunt') {
    game.state = 'play';
    try { showTitle(false); } catch (e) {}
    try { h.setCrosshairVisible(true); } catch (e) {}
    // petal spot flower field centre
    const px = 26, pz = 48;
    // find petal y
    let py = 14;
    for (let y = 0; y < w.sy; y++) { if (w.get(px, y, pz) === 15) py = y; }
    p.pos.set(px + 2, py + 1, pz + 2);
    p.vel.set(0, 0, 0);
    try { h.setPetals(7); game.collected = 7; } catch (e) {}
    try { h.setScore(game.score()); } catch (e) {}
    try { h.setTime(300); } catch (e) {}
    v.setCamera(new THREE.Vector3(px, py + 2.5, pz + 4), new THREE.Vector3(px, py + 0.5, pz));
    return;
  }
}