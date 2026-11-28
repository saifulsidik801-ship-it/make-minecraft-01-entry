// The dusk sky: a gradient dome shader with a low sun, a warm/cool light rig, drifting cloud
// banks and a soft haze, all built in code so nothing loads from the network.

import * as THREE from '../vendor/three.module.min.js';
import { createRandom } from './random.js';

const SKY_VERTEX = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAGMENT = /* glsl */ `
  varying vec3 vDir;
  uniform vec3 zenith;
  uniform vec3 mid;
  uniform vec3 haze;
  uniform vec3 ember;
  uniform vec3 deep;
  uniform vec3 sunDir;
  uniform vec3 sunColor;

  void main() {
    vec3 dir = normalize(vDir);
    float height = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);

    vec3 color = mix(deep, haze, smoothstep(0.0, 0.24, height));
    color = mix(color, mid, smoothstep(0.24, 0.52, height));
    color = mix(color, zenith, smoothstep(0.52, 0.95, height));

    // The sun's own glow, wide and warm, sitting just above the horizon.
    float toward = max(dot(dir, normalize(sunDir)), 0.0);
    color += sunColor * pow(toward, 60.0) * 0.7;
    color += ember * pow(toward, 7.0) * 0.22;

    // A thin band of ember light along the horizon, brighter on the sun's side.
    float horizon = 1.0 - smoothstep(0.0, 0.14, abs(dir.y));
    color += ember * horizon * (0.16 + 0.3 * pow(toward, 3.0));

    // Faint stars high up, dusted with a hash so they never crawl.
    float star = step(0.9985, fract(sin(dot(floor(dir * 420.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453));
    color += vec3(0.85, 0.9, 1.0) * star * smoothstep(0.9, 1.0, height) * 0.16;

    gl_FragColor = vec4(color, 1.0);
  }
`;

export function createSky(scene, seed = 7) {
  const rnd = createRandom(seed * 31 + 5);
  const group = new THREE.Group();
  group.name = 'sky';
  scene.add(group);

  const sunDirection = new THREE.Vector3(-0.62, 0.24, -0.74).normalize();

  const domeMaterial = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      zenith: { value: new THREE.Color(0x4d8ed8) },
      mid: { value: new THREE.Color(0x9cc8ee) },
      haze: { value: new THREE.Color(0xffe9c4) },
      ember: { value: new THREE.Color(0xffb877) },
      deep: { value: new THREE.Color(0xdfe2ea) },
      sunDir: { value: sunDirection.clone() },
      sunColor: { value: new THREE.Color(0xfff5da) },
    },
    vertexShader: SKY_VERTEX,
    fragmentShader: SKY_FRAGMENT,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 20), domeMaterial);
  dome.name = 'skyDome';
  dome.renderOrder = -10;
  group.add(dome);

  const sunDisc = new THREE.Mesh(
    new THREE.CircleGeometry(46, 40),
    new THREE.MeshBasicMaterial({ color: 0xfffbe8, transparent: true, opacity: 0.95, fog: false, depthWrite: false }),
  );
  sunDisc.position.copy(sunDirection).multiplyScalar(1250);
  sunDisc.lookAt(0, 0, 0);
  group.add(sunDisc);

  // Light rig: warm low sun, cool sky fill, dim bounce from the isles.
  const sun = new THREE.DirectionalLight(0xffd2a0, 3.15);
  sun.position.set(-170, 120, -200);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -210;
  sun.shadow.camera.right = 210;
  sun.shadow.camera.top = 210;
  sun.shadow.camera.bottom = -210;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 700;
  sun.shadow.bias = -0.0009;
  sun.shadow.normalBias = 0.06;
  group.add(sun);
  group.add(sun.target);
  sun.target.position.set(-4, 30, 4);

  // Cool fill from the far side, and a warm bounce from beneath: the underside of the hanging
  // island and the dark rims have to read, not vanish into silhouette.
  const fill = new THREE.DirectionalLight(0x9dc4ff, 1.05);
  fill.position.set(170, 80, 110);
  group.add(fill);

  const bounce = new THREE.DirectionalLight(0xffc08c, 0.7);
  bounce.position.set(-40, -150, 50);
  group.add(bounce);

  const sky = new THREE.HemisphereLight(0xb8d4ff, 0x8f8574, 1.05);
  group.add(sky);

  const ambient = new THREE.AmbientLight(0xffe4c6, 0.34);
  group.add(ambient);

  // Cloud banks: clusters of chamfered blocks, slow and lower than the isles' top.
  const cloudMaterial = new THREE.MeshStandardMaterial({
    color: 0xfffdf8, roughness: 0.98, metalness: 0, flatShading: true,
    emissive: 0xdce9f6, emissiveIntensity: 0.34, transparent: true, opacity: 0.93, fog: true,
  });
  const cloudGeometry = new THREE.BoxGeometry(1, 1, 1);
  const clouds = [];
  for (let bank = 0; bank < 42; bank += 1) {
    const cloud = new THREE.Group();
    const angle = rnd.range(0, Math.PI * 2);
    const radius = rnd.range(110, 480);
    cloud.position.set(Math.cos(angle) * radius, rnd.range(58, 175), Math.sin(angle) * radius);
    const puffs = rnd.int(7, 11);
    for (let puff = 0; puff < puffs; puff += 1) {
      const block = new THREE.Mesh(cloudGeometry, cloudMaterial);
      block.scale.set(rnd.range(4.5, 10.5), rnd.range(1.8, 3.6), rnd.range(4, 8.5));
      block.position.set(rnd.range(-11, 11), rnd.range(-1.6, 2.2), rnd.range(-9, 9));
      block.rotation.y = rnd.range(0, Math.PI);
      cloud.add(block);
    }
    cloud.userData.drift = rnd.range(0.25, 0.85);
    group.add(cloud);
    clouds.push(cloud);
  }

  // Depth comes from the fog and the dome's horizon glow; flat haze planes would read as glass.
  scene.fog = new THREE.Fog(0xd9e4ef, 330, 1320);

  let elapsed = 0;
  return {
    group,
    sun,
    sunDirection,
    update(dt) {
      elapsed += dt;
      for (const cloud of clouds) {
        cloud.position.x += cloud.userData.drift * dt * 0.6;
        if (cloud.position.x > 430) cloud.position.x = -430;
      }
      sun.intensity = 2.85 + Math.sin(elapsed * 0.7) * 0.05;
    },
  };
}
