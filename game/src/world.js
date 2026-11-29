// A sparse voxel grid: only occupied cells are stored, keyed by their integer coordinates. Each
// cell also remembers which face carries the light plate (up for the island, down for its belly),
// so the same store can describe both gravities.

import { AIR, defOf } from './blocks.js';

const keyOf = (x, y, z) => `${x},${y},${z}`;

export class World {
  constructor() {
    this.cells = new Map();
    this.version = 0;
  }

  static key(x, y, z) {
    return keyOf(x, y, z);
  }

  entry(x, y, z) {
    return this.cells.get(keyOf(x, y, z));
  }

  get(x, y, z) {
    const cell = this.cells.get(keyOf(x, y, z));
    return cell ? cell.id : AIR;
  }

  /** Write a cell; AIR clears it. Returns whatever id was there before. */
  set(x, y, z, id, capDir = 1) {
    const k = keyOf(x, y, z);
    const held = this.cells.get(k);
    const before = held ? held.id : AIR;

    if (id === AIR) {
      if (held) this.cells.delete(k);
    } else {
      this.cells.set(k, { x, y, z, id, capDir });
    }

    if (before !== id) this.version += 1;
    return before;
  }

  isSolid(x, y, z) {
    const cell = this.cells.get(keyOf(x, y, z));
    return cell ? defOf(cell.id).solid : false;
  }

  isAir(x, y, z) {
    return !this.cells.has(keyOf(x, y, z));
  }

  def(x, y, z) {
    const cell = this.cells.get(keyOf(x, y, z));
    return defOf(cell ? cell.id : AIR);
  }

  get size() {
    return this.cells.size;
  }
}
