export class World {
  constructor(sx, sy, sz) {
    this.sx = sx; this.sy = sy; this.sz = sz;
    this.data = new Uint8Array(sx * sy * sz);
  }
  index(x, y, z) { return (y * this.sz + z) * this.sx + x; }
  inBounds(x, y, z) {
    return x >= 0 && y >= 0 && z >= 0 && x < this.sx && y < this.sy && z < this.sz;
  }
  get(x, y, z) {
    if (!this.inBounds(x, y, z)) return 0;
    return this.data[this.index(x, y, z)];
  }
  set(x, y, z, id) {
    if (!this.inBounds(x, y, z)) return false;
    this.data[this.index(x, y, z)] = id & 255;
    return true;
  }
  heightAt(x, z) {
    if (x < 0 || z < 0 || x >= this.sx || z >= this.sz) return -1;
    for (let y = this.sy - 1; y >= 0; y--) {
      if (this.get(x, y, z) !== 0) return y;
    }
    return -1;
  }
  forEach(fn) {
    for (let y = 0; y < this.sy; y++) {
      for (let z = 0; z < this.sz; z++) {
        for (let x = 0; x < this.sx; x++) {
          fn(x, y, z, this.get(x, y, z));
        }
      }
    }
  }
}
