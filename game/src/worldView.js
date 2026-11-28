// The island as a handful of instanced draws: solid blocks, light-catching cap plates, warm glow
// pieces, pond water and crossed flower quads. A broken or placed block rewrites only its own
// instances, so building stays cheap.

import * as THREE from '../vendor/three.module.min.js';
import { BLOCK, defOf } from './blocks.js';
import { CUBE, capGeometry, crossGeometry } from './geometry.js';

const GONE = new THREE.Matrix4().makeScale(0, 0, 0);
const tint = new THREE.Color();
const matrix = new THREE.Matrix4();
const spin = new THREE.Quaternion();
const here = new THREE.Vector3();
const scale = new THREE.Vector3();

const PLANTED = new Set([BLOCK.flowerYellow, BLOCK.flowerWhite]);

function sparkle(x, y, z) {
  const n = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
  return n - Math.floor(n);
}

/** One instanced layer with a pool of retired seats. */
class Layer {
  constructor(geometry, material, capacity, { shadow = true } = {}) {
    this.capacity = Math.max(1, capacity);
    this.mesh = new THREE.InstancedMesh(geometry, material, this.capacity);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = shadow;
    this.mesh.receiveShadow = shadow;
    this.mesh.name = 'island';
    for (let i = 0; i < this.capacity; i += 1) this.mesh.setMatrixAt(i, GONE);
    this.mesh.count = this.capacity;
    this.next = 0;
    this.free = [];
  }

  claim() {
    if (this.free.length > 0) return this.free.pop();
    if (this.next >= this.capacity) return -1;
    this.next += 1;
    return this.next - 1;
  }

  write(index, transform, color) {
    if (index < 0) return;
    this.mesh.setMatrixAt(index, transform);
    this.mesh.setColorAt(index, tint.set(color));
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  erase(index) {
    if (index < 0) return;
    this.mesh.setMatrixAt(index, GONE);
    this.mesh.instanceMatrix.needsUpdate = true;
    this.free.push(index);
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.removeFromParent();
  }
}

export class WorldView {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.group = new THREE.Group();
    this.group.name = 'sakuraHollow';
    this.scene.add(this.group);
    this.slots = new Map();
    this.layers = null;
    this.materials = null;
    this.time = 0;
    this.rebuild();
  }

  /** A block with solid neighbours on all six sides can never be seen; skip it. */
  buried(cell) {
    const { x, y, z } = cell;
    return this.world.isSolid(x + 1, y, z) && this.world.isSolid(x - 1, y, z)
      && this.world.isSolid(x, y + 1, z) && this.world.isSolid(x, y - 1, z)
      && this.world.isSolid(x, y, z + 1) && this.world.isSolid(x, y, z - 1);
  }

  count() {
    const n = { solid: 0, cap: 0, glow: 0, water: 0, plant: 0 };
    for (const cell of this.world.cells.values()) {
      const { id, x, y, z, capDir } = cell;
      const def = defOf(id);
      if (id === BLOCK.water) { n.water += 1; continue; }
      if (PLANTED.has(id)) { n.plant += 1; continue; }
      if (this.buried(cell)) continue;

      n.solid += 1;
      if (def.glow >= 0.5) n.glow += 1;
      if (def.cap && !this.world.isSolid(x, y + capDir, z)) n.cap += 1;
    }
    return n;
  }

  buildLayers(need) {
    const solid = new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: 0.85, metalness: 0.02, flatShading: true,
    });
    const cap = new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: 0.92, metalness: 0.01, flatShading: true,
    });
    const glow = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const water = new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: 0.25, metalness: 0.1,
      transparent: true, opacity: 0.78, depthWrite: false, flatShading: true,
    });
    const plant = new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: 0.9, flatShading: true, side: THREE.DoubleSide,
    });
    this.materials = { solid, cap, glow, water, plant };

    const cross = crossGeometry(0.92, 0.92);
    const pad = 200;
    this.layers = {
      solid: new Layer(CUBE, solid, need.solid + pad),
      cap: new Layer(capGeometry(), cap, need.cap + pad),
      glow: new Layer(CUBE, glow, need.glow + pad, { shadow: false }),
      water: new Layer(CUBE, water, need.water + pad, { shadow: false }),
      plant: new Layer(cross, plant, need.plant + pad, { shadow: false }),
    };
    for (const layer of Object.values(this.layers)) this.group.add(layer.mesh);
  }

  rebuild() {
    if (this.layers) {
      for (const layer of Object.values(this.layers)) layer.dispose();
      this.layers = null;
    }
    this.slots.clear();
    this.buildLayers(this.count());
    for (const cell of this.world.cells.values()) this.draw(cell);
    for (const layer of Object.values(this.layers)) {
      layer.mesh.instanceMatrix.needsUpdate = true;
      if (layer.mesh.instanceColor) layer.mesh.instanceColor.needsUpdate = true;
    }
    return this;
  }

  solidTint(id, x, y, z, spread = 0.08) {
    const def = defOf(id);
    return tint.set(def.color).multiplyScalar(0.95 + sparkle(x, y, z) * spread).getHex();
  }

  capTint(id, x, y, z) {
    return tint.set(defOf(id).cap).multiplyScalar(0.97 + sparkle(x + 5, y, z + 2) * 0.07).getHex();
  }

  place(key, layerName, px, py, pz, sx, sy, sz, color) {
    const seat = this.layers[layerName].claim();
    if (seat < 0) {
      this.rebuild();
      this.place(key, layerName, px, py, pz, sx, sy, sz, color);
      return;
    }
    here.set(px, py, pz);
    scale.set(sx, sy, sz);
    matrix.compose(here, spin, scale);
    this.layers[layerName].write(seat, matrix, color);
    const list = this.slots.get(key);
    if (list === undefined) this.slots.set(key, [{ layerName, seat }]);
    else list.push({ layerName, seat });
  }

  draw(cell) {
    const { id, x, y, z, capDir } = cell;
    const def = defOf(id);
    const key = `${x},${y},${z}`;
    const cx = x + 0.5;
    const cy = y + 0.5;
    const cz = z + 0.5;
    spin.identity();

    if (PLANTED.has(id)) {
      const s = 0.8 + sparkle(x, z, y) * 0.4;
      this.place(key, 'plant', cx, y, cz, s, s * (0.85 + sparkle(z, x, y) * 0.3), s, def.color);
      return;
    }

    if (id === BLOCK.water) {
      this.place(key, 'water', cx, cy - 0.08, cz, 1.0, 0.84, 1.0, def.color);
      return;
    }

    if (this.buried(cell)) return;

    if (id === BLOCK.lantern) {
      this.place(key, 'solid', cx, cy, cz, 0.72, 0.86, 0.72, this.solidTint(id, x, y, z));
      this.place(key, 'glow', cx, cy + 0.12, cz, 0.46, 0.5, 0.46, 0xffd49a);
      return;
    }

    if (id === BLOCK.petalbase) {
      this.place(key, 'solid', cx, cy, cz, 0.94, 0.9, 0.94, this.solidTint(id, x, y, z));
      this.place(key, 'glow', cx, cy + 0.42, cz, 0.6, 0.1, 0.6, 0xf3a9bd);
      return;
    }

    if (id === BLOCK.gold) {
      this.place(key, 'solid', cx, cy, cz, 0.9, 0.9, 0.9, this.solidTint(id, x, y, z, 0.1));
      this.place(key, 'glow', cx, cy, cz, 0.62, 0.62, 0.62, 0xf5cd7c);
      return;
    }

    const wobble = (sparkle(x, y, z) - 0.5) * 0.045;
    this.place(key, 'solid', cx, cy, cz, 1 + wobble, 1, 1 + wobble, this.solidTint(id, x, y, z));

    if (def.cap && !this.world.isSolid(x, y + capDir, z)) {
      this.place(key, 'cap', cx, cy + capDir * 0.45, cz, 0.97, 1, 0.97, this.capTint(id, x, y, z));
    }
    if (def.glow >= 0.5) {
      this.place(key, 'glow', cx, cy, cz, 0.6, 0.6, 0.6, def.color);
    }
  }

  clear(key) {
    const list = this.slots.get(key);
    if (list === undefined) return;
    for (const item of list) this.layers[item.layerName].erase(item.seat);
    this.slots.delete(key);
  }

  /** Redraw a cell and its six neighbours so caps react to a fresh hole or block. */
  refreshCell(x, y, z) {
    const targets = [[x, y, z], [x + 1, y, z], [x - 1, y, z], [x, y + 1, z], [x, y - 1, z], [x, y, z + 1], [x, y, z - 1]];
    for (const [tx, ty, tz] of targets) {
      const key = `${tx},${ty},${tz}`;
      this.clear(key);
      const cell = this.world.entry(tx, ty, tz);
      if (cell !== undefined) this.draw(cell);
    }
    for (const layer of Object.values(this.layers)) {
      if (layer.mesh.instanceColor) layer.mesh.instanceColor.needsUpdate = true;
    }
  }

  update(dt) {
    this.time += dt;
    const ripple = 0.9 + Math.sin(this.time * 1.7) * 0.05;
    this.materials.water.opacity = 0.72 + Math.sin(this.time * 1.3) * 0.05;
    this.materials.water.color.setRGB(ripple, ripple, ripple);
    this.materials.glow.color.setScalar(0.94 + Math.sin(this.time * 2.1) * 0.05);
  }

  dispose() {
    if (this.layers) {
      for (const layer of Object.values(this.layers)) layer.dispose();
      this.layers = null;
    }
    this.slots.clear();
    this.group.removeFromParent();
  }
}
