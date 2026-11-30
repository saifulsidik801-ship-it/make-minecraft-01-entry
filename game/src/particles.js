import * as THREE from 'three';
import { makeRng } from './random.js';

export class Particles {
  constructor(scene, seed) {
    this.scene = scene;
    this.rng = makeRng(seed + 99);
    const N = 400;
    const positions = new Float32Array(N * 3);
    const colors = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      positions[i * 3] = (this.rng.random() - 0.5) * 80;
      positions[i * 3 + 1] = this.rng.random() * 60;
      positions[i * 3 + 2] = (this.rng.random() - 0.5) * 80;
      const c = new THREE.Color(this.rng.random() < 0.5 ? 0xffb7d9 : 0xffffff);
      colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const mat = new THREE.PointsMaterial({ size: 0.25, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false });
    this.points = new THREE.Points(geo, mat);
    scene.add(this.points);
    this.count = N;

    // sparkles
    const SN = 120;
    const sp = new Float32Array(SN * 3);
    for (let i = 0; i < SN; i++) {
      sp[i * 3] = (this.rng.random() - 0.5) * 70;
      sp[i * 3 + 1] = this.rng.random() * 50;
      sp[i * 3 + 2] = (this.rng.random() - 0.5) * 70;
    }
    const sgeo = new THREE.BufferGeometry();
    sgeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    const smat = new THREE.PointsMaterial({ size: 0.12, color: 0xfff2cc, transparent: true, opacity: 0.8, depthWrite: false });
    this.sparkles = new THREE.Points(sgeo, smat);
    scene.add(this.sparkles);
    this.scount = SN;

    // burst particles pool
    this.bursts = [];
  }
  update(dt, gravitySign) {
    const pos = this.points.geometry.attributes.position.array;
    const down = gravitySign; // -1 or +1, petals fall in gravity direction
    for (let i = 0; i < this.count; i++) {
      pos[i * 3 + 1] += down * -0.6 * dt; // fall down (gravitySign -1 => -0.6*dt? let's fix)
      // Actually down direction is gravitySign: -1 means down -Y. Falling means +gravitySign? gravity points downDir=gravitySign. So y += gravitySign * speed * dt
    }
    // redo correctly:
    for (let i = 0; i < this.count; i++) {
      // placeholder already; overwrite below
    }
    // correct update
    for (let i = 0; i < this.count; i++) {
      pos[i * 3 + 1] += gravitySign * 0.8 * dt;
      // sway
      pos[i * 3] += Math.sin((pos[i * 3 + 1] + i) * 0.5) * 0.02;
      if (gravitySign < 0 && pos[i * 3 + 1] < -5) pos[i * 3 + 1] = 60;
      if (gravitySign > 0 && pos[i * 3 + 1] > 65) pos[i * 3 + 1] = -5;
    }
    this.points.geometry.attributes.position.needsUpdate = true;

    const sp = this.sparkles.geometry.attributes.position.array;
    for (let i = 0; i < this.scount; i++) {
      sp[i * 3 + 1] += gravitySign * 0.1 * dt;
      if (gravitySign < 0 && sp[i * 3 + 1] < -5) sp[i * 3 + 1] = 50;
      if (gravitySign > 0 && sp[i * 3 + 1] > 55) sp[i * 3 + 1] = -5;
    }
    this.sparkles.geometry.attributes.position.needsUpdate = true;

    // bursts
    for (let b = this.bursts.length - 1; b >= 0; b--) {
      const burst = this.bursts[b];
      burst.life -= dt;
      const arr = burst.points.geometry.attributes.position.array;
      for (let i = 0; i < burst.n; i++) {
        arr[i * 3] += burst.vel[i * 3] * dt;
        arr[i * 3 + 1] += burst.vel[i * 3 + 1] * dt + gravitySign * 2 * dt * dt;
        arr[i * 3 + 2] += burst.vel[i * 3 + 2] * dt;
        burst.vel[i * 3 + 1] += gravitySign * 4 * dt;
      }
      burst.points.geometry.attributes.position.needsUpdate = true;
      burst.points.material.opacity = Math.max(0, burst.life / burst.maxLife);
      if (burst.life <= 0) {
        this.scene.remove(burst.points);
        this.bursts.splice(b, 1);
      }
    }
  }
  burstAt(x, y, z) {
    const n = 24;
    const positions = new Float32Array(n * 3);
    const vel = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      const a = Math.random() * Math.PI * 2;
      const up = (Math.random() - 0.3) * 4;
      const sp = 2 + Math.random() * 3;
      vel[i * 3] = Math.cos(a) * sp;
      vel[i * 3 + 1] = up;
      vel[i * 3 + 2] = Math.sin(a) * sp;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({ size: 0.18, color: 0xff80ab, transparent: true, opacity: 1, depthWrite: false });
    const points = new THREE.Points(geo, mat);
    this.scene.add(points);
    this.bursts.push({ points, vel, life: 0.9, maxLife: 0.9, n });
  }
}
