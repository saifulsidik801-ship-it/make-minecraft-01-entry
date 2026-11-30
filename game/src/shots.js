import * as THREE from 'three';

export function shotNameFromUrl() {
  try { return new URL(window.location.href).searchParams.get('shot'); } catch (e) { return null; }
}

export function applyShot(shot, camera, player, gen) {
  const cx = gen.size / 2;
  const cz = gen.size / 2;
  const centerY = gen.size / 2; // ~32
  if (shot === 'title') {
    camera.position.set(cx + 24, centerY + 15, cz + 24);
    camera.lookAt(cx, centerY + 2, cz);
    camera.up.set(0, 1, 0);
  } else if (shot === 'play') {
    camera.position.set(cx + 16, 33 + 12, cz + 22);
    camera.lookAt(cx, 34, cz);
    camera.up.set(0, 1, 0);
  } else if (shot === 'flip') {
    const fs = gen.flipSpawn;
    camera.position.set(fs.x + 18, fs.y - 25, fs.z + 18);
    camera.lookAt(fs.x, fs.y, fs.z);
    camera.up.set(0, -1, 0);
  } else if (shot === 'hunt') {
    camera.position.set(cx + 14, 40, cz - 18);
    camera.lookAt(cx, 34, cz);
    camera.up.set(0, 1, 0);
  }
}
