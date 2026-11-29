import { BLOCKS } from './config.js';

export function createWorldView(scene, world) {
  const meshes = [];
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const materials = BLOCKS.map((b) => b.color == null ? null : new THREE.MeshLambertMaterial({ color: b.color }));

  function clear() {
    for (const m of meshes) scene.remove(m);
    meshes.length = 0;
  }

  function rebuild() {
    clear();
    const counts = new Array(BLOCKS.length).fill(0);
    for (let y = 0; y < world.H; y++)
      for (let z = 0; z < world.D; z++)
        for (let x = 0; x < world.W; x++) {
          const id = world.get(x, y, z);
          if (id !== 0 && materials[id]) counts[id]++;
        }
    const offsets = new Array(BLOCKS.length).fill(0);
    // first pass count already; create meshes
    for (let id = 1; id < BLOCKS.length; id++) {
      if (!materials[id] || counts[id] === 0) continue;
      const mesh = new THREE.InstancedMesh(geo, materials[id], counts[id]);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      let i = 0;
      for (let y = 0; y < world.H; y++)
        for (let z = 0; z < world.D; z++)
          for (let x = 0; x < world.W; x++) {
            if (world.get(x, y, z) !== id) continue;
            const m = new THREE.Matrix4().setPosition(x + 0.5, y + 0.5, z + 0.5);
            mesh.setMatrixAt(i++, m);
          }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      scene.add(mesh);
      meshes.push(mesh);
    }
  }

  rebuild();
  return { rebuild, meshes };
}