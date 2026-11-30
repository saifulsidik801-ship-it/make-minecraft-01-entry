import * as THREE from 'three';
import { CONFIG } from './config.js';

export function createCreatures(scene, world) {
  const group = new THREE.Group();
  scene.add(group);
  const items = [];

  // koi fish in pond (cx+20, cz-2) water at y~12
  const pondX = 68, pondZ = 46, pondY = 12.2;
  const koiCount = 7;
  for (let i = 0; i < koiCount; i++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.18), new THREE.MeshLambertMaterial({ color: i % 2 === 0 ? 0xff8a5c : 0xffffff }));
    g.add(body);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.12), new THREE.MeshLambertMaterial({ color: 0xff8a5c }));
    tail.position.set(-0.32, 0, 0);
    g.add(tail);
    const phase = (i / koiCount) * Math.PI * 2;
    const radius = 1.2 + (i % 3) * 0.3;
    g.position.set(pondX + Math.cos(phase) * radius, pondY, pondZ + Math.sin(phase) * radius);
    group.add(g);
    items.push({ type: 'koi', mesh: g, phase, radius, speed: 0.6 + Math.random() * 0.4, tail });
  }

  // birds around pagoda (pgx=48, pgz=34)
  const pgx = 48, pgz = 34;
  const birdCount = 8;
  for (let i = 0; i < birdCount; i++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.12, 0.12), new THREE.MeshLambertMaterial({ color: 0xffffff }));
    g.add(body);
    const wing = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.12), new THREE.MeshBasicMaterial({ color: 0xffb6d0, side: THREE.DoubleSide }));
    wing.position.set(0, 0.05, 0);
    g.add(wing);
    const phase = (i / birdCount) * Math.PI * 2;
    const radius = 5 + (i % 3);
    const height = 22 + (i % 4) * 2;
    g.position.set(pgx + Math.cos(phase) * radius, height, pgz + Math.sin(phase) * radius);
    group.add(g);
    items.push({ type: 'bird', mesh: g, phase, radius, speed: 0.35 + Math.random() * 0.2, height, wing });
  }

  // butterflies over flower field (cx-22..-16, cz-4..8)
  const bfCount = 14;
  for (let i = 0; i < bfCount; i++) {
    const g = new THREE.Group();
    const q = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.18), new THREE.MeshBasicMaterial({ color: 0xff8fb8, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }));
    g.add(q);
    const x = 26 + Math.random() * 10;
    const z = 44 + Math.random() * 12;
    const y = 14 + Math.random() * 3;
    g.position.set(x, y, z);
    group.add(g);
    items.push({ type: 'bf', mesh: g, baseX: x, baseZ: z, baseY: y, phase: Math.random() * Math.PI * 2, speed: 1.2 + Math.random() * 1.5 });
  }

  function update(dt) {
    const t = performance.now() * 0.001;
    for (const it of items) {
      if (it.type === 'koi') {
        it.phase += it.speed * dt * 0.6;
        it.mesh.position.x = pondX + Math.cos(it.phase) * it.radius;
        it.mesh.position.z = pondZ + Math.sin(it.phase) * it.radius;
        it.mesh.position.y = pondY + Math.sin(t * 2 + it.phase) * 0.05;
        it.mesh.rotation.y = -it.phase + Math.PI / 2;
        if (it.tail) it.tail.rotation.y = Math.sin(t * 6 + it.phase) * 0.4;
      } else if (it.type === 'bird') {
        it.phase += it.speed * dt;
        it.mesh.position.x = pgx + Math.cos(it.phase) * it.radius;
        it.mesh.position.z = pgz + Math.sin(it.phase) * it.radius;
        it.mesh.position.y = it.height + Math.sin(t * 1.3 + it.phase) * 1.5;
        it.mesh.rotation.y = -it.phase + Math.PI / 2;
        if (it.wing) it.wing.rotation.z = Math.sin(t * 8 + it.phase) * 0.5;
      } else if (it.type === 'bf') {
        it.phase += it.speed * dt;
        it.mesh.position.x = it.baseX + Math.sin(it.phase) * 1.2;
        it.mesh.position.z = it.baseZ + Math.cos(it.phase * 0.8) * 1.2;
        it.mesh.position.y = it.baseY + Math.sin(it.phase * 1.5) * 0.6;
        it.mesh.rotation.y = it.phase;
      }
    }
  }

  return { group, items, update };
}