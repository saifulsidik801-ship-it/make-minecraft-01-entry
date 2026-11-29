// The small life of the island: cherry petals on the wind, butterflies over the flower beds, pale
// pollen motes, and the chips thrown when a block breaks or a petal is gathered.

import * as THREE from '../vendor/three.module.min.js';
import { createRandom } from './random.js';

const PETAL_COUNT = 140;
const POLLEN_COUNT = 40;
const BOUNDS = { rx: 46, rz: 38, cz: -2 };

const petalMatrix = new THREE.Matrix4();
const petalQuat = new THREE.Quaternion();
const petalEuler = new THREE.Euler();
const petalPos = new THREE.Vector3();
const petalScale = new THREE.Vector3(1, 1, 1);

export function createPetals(scene, seed = 3) {
  const rnd = createRandom(seed * 7 + 13);
  const geometry = new THREE.PlaneGeometry(0.26, 0.17);
  const material = new THREE.MeshStandardMaterial({
    color: 0xffd9e4,
    emissive: 0xf7a6bd,
    emissiveIntensity: 0.22,
    roughness: 0.9,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.95,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, PETAL_COUNT);
  mesh.frustumCulled = false;
  mesh.name = 'petals';
  scene.add(mesh);

  const flakes = [];
  const palette = [0xffdbe6, 0xf9c3d4, 0xf3b0c5, 0xffe9f0];
  for (let i = 0; i < PETAL_COUNT; i += 1) {
    flakes.push({
      x: rnd.range(-BOUNDS.rx, BOUNDS.rx),
      y: rnd.range(0, 58),
      z: BOUNDS.cz + rnd.range(-BOUNDS.rz, BOUNDS.rz),
      fall: rnd.range(0.7, 1.9),
      sway: rnd.range(0.5, 1.6),
      phase: rnd.range(0, Math.PI * 2),
      spin: rnd.range(0.5, 2.4),
    });
    mesh.setColorAt(i, new THREE.Color(palette[i % palette.length]));
  }
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  let clock = 0;
  const writeAll = () => {
    for (let i = 0; i < PETAL_COUNT; i += 1) {
      const p = flakes[i];
      petalPos.set(p.x + Math.sin(clock * p.sway + p.phase) * 0.9, p.y, p.z + Math.cos(clock * p.sway * 0.8 + p.phase) * 0.7);
      petalEuler.set(clock * p.spin + p.phase, p.phase, clock * p.spin * 0.7);
      petalQuat.setFromEuler(petalEuler);
      petalMatrix.compose(petalPos, petalQuat, petalScale);
      mesh.setMatrixAt(i, petalMatrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  writeAll();

  return {
    mesh,
    update(dt) {
      clock += dt;
      for (let i = 0; i < PETAL_COUNT; i += 1) {
        const p = flakes[i];
        p.y -= p.fall * dt;
        p.x += Math.sin(clock * 0.3 + p.phase) * dt * 0.35;
        if (p.y < 2) {
          p.y = 52 + (i % 9);
          p.x = rnd.range(-BOUNDS.rx, BOUNDS.rx);
          p.z = BOUNDS.cz + rnd.range(-BOUNDS.rz, BOUNDS.rz);
        }
      }
      writeAll();
    },
  };
}

export function createButterflies(scene, seed = 9) {
  const rnd = createRandom(seed * 11 + 5);
  const group = new THREE.Group();
  group.name = 'butterflies';
  scene.add(group);

  const wingGeometry = new THREE.PlaneGeometry(0.62, 0.5);
  const bodyGeometry = new THREE.BoxGeometry(0.09, 0.09, 0.5);
  const colors = [0xfff3d0, 0xffc9d8, 0xcfe6ff, 0xffe08a];
  const flock = [];

  for (let i = 0; i < 9; i += 1) {
    const colour = colors[i % colors.length];
    const wingMaterial = new THREE.MeshStandardMaterial({
      color: colour, emissive: colour, emissiveIntensity: 0.18,
      roughness: 0.8, side: THREE.DoubleSide,
    });
    const bodyMaterial = new THREE.MeshStandardMaterial({ color: 0x4a3a33, roughness: 0.9 });
    const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
    const left = new THREE.Mesh(wingGeometry, wingMaterial);
    const right = new THREE.Mesh(wingGeometry, wingMaterial);
    left.position.x = -0.3;
    right.position.x = 0.3;
    left.rotation.y = -0.32;
    right.rotation.y = 0.32;

    const fly = new THREE.Group();
    fly.add(body, left, right);
    fly.scale.setScalar(rnd.range(0.8, 1.25));
    group.add(fly);

    const anchorX = rnd.range(-26, 26);
    const anchorZ = rnd.range(-20, 20);
    const anchorY = rnd.range(30, 40);
    flock.push({
      fly, left, right,
      anchorX, anchorY, anchorZ,
      orbit: rnd.range(2.2, 6.5),
      speed: rnd.range(0.4, 0.9),
      phase: rnd.range(0, Math.PI * 2),
      flap: rnd.range(7, 11),
    });
  }

  let clock = 0;
  return {
    group,
    update(dt) {
      clock += dt;
      for (const b of flock) {
        const turn = clock * b.speed + b.phase;
        b.fly.position.set(
          b.anchorX + Math.cos(turn) * b.orbit,
          b.anchorY + Math.sin(turn * 1.7) * 1.1,
          b.anchorZ + Math.sin(turn * 0.8) * b.orbit,
        );
        b.fly.rotation.y = -turn + Math.PI / 2;
        const beat = Math.sin(clock * b.flap + b.phase) * 0.55;
        b.left.rotation.y = -0.32 - beat;
        b.right.rotation.y = 0.32 + beat;
      }
    },
  };
}

export function createPollen(scene, seed = 21) {
  const rnd = createRandom(seed * 3 + 2);
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  const glow = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  glow.addColorStop(0, 'rgba(255,255,238,1)');
  glow.addColorStop(0.35, 'rgba(255,246,210,0.7)');
  glow.addColorStop(1, 'rgba(255,246,210,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 32, 32);
  const sprite = new THREE.CanvasTexture(canvas);
  sprite.colorSpace = THREE.SRGBColorSpace;

  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(POLLEN_COUNT * 3);
  const seeds = [];
  for (let i = 0; i < POLLEN_COUNT; i += 1) {
    const a = rnd.range(0, Math.PI * 2);
    const rad = Math.sqrt(rnd.range(0.05, 0.8));
    const x = Math.cos(a) * rad * BOUNDS.rx;
    const z = BOUNDS.cz + Math.sin(a) * rad * BOUNDS.rz;
    const y = rnd.range(27, 42);
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    seeds.push({ x, y, z, phase: rnd.range(0, Math.PI * 2), speed: rnd.range(0.25, 0.7) });
  }
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    size: 0.5, map: sprite, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, color: 0xfff6d6, opacity: 0.8,
  });
  const points = new THREE.Points(geometry, material);
  points.name = 'pollen';
  points.frustumCulled = false;
  scene.add(points);

  let clock = 0;
  return {
    points,
    update(dt) {
      clock += dt;
      const attr = geometry.getAttribute('position');
      for (let i = 0; i < POLLEN_COUNT; i += 1) {
        const s = seeds[i];
        attr.setXYZ(
          i,
          s.x + Math.sin(clock * s.speed + s.phase) * 1.4,
          s.y + Math.sin(clock * s.speed * 1.4 + s.phase) * 0.7,
          s.z + Math.cos(clock * s.speed * 0.8 + s.phase) * 1.4,
        );
      }
      attr.needsUpdate = true;
    },
  };
}

/* ------------------------------------------------------------------ break bursts */

export function createBursts(scene) {
  const geometry = new THREE.BoxGeometry(0.2, 0.2, 0.2);
  const live = [];
  const colours = new Map();

  const materialFor = (colour) => {
    if (!colours.has(colour)) {
      colours.set(colour, new THREE.MeshStandardMaterial({
        color: colour, roughness: 0.75, emissive: colour, emissiveIntensity: 0.16,
      }));
    }
    return colours.get(colour);
  };

  return {
    spawn(x, y, z, colour, gravityDir = 1, count = 8) {
      const group = new THREE.Group();
      scene.add(group);
      const chips = [];
      for (let i = 0; i < count; i += 1) {
        const chip = new THREE.Mesh(geometry, materialFor(colour));
        chip.position.set(x, y, z);
        chip.scale.setScalar(0.6 + Math.random() * 0.9);
        group.add(chip);
        chips.push({
          mesh: chip,
          vx: (Math.random() - 0.5) * 5.5,
          vy: (Math.random() - 0.15) * 4.2,
          vz: (Math.random() - 0.5) * 5.5,
          spin: (Math.random() - 0.5) * 9,
        });
      }
      live.push({ group, chips, age: 0, life: 0.85, gravityDir });
      if (live.length > 8) {
        const oldest = live.shift();
        oldest.group.removeFromParent();
      }
    },
    update(dt) {
      for (let i = live.length - 1; i >= 0; i -= 1) {
        const burst = live[i];
        burst.age += dt;
        for (const chip of burst.chips) {
          chip.vy -= 16 * burst.gravityDir * dt;
          chip.mesh.position.x += chip.vx * dt;
          chip.mesh.position.y += chip.vy * dt;
          chip.mesh.position.z += chip.vz * dt;
          chip.mesh.rotation.x += chip.spin * dt;
          chip.mesh.rotation.y += chip.spin * 0.7 * dt;
        }
        if (burst.age > burst.life) {
          burst.group.removeFromParent();
          live.splice(i, 1);
        }
      }
    },
  };
}
