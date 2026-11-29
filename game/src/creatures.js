export function createCreatures(scene, world) {
  const petals = [];
  const petalGeo = new THREE.PlaneGeometry(0.18, 0.12);
  const petalMat = new THREE.MeshBasicMaterial({ color: 0xf2a7c4, side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
  for (let i = 0; i < 70; i++) {
    const m = new THREE.Mesh(petalGeo, petalMat);
    m.position.set(Math.random() * world.W, 10 + Math.random() * 25, Math.random() * world.D);
    m.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
    scene.add(m);
    petals.push({ mesh: m, vy: -0.5 - Math.random() * 0.8, spin: (Math.random() - 0.5) * 2 });
  }
  const birds = [];
  const birdGeo = new THREE.ConeGeometry(0.15, 0.6, 4);
  const birdMat = new THREE.MeshBasicMaterial({ color: 0x333333 });
  for (let i = 0; i < 8; i++) {
    const m = new THREE.Mesh(birdGeo, birdMat);
    m.rotation.x = Math.PI / 2;
    m.position.set(Math.random() * world.W, 25 + Math.random() * 10, Math.random() * world.D);
    scene.add(m);
    birds.push({ mesh: m, speed: 4 + Math.random() * 3, phase: Math.random() * Math.PI * 2, cx: m.position.x, cz: m.position.z, r: 8 + Math.random() * 12 });
  }
  let t = 0;
  return {
    update(dt, gravitySign) {
      t += dt;
      for (const p of petals) {
        p.mesh.position.y += gravitySign * p.vy * dt;
        p.mesh.position.x += Math.sin(t + p.mesh.position.z) * 0.3 * dt;
        p.mesh.position.z += Math.cos(t + p.mesh.position.x) * 0.2 * dt;
        p.mesh.rotation.z += p.spin * dt;
        if (gravitySign > 0 && p.mesh.position.y < 0) p.mesh.position.y = 30 + Math.random() * 10;
        if (gravitySign < 0 && p.mesh.position.y > world.H) p.mesh.position.y = 5 + Math.random() * 10;
      }
      for (const b of birds) {
        b.phase += dt * b.speed * 0.3;
        b.mesh.position.x = b.cx + Math.cos(b.phase) * b.r;
        b.mesh.position.z = b.cz + Math.sin(b.phase) * b.r;
        b.mesh.position.y = 25 + Math.sin(b.phase * 2) * 3;
        b.mesh.rotation.y = -b.phase + Math.PI / 2;
      }
    },
  };
}