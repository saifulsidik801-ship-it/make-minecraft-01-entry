// Turns the voxel grid into instanced chamfered meshes: one draw call for the lit blocks, one for
// their lighter caps, one for everything that glows, one for water. Edits swap a single instance
// instead of rebuilding the archipelago.

import * as THREE from '../vendor/three.module.min.js';
import { BLOCK, defOf } from './blocks.js';
import { chamferCube } from './geometry.js';

const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const scratchColor = new THREE.Color();
const scratchMatrix = new THREE.Matrix4();
const scratchQuat = new THREE.Quaternion();

function grain(x, y, z) {
  const n = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
  return n - Math.floor(n);
}

class Layer {
  constructor(geometry, material, capacity, { cast = true, receive = true, pickable = false } = {}) {
    this.capacity = Math.max(1, capacity);
    this.mesh = new THREE.InstancedMesh(geometry, material, this.capacity);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = cast;
    this.mesh.receiveShadow = receive;
    this.mesh.userData.pickable = pickable;
    this.mesh.name = 'blocks';
    for (let index = 0; index < this.capacity; index += 1) this.mesh.setMatrixAt(index, ZERO);
    this.mesh.count = this.capacity;
    this.next = 0;
    this.free = [];
  }

  acquire() {
    if (this.free.length) return this.free.pop();
    if (this.next < this.capacity) {
      const index = this.next;
      this.next += 1;
      return index;
    }
    return -1;
  }

  write(index, matrix, color) {
    if (index < 0) return;
    this.mesh.setMatrixAt(index, matrix);
    this.mesh.setColorAt(index, scratchColor.set(color));
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  erase(index) {
    if (index < 0) return;
    this.mesh.setMatrixAt(index, ZERO);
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
    this.group.name = 'archipelago';
    this.scene.add(this.group);
    this.slots = new Map();
    this.layers = null;
    this.time = 0;
    this.build();
  }

  createLayers(capacities) {
    const solids = new THREE.MeshStandardMaterial({
      roughness: 0.78, metalness: 0.08, flatShading: true, vertexColors: false,
    });
    const caps = new THREE.MeshStandardMaterial({
      roughness: 0.84, metalness: 0.03, flatShading: true,
    });
    const glow = new THREE.MeshBasicMaterial({ toneMapped: true });
    const water = new THREE.MeshStandardMaterial({
      color: 0x63c0dd, roughness: 0.14, metalness: 0.22, transparent: true, opacity: 0.62,
    });
    const glass = new THREE.MeshStandardMaterial({
      color: 0xcfe9f4, roughness: 0.06, metalness: 0.3, transparent: true, opacity: 0.24,
    });
    this.materials = { solids, caps, glow, water, glass };
    const cube = chamferCube(0.09);
    const plate = chamferCube(0.05);
    const lit = chamferCube(0.07);
    this.geometries = { cube, plate, lit };
    this.layers = {
      solid: new Layer(cube, solids, capacities.solid),
      cap: new Layer(plate, caps, capacities.cap),
      glow: new Layer(lit, glow, capacities.glow),
      water: new Layer(cube, water, capacities.water, { cast: false, receive: false }),
      glass: new Layer(plate, glass, capacities.glass, { cast: false, receive: false }),
    };
    for (const layer of Object.values(this.layers)) this.group.add(layer.mesh);
  }

  countLayers() {
    const counts = { solid: 0, cap: 0, glow: 0, water: 0, glass: 0 };
    for (const cell of this.world.cells.values()) {
      const def = defOf(cell.id);
      if (cell.id === BLOCK.wheat || cell.id === BLOCK.fence || cell.id === BLOCK.bannerBlue
        || cell.id === BLOCK.bannerRed || cell.id === BLOCK.lantern || cell.id === BLOCK.portal) {
        counts.solid += 1;
        if (def.glow) counts.glow += 1;
        continue;
      }
      if (cell.id === BLOCK.glass) {
        counts.glass += 1;
        continue;
      }
      if (cell.id === BLOCK.torch) {
        counts.solid += 1;
        counts.glow += 1;
        continue;
      }
      if (cell.id === BLOCK.water) {
        counts.water += 1;
        continue;
      }
      if (cell.id === BLOCK.lava) {
        counts.glow += 1;
        counts.solid += 1;
        continue;
      }
      counts.solid += 1;
      if (def.cap) counts.cap += 1;
      if (def.glow) counts.glow += 1;
    }
    return counts;
  }

  build() {
    if (this.layers) {
      for (const layer of Object.values(this.layers)) layer.dispose();
      this.layers = null;
    }
    this.slots.clear();
    const counts = this.countLayers();
    const slack = 96;
    this.createLayers({
      solid: counts.solid + slack,
      cap: counts.cap + slack,
      glow: counts.glow + slack,
      water: counts.water + slack,
      glass: counts.glass + slack,
    });
    for (const cell of this.world.cells.values()) this.writeCell(cell);
    for (const layer of Object.values(this.layers)) {
      layer.mesh.instanceMatrix.needsUpdate = true;
      if (layer.mesh.instanceColor) layer.mesh.instanceColor.needsUpdate = true;
    }
    return this;
  }

  tint(id, x, y, z, strength = 0.06) {
    const def = defOf(id);
    const shift = 0.97 + grain(x, y, z) * strength * 2;
    scratchColor.set(def.color).multiplyScalar(shift);
    return scratchColor.getHex();
  }

  addSlot(key, layerName, matrix, color) {
    const layer = this.layers[layerName];
    const index = layer.acquire();
    if (index < 0) {
      // Out of room: one full rebuild adds capacity and re-seats everything.
      this.build();
      return this.addSlot(key, layerName, matrix, color);
    }
    layer.write(index, matrix, color);
    const list = this.slots.get(key) || [];
    list.push({ layerName, index });
    this.slots.set(key, list);
  }

  writeCell(cell) {
    const { x, y, z, id, capDir } = cell;
    const key = `${x},${y},${z}`;
    const def = defOf(id);
    const cx = x + 0.5;
    const cy = y + 0.5;
    const cz = z + 0.5;
    const jitter = (grain(x, y, z) - 0.5) * 0.03;

    if (id === BLOCK.torch) {
      scratchQuat.identity();
      scratchMatrix.compose(
        new THREE.Vector3(cx, cy + capDir * -0.12, cz),
        scratchQuat,
        new THREE.Vector3(0.13, 0.5, 0.13),
      );
      this.addSlot(key, 'solid', scratchMatrix, 0x5b3f2b);
      scratchMatrix.compose(
        new THREE.Vector3(cx, cy + capDir * 0.26, cz),
        scratchQuat,
        new THREE.Vector3(0.2, 0.26, 0.2),
      );
      this.addSlot(key, 'glow', scratchMatrix, 0xffbb70);
      return;
    }

    if (id === BLOCK.water) {
      scratchQuat.identity();
      scratchMatrix.compose(
        new THREE.Vector3(cx, cy - 0.04, cz),
        scratchQuat,
        new THREE.Vector3(1.01, 0.92, 1.01),
      );
      this.addSlot(key, 'water', scratchMatrix, 0x4aa9c9);
      return;
    }

    if (id === BLOCK.lava) {
      scratchQuat.identity();
      scratchMatrix.compose(new THREE.Vector3(cx, cy, cz), scratchQuat, new THREE.Vector3(0.99, 0.99, 0.99));
      this.addSlot(key, 'glow', scratchMatrix, 0xff8a3c);
      this.addSlot(key, 'solid', scratchMatrix, 0xd0552a);
      return;
    }

    if (id === BLOCK.glass) {
      scratchQuat.identity();
      scratchMatrix.compose(new THREE.Vector3(cx, cy, cz), scratchQuat, new THREE.Vector3(1, 1, 1));
      this.addSlot(key, 'glass', scratchMatrix, 0xd7eef7);
      return;
    }

    if (id === BLOCK.wheat) {
      scratchQuat.identity();
      scratchMatrix.compose(
        new THREE.Vector3(cx, cy - 0.06, cz), scratchQuat,
        new THREE.Vector3(0.86, 0.8, 0.86),
      );
      this.addSlot(key, 'solid', scratchMatrix, this.tint(id, x, y, z, 0.14));
      return;
    }

    if (id === BLOCK.fence) {
      scratchQuat.identity();
      scratchMatrix.compose(
        new THREE.Vector3(cx, cy, cz), scratchQuat,
        new THREE.Vector3(0.16, 1.02, 0.16),
      );
      this.addSlot(key, 'solid', scratchMatrix, 0x8a6a45);
      return;
    }

    if (id === BLOCK.bannerBlue || id === BLOCK.bannerRed) {
      scratchQuat.identity();
      scratchMatrix.compose(
        new THREE.Vector3(cx, cy, cz), scratchQuat,
        new THREE.Vector3(0.72, 0.86, 0.16),
      );
      this.addSlot(key, 'solid', scratchMatrix, defOf(id).color);
      this.addSlot(key, 'glow', scratchMatrix, defOf(id).color);
      return;
    }

    if (id === BLOCK.portal) {
      scratchQuat.identity();
      scratchMatrix.compose(new THREE.Vector3(cx, cy, cz), scratchQuat, new THREE.Vector3(0.94, 0.94, 0.94));
      this.addSlot(key, 'glow', scratchMatrix, 0xb074ff);
      return;
    }

    if (id === BLOCK.lantern) {
      scratchQuat.identity();
      scratchMatrix.compose(
        new THREE.Vector3(cx, cy - 0.22, cz), scratchQuat,
        new THREE.Vector3(0.3, 0.36, 0.3),
      );
      this.addSlot(key, 'glow', scratchMatrix, 0xffc978);
      return;
    }

    scratchQuat.identity();
    scratchMatrix.compose(
      new THREE.Vector3(cx, cy, cz),
      scratchQuat,
      new THREE.Vector3(1 + jitter, 1, 1 + jitter),
    );
    this.addSlot(key, 'solid', scratchMatrix, this.tint(id, x, y, z));

    if (def.cap) {
      scratchMatrix.compose(
        new THREE.Vector3(cx, cy + capDir * 0.43, cz),
        scratchQuat,
        new THREE.Vector3(0.965, 0.12, 0.965),
      );
      this.addSlot(key, 'cap', scratchMatrix, this.capTint(id, x, y, z));
    }

    if (def.glow) {
      const size = id === BLOCK.window ? 0.62 : 0.8;
      scratchMatrix.compose(
        new THREE.Vector3(cx, cy, cz),
        scratchQuat,
        new THREE.Vector3(size, size, size),
      );
      this.addSlot(key, 'glow', scratchMatrix, def.color);
    }
  }

  capTint(id, x, y, z) {
    const base = defOf(id).cap;
    const shift = 0.985 + grain(x + 7, y, z + 3) * 0.05;
    scratchColor.set(base).multiplyScalar(shift);
    return scratchColor.getHex();
  }

  /** Re-seat one cell after the player broke or placed a block. */
  refreshCell(x, y, z) {
    const key = `${x},${y},${z}`;
    const list = this.slots.get(key);
    if (list) {
      for (const slot of list) this.layers[slot.layerName].erase(slot.index);
      this.slots.delete(key);
    }
    const cell = this.world.entry(x, y, z);
    if (cell) this.writeCell(cell);
    for (const layer of Object.values(this.layers)) {
      if (layer.mesh.instanceColor) layer.mesh.instanceColor.needsUpdate = true;
    }
  }

  dispose() {
    if (this.layers) {
      for (const layer of Object.values(this.layers)) layer.dispose();
      this.layers = null;
    }
    this.slots.clear();
    this.group.removeFromParent();
  }

  update(dt) {
    this.time += dt;
    const flicker = 0.8 + Math.sin(this.time * 8.3) * 0.06 + Math.sin(this.time * 21.7) * 0.04;
    this.materials.glow.color.setScalar(flicker);
    this.materials.water.color.setHSL(0.53, 0.55, 0.52 + Math.sin(this.time * 0.9) * 0.04);
  }
}
