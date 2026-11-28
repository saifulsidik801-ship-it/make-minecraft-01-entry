// Geometry the world and the pickups share. Only the leaves use rounded caps; every other shape is
// the plain unit cube so instances merge into a handful of draw calls.

import * as THREE from '../vendor/three.module.min.js';

const UNIT = 1;

/** One cube, placed at a cell centre by the instanced renderer. */
export const CUBE = new THREE.BoxGeometry(UNIT, UNIT, UNIT);

/** A squat cube for the top plate of a block that catches the sky. */
export function capGeometry() {
  return new THREE.BoxGeometry(UNIT * 0.9, UNIT * 0.12, UNIT * 0.9);
}

/** Two crossed quads for flowers, grass tufts and hanging petals. */
export function crossGeometry(width = 0.9, height = 0.9) {
  const a = new THREE.PlaneGeometry(width, height);
  a.translate(0, height * 0.5 - 0.5, 0);
  const b = a.clone();
  b.rotateY(Math.PI / 2);
  const merged = new THREE.BufferGeometry();
  const posA = a.getAttribute('position');
  const posB = b.getAttribute('position');
  const uvA = a.getAttribute('uv');
  const uvB = b.getAttribute('uv');
  const normalA = a.getAttribute('normal');
  const normalB = b.getAttribute('normal');

  const position = new Float32Array(posA.count * 3 + posB.count * 3);
  position.set(posA.array, 0);
  position.set(posB.array, posA.count * 3);
  const uv = new Float32Array(uvA.count * 2 + uvB.count * 2);
  uv.set(uvA.array, 0);
  uv.set(uvB.array, uvA.count * 2);
  const normal = new Float32Array(normalA.count * 3 + normalB.count * 3);
  normal.set(normalA.array, 0);
  normal.set(normalB.array, normalA.count * 3);

  const indexA = a.getIndex();
  const indexB = b.getIndex();
  const offset = posA.count;
  const index = new Uint16Array(indexA.count + indexB.count);
  for (let i = 0; i < indexA.count; i += 1) index[i] = indexA.getX(i);
  for (let i = 0; i < indexB.count; i += 1) index[offset + i] = indexB.getX(i) + offset;

  merged.setAttribute('position', new THREE.BufferAttribute(position, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  merged.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  merged.setIndex(new THREE.BufferAttribute(index, 1));
  a.dispose();
  b.dispose();
  return merged;
}

/** The glowing five-lobed petal carried back to the pagoda. */
export function petalGeometry(radius = 0.56) {
  const shape = new THREE.Shape();
  const lobes = 5;
  for (let i = 0; i <= 96; i += 1) {
    const turn = (i / 96) * Math.PI * 2;
    // Five soft lobes, pinched at the centre so it reads as a blossom from every side.
    const wave = 0.72 + 0.28 * Math.cos(turn * lobes);
    const r = radius * wave;
    const x = Math.cos(turn) * r;
    const y = Math.sin(turn) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: radius * 0.22,
    bevelEnabled: true,
    bevelThickness: radius * 0.1,
    bevelSize: radius * 0.08,
    bevelSegments: 1,
    curveSegments: 6,
  });
  geometry.center();
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}

/** A tapered spire, used for pagoda finials and the tallest cedars. */
export function spireGeometry(height = 3, radius = 0.5) {
  return new THREE.ConeGeometry(radius, height, 4, 1, false).translate(0, height * 0.5, 0);
}
