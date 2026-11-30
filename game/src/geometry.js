import { BLOCK_DEFS, B } from './blocks.js';

const FACES = [
  { dir: [1,0,0], corners: [[1,0,0],[1,1,0],[1,1,1],[1,0,1]] },
  { dir: [-1,0,0], corners: [[0,0,1],[0,1,1],[0,1,0],[0,0,0]] },
  { dir: [0,1,0], corners: [[0,1,0],[0,1,1],[1,1,1],[1,1,0]] },
  { dir: [0,-1,0], corners: [[0,0,1],[0,0,0],[1,0,0],[1,0,1]] },
  { dir: [0,0,1], corners: [[1,0,1],[1,1,1],[0,1,1],[0,0,1]] },
  { dir: [0,0,-1], corners: [[0,0,0],[0,1,0],[1,1,0],[1,0,0]] },
];

function hexToRgb(hex) {
  return [(hex >> 16 & 255) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255];
}

export function faceColors(blockId, faceDir) {
  const def = BLOCK_DEFS[blockId];
  if (!def) return [1,1,1];
  const hex = (faceDir && faceDir[1] === 1) ? def.top : def.side;
  // faceDir may be array; +Y means second component 1
  const isTop = Array.isArray(faceDir) && faceDir[0] === 0 && faceDir[1] === 1 && faceDir[2] === 0;
  return hexToRgb(isTop ? def.top : def.side);
}

export function buildChunkMeshData(world, cx0, cz0, size) {
  const positions = [];
  const normals = [];
  const colors = [];
  const indices = [];
  let vi = 0;
  const sx = world.sx, sy = world.sy, sz = world.sz;

  for (let x = cx0; x < cx0 + size; x++) {
    for (let z = cz0; z < cz0 + size; z++) {
      for (let y = 0; y < sy; y++) {
        if (!world.inBounds(x, y, z)) continue;
        const id = world.get(x, y, z);
        if (id === 0) continue;
        const def = BLOCK_DEFS[id];
        if (!def) continue;
        const isWater = id === B.WATER;
        for (const f of FACES) {
          const nx = x + f.dir[0], ny = y + f.dir[1], nz = z + f.dir[2];
          // water: only top + side faces (not bottom) against air
          if (isWater && f.dir[1] === -1) continue;
          const nid = world.inBounds(nx, ny, nz) ? world.get(nx, ny, nz) : 0;
          const ndef = nid === 0 ? null : BLOCK_DEFS[nid];
          let render = false;
          if (isWater) {
            render = (nid === 0);
          } else {
            render = !(ndef && ndef.solid);
          }
          if (!render) continue;
          const isTop = f.dir[1] === 1;
          const col = hexToRgb(isTop ? def.top : def.side);
          for (const c of f.corners) {
            positions.push(x + c[0], y + c[1], z + c[2]);
            normals.push(f.dir[0], f.dir[1], f.dir[2]);
            colors.push(col[0], col[1], col[2]);
          }
          indices.push(vi, vi+1, vi+2, vi, vi+2, vi+3);
          vi += 4;
        }
      }
    }
  }
  return { positions, normals, colors, indices };
}
