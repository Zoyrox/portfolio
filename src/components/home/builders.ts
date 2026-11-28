import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { THEME } from '@/config/theme';
import type { Quality } from '@/lib/quality';

const F = THEME.film;
const { height: HF, pitch: PF } = F;

const disposeObject = (o: THREE.Object3D) => {
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    m.geometry?.dispose?.();
    const mat = m.material as THREE.Material | THREE.Material[] | undefined;
    (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => {
      (x as THREE.MeshBasicMaterial).map?.dispose?.();
      x.dispose();
    });
  });
};
export { disposeObject };

// ---------------------------------------------------------------------------------------------
// PORTATILE: alluminio, tasti con legende, trackpad, cerniera, coperchio con schermo
// ---------------------------------------------------------------------------------------------
export function buildLaptop(screenTex: THREE.Texture) {
  const g = new THREE.Group();
  const alu = new THREE.MeshStandardMaterial({ color: 0x8a8680, metalness: 1, roughness: 0.38 });
  const aluDark = new THREE.MeshStandardMaterial({ color: 0x55524e, metalness: 1, roughness: 0.43 });
  const base = new THREE.Mesh(new RoundedBoxGeometry(32, 1.3, 22, 4, 0.6), alu);
  base.position.set(0, 0.65, 0);
  g.add(base);
  const deck = new THREE.Mesh(new RoundedBoxGeometry(29.6, 0.2, 19.4, 3, 0.1), aluDark);
  deck.position.set(0, 1.32, 0.3);
  g.add(deck);

  // tasti (istanziati)
  const rows = [
    Array(14).fill(2.0),
    Array(14).fill(2.0),
    [3.0, ...Array(11).fill(2.0), 3.0],
    [3.4, ...Array(10).fill(2.0), 3.4],
    [2.3, 2.3, 2.3, 2.3, 9.6, 2.3, 2.3, 2.3, 2.3],
  ];
  const rowZ0 = -8.0;
  const pitch = 2.08;
  const keyDefs: { x: number; z: number; w: number; h: number; row: number }[] = [];
  rows.forEach((r, ri) => {
    const total = r.reduce((a: number, b: number) => a + b + 0.08, 0);
    let x = -total / 2;
    r.forEach((w: number) => {
      keyDefs.push({ x: x + w / 2, z: rowZ0 + ri * pitch, w, h: ri === 0 ? 1.5 : 1.95, row: ri });
      x += w + 0.08;
    });
  });
  const keys = new THREE.InstancedMesh(
    new RoundedBoxGeometry(1, 0.5, 1, 2, 0.14),
    new THREE.MeshStandardMaterial({ color: 0x0d0d0f, roughness: 0.5, metalness: 0.1 }),
    keyDefs.length,
  );
  const m4 = new THREE.Matrix4();
  keyDefs.forEach((k, i) => {
    m4.compose(new THREE.Vector3(k.x, 1.68, k.z), new THREE.Quaternion(), new THREE.Vector3(k.w, 1, k.h));
    keys.setMatrixAt(i, m4);
  });
  g.add(keys);

  // legende dei tasti
  const lc = document.createElement('canvas');
  lc.width = 1480;
  lc.height = 650;
  const lg = lc.getContext('2d')!;
  lg.fillStyle = '#cfc7b8';
  lg.textAlign = 'center';
  lg.textBaseline = 'middle';
  const txt = [
    'esc F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12 ⏻',
    '` 1 2 3 4 5 6 7 8 9 0 - = ⌫',
    'tab Q W E R T Y U I O P [ ] \\',
    "caps A S D F G H J K L ; ' ⏎",
    'shift Z X C V B N M , . / shift',
    '',
  ].map((s) => s.split(' '));
  const first: Record<number, number> = {};
  keyDefs.forEach((k, i) => {
    if (first[k.row] === undefined) first[k.row] = i;
    const t = txt[k.row][i - first[k.row]] ?? '';
    lg.font = t.length > 2 ? '700 15px sans-serif' : '700 23px sans-serif';
    lg.fillText(t, (k.x + 14.8) * 50, (k.z + 9.0) * 50);
  });
  const lt = new THREE.CanvasTexture(lc);
  lt.colorSpace = THREE.SRGBColorSpace;
  lt.anisotropy = 8;
  const legends = new THREE.Mesh(
    new THREE.PlaneGeometry(29.6, 13),
    new THREE.MeshBasicMaterial({ map: lt, transparent: true, opacity: 0.8, depthWrite: false }),
  );
  legends.rotation.x = -Math.PI / 2;
  legends.position.set(0, 1.945, rowZ0 + 5.5);
  g.add(legends);

  const tp = new THREE.Mesh(
    new RoundedBoxGeometry(12.4, 0.1, 7.6, 2, 0.3),
    new THREE.MeshStandardMaterial({ color: 0x7e7b76, metalness: 1, roughness: 0.28 }),
  );
  tp.position.set(0, 1.44, 7.0);
  g.add(tp);

  const hinge = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.55, 28, 20),
    new THREE.MeshStandardMaterial({ color: 0x1b1a19, metalness: 0.9, roughness: 0.35 }),
  );
  hinge.rotation.z = Math.PI / 2;
  hinge.position.set(0, 1.45, -10.7);
  g.add(hinge);

  // coperchio aperto a 104 gradi
  const lid = new THREE.Group();
  lid.position.set(0, 1.45, -10.9);
  const lidBody = new THREE.Mesh(new RoundedBoxGeometry(32, 0.55, 21.4, 4, 0.25), alu);
  lidBody.position.set(0, 0, 10.7);
  lid.add(lidBody);
  lid.rotation.x = -THREE.MathUtils.degToRad(104);
  const bezel = new THREE.Mesh(
    new THREE.PlaneGeometry(30.8, 20.4),
    new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.2, metalness: 0.3 }),
  );
  bezel.rotation.x = Math.PI / 2;
  bezel.position.set(0, -0.285, 10.7);
  lid.add(bezel);
  const screenMat = new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false, color: 0xc8c0b4 });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(28.6, 17.9), screenMat);
  screen.rotation.x = Math.PI / 2;
  screen.position.set(0, -0.292, 10.9);
  lid.add(screen);
  g.add(lid);

  return { group: g, screenMat };
}

// ---------------------------------------------------------------------------------------------
// PELLICOLA: nastro curvo e ondulato. Il fotogramma centrale e' il piu' vicino, gli altri si attenuano.
// ---------------------------------------------------------------------------------------------
const filmPoint = (th: number) => {
  const x = F.R * Math.sin(th);
  return new THREE.Vector3(x, F.y + F.A * Math.sin(x * F.k + F.ph) + F.tilt * x, F.z - F.R * (1 - Math.cos(th)));
};

export function buildFilm(tex: THREE.Texture, quality: Quality) {
  const NU = quality === 'low' ? 180 : 360;
  const NV = quality === 'low' ? 4 : 10;
  const pos: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i <= NU; i++) {
    const th = -F.TH + (2 * F.TH * i) / NU;
    const c = filmPoint(th);
    const T = filmPoint(th + 0.002).sub(filmPoint(th - 0.002)).normalize();
    const N0 = new THREE.Vector3().crossVectors(T, up).normalize();
    const B = new THREE.Vector3().crossVectors(N0, T).normalize();
    const s = F.R * th;
    const u = (s + 0.5 * PF) / (5 * PF);
    const d = Math.abs(s) / PF;
    // fotogramma centrale piu' luminoso, gli altri attenuati
    const dim = 0.3 + 0.88 * Math.exp(-d * d * 0.9);
    for (let j = 0; j <= NV; j++) {
      const v = j / NV;
      const p = c.clone().addScaledVector(B, (v - 0.5) * HF);
      pos.push(p.x - 0, p.y - F.y, p.z - F.z);
      uv.push(u, v);
      col.push(dim, dim, dim);
    }
  }
  for (let i = 0; i < NU; i++)
    for (let j = 0; j < NV; j++) {
      const a = i * (NV + 1) + j;
      const b = a + 1;
      const c = a + NV + 1;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  const mat = new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, F.y, F.z);
  mesh.renderOrder = 5;
  mesh.frustumCulled = false;
  return { mesh, mat };
}

/** Offset in fotogrammi (0 = centro) del punto colpito dal raggio; null se non colpisce la pellicola. */
export function hitFilm(mesh: THREE.Mesh, camera: THREE.Camera, ndc: THREE.Vector2, pos: number): number | null {
  const rc = new THREE.Raycaster();
  rc.setFromCamera(ndc, camera);
  const hit = rc.intersectObject(mesh, false)[0];
  if (!hit) return null;
  const x = hit.point.x;
  const th = Math.asin(THREE.MathUtils.clamp(x / F.R, -1, 1));
  const s = F.R * th;
  const k = Math.round(pos + s / PF);
  return k - Math.round(pos);
}

// ---------------------------------------------------------------------------------------------
// FARO TEATRALE: cono di luce bianca a piombo + macchia sul fotogramma centrale + polvere nel fascio
// ---------------------------------------------------------------------------------------------
export function buildSpotlight(quality: Quality) {
  const g = new THREE.Group();
  const fy = F.y + F.A * Math.sin(F.ph);
  const fz = F.z;
  const top = 78;
  const hgt = top - fy;
  const coneMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uOp: { value: THEME.spotlight.opacity }, uBot: { value: fy }, uH: { value: hgt } },
    vertexShader: `varying vec3 vN; varying vec3 vV; varying float vH; uniform float uBot,uH;
      void main(){ vec4 wp = modelMatrix*vec4(position,1.0); vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition-wp.xyz); vH = (wp.y-uBot)/uH; gl_Position = projectionMatrix*viewMatrix*wp; }`,
    fragmentShader: `uniform float uOp; varying vec3 vN; varying vec3 vV; varying float vH;
      void main(){ float f = pow(abs(dot(normalize(vN),normalize(vV))),1.5); float fb = smoothstep(0.0,0.16,vH); float ft = mix(0.5,1.0,smoothstep(0.0,1.0,vH));
        gl_FragColor = vec4(vec3(1.0,.97,.9), uOp*f*fb*ft); }`,
  });
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 7.4, hgt, 56, 1, true), coneMat);
  cone.position.set(0, fy + hgt / 2, fz);
  cone.renderOrder = 6;
  cone.raycast = () => {};
  g.add(cone);

  // macchia di luce sul fotogramma
  const pc = document.createElement('canvas');
  pc.width = pc.height = 256;
  const p2 = pc.getContext('2d')!;
  const rg = p2.createRadialGradient(128, 75, 5, 128, 115, 125);
  rg.addColorStop(0, 'rgba(255,248,232,.95)');
  rg.addColorStop(0.45, 'rgba(255,240,215,.35)');
  rg.addColorStop(1, 'rgba(255,240,215,0)');
  p2.fillStyle = rg;
  p2.fillRect(0, 0, 256, 256);
  const poolMat = new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(pc),
    transparent: true,
    opacity: THEME.spotlight.pool,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(13, 11), poolMat);
  pool.position.set(0, fy + 0.2, fz + 0.7);
  pool.renderOrder = 7;
  pool.raycast = () => {};
  g.add(pool);

  // polvere nel fascio (solo qualita' alta)
  let dust: THREE.Points | null = null;
  if (quality === 'high') {
    const N = 70;
    const pp = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const y = fy + Math.random() * hgt * 0.8;
      const t = (y - fy) / hgt;
      const r = (7.4 - 4.8 * t) * Math.sqrt(Math.random());
      const a = Math.random() * Math.PI * 2;
      pp[i * 3] = Math.cos(a) * r;
      pp[i * 3 + 1] = y;
      pp[i * 3 + 2] = fz + Math.sin(a) * r;
    }
    const dg = new THREE.BufferGeometry();
    dg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
    dust = new THREE.Points(
      dg,
      new THREE.PointsMaterial({ color: 0xfff3dc, size: 0.22, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
    );
    dust.raycast = () => {};
    g.add(dust);
  }
  return { group: g, coneMat, poolMat, dust };
}
