import * as THREE from '../vendor/three.module.min.js';
import { CLOUD_SEA_Y } from './config.js';
import { createRandom } from './random.js';

export function createSky(scene, seed = 5) {
  const group = new THREE.Group();
  group.name = 'springSky';
  scene.add(group);

  const sunDir = new THREE.Vector3(0.42, 0.82, 0.38).normalize();

  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { sunDir: { value: sunDir } },
    vertexShader: 'varying vec3 vPos; void main(){ vPos=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: [
      'varying vec3 vPos;',
      'uniform vec3 sunDir;',
      'void main(){',
      '  vec3 d = normalize(vPos);',
      '  float h = d.y;',
      '  vec3 zenith = vec3(0.05,0.18,0.55);',
      '  vec3 high = vec3(0.18,0.42,0.82);',
      '  vec3 mid = vec3(0.45,0.72,0.95);',
      '  vec3 horiz = vec3(0.92,0.85,0.72);',
      '  vec3 col;',
      '  if (h>0.5) col=mix(high,zenith,(h-0.5)/0.5);',
      '  else if (h>0.15) col=mix(mid,high,(h-0.15)/0.35);',
      '  else col=mix(horiz,mid,clamp((h+0.0)/0.15,0.0,1.0));',
      '  float sd = dot(d,sunDir);',
      '  col += vec3(1.0,0.85,0.6)*pow(max(sd,0.0),8.0)*0.35;',
      '  col += vec3(1.0,0.95,0.8)*pow(max(sd,0.0),90.0)*0.6;',
      '  col += vec3(1.0,0.7,0.4)*pow(max(1.0-abs(h),0.0),6.0)*0.15;',
      '  float n = fract(sin(dot(d,vec3(12.9898,78.233,37.719)))*43758.5453);',
      '  col += (n-0.5)*0.005;',
      '  gl_FragColor = vec4(col,1.0);',
      '}',
    ].join('\n'),
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2400, 32, 16), skyMat);
  dome.name = 'skyDome';
  group.add(dome);

  const sunPos = sunDir.clone().multiplyScalar(2045);
  const sunDisc = new THREE.Mesh(
    new THREE.CircleGeometry(26, 32),
    new THREE.MeshBasicMaterial({ color: 0xfff6e0, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false })
  );
  sunDisc.position.copy(sunPos);
  sunDisc.lookAt(0, 0, 0);
  group.add(sunDisc);
  const halo = new THREE.Mesh(
    new THREE.CircleGeometry(210, 32),
    new THREE.MeshBasicMaterial({ color: 0xffe8b0, transparent: true, opacity: 0.1, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  halo.position.copy(sunDir.clone().multiplyScalar(2040));
  halo.lookAt(0, 0, 0);
  group.add(halo);

  const seaMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    uniforms: { time: { value: 0 } },
    vertexShader: 'varying vec2 vUv; varying vec3 vWorld; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.0); vWorld=w.xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: [
      'uniform float time;',
      'varying vec2 vUv;',
      'varying vec3 vWorld;',
      'void main(){',
      '  vec2 p = vWorld.xz;',
      '  float d = length(p);',
      '  float billow = sin(p.x*0.003+time*0.05)*sin(p.y*0.004+time*0.03);',
      '  float lump = sin(p.x*0.012+time*0.1)*sin(p.y*0.011-time*0.07);',
      '  float n = billow*0.5 + lump*0.5;',
      '  vec3 deep = vec3(0.78,0.82,0.9);',
      '  vec3 soft = vec3(0.92,0.94,0.98);',
      '  vec3 lit = vec3(1.0,0.98,0.94);',
      '  vec3 col = mix(deep, soft, n*0.5+0.5);',
      '  col = mix(col, lit, smoothstep(0.3,0.8,n));',
      '  float haze = smoothstep(260.0,1700.0,d);',
      '  col = mix(col, vec3(0.86,0.92,0.98), haze);',
      '  col += vec3(0.06,0.03,0.0)*(1.0-smoothstep(0.0,600.0,d));',
      '  gl_FragColor = vec4(col,0.85);',
      '}',
    ].join('\n'),
  });
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(5200, 5200), seaMat);
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = CLOUD_SEA_Y;
  sea.name = 'cloudSea';
  group.add(sea);

  const sunLight = new THREE.DirectionalLight(0xfff3dd, 3.05);
  sunLight.position.copy(sunDir).multiplyScalar(340);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.left = -120;
  sunLight.shadow.camera.right = 120;
  sunLight.shadow.camera.top = 120;
  sunLight.shadow.camera.bottom = -120;
  sunLight.shadow.camera.near = 20;
  sunLight.shadow.camera.far = 800;
  sunLight.shadow.bias = -0.0008;
  sunLight.shadow.normalBias = 0.07;
  sunLight.target.position.set(0, 30, -2);
  scene.add(sunLight);
  scene.add(sunLight.target);

  const fill = new THREE.DirectionalLight(0xdfeeff, 0.62);
  fill.position.set(-120, 90, 200);
  scene.add(fill);

  const hemi = new THREE.HemisphereLight(0xe8f4ff, 0x6f8a54, 1.05);
  scene.add(hemi);

  const amb = new THREE.AmbientLight(0xf4f7ff, 0.5);
  scene.add(amb);

  const rnd = createRandom(seed * 23 + 11);
  const puffGeo = new THREE.BoxGeometry(1, 1, 1);
  const puffMat = new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true });
  const total = 320;
  const clouds = new THREE.InstancedMesh(puffGeo, puffMat, total);
  clouds.name = 'clouds';
  clouds.frustumCulled = false;
  const dummy = new THREE.Object3D();
  let idx = 0;
  function addPuff(x, y, z, sx, sy, sz, rot) {
    if (idx >= total) return;
    dummy.position.set(x, y, z);
    dummy.scale.set(sx, sy, sz);
    dummy.rotation.set(rot * 0.3, rot, rot * 0.7);
    dummy.updateMatrix();
    clouds.setMatrixAt(idx, dummy.matrix);
    idx++;
  }
  for (let i = 0; i < 44; i++) {
    const ang = rnd() * Math.PI * 2;
    const rad = rnd.range(170, 720);
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad;
    const y = rnd.range(78, 220);
    const n = 3 + Math.floor(rnd() * 4);
    const spread = rnd.range(16, 34);
    for (let p = 0; p < n; p++) {
      addPuff(
        x + rnd.range(-spread, spread),
        y + rnd.range(-3, 3),
        z + rnd.range(-spread, spread),
        rnd.range(8, 22),
        rnd.range(3, 7),
        rnd.range(8, 22),
        rnd() * Math.PI
      );
    }
  }
  for (let i = 0; i < 26; i++) {
    const ang = rnd() * Math.PI * 2;
    const rad = rnd.range(280, 900);
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad;
    const y = rnd.range(-4, 44);
    const n = 2 + Math.floor(rnd() * 3);
    const spread = rnd.range(28, 62);
    for (let p = 0; p < n; p++) {
      addPuff(
        x + rnd.range(-spread, spread),
        y + rnd.range(-2, 2),
        z + rnd.range(-spread, spread),
        rnd.range(14, 36),
        rnd.range(4, 9),
        rnd.range(14, 36),
        rnd() * Math.PI
      );
    }
  }
  clouds.instanceMatrix.needsUpdate = true;
  group.add(clouds);

  scene.fog = new THREE.Fog(0xdcecf6, 190, 1250); // soft spring haze

  let time = 0;
  const update = (dt) => {
    time += dt;
    seaMat.uniforms.time.value = time;
    clouds.position.x += 0.6 * dt;
    if (clouds.position.x > 120) clouds.position.x -= 120;
    sunLight.intensity = 3.02 + Math.sin(time * 0.7) * 0.04;
  };

  return { group, sun: sunLight, sunDirection: sunDir, sea, update };
}