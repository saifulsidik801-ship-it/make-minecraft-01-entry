import * as THREE from 'three';
import { makeRng } from './random.js';

export class Creatures {
  constructor(scene, world, gen, seed) {
    this.scene = scene;
    this.world = world;
    this.gen = gen;
    this.rng = makeRng(seed + 7);
    this.list = [];
    // foxes/villagers on top
    for (let i = 0; i < 6; i++) {
      const x = gen.spawn.x + (this.rng.random() * 12 - 6);
      const z = gen.spawn.z + (this.rng.random() * 12 - 6);
      const y = this.groundY(x, z) + 1;
      const mesh = this.makeFox(this.rng.random() < 0.5 ? 0xff7043 : 0x8d6e63);
      mesh.position.set(x, y, z);
      scene.add(mesh);
      this.list.push({ type: 'land', mesh, pos: mesh.position, vel: new THREE.Vector3(), timer: this.rng.random() * 2, dir: new THREE.Vector3() });
    }
    // koi in pond
    const pc = gen.pondCenter;
    for (let i = 0; i < 5; i++) {
      const mesh = this.makeKoi(i % 2 === 0 ? 0xff7043 : 0xffffff);
      const x = pc.x + (this.rng.random() * 4 - 2);
      const z = pc.z + (this.rng.random() * 4 - 2);
      mesh.position.set(x, 29.5, z);
      scene.add(mesh);
      this.list.push({ type: 'koi', mesh, pos: mesh.position, angle: this.rng.random() * Math.PI * 2, speed: 0.6 + this.rng.random() * 0.4, radius: 2 + this.rng.random() * 1.5, center: new THREE.Vector3(pc.x, 29.5, pc.z) });
    }
  }
  groundY(x, z) {
    const ix = Math.floor(x), iz = Math.floor(z);
    for (let y = this.world.height - 1; y >= 0; y--) {
      if (this.world.get(ix, y, iz) !== 0 && this.world.get(ix, y, iz) !== 13) return y;
    }
    return 33;
  }
  makeFox(color) {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.4, 0.4), mat);
    body.position.y = 0.3;
    g.add(body);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), mat);
    head.position.set(0.4, 0.5, 0);
    g.add(head);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.15, 0.15), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    tail.position.set(-0.5, 0.4, 0);
    g.add(tail);
    g.castShadow = true;
    return g;
  }
  makeKoi(color) {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.15), mat);
    g.add(body);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 0.12), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    tail.position.x = -0.35;
    g.add(tail);
    return g;
  }
  update(dt) {
    for (const c of this.list) {
      if (c.type === 'land') {
        c.timer -= dt;
        if (c.timer <= 0) {
          c.timer = 1.5 + this.rng.random() * 2.5;
          const a = this.rng.random() * Math.PI * 2;
          c.dir.set(Math.cos(a), 0, Math.sin(a));
          c.mesh.rotation.y = a;
        }
        const speed = 1.2;
        c.pos.x += c.dir.x * speed * dt;
        c.pos.z += c.dir.z * speed * dt;
        // keep on island: if out of ground, reverse
        const gy = this.groundY(c.pos.x, c.pos.z);
        if (gy < 20) {
          c.dir.negate();
          c.pos.x -= c.dir.x * speed * dt * 2;
          c.pos.z -= c.dir.z * speed * dt * 2;
        } else {
          c.pos.y = gy + 1;
        }
      } else if (c.type === 'koi') {
        c.angle += c.speed * dt;
        c.pos.x = c.center.x + Math.cos(c.angle) * c.radius;
        c.pos.z = c.center.z + Math.sin(c.angle) * c.radius;
        c.mesh.rotation.y = c.angle + Math.PI / 2;
      }
    }
  }
}
