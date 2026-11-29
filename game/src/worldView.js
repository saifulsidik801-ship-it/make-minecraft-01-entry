import * as THREE from '../vendor/three.module.min.js';
import { BLOCK, defOf } from './blocks.js';
import { World } from './world.js';
import { CUBE, capGeometry, crossGeometry } from './geometry.js';

const PLANTED = new Set([BLOCK.flowerYellow, BLOCK.flowerWhite]);

class Layer {
  constructor(geometry, material, capacity, opts = {}) {
    const shadow = opts.shadow !== false;
    this.geometry = geometry;
    this.material = material;
    this.capacity = capacity;
    this.mesh = new THREE.InstancedMesh(geometry, material, capacity);
    this.mesh.name = 'island';
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = shadow;
    this.mesh.receiveShadow = shadow;
    this.seats = [];
    for (let i = 0; i < capacity; i++) this.seats.push(i);
    this.next = 0;
    const m = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < capacity; i++) this.mesh.setMatrixAt(i, m);
    this.mesh.instanceMatrix.needsUpdate = true;
    this.needsUpdate = false;
  }
  claim() {
    if (this.seats.length > 0) return this.seats.pop();
    if (this.next < this.capacity) return this.next++;
    return -1;
  }
  write(index, transform, colour) {
    this.mesh.setMatrixAt(index, transform);
    // setColorAt creates the instanceColor attribute on first use — the
    // old guard (`if (this.mesh.instanceColor)`) never fired, so every
    // block rendered in the material's plain white. Always set the colour.
    this.mesh.setColorAt(index, colour);
    this.needsUpdate = true;
  }
  erase(index) {
    const m = new THREE.Matrix4().makeScale(0, 0, 0);
    this.mesh.setMatrixAt(index, m);
    this.seats.push(index);
    this.needsUpdate = true;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    if (this.mesh.parent) this.mesh.parent.remove(this.mesh);
  }
}

export class WorldView {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.group = new THREE.Group();
    this.group.name = 'sakuraHollow';
    scene.add(this.group);
    this.slots = new Map();
    this.layers = null;
    this.materials = null;
    this.time = 0;
    this.rebuild();
  }

  sparkle(x, y, z) {
    const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
    return s - Math.floor(s);
  }

  buried(cell) {
    const { x, y, z } = cell;
    const dirs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    for (const [dx, dy, dz] of dirs) {
      if (!this.world.isSolid(x + dx, y + dy, z + dz)) return false;
    }
    return true;
  }

  count() {
    const c = { solid: 0, cap: 0, glow: 0, water: 0, plant: 0 };
    for (const cell of this.world.cells.values()) {
      const id = cell.id;
      const d = defOf(id);
      if (id === BLOCK.water) {
        c.water++;
        continue;
      }
      if (PLANTED.has(id)) {
        c.plant++;
        continue;
      }
      if (this.buried(cell)) continue;
      c.solid++;
      if (d.glow >= 0.5) c.glow++;
      const cd = cell.capDir || 1;
      if (d.cap && !this.world.isSolid(cell.x, cell.y + cd, cell.z)) c.cap++;
    }
    return c;
  }

  buildLayers(need) {
    const mats = {
      solid: new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true, roughness: 0.85 }),
      cap: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 }),
      glow: new THREE.MeshBasicMaterial({ color: 0xffffff }),
      water: new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.78, depthWrite: false, roughness: 0.25 }),
      plant: new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide }),
    };
    const layers = {
      solid: new Layer(CUBE, mats.solid, need + 200, { shadow: true }),
      cap: new Layer(capGeometry(), mats.cap, need + 200, { shadow: true }),
      glow: new Layer(CUBE, mats.glow, need + 200, { shadow: false }),
      water: new Layer(CUBE, mats.water, need + 200, { shadow: false }),
      plant: new Layer(crossGeometry(0.92, 0.92), mats.plant, need + 200, { shadow: false }),
    };
    for (const l of Object.values(layers)) this.group.add(l.mesh);
    this.materials = mats;
    this.layers = layers;
  }

  rebuild() { // disposes old layers and redraws every occupied cell
    if (this.layers) {
      for (const l of Object.values(this.layers)) l.dispose();
    }
    this.slots.clear();
    const counts = this.count();
    const need = counts.solid + counts.cap + counts.glow + counts.water + counts.plant;
    this.buildLayers(need);
    for (const cell of this.world.cells.values()) {
      this.draw(cell);
    }
    for (const l of Object.values(this.layers)) {
      l.mesh.instanceMatrix.needsUpdate = true;
      if (l.mesh.instanceColor) l.mesh.instanceColor.needsUpdate = true;
    }
    return this;
  }

  solidTint(id, x, y, z, spread = 0.08) {
    const def = defOf(id);
    const c = new THREE.Color(def.color);
    const s = this.sparkle(x, y, z);
    c.multiplyScalar(1 + (s - 0.5) * spread);
    return c;
  }

  capTint(id, x, y, z) {
    const def = defOf(id);
    const capColor = def.cap || def.color;
    const c = new THREE.Color(capColor);
    const s = this.sparkle(x + 1, y + 2, z + 3);
    c.multiplyScalar(1 + (s - 0.5) * 0.06);
    return c;
  }

  place(key, layerName, px, py, pz, sx, sy, sz, colour) {
    const layer = this.layers[layerName];
    let seat = layer.claim();
    if (seat === -1) {
      this.rebuild();
      seat = this.layers[layerName].claim();
      if (seat === -1) return;
    }
    const m = new THREE.Matrix4();
    m.compose(new THREE.Vector3(px, py, pz), new THREE.Quaternion(), new THREE.Vector3(sx, sy, sz));
    layer.write(seat, m, colour);
    if (!this.slots.has(key)) this.slots.set(key, []);
    this.slots.get(key).push({ layerName, seat });
  }

  draw(cell) {
    const { x, y, z, id, capDir } = cell;
    const key = x + ',' + y + ',' + z;
    const def = defOf(id);
    const cd = capDir || 1;
    if (id === BLOCK.water) {
      const colour = this.solidTint(id, x, y, z, 0.04).multiplyScalar(0.9);
      this.place(key, 'water', x + 0.5, y + 0.5 - 0.08, z + 0.5, 0.84, 0.84, 0.84, colour);
      return;
    }
    if (PLANTED.has(id)) {
      const colour = this.solidTint(id, x, y, z, 0.12);
      this.place(key, 'plant', x + 0.5, y + 0.0, z + 0.5, 1, 1, 1, colour);
      return;
    }
    if (this.buried(cell)) return;
    if (id === BLOCK.lantern) {
      const solidColour = this.solidTint(id, x, y, z);
      this.place(key, 'solid', x + 0.5, y + 0.43, z + 0.5, 0.72, 0.86, 0.72, solidColour);
      const glowColour = new THREE.Color(0xffd49a);
      this.place(key, 'glow', x + 0.5, y + 1.0, z + 0.5, 0.35, 0.35, 0.35, glowColour);
      return;
    }
    if (id === BLOCK.petalbase) {
      const solidColour = this.solidTint(id, x, y, z);
      this.place(key, 'solid', x + 0.5, y + 0.5, z + 0.5, 0.95, 0.95, 0.95, solidColour);
      const glowColour = new THREE.Color(0xf3a9bd);
      this.place(key, 'glow', x + 0.5, y + 1.0, z + 0.5, 0.9, 0.12, 0.9, glowColour);
      return;
    }
    if (id === BLOCK.gold) {
      const solidColour = this.solidTint(id, x, y, z);
      this.place(key, 'solid', x + 0.5, y + 0.5, z + 0.5, 1, 1, 1, solidColour);
      const glowColour = new THREE.Color(0xf5cd7c);
      this.place(key, 'glow', x + 0.5, y + 0.5, z + 0.5, 0.6, 0.6, 0.6, glowColour);
      if (def.cap && !this.world.isSolid(x, y + cd, z)) {
        const cc = this.capTint(id, x, y, z);
        this.place(key, 'cap', x + 0.5, y + cd * 0.45, z + 0.5, 0.97, 0.12, 0.97, cc);
      }
      return;
    }
    const wobble = (this.sparkle(x, y, z) - 0.5) * 0.045;
    const sx = 1 + wobble;
    const solidColour = this.solidTint(id, x, y, z);
    this.place(key, 'solid', x + 0.5, y + 0.5, z + 0.5, sx, 1, sx, solidColour);
    if (def.cap && !this.world.isSolid(x, y + cd, z)) {
      const cc = this.capTint(id, x, y, z);
      this.place(key, 'cap', x + 0.5, y + cd * 0.45, z + 0.5, 0.97, 0.12, 0.97, cc);
    }
    if (def.glow >= 0.5) {
      const gc = new THREE.Color(def.color).multiplyScalar(1.2);
      this.place(key, 'glow', x + 0.5, y + 0.5, z + 0.5, 0.5, 0.5, 0.5, gc);
    }
  }

  clear(key) {
    const slots = this.slots.get(key);
    if (!slots) return;
    for (const s of slots) {
      this.layers[s.layerName].erase(s.seat);
    }
    this.slots.delete(key);
  }

  refreshCell(x, y, z) {
    const key = x + ',' + y + ',' + z;
    this.clear(key);
    const cell = this.world.entry(x, y, z);
    if (cell) this.draw(cell);
    const dirs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    for (const [dx, dy, dz] of dirs) {
      const nx = x + dx, ny = y + dy, nz = z + dz;
      const nkey = nx + ',' + ny + ',' + nz;
      this.clear(nkey);
      const ncell = this.world.entry(nx, ny, nz);
      if (ncell) this.draw(ncell);
    }
    for (const l of Object.values(this.layers)) {
      l.mesh.instanceMatrix.needsUpdate = true;
      if (l.mesh.instanceColor) l.mesh.instanceColor.needsUpdate = true;
    }
  }

  update(dt) {
    this.time += dt;
    const waterMat = this.materials.water;
    waterMat.opacity = 0.72 + Math.sin(this.time) * 0.05;
    const b = 0.9 + Math.sin(this.time * 1.3) * 0.05;
    waterMat.color.setScalar(b);
    const gmat = this.materials.glow;
    const g = 0.85 + Math.sin(this.time * 2) * 0.15;
    gmat.color.setScalar(g);
  }

  dispose() {
    if (this.layers) for (const l of Object.values(this.layers)) l.dispose();
    this.slots.clear();
    if (this.group.parent) this.group.parent.remove(this.group);
  }
}