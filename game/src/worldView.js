import * as THREE from 'three';
import { buildChunkMeshData } from './geometry.js';
import { B } from './blocks.js';
import { CONFIG } from './config.js';

const CS = CONFIG.chunkSize || 16;

function makeGeometry(data) {
  const geo = new THREE.BufferGeometry();
  if (data.positions.length === 0) return geo;
  geo.setAttribute('position', new THREE.Float32BufferAttribute(data.positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(data.normals, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(data.colors, 3));
  geo.setIndex(data.indices);
  geo.computeBoundingSphere();
  return geo;
}

function splitData(world, data) {
  const solid = { positions: [], normals: [], colors: [], indices: [] };
  const water = { positions: [], normals: [], colors: [], indices: [] };
  const faceCount = data.indices.length / 6;
  for (let f = 0; f < faceCount; f++) {
    const base = f * 4;
    let ax = 0, ay = 0, az = 0;
    for (let k = 0; k < 4; k++) {
      ax += data.positions[(base + k) * 3];
      ay += data.positions[(base + k) * 3 + 1];
      az += data.positions[(base + k) * 3 + 2];
    }
    ax /= 4; ay /= 4; az /= 4;
    const nx = data.normals[base * 3];
    const ny = data.normals[base * 3 + 1];
    const nz = data.normals[base * 3 + 2];
    const bx = Math.floor(ax - nx * 0.5);
    const by = Math.floor(ay - ny * 0.5);
    const bz = Math.floor(az - nz * 0.5);
    const id = world.inBounds(bx, by, bz) ? world.get(bx, by, bz) : 0;
    const target = (id === B.WATER) ? water : solid;
    const v0 = target.positions.length / 3;
    for (let k = 0; k < 4; k++) {
      target.positions.push(data.positions[(base + k) * 3], data.positions[(base + k) * 3 + 1], data.positions[(base + k) * 3 + 2]);
      target.normals.push(data.normals[(base + k) * 3], data.normals[(base + k) * 3 + 1], data.normals[(base + k) * 3 + 2]);
      target.colors.push(data.colors[(base + k) * 3], data.colors[(base + k) * 3 + 1], data.colors[(base + k) * 3 + 2]);
    }
    target.indices.push(v0, v0 + 1, v0 + 2, v0, v0 + 2, v0 + 3);
  }
  return { solid, water };
}

export function createView(world, container) {
  const scene = new THREE.Scene();
  const w = container.clientWidth || window.innerWidth;
  const h = container.clientHeight || window.innerHeight;
  const camera = new THREE.PerspectiveCamera(70, w / h, 0.1, 300);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setSize(w, h);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);

  // fog
  const fogColor = CONFIG.fogColor || 0xa8d4f0;
  scene.fog = new THREE.Fog(fogColor, CONFIG.fogNear || 40, CONFIG.fogFar || 90);
  renderer.setClearColor(fogColor, 1);

  // lights
  const hemi = new THREE.HemisphereLight(0xbfdfff, 0x3a5a3a, 0.6);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff1c1, 1.1);
  sun.position.set(60, 90, 40);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 200;
  sun.shadow.camera.left = -80;
  sun.shadow.camera.right = 80;
  sun.shadow.camera.top = 80;
  sun.shadow.camera.bottom = -80;
  scene.add(sun);

  const solidMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const waterMat = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });

  const chunks = new Map();
  const chunkMeshes = new Map();

  function chunkKey(cx, cz) { return cx + ',' + cz; }

  function buildChunk(cx, cz) {
    const key = chunkKey(cx, cz);
    // remove old
    const old = chunkMeshes.get(key);
    if (old) {
      for (const m of old) { scene.remove(m); if (m.geometry) m.geometry.dispose(); }
    }
    const x0 = cx * CS;
    const z0 = cz * CS;
    if (x0 >= world.sx || z0 >= world.sz) return;
    const data = buildChunkMeshData(world, x0, z0, CS);
    const { solid, water } = splitData(world, data);
    const meshes = [];
    const solidGeo = makeGeometry(solid);
    if (solid.positions.length > 0) {
      const m = new THREE.Mesh(solidGeo, solidMat);
      m.castShadow = true;
      m.receiveShadow = true;
      scene.add(m);
      meshes.push(m);
    } else {
      solidGeo.dispose();
    }
    const waterGeo = makeGeometry(water);
    if (water.positions.length > 0) {
      const m = new THREE.Mesh(waterGeo, waterMat);
      m.receiveShadow = false;
      scene.add(m);
      meshes.push(m);
    } else {
      waterGeo.dispose();
    }
    chunkMeshes.set(key, meshes);
  }

  function rebuildChunk(cx, cz) {
    if (cx < 0 || cz < 0) return;
    if (cx * CS >= world.sx || cz * CS >= world.sz) return;
    buildChunk(cx, cz);
  }

  // initial build
  const ncx = Math.ceil(world.sx / CS);
  const ncz = Math.ceil(world.sz / CS);
  for (let cx = 0; cx < ncx; cx++) {
    for (let cz = 0; cz < ncz; cz++) {
      buildChunk(cx, cz);
    }
  }

  function rebuildAt(x, z) {
    const ccx = Math.floor(x / CS);
    const ccz = Math.floor(z / CS);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        rebuildChunk(ccx + dx, ccz + dz);
      }
    }
  }

  function setCamera(pos, lookAt) {
    camera.position.copy(pos);
    camera.lookAt(lookAt);
  }

  function update(dt) {
    renderer.render(scene, camera);
  }

  function onResize() {
    const nw = container.clientWidth || window.innerWidth;
    const nh = container.clientHeight || window.innerHeight;
    camera.aspect = nw / nh;
    camera.updateProjectionMatrix();
    renderer.setSize(nw, nh);
  }
  window.addEventListener('resize', onResize);

  function dispose() {
    window.removeEventListener('resize', onResize);
    for (const [key, meshes] of chunkMeshes) {
      for (const m of meshes) { scene.remove(m); if (m.geometry) m.geometry.dispose(); }
    }
    chunkMeshes.clear();
    renderer.dispose();
    if (renderer.domElement && renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
  }

  return { scene, camera, renderer, update, setCamera, rebuildAt, dispose };
}
