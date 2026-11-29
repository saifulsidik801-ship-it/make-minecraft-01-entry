import * as THREE from '../vendor/three.module.min.js';
import { createRandom } from './random.js';

export function createPetals(scene, seed = 3) {
  const rnd = createRandom(seed);
  const geo = new THREE.PlaneGeometry(0.26, 0.17);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffd9e4,
    emissive: 0xffd9e4,
    emissiveIntensity: 0.15,
    transparent: true,
    opacity: 0.95,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, 140);
  mesh.name = 'petals';
  mesh.frustumCulled = false; // petals drift across the whole scene
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const dummy = new THREE.Object3D();
  const petals = [];
  const shades = [0xffd9e4, 0xffc0d4, 0xffe8f0, 0xffb0c8];
  for (let i = 0; i < 140; i++) {
    const p = {
      x: rnd.range(-46, 46),
      y: rnd.range(0, 58),
      z: rnd.range(-40, 36),
      vy: rnd.range(0.7, 1.9),
      sway: rnd.range(0.5, 1.6),
      phase: rnd() * Math.PI * 2,
      spin: rnd.range(0.5, 2.4),
    };
    p.shade = shades[Math.floor(rnd() * shades.length)];
    petals.push(p);
    dummy.position.set(p.x, p.y, p.z);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, new THREE.Color(p.shade));
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  scene.add(mesh);
  let clock = 0;
  const update = (dt) => {
    clock += dt;
    for (let i = 0; i < 140; i++) {
      const p = petals[i];
      p.y -= p.vy * dt;
      p.x += Math.sin(clock * p.sway + p.phase) * 0.4 * dt;
      p.z += Math.cos(clock * p.sway * 0.7 + p.phase) * 0.3 * dt;
      if (p.y < 2) {
        p.y = 52 + (i % 9);
        p.x = rnd.range(-46, 46);
        p.z = rnd.range(-40, 36);
      }
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(clock * p.spin * 0.3, clock * p.spin, clock * p.spin * 0.5);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  return { mesh, update };
}

export function createButterflies(scene, seed = 9) {
  const rnd = createRandom(seed);
  const group = new THREE.Group();
  group.name = 'butterflies';
  const colours = [0xfff0a0, 0xffd9e4, 0xdfeeff, 0xffc870];
  const butterflies = [];
  for (let i = 0; i < 9; i++) {
    const b = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.05, 0.2),
      new THREE.MeshStandardMaterial({ color: 0x2a1a1a })
    );
    b.add(body);
    const wingMat = new THREE.MeshStandardMaterial({
      color: colours[i % colours.length],
      emissive: colours[i % colours.length],
      emissiveIntensity: 0.18,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    });
    const w1 = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.25), wingMat);
    w1.position.set(0.18, 0, 0);
    w1.rotation.y = 0.32;
    const w2 = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.25), wingMat);
    w2.position.set(-0.18, 0, 0);
    w2.rotation.y = -0.32;
    b.add(w1, w2);
    const sc = rnd.range(0.8, 1.25);
    b.scale.setScalar(sc);
    const anchor = new THREE.Vector3(rnd.range(-26, 26), rnd.range(30, 40), rnd.range(-20, 20));
    const orb = {
      anchor,
      radius: rnd.range(2.2, 6.5),
      speed: rnd.range(0.4, 0.9),
      phase: rnd() * Math.PI * 2,
      flap: rnd.range(7, 11),
      w1,
      w2,
      group: b,
      angle: rnd() * Math.PI * 2,
    };
    butterflies.push(orb);
    group.add(b);
  }
  scene.add(group);
  let clock = 0;
  const update = (dt) => {
    clock += dt;
    for (const b of butterflies) {
      b.angle += b.speed * dt;
      const x = b.anchor.x + Math.cos(b.angle + b.phase) * b.radius;
      const z = b.anchor.z + Math.sin(b.angle + b.phase) * b.radius;
      const y = b.anchor.y + Math.sin(clock * b.speed * 2 + b.phase) * 0.6;
      b.group.position.set(x, y, z);
      const dx = -Math.sin(b.angle + b.phase) * b.radius;
      const dz = Math.cos(b.angle + b.phase) * b.radius;
      b.group.rotation.y = Math.atan2(dx, dz);
      const flap = Math.sin(clock * b.flap + b.phase) * 0.55;
      b.w1.rotation.y = 0.32 + flap;
      b.w2.rotation.y = -0.32 - flap;
    }
  };
  return { group, update };
}

export function createPollen(scene, seed = 21) {
  const rnd = createRandom(seed);
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255,246,214,1)');
  grad.addColorStop(1, 'rgba(255,246,214,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 32);
  const tex = new THREE.CanvasTexture(canvas);
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array(40 * 3);
  const homes = [];
  const bound = 46;
  for (let i = 0; i < 40; i++) {
    const ang = rnd() * Math.PI * 2;
    const r = rnd() * bound * 0.8;
    const x = Math.cos(ang) * r;
    const z = Math.sin(ang) * r;
    const y = rnd.range(27, 42);
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    homes.push({ x, y, z, phase: rnd() * Math.PI * 2, speed: rnd.range(0.3, 0.8) });
  }
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    size: 0.5,
    map: tex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    opacity: 0.8,
    color: 0xfff6d6,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const points = new THREE.Points(geo, mat);
  points.name = 'pollen';
  points.frustumCulled = false;
  scene.add(points);
  let clock = 0;
  const update = (dt) => {
    clock += dt;
    const pos = geo.attributes.position.array;
    for (let i = 0; i < 40; i++) {
      const h = homes[i];
      pos[i * 3] = h.x + Math.sin(clock * h.speed + h.phase) * 1.4;
      pos[i * 3 + 1] = h.y + Math.sin(clock * h.speed * 0.7 + h.phase) * 0.7;
      pos[i * 3 + 2] = h.z + Math.cos(clock * h.speed + h.phase) * 1.4;
    }
    geo.attributes.position.needsUpdate = true;
  };
  return { points, update };
}

export function createBursts(scene) {
  const bursts = [];
  const matCache = new Map();
  function matFor(colour) {
    if (!matCache.has(colour)) matCache.set(colour, new THREE.MeshStandardMaterial({ color: colour }));
    return matCache.get(colour);
  }
  const geo = new THREE.BoxGeometry(0.2, 0.2, 0.2);
  const spawn = (x, y, z, colour, gravityDir = 1, count = 8) => {
    const g = new THREE.Group();
    const chips = [];
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(geo, matFor(colour));
      mesh.position.set(x, y, z);
      const vx = (Math.random() - 0.5) * 5.5;
      const vy = Math.random() * 3.6;
      const vz = (Math.random() - 0.5) * 5.5;
      const spin = new THREE.Vector3(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      chips.push({ mesh, vx, vy, vz, spin, life: 0 });
      g.add(mesh);
    }
    scene.add(g);
    bursts.push({ group: g, chips, gravityDir, life: 0 });
    while (bursts.length > 8) {
      const old = bursts.shift();
      scene.remove(old.group);
    }
  };
  const update = (dt) => {
    for (let b = bursts.length - 1; b >= 0; b--) {
      const burst = bursts[b];
      burst.life += dt;
      for (const c of burst.chips) {
        c.vy -= 16 * burst.gravityDir * dt;
        c.mesh.position.x += c.vx * dt;
        c.mesh.position.y += c.vy * dt;
        c.mesh.position.z += c.vz * dt;
        c.mesh.rotation.x += c.spin.x * dt;
        c.mesh.rotation.y += c.spin.y * dt;
        c.mesh.rotation.z += c.spin.z * dt;
      }
      if (burst.life >= 0.85) {
        scene.remove(burst.group);
        bursts.splice(b, 1);
      }
    }
  };
  return { spawn, update };
}