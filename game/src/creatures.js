// Everything that moves through the isles besides the player: blocky sky-birds, hopping mossmites
// on the islands, drifting leaves, crystal sparkles and embers off the emberflow pools.

import * as THREE from '../vendor/three.module.min.js';
import { defOf } from './blocks.js';

const box = new THREE.BoxGeometry(1, 1, 1);
const boxGeometry = box;

function solidAt(world, x, z, fromY, capDir = 1) {
  for (let y = fromY; y > fromY - 60; y -= 1) {
    if (world.isSolid(Math.floor(x), y, Math.floor(z))) return y;
  }
  return null;
}

function voxelBird(material, accent) {
  const bird = new THREE.Group();
  const body = new THREE.Mesh(box, material);
  body.scale.set(0.62, 0.44, 1.15);
  bird.add(body);
  const head = new THREE.Mesh(box, accent);
  head.scale.set(0.4, 0.4, 0.42);
  head.position.set(0, 0.16, 0.62);
  bird.add(head);
  const beak = new THREE.Mesh(box, accent);
  beak.scale.set(0.14, 0.14, 0.3);
  beak.position.set(0, 0.08, 0.92);
  bird.add(beak);
  const wings = [];
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(box, material);
    wing.scale.set(1.15, 0.1, 0.62);
    wing.position.set(side * 0.72, 0.08, 0);
    wing.userData.side = side;
    bird.add(wing);
    wings.push(wing);
  }
  const tail = new THREE.Mesh(box, accent);
  tail.scale.set(0.34, 0.1, 0.5);
  tail.position.set(0, 0.06, -0.72);
  bird.add(tail);
  bird.userData.wings = wings;
  bird.traverse((part) => { part.castShadow = true; });
  return bird;
}

export function createBirds(scene, rnd) {
  const group = new THREE.Group();
  group.name = 'birds';
  scene.add(group);
  const warm = new THREE.MeshStandardMaterial({ color: 0xe8734a, roughness: 0.7, flatShading: true });
  const cream = new THREE.MeshStandardMaterial({ color: 0xffd9a8, roughness: 0.7, flatShading: true, emissive: 0x6a2d12, emissiveIntensity: 0.25 });
  const teal = new THREE.MeshStandardMaterial({ color: 0x5fa9a4, roughness: 0.7, flatShading: true });
  const birds = [];
  const flocks = [
    { cx: 0, cy: 24, cz: 0, radius: 58 },
    { cx: -40, cy: 40, cz: 16, radius: 34 },
    { cx: 54, cy: 30, cz: 18, radius: 30 },
    { cx: 20, cy: 56, cz: -18, radius: 40 },
    { cx: -78, cy: 44, cz: 12, radius: 26 },
  ];
  for (let i = 0; i < 22; i += 1) {
    const flock = flocks[i % flocks.length];
    const bird = voxelBird(i % 3 === 0 ? teal : warm, cream);
    const scale = rnd.range(0.62, 1.0);
    bird.scale.setScalar(scale);
    group.add(bird);
    birds.push({
      bird,
      flock,
      angle: rnd.range(0, Math.PI * 2),
      speed: rnd.range(0.16, 0.34) * (i % 2 ? 1 : -1),
      bob: rnd.range(0, Math.PI * 2),
      height: rnd.range(-4, 5),
      radius: flock.radius + rnd.range(-5, 7),
      flap: rnd.range(6, 11),
    });
  }
  let t = 0;
  return {
    group,
    update(dt) {
      t += dt;
      for (const entry of birds) {
        entry.angle += entry.speed * dt;
        const { flock } = entry;
        const x = flock.cx + Math.cos(entry.angle) * entry.radius;
        const z = flock.cz + Math.sin(entry.angle) * entry.radius;
        const y = flock.cy + entry.height + Math.sin(t * 0.9 + entry.bob) * 1.6;
        entry.bird.position.set(x, y, z);
        entry.bird.rotation.y = -entry.angle + (entry.speed > 0 ? Math.PI : 0);
        entry.bird.rotation.z = Math.sin(t * 0.7 + entry.bob) * 0.1;
        const flap = Math.sin(t * entry.flap + entry.bob) * 0.72;
        for (const wing of entry.bird.userData.wings) wing.rotation.z = wing.userData.side * flap;
      }
    },
  };
}

export function createMites(scene, world, meta, rnd) {
  const group = new THREE.Group();
  group.name = 'mites';
  scene.add(group);
  const shell = new THREE.MeshStandardMaterial({ color: 0xcf9a52, roughness: 0.6, flatShading: true });
  const shellCool = new THREE.MeshStandardMaterial({ color: 0x8fbf95, roughness: 0.6, flatShading: true });
  const eye = new THREE.MeshBasicMaterial({ color: 0x1b1226 });
  const glow = new THREE.MeshBasicMaterial({ color: 0xfff0bd });
  const mites = [];
  const homes = [
    { x: 6, z: 2 }, { x: -4, z: 6 }, { x: 12, z: -6 }, { x: -14, z: 2 },
    { x: -18, z: -18 }, { x: 22, z: -16 }, { x: 40, z: 22 }, { x: 44, z: 28 },
    { x: -44, z: 24 }, { x: -48, z: 30 }, { x: -66, z: -4 }, { x: 70, z: -6 },
  ];
  for (let i = 0; i < homes.length; i += 1) {
    const home = homes[i];
    const y = solidAt(world, home.x, home.z, 40);
    if (y === null) continue;
    const body = new THREE.Group();
    const shellMesh = new THREE.Mesh(box, i % 2 ? shell : shellCool);
    shellMesh.scale.set(0.78, 0.6, 0.92);
    shellMesh.castShadow = true;
    body.add(shellMesh);
    const head = new THREE.Mesh(box, i % 2 ? shell : shellCool);
    head.scale.set(0.5, 0.42, 0.44);
    head.position.set(0, 0.08, 0.6);
    body.add(head);
    for (const side of [-1, 1]) {
      const pupil = new THREE.Mesh(box, eye);
      pupil.scale.set(0.14, 0.14, 0.08);
      pupil.position.set(side * 0.14, 0.14, 0.82);
      body.add(pupil);
    }
    const lantern = new THREE.Mesh(box, glow);
    lantern.scale.set(0.18, 0.18, 0.18);
    lantern.position.set(0, 0.36, 0.3);
    body.add(lantern);
    const legs = [];
    for (const side of [-1, 1]) {
      for (const front of [-1, 1]) {
        const leg = new THREE.Mesh(box, shell);
        leg.scale.set(0.14, 0.36, 0.14);
        leg.position.set(side * 0.28, -0.4, front * 0.28);
        body.add(leg);
        legs.push(leg);
      }
    }
    group.add(body);
    mites.push({
      body,
      legs,
      home,
      x: home.x + 0.5,
      z: home.z + 0.5,
      y: y + 1,
      angle: rnd.range(0, Math.PI * 2),
      speed: rnd.range(0.5, 1.1),
      hop: rnd.range(0, Math.PI * 2),
      radius: rnd.range(1.4, 3.4),
    });
  }
  let t = 0;
  return {
    group,
    update(dt) {
      t += dt;
      for (const mite of mites) {
        mite.angle += dt * 0.55;
        const x = mite.home.x + 0.5 + Math.cos(mite.angle) * mite.radius;
        const z = mite.home.z + 0.5 + Math.sin(mite.angle * 1.3) * mite.radius;
        const ground = solidAt(world, x, z, Math.round(mite.y + 3)) ?? mite.y;
        mite.x = x;
        mite.z = z;
        mite.y += ((ground + 1) - mite.y) * Math.min(1, dt * 8);
        const hop = Math.abs(Math.sin(t * 3.1 + mite.hop)) * 0.22;
        mite.body.position.set(x, mite.y + 0.42 + hop, z);
        mite.body.rotation.y = -mite.angle + Math.PI / 2;
        for (let i = 0; i < mite.legs.length; i += 1) {
          mite.legs[i].rotation.x = Math.sin(t * 5 + mite.hop + i * 1.6) * 0.5;
        }
      }
    },
  };
}

class ParticleField {
  constructor(scene, count, { size, color, blending, opacity = 1, mode }) {
    this.mode = mode;
    this.count = count;
    this.positions = new Float32Array(count * 3);
    this.velocities = new Float32Array(count * 3);
    this.origins = new Float32Array(count * 3);
    this.phases = new Float32Array(count);
    this.life = new Float32Array(count);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    const material = new THREE.PointsMaterial({
      size, color, transparent: true, opacity, depthWrite: false,
      blending, sizeAttenuation: true,
    });
    this.material = material;
    this.points = new THREE.Points(geometry, material);
    this.points.frustumCulled = false;
    this.points.name = `particles-${mode}`;
    scene.add(this.points);
  }

  seed(index, x, y, z) {
    this.origins[index * 3] = x;
    this.origins[index * 3 + 1] = y;
    this.origins[index * 3 + 2] = z;
    this.positions[index * 3] = x;
    this.positions[index * 3 + 1] = y;
    this.positions[index * 3 + 2] = z;
  }

  flush() {
    this.points.geometry.attributes.position.needsUpdate = true;
  }
}

export function createParticles(scene, meta, rnd) {
  const leaves = new ParticleField(scene, 620, {
    size: 0.26, color: 0x8fd06f, blending: THREE.NormalBlending, opacity: 0.9, mode: 'leaves',
  });
  const sparkles = new ParticleField(scene, 380, {
    size: 0.18, color: 0x9ff4ff, blending: THREE.AdditiveBlending, opacity: 0.95, mode: 'sparkles',
  });
  const embers = new ParticleField(scene, 300, {
    size: 0.2, color: 0xffb063, blending: THREE.AdditiveBlending, opacity: 0.9, mode: 'embers',
  });
  const fireflies = new ParticleField(scene, 420, {
    size: 0.22, color: 0xd9ff9a, blending: THREE.AdditiveBlending, opacity: 0.95, mode: 'fireflies',
  });
  const spray = new ParticleField(scene, 300, {
    size: 0.28, color: 0xd9f4ff, blending: THREE.AdditiveBlending, opacity: 0.7, mode: 'spray',
  });

  const canopies = meta.canopies.length ? meta.canopies : [{ x: 0, y: 14, z: 0, r: 3, dir: 1 }];
  const lava = meta.pools.length ? meta.pools : [{ x: 0, y: 8, z: 0 }];
  const crystals = meta.crystals.length ? meta.crystals : [{ x: 0, y: 12, z: 0 }];

  for (let i = 0; i < leaves.count; i += 1) {
    const canopy = canopies[i % canopies.length];
    const angle = rnd.range(0, Math.PI * 2);
    const radius = rnd.range(0.4, canopy.r);
    leaves.seed(i, canopy.x + Math.cos(angle) * radius + 0.5, canopy.y + rnd.range(-1, 2), canopy.z + Math.sin(angle) * radius + 0.5);
    leaves.velocities[i * 3] = rnd.range(-0.4, 0.4);
    leaves.velocities[i * 3 + 1] = rnd.range(-0.9, -0.35);
    leaves.velocities[i * 3 + 2] = rnd.range(-0.4, 0.4);
    leaves.phases[i] = rnd.range(0, Math.PI * 2);
    leaves.life[i] = rnd.range(0, 4);
  }
  leaves.flush();

  for (let i = 0; i < sparkles.count; i += 1) {
    const crystal = crystals[i % crystals.length];
    sparkles.seed(
      i,
      crystal.x + rnd.range(-1.6, 1.6),
      crystal.y + rnd.range(-1.2, 1.6),
      crystal.z + rnd.range(-1.6, 1.6),
    );
    sparkles.velocities[i * 3] = rnd.range(-0.24, 0.24);
    sparkles.velocities[i * 3 + 1] = rnd.range(0.2, 0.7);
    sparkles.velocities[i * 3 + 2] = rnd.range(-0.24, 0.24);
    sparkles.phases[i] = rnd.range(0, Math.PI * 2);
    sparkles.life[i] = rnd.range(0, 2.4);
  }
  sparkles.flush();

  for (let i = 0; i < embers.count; i += 1) {
    const pool = lava[i % lava.length];
    embers.seed(
      i,
      pool.x + rnd.range(-2.2, 2.2) + 0.5,
      pool.y + rnd.range(0, 1),
      pool.z + rnd.range(-2.2, 2.2) + 0.5,
    );
    embers.velocities[i * 3] = rnd.range(-0.3, 0.3);
    embers.velocities[i * 3 + 1] = rnd.range(0.4, 1.4);
    embers.velocities[i * 3 + 2] = rnd.range(-0.3, 0.3);
    embers.phases[i] = rnd.range(0, Math.PI * 2);
    embers.life[i] = rnd.range(0, 3);
  }
  embers.flush();

  // Fireflies drift in the village and the tree canopies: the dusk feels alive up close.
  const litHomes = canopies.slice(0, Math.max(1, canopies.length));
  for (let i = 0; i < fireflies.count; i += 1) {
    const home = litHomes[i % litHomes.length];
    fireflies.seed(
      i,
      home.x + rnd.range(-6, 6),
      home.y + rnd.range(-6, 4),
      home.z + rnd.range(-6, 6),
    );
    fireflies.velocities[i * 3] = rnd.range(-0.5, 0.5);
    fireflies.velocities[i * 3 + 1] = rnd.range(-0.25, 0.45);
    fireflies.velocities[i * 3 + 2] = rnd.range(-0.5, 0.5);
    fireflies.phases[i] = rnd.range(0, Math.PI * 2);
    fireflies.life[i] = rnd.range(0, 6);
  }
  fireflies.flush();

  // Spray where the waterfalls leave the rim.
  const falls = meta.falls && meta.falls.length ? meta.falls : [{ x: 0, y: 12, z: 0, depth: 6 }];
  for (let i = 0; i < spray.count; i += 1) {
    const fall = falls[i % falls.length];
    spray.seed(
      i,
      fall.x + rnd.range(-1.2, 1.2),
      fall.y + rnd.range(-fall.depth * 0.4, fall.depth * 0.4),
      fall.z + rnd.range(-1.2, 1.2),
    );
    spray.velocities[i * 3] = rnd.range(-0.5, 0.5);
    spray.velocities[i * 3 + 1] = rnd.range(-1.6, -0.4);
    spray.velocities[i * 3 + 2] = rnd.range(-0.5, 0.5);
    spray.phases[i] = rnd.range(0, Math.PI * 2);
    spray.life[i] = rnd.range(0, 3);
  }
  spray.flush();

  function stepLeaves(field, dt, gravityDir) {
    const p = field.positions;
    for (let i = 0; i < field.count; i += 1) {
      const phase = field.phases[i] + dt;
      field.phases[i] = phase;
      p[i * 3] += (field.velocities[i * 3] + Math.sin(phase * 1.7) * 0.55) * dt;
      p[i * 3 + 1] += field.velocities[i * 3 + 1] * gravityDir * dt * 0.9;
      p[i * 3 + 2] += (field.velocities[i * 3 + 2] + Math.cos(phase * 1.3) * 0.55) * dt;
      field.life[i] += dt;
      const drift = (p[i * 3 + 1] - field.origins[i * 3 + 1]) * gravityDir;
      if (drift < -14 || field.life[i] > 14) {
        p[i * 3] = field.origins[i * 3];
        p[i * 3 + 1] = field.origins[i * 3 + 1];
        p[i * 3 + 2] = field.origins[i * 3 + 2];
        field.life[i] = 0;
      }
    }
    field.flush();
  }

  function stepRising(field, dt, gravityDir, spread, speed) {
    const p = field.positions;
    for (let i = 0; i < field.count; i += 1) {
      p[i * 3] += (field.velocities[i * 3] + Math.sin(field.phases[i] * 1.3) * spread) * dt;
      p[i * 3 + 1] += field.velocities[i * 3 + 1] * speed * dt * gravityDir;
      p[i * 3 + 2] += (field.velocities[i * 3 + 2] + Math.cos(field.phases[i] * 1.1) * spread) * dt;
      field.life[i] += dt;
      const drift = (p[i * 3 + 1] - field.origins[i * 3 + 1]) * gravityDir;
      if (drift > 7 || field.life[i] > 5.5) {
        p[i * 3] = field.origins[i * 3];
        p[i * 3 + 1] = field.origins[i * 3 + 1];
        p[i * 3 + 2] = field.origins[i * 3 + 2];
        field.life[i] = 0;
      }
    }
    field.flush();
  }

  return {
    group: null,
    update(dt, gravityDir = 1) {
      stepLeaves(leaves, dt, gravityDir);
      stepRising(sparkles, dt, gravityDir, 0.5, 0.7);
      stepRising(embers, dt, gravityDir, 0.9, 1.1);
      stepRising(fireflies, dt, gravityDir, 1.4, 0.5);
      stepRising(spray, dt, gravityDir, 0.3, -0.9);
    },
  };
}

/** A short-lived burst of blocks that fall the way gravity currently pulls. */
export function createBursts(scene) {
  const geometry = box;
  const bursts = [];
  const materials = new Map();
  function materialFor(color) {
    if (!materials.has(color)) {
      materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.7, flatShading: true }));
    }
    return materials.get(color);
  }
  return {
    spawn(x, y, z, color, gravityDir = 1, count = 7) {
      const group = new THREE.Group();
      scene.add(group);
      const chunks = [];
      for (let i = 0; i < count; i += 1) {
        const mesh = new THREE.Mesh(geometry, materialFor(color));
        const size = 0.17 + Math.random() * 0.15;
        mesh.scale.setScalar(size);
        mesh.position.set(x, y, z);
        mesh.castShadow = true;
        group.add(mesh);
        chunks.push({
          mesh,
          vx: (Math.random() - 0.5) * 4.4,
          vy: (Math.random() * 3.4 + 0.6) * gravityDir,
          vz: (Math.random() - 0.5) * 4.4,
          spin: (Math.random() - 0.5) * 8,
        });
      }
      bursts.push({ group, chunks, age: 0, gravityDir, life: 1.5 });
    },
    update(dt) {
      for (let b = bursts.length - 1; b >= 0; b -= 1) {
        const burst = bursts[b];
        burst.age += dt;
        for (const chunk of burst.chunks) {
          chunk.vy -= 16 * burst.gravityDir * dt;
          chunk.mesh.position.x += chunk.vx * dt;
          chunk.mesh.position.y += chunk.vy * dt;
          chunk.mesh.position.z += chunk.vz * dt;
          chunk.mesh.rotation.x += chunk.spin * dt;
          chunk.mesh.rotation.z += chunk.spin * dt * 0.7;
        }
        const fade = Math.max(0, 1 - burst.age / burst.life);
        for (const chunk of burst.chunks) chunk.mesh.scale.setScalar(chunk.mesh.scale.x * (1 - dt * 0.6));
        burst.group.visible = fade > 0.02;
        if (burst.age > burst.life) {
          burst.group.removeFromParent();
          bursts.splice(b, 1);
        }
      }
    },
  };
}

/** Blocky livestock, villagers and a golem that keep the settlement busy. */
export function createCritters(scene, world, meta, rnd) {
  const group = new THREE.Group();
  group.name = 'critters';
  scene.add(group);

  const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({
    color, roughness: 0.78, flatShading: true, ...extra,
  });
  const white = mat(0xf2ece0);
  const brown = mat(0x8b5a3c);
  const pink = mat(0xe8a0a8);
  const grey = mat(0xb9c0c8);
  const dark = mat(0x3b3348);
  const robe = mat(0x6a4a35);
  const robeBlue = mat(0x3f5f8a);
  const skin = mat(0xd9a982);
  const beakMat = mat(0xe0b040);

  function box(parts, material, sx, sy, sz, px, py, pz) {
    const mesh = new THREE.Mesh(boxGeometry, material);
    mesh.scale.set(sx, sy, sz);
    mesh.position.set(px, py, pz);
    mesh.castShadow = true;
    parts.add(mesh);
    return mesh;
  }

  function cow() {
    const g = new THREE.Group();
    box(g, white, 1.5, 0.9, 0.85, 0, 0.85, 0);
    box(g, brown, 0.5, 0.55, 0.87, -0.35, 0.95, 0);
    box(g, brown, 0.4, 0.4, 0.87, 0.4, 0.7, 0);
    box(g, white, 0.55, 0.5, 0.5, 0.85, 1.12, 0);
    box(g, dark, 0.2, 0.2, 0.5, 1.12, 1.05, 0);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) box(g, dark, 0.2, 0.5, 0.2, sx * 0.5, 0.3, sz * 0.28);
    }
    return { g, height: 0.55 };
  }

  function pig() {
    const g = new THREE.Group();
    box(g, pink, 1.05, 0.7, 0.7, 0, 0.55, 0);
    box(g, pink, 0.5, 0.45, 0.45, 0.62, 0.62, 0);
    box(g, mat(0xd98f98), 0.18, 0.18, 0.3, 0.88, 0.55, 0);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) box(g, dark, 0.16, 0.35, 0.16, sx * 0.35, 0.2, sz * 0.22);
    }
    return { g, height: 0.4 };
  }

  function chicken() {
    const g = new THREE.Group();
    box(g, white, 0.4, 0.42, 0.34, 0, 0.5, 0);
    box(g, white, 0.26, 0.3, 0.24, 0.2, 0.78, 0);
    box(g, mat(0xc23c3c), 0.12, 0.12, 0.16, 0.2, 0.92, 0);
    box(g, beakMat, 0.1, 0.1, 0.2, 0.4, 0.74, 0);
    box(g, beakMat, 0.09, 0.3, 0.09, 0.04, 0.24, 0.06);
    box(g, beakMat, 0.09, 0.3, 0.09, 0.04, 0.24, -0.06);
    return { g, height: 0.3 };
  }

  function villager(blue = false) {
    const g = new THREE.Group();
    box(g, blue ? robeBlue : robe, 0.62, 1.05, 0.42, 0, 0.95, 0);
    box(g, skin, 0.5, 0.5, 0.44, 0, 1.7, 0);
    box(g, skin, 0.14, 0.22, 0.2, 0, 1.66, 0.27);
    box(g, dark, 0.56, 0.16, 0.46, 0, 1.96, 0);
    box(g, blue ? robeBlue : robe, 0.16, 0.6, 0.18, -0.38, 1.1, 0);
    box(g, blue ? robeBlue : robe, 0.16, 0.6, 0.18, 0.38, 1.1, 0);
    return { g, height: 0.55 };
  }

  function golem() {
    const g = new THREE.Group();
    box(g, grey, 0.9, 1.1, 0.7, 0, 1.25, 0);
    box(g, grey, 0.55, 0.55, 0.55, 0, 2.05, 0);
    box(g, mat(0x8a5f45), 0.18, 0.14, 0.1, -0.14, 2.12, 0.26);
    box(g, mat(0x8a5f45), 0.18, 0.14, 0.1, 0.14, 2.12, 0.26);
    box(g, grey, 0.3, 1.35, 0.32, -0.62, 1.12, 0);
    box(g, grey, 0.3, 1.35, 0.32, 0.62, 1.12, 0);
    box(g, grey, 0.26, 0.55, 0.28, -0.25, 0.42, 0);
    box(g, grey, 0.26, 0.55, 0.28, 0.25, 0.42, 0);
    return { g, height: 0.6 };
  }

  const walkers = [];
  const addWalker = (made, x, z, radius, speed, fromY) => {
    const standY = solidAt(world, x, z, fromY);
    if (standY === null) return;
    group.add(made.g);
    walkers.push({
      group: made.g,
      homeX: x,
      homeZ: z,
      y: standY + 1,
      radius,
      speed,
      angle: rnd.range(0, Math.PI * 2),
      phase: rnd.range(0, Math.PI * 2),
      bob: made.height,
    });
  };

  const pens = meta.pens && meta.pens.length ? meta.pens : [{ x: 10, z: -6, r: 3 }];
  for (let i = 0; i < 6; i += 1) {
    const home = pens[i % pens.length];
    const kind = i % 3;
    const made = kind === 0 ? cow() : kind === 1 ? pig() : chicken();
    addWalker(made, home.x + rnd.range(-2, 2), home.z + rnd.range(-2, 2), home.r * 0.8, rnd.range(0.35, 0.8), 34);
  }

  const lanes = meta.lanes && meta.lanes.length ? meta.lanes : [{ x: 0, z: 6 }];
  for (let i = 0; i < 6; i += 1) {
    const lane = lanes[i % lanes.length];
    addWalker(villager(i % 2 === 0), lane.x + rnd.range(-2, 2), lane.z + rnd.range(-2, 2), 3.4, rnd.range(0.25, 0.55), 34);
  }
  addWalker(golem(), 2, 7, 3.2, 0.3, 34);

  let t = 0;
  return {
    group,
    update(dt) {
      t += dt;
      for (const walker of walkers) {
        walker.angle += dt * walker.speed;
        const x = walker.homeX + Math.cos(walker.angle) * walker.radius;
        const z = walker.homeZ + Math.sin(walker.angle * 1.2) * walker.radius;
        const ground = solidAt(world, x, z, Math.round(walker.y + 3));
        if (ground !== null) walker.y += ((ground + 1) - walker.y) * Math.min(1, dt * 8);
        const hop = Math.abs(Math.sin(t * 3 + walker.phase)) * 0.1;
        walker.group.position.set(x, walker.y + hop, z);
        walker.group.rotation.y = -walker.angle + Math.PI / 2;
      }
    },
  };
}

export { defOf };
