// geometry.js — voxel geometry helpers for the world view.
// The world is drawn with instanced meshes, so these are small shared
// geometries: one unit cube for solid blocks, a thin cap slab for the coloured
// top face of grass / roofs / blossom, and a crossed pair of quads for the
// little flowers that grow on the grass.

import * as THREE from '../vendor/three.module.min.js';

// Unit cube centred on the origin; the world view scales and positions it
// per instance, so one geometry serves every solid block.
export const CUBE = new THREE.BoxGeometry(1, 1, 1);

// The cap is drawn as a separate thin instance sitting on the block's top
// (or bottom, when the block hangs upside-down under an island). The world
// view already scales it to 0.12 thick, so the geometry itself is a unit
// cube inset by a hair (0.98) so the cap reads as a distinct top face
// rather than a second skin over the whole block.
export function capGeometry() {
  return new THREE.BoxGeometry(0.98, 1, 0.98);
}

// Two crossed vertical quads, width w and height h, centred on the origin
// with their base at y = 0. Used for flowerYellow / flowerWhite.
export function crossGeometry(w = 0.92, h = 0.92) {
  const geo = new THREE.BufferGeometry();
  const hw = w / 2;
  const positions = new Float32Array([
    // quad A (facing +z)
    -hw, 0, 0, hw, 0, 0, hw, h, 0,
    -hw, 0, 0, hw, h, 0, -hw, h, 0,
    // quad B (facing +x)
    0, 0, -hw, 0, 0, hw, 0, h, hw,
    0, 0, -hw, 0, h, hw, 0, h, -hw,
  ]);
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  // A simple planar UV so a texture could be applied later; the colour
  // comes from the instance colour today.
  const uvs = new Float32Array([
    0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1,
    0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1,
  ]);
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

// A flat square lying in the XZ plane, for ground decals (petal drifts,
// shadow blobs). Not used by the world view today, kept for the HUD/shots.
export function flatGeometry(w = 1, d = 1) {
  const geo = new THREE.PlaneGeometry(w, d);
  geo.rotateX(-Math.PI / 2);
  return geo;
}
