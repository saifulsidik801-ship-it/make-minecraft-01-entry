import { AIR, defOf } from './blocks.js';

export class World {
  constructor() {
    this.cells = new Map();
    this.version = 0;
  }
  static key(x, y, z) {
    return x + ',' + y + ',' + z;
  }
  entry(x, y, z) {
    return this.cells.get(World.key(x, y, z));
  }
  get(x, y, z) {
    const c = this.entry(x, y, z);
    return c ? c.id : AIR;
  }
  set(x, y, z, id, capDir = 1) {
    const k = World.key(x, y, z);
    const prev = this.cells.get(k);
    const prevId = prev ? prev.id : AIR;
    if (id === AIR) {
      if (prev) this.cells.delete(k);
    } else {
      this.cells.set(k, { x, y, z, id, capDir });
    }
    if (prevId !== id) this.version++;
    return prevId;
  }
  isSolid(x, y, z) {
    // AIR has no def solidity, so empty cells read as non-solid.
    return !!defOf(this.get(x, y, z)).solid;
  }
  isAir(x, y, z) {
    return !this.cells.has(World.key(x, y, z));
  }
  def(x, y, z) {
    return defOf(this.get(x, y, z));
  }
  get size() {
    return this.cells.size;
  }
}