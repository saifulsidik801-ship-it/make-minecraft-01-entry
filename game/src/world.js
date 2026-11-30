import * as THREE from 'three';
import { WORLD } from './config.js';
import { isSolid, isTransparent, blockInfo } from './blocks.js';

const SIZE = WORLD.size;
const HEIGHT = WORLD.height;

function idx(x, y, z) { return (y * SIZE + z) * SIZE + x; }

export class World {
  constructor(gen) {
    this.size = gen.size;
    this.height = gen.height;
    this.blocks = gen.blocks;
    this.gen = gen;
  }
  get(x, y, z) {
    if (x < 0 || y < 0 || z < 0 || x >= this.size || y >= this.height || z >= this.size) return 0;
    return this.blocks[idx(x, y, z)];
  }
  set(x, y, z, id) {
    if (x < 0 || y < 0 || z < 0 || x >= this.size || y >= this.height || z >= this.size) return false;
    this.blocks[idx(x, y, z)] = id;
    return true;
  }
  isSolid(x, y, z) {
    const id = this.get(Math.floor(x), Math.floor(y), Math.floor(z));
    return isSolid(id);
  }
  // AABB collision: returns true if box at pos (center? origin corner) intersects solid
  boxCollides(px, py, pz, w, h, d) {
    const x0 = Math.floor(px - w / 2);
    const x1 = Math.floor(px + w / 2);
    const y0 = Math.floor(py);
    const y1 = Math.floor(py + h - 1e-6);
    const z0 = Math.floor(pz - d / 2);
    const z1 = Math.floor(pz + d / 2);
    for (let y = y0; y <= y1; y++)
      for (let z = z0; z <= z1; z++)
        for (let x = x0; x <= x1; x++) {
          if (this.isSolid(x, y, z)) return true;
        }
    return false;
  }
  buildMeshes() {
    const meshes = [];
    // opaque
    const opaque = this._build(false);
    if (opaque) meshes.push(opaque);
    const trans = this._build(true);
    if (trans) meshes.push(trans);
    return meshes;
  }
  _build(transparent) {
    const positions = [];
    const normals = [];
    const colors = [];
    const indices = [];
    let vi = 0;
    const faces = [
      { n: [1, 0, 0], v: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]] },
      { n: [-1, 0, 0], v: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]] },
      { n: [0, 1, 0], v: [[0, 1, 0], [1, 1, 0], [1, 1, 1], [0, 1, 1]] },
      { n: [0, -1, 0], v: [[0, 0, 1], [1, 0, 1], [1, 0, 0], [0, 0, 0]] },
      { n: [0, 0, 1], v: [[0, 0, 1], [0, 1, 1], [1, 1, 1], [1, 0, 1]] },
      { n: [0, 0, -1], v: [[1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 0]] },
    ];
    const S = this.size, H = this.height;
    for (let y = 0; y < H; y++) {
      for (let z = 0; z < S; z++) {
        for (let x = 0; x < S; x++) {
          const id = this.get(x, y, z);
          if (id === 0) continue;
          const info = blockInfo(id);
          const isTrans = !!info.transparent;
          if (isTrans !== transparent) continue;
          // water transparency
          if (id === 13 && !transparent) continue;
          if (id !== 13 && transparent) continue;
          for (const f of faces) {
            const nx = x + f.n[0], ny = y + f.n[1], nz = z + f.n[2];
            const nid = this.get(nx, ny, nz);
            let show = false;
            if (nid === 0) show = true;
            else if (nid === 13 && id !== 13) show = true;
            else if (id === 13 && nid !== 13 && isSolid(nid)) show = false;
            if (id === 13 && nid === 13) show = false;
            if (!show && nid !== 0) {
              // if neighbor transparent and self opaque, show? flowers etc
              if (isTransparent(nid) && !isTransparent(id)) show = true;
            }
            if (!show) continue;
            const col = new THREE.Color(info.color);
            for (let k = 0; k < 4; k++) {
              const c = f.v[k];
              positions.push(x + c[0], y + c[1], z + c[2]);
              normals.push(f.n[0], f.n[1], f.n[2]);
              colors.push(col.r, col.g, col.b);
            }
            indices.push(vi, vi + 1, vi + 2, vi, vi + 2, vi + 3);
            vi += 4;
          }
        }
      }
    }
    if (positions.length === 0) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeBoundingSphere();
    const mat = transparent
      ? new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.6, roughness: 0.3, metalness: 0.1 })
      : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.05 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
  // DDA raycast
  raycast(origin, dir, maxDist) {
    let x = Math.floor(origin.x);
    let y = Math.floor(origin.y);
    let z = Math.floor(origin.z);
    const stepX = dir.x > 0 ? 1 : (dir.x < 0 ? -1 : 0);
    const stepY = dir.y > 0 ? 1 : (dir.y < 0 ? -1 : 0);
    const stepZ = dir.z > 0 ? 1 : (dir.z < 0 ? -1 : 0);
    const tDeltaX = stepX !== 0 ? Math.abs(1 / dir.x) : Infinity;
    const tDeltaY = stepY !== 0 ? Math.abs(1 / dir.y) : Infinity;
    const tDeltaZ = stepZ !== 0 ? Math.abs(1 / dir.z) : Infinity;
    let tMaxX = stepX > 0 ? (x + 1 - origin.x) / dir.x : (stepX < 0 ? (x - origin.x) / dir.x : Infinity);
    let tMaxY = stepY > 0 ? (y + 1 - origin.y) / dir.y : (stepY < 0 ? (y - origin.y) / dir.y : Infinity);
    let tMaxZ = stepZ > 0 ? (z + 1 - origin.z) / dir.z : (stepZ < 0 ? (z - origin.z) / dir.z : Infinity);
    let t = 0;
    // if starting inside solid, step out
    if (this.isSolid(x, y, z)) {
      // move one step
    }
    let lastNormal = [0, 0, 0];
    let steps = 0;
    while (t <= maxDist && steps < 2000) {
      steps++;
      if (this.isSolid(x, y, z)) {
        return { x, y, z, normal: lastNormal };
      }
      if (tMaxX < tMaxY && tMaxX < tMaxZ) {
        x += stepX; t = tMaxX; tMaxX += tDeltaX; lastNormal = [-stepX, 0, 0];
      } else if (tMaxY < tMaxZ) {
        y += stepY; t = tMaxY; tMaxY += tDeltaY; lastNormal = [0, -stepY, 0];
      } else {
        z += stepZ; t = tMaxZ; tMaxZ += tDeltaZ; lastNormal = [0, 0, -stepZ];
      }
    }
    return null;
  }
}
export { idx };
