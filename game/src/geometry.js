// Block geometry: a chamfered cube rather than a plain box, so every block catches the dusk light
// on a cut edge. Face quads, bevel strips and corner triangles are emitted as one triangle soup;
// three.js then gives each triangle its own flat normal, which is what makes the edges read.

import * as THREE from '../vendor/three.module.min.js';

const X = [1, 0, 0];
const Y = [0, 1, 0];
const Z = [0, 0, 1];
const AXES = [X, Y, Z];

const scale = (v, k) => [v[0] * k, v[1] * k, v[2] * k];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Build a 1x1x1 chamfered cube: six inset faces, twelve bevel strips, eight corner facets. */
export function chamferCube(bevel = 0.085) {
  const h = 0.5;
  const b = Math.min(Math.max(bevel, 0.005), h * 0.45);
  const i = h - b;
  const corners = [];

  // Every triangle is oriented outward by testing its normal against its own centroid.
  const tri = (p0, p1, p2) => {
    const centroid = scale(add(add(p0, p1), p2), 1 / 3);
    let a = p0;
    let c = p1;
    let d = p2;
    if (dot(cross(sub(c, a), sub(d, a)), centroid) < 0) {
      const swap = c;
      c = d;
      d = swap;
    }
    corners.push(a, c, d);
  };
  const quad = (p0, p1, p2, p3) => {
    tri(p0, p1, p2);
    tri(p0, p2, p3);
  };

  // Six faces: the plane sits at +/-h on its axis and is inset to +/-i on the other two.
  for (const axis of AXES) {
    const others = AXES.filter((v) => v !== axis);
    for (const sign of [-1, 1]) {
      const face = scale(axis, sign * h);
      const [u, w] = others;
      quad(
        add(add(face, scale(u, -i)), scale(w, -i)),
        add(add(face, scale(u, i)), scale(w, -i)),
        add(add(face, scale(u, i)), scale(w, i)),
        add(add(face, scale(u, -i)), scale(w, i)),
      );
    }
  }

  // Twelve bevel strips, one per cube edge, running the length of the third axis.
  for (let pa = 0; pa < 3; pa += 1) {
    for (let pb = pa + 1; pb < 3; pb += 1) {
      const a = AXES[pa];
      const c = AXES[pb];
      const along = AXES[3 - pa - pb];
      for (const sa of [-1, 1]) {
        for (const sc of [-1, 1]) {
          // The strip runs along `along`, and its cross-section is the short bevel between the
          // two face planes at a*sa*h and c*sc*h.
          const start = add(scale(a, sa * h), scale(c, sc * i));
          const end = add(scale(a, sa * i), scale(c, sc * h));
          quad(
            add(start, scale(along, -i)),
            add(start, scale(along, i)),
            add(end, scale(along, i)),
            add(end, scale(along, -i)),
          );
        }
      }
    }
  }

  // Eight corner facets, each a triangle between three neighbouring face corners.
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        tri(
          add(add(scale(X, sx * h), scale(Y, sy * i)), scale(Z, sz * i)),
          add(add(scale(X, sx * i), scale(Y, sy * h)), scale(Z, sz * i)),
          add(add(scale(X, sx * i), scale(Y, sy * i)), scale(Z, sz * h)),
        );
      }
    }
  }

  const positions = new Float32Array(corners.length * 3);
  for (let n = 0; n < corners.length; n += 1) {
    positions[n * 3] = corners[n][0];
    positions[n * 3 + 1] = corners[n][1];
    positions[n * 3 + 2] = corners[n][2];
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

/** A flat beveled plate, used for the lighter cap that sits on a grass or snow block's face. */
export function chamferPlate(bevel = 0.05) {
  return chamferCube(bevel);
}

/** A small octahedron for the sky-crystals. */
export function crystalGeometry(radius = 0.44) {
  return new THREE.OctahedronGeometry(radius, 0);
}
