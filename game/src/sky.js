import * as THREE from 'three';

export function createPetals(scene, count = 160) {
  const group = new THREE.Group();
  const geo = new THREE.PlaneGeometry(0.3, 0.3);
  const mat = new THREE.MeshBasicMaterial({ color: 0xff8fb8, side: THREE.DoubleSide, transparent: true, opacity: 0.85 });
  const items = [];
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set((Math.random() - 0.5) * 100, Math.random() * 45, (Math.random() - 0.5) * 100);
    m.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
    group.add(m);
    items.push({ mesh: m, phase: Math.random() * Math.PI * 2, fall: 1.5 + Math.random() * 1.5, sway: 0.3 + Math.random() * 0.4 });
  }
  scene.add(group);
  function update(dt, t) {
    for (const p of items) {
      p.mesh.position.y -= p.fall * dt;
      p.mesh.position.x += Math.sin(t * 0.6 + p.phase) * p.sway * dt;
      p.mesh.position.z += Math.cos(t * 0.5 + p.phase) * p.sway * 0.6 * dt;
      p.mesh.rotation.x += dt * 0.7;
      p.mesh.rotation.z += dt * 0.4;
      if (p.mesh.position.y < -5) {
        p.mesh.position.y = 42 + Math.random() * 6;
        p.mesh.position.x = (Math.random() - 0.5) * 100;
        p.mesh.position.z = (Math.random() - 0.5) * 100;
      }
      // wrap horizontal
      if (p.mesh.position.x > 52) p.mesh.position.x -= 104;
      if (p.mesh.position.x < -52) p.mesh.position.x += 104;
      if (p.mesh.position.z > 52) p.mesh.position.z -= 104;
      if (p.mesh.position.z < -52) p.mesh.position.z += 104;
    }
  }
  return { group, items, update };
}

export function createSky(scene) {
  // dome
  const domeGeo = new THREE.SphereGeometry(200, 32, 16);
  const pos = domeGeo.attributes.position;
  const colArr = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const h = (y + 200) / 400; // 0 horizon-ish to 1 top
    // blue gradient
    const r = 0.55 + 0.25 * (1 - h);
    const g = 0.75 + 0.15 * (1 - h);
    const b = 0.95 + 0.05 * h;
    colArr[i * 3] = Math.min(1, r);
    colArr[i * 3 + 1] = Math.min(1, g);
    colArr[i * 3 + 2] = Math.min(1, b);
  }
  domeGeo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
  const domeMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false });
  const dome = new THREE.Mesh(domeGeo, domeMat);
  scene.add(dome);

  // sun
  const sun = new THREE.Mesh(new THREE.SphereGeometry(5, 16, 16), new THREE.MeshBasicMaterial({ color: 0xfff1a8 }));
  sun.position.set(70, 90, -60);
  scene.add(sun);
  const glow = new THREE.Mesh(new THREE.SphereGeometry(12, 16, 16), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.22 }));
  glow.position.copy(sun.position);
  scene.add(glow);

  // clouds
  const clouds = [];
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, fog: false });
  for (let i = 0; i < 14; i++) {
    const g = new THREE.Group();
    const n = 4 + Math.floor(Math.random() * 4);
    for (let j = 0; j < n; j++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(3 + Math.random() * 3, 10, 8), cloudMat);
      s.scale.set(1.4, 0.5, 1.0);
      s.position.set((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 8);
      g.add(s);
    }
    g.position.set((Math.random() - 0.5) * 180, 55 + Math.random() * 25, (Math.random() - 0.5) * 180);
    scene.add(g);
    clouds.push({ group: g, speed: 1 + Math.random() * 2 });
  }

  const petals = createPetals(scene, 170);

  function update(dt, t) {
    for (const c of clouds) {
      c.group.position.x += c.speed * dt;
      if (c.group.position.x > 100) c.group.position.x -= 200;
    }
    petals.update(dt, t);
  }
  return { update };
}
