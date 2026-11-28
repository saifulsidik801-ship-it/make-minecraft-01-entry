// The voxel grid: a sparse map of integer cells, each holding a block id and the direction its
// lighter cap faces (+1 up, -1 down — an upside-down island's grass faces the sky beneath it).

import { AIR, defOf } from './blocks.js';

export class World {
  constructor() {
    this.cells = new Map();
    this.version = 0;
  }

  static key(x, y, z) {
    return `${x},${y},${z}`;
  }

  entry(x, y, z) {
    return this.cells.get(World.key(x, y, z));
  }

  get(x, y, z) {
    const cell = this.cells.get(World.key(x, y, z));
    return cell ? cell.id : AIR;
  }

  set(x, y, z, id, capDir = 1) {
    const key = World.key(x, y, z);
    const previous = this.cells.get(key);
    if (id === AIR) {
      if (previous) this.cells.delete(key);
    } else {
      this.cells.set(key, { x, y, z, id, capDir });
    }
    if ((previous ? previous.id : AIR) !== id) this.version += 1;
    return previous ? previous.id : AIR;
  }

  isSolid(x, y, z) {
    const cell = this.cells.get(World.key(x, y, z));
    return cell ? defOf(cell.id).solid : false;
  }

  isAir(x, y, z) {
    return !this.cells.has(World.key(x, y, z));
  }

  def(x, y, z) {
    const cell = this.cells.get(World.key(x, y, z));
    return defOf(cell ? cell.id : AIR);
  }

  get size() {
    return this.cells.size;
  }
}
