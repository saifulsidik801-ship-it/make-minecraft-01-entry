export function createSky(scene) {
  scene.background = new THREE.Color(0x87ceeb);
  scene.fog = new THREE.Fog(0x87ceeb, 60, 140);
  const ambient = new THREE.AmbientLight(0xffffff, 0.7);
  scene.add(ambient);
  const sun = new THREE.DirectionalLight(0xfff2cc, 1.1);
  sun.position.set(40, 60, 30);
  scene.add(sun);
  // clouds
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
  const clouds = [];
  for (let i = 0; i < 18; i++) {
    const g = new THREE.SphereGeometry(4 + Math.random() * 4, 8, 6);
    const m = new THREE.Mesh(g, cloudMat);
    m.position.set(Math.random() * 120 - 20, 30 + Math.random() * 12, Math.random() * 120 - 20);
    m.scale.set(2.5, 0.6, 1.8);
    scene.add(m);
    clouds.push(m);
  }
  let t = 0;
  return {
    update(dt) {
      t += dt;
      for (const c of clouds) c.position.x += dt * 2;
      if (t > 1) t = 0;
    },
  };
}