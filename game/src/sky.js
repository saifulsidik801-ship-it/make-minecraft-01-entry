// The spring sky over Sakura Hollow: a pale blue dome, high white cumulus, a warm sun from the
// south, and a soft sea of cloud far below the floating island. No textures are fetched.

import * as THREE from '../vendor/three.module.min.js';
import { createRandom } from './random.js';
import { CLOUD_SEA_Y } from './config.js';

const DOME_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const DOME_FRAG = /* glsl */ `
  varying vec3 vDir;

  uniform vec3 zenith;
  uniform vec3 high;
  uniform vec3 mid;
  uniform vec3 horizon;
  uniform vec3 sunGlow;
  uniform vec3 sunDir;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(37.7, 91.3))) * 24634.6345);
  }

  void main() {
    vec3 dir = normalize(vDir);
    float h = clamp(dir.y, -0.4, 1.0);

    vec3 shade = mix(horizon, mid, smoothstep(-0.02, 0.18, h));
    shade = mix(shade, high, smoothstep(0.15, 0.46, h));
    shade = mix(shade, zenith, smoothstep(0.42, 0.96, h));

    float face = max(dot(dir, normalize(sunDir)), 0.0);
    shade += sunGlow * pow(face, 8.0) * 0.16;
    shade += vec3(1.0, 0.97, 0.88) * pow(face, 90.0) * 0.22;

    // A pale halo where the sky meets the cloud sea.
    float band = 1.0 - smoothstep(0.0, 0.08, abs(dir.y));
    shade += vec3(1.0, 0.99, 0.96) * band * 0.16;

    shade += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
    gl_FragColor = vec4(shade, 1.0);
  }
`;

const SEA_VERT = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const SEA_FRAG = /* glsl */ `
  varying vec3 vWorld;
  uniform float time;
  uniform vec3 lit;
  uniform vec3 soft;
  uniform vec3 deep;

  void main() {
    vec2 p = vWorld.xz;
    float radius = length(p);

    float broad = sin(p.x * 0.006 + time * 0.03) * sin(p.y * 0.007 - time * 0.024);
    float billow = sin(p.x * 0.035 + p.y * 0.022 + time * 0.06)
      + sin(p.x * 0.02 - p.y * 0.041 - time * 0.05) * 0.7;
    float lump = 0.5 + broad * 0.22 + billow * 0.08;

    vec3 shade = mix(deep, soft, smoothstep(0.2, 0.75, lump));
    shade = mix(shade, lit, smoothstep(0.62, 1.0, lump) * 0.85);

    // Distance haze melts the cloud tops into the horizon blue.
    float far = smoothstep(260.0, 1700.0, radius);
    shade = mix(shade, vec3(0.88, 0.94, 0.98), far * 0.94);

    float near = 1.0 - smoothstep(40.0, 260.0, radius);
    shade += vec3(0.06, 0.05, 0.03) * near;
    gl_FragColor = vec4(shade, 1.0);
  }
`;

export function createSky(scene, seed = 5) {
  const rnd = createRandom(seed * 23 + 11);
  const group = new THREE.Group();
  group.name = 'springSky';
  scene.add(group);

  // Sun sits behind the viewer's right shoulder, so south faces read bright and warm.
  const sunDirection = new THREE.Vector3(0.42, 0.82, 0.38).normalize();

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(2400, 40, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        zenith: { value: new THREE.Color(0x5d9bcd) },
        high: { value: new THREE.Color(0x8fc2e4) },
        mid: { value: new THREE.Color(0xc3e0f0) },
        horizon: { value: new THREE.Color(0xeef6f8) },
        sunGlow: { value: new THREE.Color(0xfff2d2) },
        sunDir: { value: sunDirection.clone() },
      },
      vertexShader: DOME_VERT,
      fragmentShader: DOME_FRAG,
    }),
  );
  dome.name = 'skyDome';
  dome.renderOrder = -20;
  group.add(dome);

  const sunDisc = new THREE.Mesh(
    new THREE.CircleGeometry(26, 32),
    new THREE.MeshBasicMaterial({
      color: 0xfffdf0, transparent: true, opacity: 0.78, fog: false, depthWrite: false,
    }),
  );
  sunDisc.position.copy(sunDirection).multiplyScalar(2050);
  sunDisc.lookAt(0, 0, 0);
  group.add(sunDisc);

  const sunHalo = new THREE.Mesh(
    new THREE.CircleGeometry(210, 40),
    new THREE.MeshBasicMaterial({
      color: 0xfff0cc, transparent: true, opacity: 0.1,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    }),
  );
  sunHalo.position.copy(sunDirection).multiplyScalar(2040);
  sunHalo.lookAt(0, 0, 0);
  group.add(sunHalo);

  const seaMaterial = new THREE.ShaderMaterial({
    fog: false,
    depthWrite: true,
    uniforms: {
      time: { value: 0 },
      lit: { value: new THREE.Color(0xffffff) },
      soft: { value: new THREE.Color(0xe6f0f7) },
      deep: { value: new THREE.Color(0xb9d2e4) },
    },
    vertexShader: SEA_VERT,
    fragmentShader: SEA_FRAG,
  });
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(5200, 5200, 1, 1), seaMaterial);
  sea.name = 'cloudSea';
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = CLOUD_SEA_Y;
  group.add(sea);

  const sun = new THREE.DirectionalLight(0xfff3dd, 3.05);
  sun.position.copy(sunDirection).multiplyScalar(340);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, {
    left: -120, right: 120, top: 120, bottom: -120, near: 20, far: 800,
  });
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.07;
  group.add(sun, sun.target);
  sun.target.position.set(0, 30, -2);

  const fill = new THREE.DirectionalLight(0xdfeeff, 0.62);
  fill.position.set(-120, 90, 200);
  group.add(fill);

  group.add(new THREE.HemisphereLight(0xe8f4ff, 0x6f8a54, 1.05));
  group.add(new THREE.AmbientLight(0xf4f7ff, 0.5));

  // Clouds are boxes in a flat-shaded white material, merged into a single instanced mesh.
  const puffGeometry = new THREE.BoxGeometry(1, 1, 1);
  const cloudMaterial = new THREE.MeshStandardMaterial({
    color: 0xfdfdff,
    roughness: 1,
    metalness: 0,
    flatShading: true,
    emissive: 0xdceaf5,
    emissiveIntensity: 0.35,
    transparent: true,
    opacity: 0.96,
    fog: true,
  });

  const clusters = [];
  for (let bank = 0; bank < 44; bank += 1) {
    const angle = rnd.range(0, Math.PI * 2);
    const reach = rnd.range(170, 720);
    clusters.push({
      x: Math.cos(angle) * reach,
      y: rnd.range(78, 220),
      z: Math.sin(angle) * reach - 40,
      puffs: rnd.int(3, 6),
      spread: rnd.range(16, 34),
    });
  }
  for (let bank = 0; bank < 26; bank += 1) {
    const angle = rnd.range(0, Math.PI * 2);
    const reach = rnd.range(280, 900);
    clusters.push({
      x: Math.cos(angle) * reach,
      y: rnd.range(-4, 44),
      z: Math.sin(angle) * reach - 40,
      puffs: rnd.int(2, 4),
      spread: rnd.range(28, 62),
    });
  }

  const total = clusters.reduce((sum, c) => sum + c.puffs, 0);
  const cloudMesh = new THREE.InstancedMesh(puffGeometry, cloudMaterial, total);
  cloudMesh.name = 'clouds';
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  let index = 0;
  for (const cloud of clusters) {
    for (let i = 0; i < cloud.puffs; i += 1) {
      position.set(
        cloud.x + rnd.range(-cloud.spread, cloud.spread),
        cloud.y + rnd.range(-2.4, 2.4),
        cloud.z + rnd.range(-cloud.spread * 0.7, cloud.spread * 0.7),
      );
      quat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd.range(-0.25, 0.25));
      scale.set(
        rnd.range(cloud.spread * 0.9, cloud.spread * 2.1),
        rnd.range(2.2, 6.4),
        rnd.range(cloud.spread * 0.55, cloud.spread * 1.2),
      );
      matrix.compose(position, quat, scale);
      cloudMesh.setMatrixAt(index, matrix);
      index += 1;
    }
  }
  cloudMesh.instanceMatrix.needsUpdate = true;
  cloudMesh.frustumCulled = false;
  group.add(cloudMesh);

  scene.fog = new THREE.Fog(0xdcecf6, 190, 1250);

  let clock = 0;
  return {
    group,
    sun,
    sunDirection,
    sea,
    update(dt) {
      clock += dt;
      seaMaterial.uniforms.time.value = clock;
      // One shared drift for the whole cloud deck: cheap, and reads as a slow wind.
      cloudMesh.position.x = (cloudMesh.position.x + dt * 0.6) % 120;
      sun.intensity = 3.02 + Math.sin(clock * 0.4) * 0.04;
    },
  };
}
