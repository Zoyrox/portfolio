// Pellicola 35 mm realistica: proporzioni reali (135), perforazioni con bordo in rilievo, codici di bordo,
// normal map, rugosita', spessore, curvatura trasversale e bagliore in controluce.
import * as THREE from 'three';

export const F = { w: 35, pitch: 38, fw: 36, fh: 24, perfP: 4.75, perfW: 2.8, perfH: 1.98, perfEdge: 2.0 };
/** scala millimetri -> unita' di scena */
export const S = 12 / 35;
export const PITCH = F.pitch * S;
export const WIDTH = F.w * S;

const rnd = (seed: number) => {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};

export interface Painted {
  color: HTMLCanvasElement;
  alpha: HTMLCanvasElement;
  height: HTMLCanvasElement | null;
  rough: HTMLCanvasElement | null;
  glow: HTMLCanvasElement;
  W: number;
  H: number;
}

export type DrawFrame = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, i: number) => void;

const rr = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
};

interface PaintOpts {
  mm?: number; // pixel per millimetro (40 = alta qualita', 22 = ridotta)
  seed?: number;
  code?: string;
  lite?: boolean;
}

/** Disegna n fotogrammi su una pellicola; drawFrame disegna il contenuto della finestra i. */
export function paintFilm(n: number, drawFrame: DrawFrame, { mm = 40, seed = 3, code = 'VINTAGE 400', lite = false }: PaintOpts = {}): Painted {
  const W = Math.round(n * F.pitch * mm);
  const H = Math.round(F.w * mm);
  const R = rnd(seed);
  const mk = () => {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    return c;
  };
  const color = mk();
  const alpha = mk();
  const glow = mk();
  const height = lite ? null : mk();
  const rough = lite ? null : mk();
  const g = color.getContext('2d')!;
  const ga = alpha.getContext('2d')!;
  const gg = glow.getContext('2d')!;
  const gh = height?.getContext('2d') ?? null;
  const gr = rough?.getContext('2d') ?? null;

  g.fillStyle = 'rgb(152,72,20)';
  g.fillRect(0, 0, W, H);
  const edge = g.createLinearGradient(0, 0, 0, H);
  edge.addColorStop(0, 'rgba(60,25,6,.55)');
  edge.addColorStop(0.12, 'rgba(60,25,6,0)');
  edge.addColorStop(0.88, 'rgba(60,25,6,0)');
  edge.addColorStop(1, 'rgba(60,25,6,.55)');
  g.fillStyle = edge;
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 40; i++) {
    const x = R() * W;
    const w = (200 + R() * 900) * (mm / 40);
    const q = g.createLinearGradient(x, 0, x + w, 0);
    q.addColorStop(0, 'rgba(255,170,80,0)');
    q.addColorStop(0.5, `rgba(255,170,80,${0.03 + R() * 0.05})`);
    q.addColorStop(1, 'rgba(255,170,80,0)');
    g.fillStyle = q;
    g.fillRect(x, 0, w, H);
  }
  ga.fillStyle = '#fff';
  ga.fillRect(0, 0, W, H);
  gg.fillStyle = '#000';
  gg.fillRect(0, 0, W, H);
  if (gh) {
    gh.fillStyle = 'rgb(128,128,128)';
    gh.fillRect(0, 0, W, H);
  }
  if (gr) {
    gr.fillStyle = 'rgb(86,86,86)';
    gr.fillRect(0, 0, W, H);
  }

  for (let i = 0; i < n; i++) {
    const x0 = i * F.pitch * mm;
    const fx = x0 + 1 * mm;
    const fy = 5.5 * mm;
    const fw = F.fw * mm;
    const fh = F.fh * mm;
    g.save();
    rr(g, fx, fy, fw, fh, 0.35 * mm);
    g.clip();
    const wgr = g.createLinearGradient(fx, fy, fx + fw, fy + fh);
    wgr.addColorStop(0, 'rgba(236,150,52,.78)');
    wgr.addColorStop(0.5, 'rgba(214,122,34,.72)');
    wgr.addColorStop(1, 'rgba(176,86,22,.78)');
    g.fillStyle = wgr;
    g.fillRect(fx, fy, fw, fh);
    drawFrame(g, fx, fy, fw, fh, i);
    g.restore();
    gg.save();
    rr(gg, fx, fy, fw, fh, 0.35 * mm);
    gg.clip();
    gg.fillStyle = 'rgba(255,150,50,.9)';
    gg.fillRect(fx, fy, fw, fh);
    gg.restore();
    g.fillStyle = 'rgba(70,28,6,.5)';
    g.fillRect(x0 + F.pitch * mm - 1.2 * mm, 5.5 * mm, 1.2 * mm, fh);
    if (gr) {
      gr.fillStyle = 'rgb(54,54,54)';
      gr.fillRect(fx, fy, fw, fh);
    }
    for (let k = 0; k < 8; k++)
      for (const top of [true, false]) {
        const px = x0 + (k + 0.5) * (F.pitch / 8) * mm - (F.perfW * mm) / 2;
        const py = (top ? F.perfEdge : F.w - F.perfEdge - F.perfH) * mm;
        const pw = F.perfW * mm;
        const ph = F.perfH * mm;
        const r0 = 0.28 * mm;
        ga.fillStyle = '#000';
        rr(ga, px, py, pw, ph, r0);
        ga.fill();
        if (gh)
          for (let q = 0; q < 5; q++) {
            const v = 150 + q * 14;
            gh.strokeStyle = `rgba(${v},${v},${v},${0.55 - q * 0.09})`;
            gh.lineWidth = (3 + q * 3) * (mm / 40);
            rr(gh, px - 3, py - 3, pw + 6, ph + 6, r0 + 3);
            gh.stroke();
          }
        if (gr) {
          gr.strokeStyle = 'rgba(150,150,150,.6)';
          gr.lineWidth = 8 * (mm / 40);
          rr(gr, px - 4, py - 4, pw + 8, ph + 8, r0 + 4);
          gr.stroke();
        }
      }
    // stampa di bordo
    g.save();
    g.shadowColor = 'rgba(255,190,90,.7)';
    g.shadowBlur = 6;
    g.fillStyle = 'rgba(255,196,96,.95)';
    g.font = `700 ${1.35 * mm}px monospace`;
    g.fillText(`${code} ▸ ${5063 + i}`, x0 + 2 * mm, 1.55 * mm);
    g.font = `700 ${1.6 * mm}px monospace`;
    g.fillText(`${i + 1}`, x0 + 7.2 * mm, (F.w - 0.35) * mm);
    g.fillText(`${i + 1}A`, x0 + 28.6 * mm, (F.w - 0.35) * mm);
    g.fillText('▸', x0 + 3.5 * mm, (F.w - 0.35) * mm);
    g.fillText('▸', x0 + 34 * mm, (F.w - 0.35) * mm);
    g.restore();
    g.fillStyle = 'rgba(255,200,110,.9)';
    for (let b = 0; b < 46; b++) {
      const bw = (R() > 0.5 ? 0.35 : 0.18) * mm;
      g.fillRect(x0 + (12 + b * 0.42) * mm, 30.5 * mm, bw, 1.8 * mm);
    }
    for (let q = 0; q < 9; q++) {
      g.fillStyle = R() > 0.5 ? 'rgba(255,205,120,.95)' : 'rgba(80,32,8,.9)';
      g.fillRect(x0 + (23.3 + q * 0.55) * mm, 3.9 * mm, 0.5 * mm, 0.55 * mm);
    }
  }
  // graffi, polvere, impronte
  const scr = lite ? 60 : 160;
  for (let i = 0; i < scr; i++) {
    const x = R() * W;
    const y0 = R() * H;
    g.strokeStyle = `rgba(255,235,200,${R() * 0.22})`;
    g.lineWidth = (0.4 + R() * 1.6) * (mm / 40);
    g.beginPath();
    g.moveTo(x, y0);
    g.lineTo(x + (R() - 0.5) * 14, Math.min(H, y0 + (40 + R() * 500) * (mm / 40)));
    g.stroke();
    if (gr) {
      gr.strokeStyle = 'rgb(190,190,190)';
      gr.lineWidth = 1.2;
      gr.beginPath();
      gr.moveTo(x, y0);
      gr.lineTo(x + 6, y0 + 120 * (mm / 40));
      gr.stroke();
    }
  }
  for (let i = 0; i < (lite ? 400 : 1200); i++) {
    g.fillStyle = `rgba(255,222,160,${R() * 0.4})`;
    g.fillRect(R() * W, R() * H, 1 + R() * 3.5, 1 + R() * 3.5);
  }
  if (gr)
    for (let i = 0; i < 14; i++) {
      const x = R() * W;
      const y = R() * H;
      const r = (40 + R() * 90) * (mm / 40);
      const q = gr.createRadialGradient(x, y, 0, x, y, r);
      q.addColorStop(0, 'rgba(210,210,210,.5)');
      q.addColorStop(1, 'rgba(210,210,210,0)');
      gr.fillStyle = q;
      gr.fillRect(x - r, y - r, r * 2, r * 2);
    }
  return { color, alpha, height, rough, glow, W, H };
}

/** normal map dalla mappa delle altezze (Sobel) */
export function normalFromHeight(hc: HTMLCanvasElement, strength = 2.4): HTMLCanvasElement {
  const W = hc.width;
  const H = hc.height;
  const src = hc.getContext('2d')!.getImageData(0, 0, W, H).data;
  const g = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) g[i] = src[i * 4];
  const out = document.createElement('canvas');
  out.width = W;
  out.height = H;
  const og = out.getContext('2d')!;
  const im = og.createImageData(W, H);
  const d = im.data;
  const k = strength / 255;
  for (let y = 0; y < H; y++) {
    const y0 = (y > 0 ? y - 1 : 0) * W;
    const y1 = y * W;
    const y2 = (y < H - 1 ? y + 1 : H - 1) * W;
    for (let x = 0; x < W; x++) {
      const xl = x > 0 ? x - 1 : 0;
      const xr = x < W - 1 ? x + 1 : W - 1;
      const dx = g[y0 + xr] + 2 * g[y1 + xr] + g[y2 + xr] - (g[y0 + xl] + 2 * g[y1 + xl] + g[y2 + xl]);
      const dy = g[y2 + xl] + 2 * g[y2 + x] + g[y2 + xr] - (g[y0 + xl] + 2 * g[y0 + x] + g[y0 + xr]);
      let nx = -dx * k;
      let ny = dy * k;
      const l = Math.sqrt(nx * nx + ny * ny + 1);
      nx /= l;
      ny /= l;
      const nz = 1 / l;
      const i = (y1 + x) * 4;
      d[i] = (nx * 0.5 + 0.5) * 255;
      d[i + 1] = (ny * 0.5 + 0.5) * 255;
      d[i + 2] = (nz * 0.5 + 0.5) * 255;
      d[i + 3] = 255;
    }
  }
  og.putImageData(im, 0, 0);
  return out;
}

const mkTex = (c: HTMLCanvasElement, srgb: boolean, aniso: number, repeat: boolean) => {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.anisotropy = aniso;
  return t;
};

export interface StripOpts {
  n: number;
  focusIndex?: number;
  focusS?: number;
  repeat?: boolean;
  dimK?: number;
  NU?: number;
  NV?: number;
  curl?: number;
  wave?: number;
  lite?: boolean;
  aniso?: number;
}

export interface Strip {
  group: THREE.Group;
  mesh: THREE.Mesh;
  maps: THREE.Texture[];
  total: number;
  setOffset: (frames: number) => void;
  dispose: () => void;
}

/** Costruisce il nastro lungo una curva. focusS = ascissa curvilinea del fotogramma in primo piano. */
export function buildStrip(curve: THREE.Curve<THREE.Vector3>, painted: Painted, o: StripOpts): Strip {
  const { n, focusIndex = 0, focusS = 0, repeat = true, dimK = 0.55, lite = false, aniso = 8 } = o;
  const NU = o.NU ?? (lite ? 320 : 700);
  const NV = o.NV ?? (lite ? 8 : 16);
  const curl = o.curl ?? 0.55;
  const wave = o.wave ?? 0.05;
  const total = curve.getLength();
  const map = mkTex(painted.color, true, aniso, repeat);
  const alphaMap = mkTex(painted.alpha, false, aniso, repeat);
  const glowMap = mkTex(painted.glow, true, aniso, repeat);
  const maps: THREE.Texture[] = [map, alphaMap, glowMap];
  let nMap: THREE.Texture | null = null;
  let rMap: THREE.Texture | null = null;
  if (painted.height && painted.rough) {
    nMap = mkTex(normalFromHeight(painted.height), false, aniso, repeat);
    rMap = mkTex(painted.rough, false, aniso, repeat);
    maps.push(nMap, rMap);
  }
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const fr: { c: THREE.Vector3; B: THREE.Vector3; N: THREE.Vector3 }[] = [];
  for (let i = 0; i <= NU; i++) {
    const t = i / NU;
    const s = t * total;
    const c = curve.getPointAt(t);
    const T = curve.getTangentAt(t).normalize();
    const B = up.clone().applyAxisAngle(T, Math.sin(s * 0.09) * wave).normalize();
    const N = new THREE.Vector3().crossVectors(T, B).normalize();
    const u = (s - focusS) / PITCH / n + (focusIndex + 0.5) / n;
    const d = Math.abs(s - focusS) / PITCH;
    const dim = 0.2 + 1.0 * Math.exp(-d * d * dimK);
    fr.push({ c, B, N });
    for (let j = 0; j <= NV; j++) {
      const v = j / NV;
      const w = (v - 0.5) * 2;
      const p = c.clone().addScaledVector(B, (v - 0.5) * WIDTH).addScaledVector(N, -curl * w * w);
      pos.push(p.x, p.y, p.z);
      nor.push(N.x, N.y, N.z);
      uv.push(u, v);
      col.push(dim, dim, dim);
    }
  }
  const stride = NV + 1;
  for (let i = 0; i < NU; i++)
    for (let j = 0; j < NV; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  const mat: THREE.Material = lite
    ? new THREE.MeshStandardMaterial({ map, alphaMap, transparent: true, side: THREE.DoubleSide, vertexColors: true, roughness: 0.45, metalness: 0, envMapIntensity: 1.2, depthWrite: false, alphaTest: 0.02 })
    : new THREE.MeshPhysicalMaterial({
        map,
        alphaMap,
        transparent: true,
        side: THREE.DoubleSide,
        vertexColors: true,
        normalMap: nMap,
        normalScale: new THREE.Vector2(1.4, 1.4),
        roughness: 1,
        roughnessMap: rMap,
        metalness: 0,
        clearcoat: 0.7,
        clearcoatRoughness: 0.28,
        ior: 1.52,
        envMapIntensity: 1.5,
        depthWrite: false,
        alphaTest: 0.02,
      });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 2;
  mesh.frustumCulled = false;
  const gmat = new THREE.MeshBasicMaterial({ map: glowMap, alphaMap, transparent: true, side: THREE.DoubleSide, vertexColors: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.32, fog: false });
  const glowMesh = new THREE.Mesh(geo, gmat);
  glowMesh.renderOrder = 3;
  glowMesh.frustumCulled = false;
  const group = new THREE.Group();
  group.add(mesh, glowMesh);
  // spessore: due bordi laterali
  const thick = 0.05;
  const edgeGeos: THREE.BufferGeometry[] = [];
  for (const side of [0, 1]) {
    const p: number[] = [];
    const ix: number[] = [];
    fr.forEach((f, i) => {
      const base = f.c.clone().addScaledVector(f.B, (side - 0.5) * WIDTH).addScaledVector(f.N, -curl);
      const a = base.clone().addScaledVector(f.N, thick / 2);
      const b = base.clone().addScaledVector(f.N, -thick / 2);
      p.push(a.x, a.y, a.z, b.x, b.y, b.z);
      if (i < NU) {
        const k = i * 2;
        ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
      }
    });
    const g2 = new THREE.BufferGeometry();
    g2.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g2.setIndex(ix);
    g2.computeVertexNormals();
    edgeGeos.push(g2);
  }
  const emat = new THREE.MeshStandardMaterial({ color: 0x7a3a12, roughness: 0.45, metalness: 0.1, side: THREE.DoubleSide });
  edgeGeos.forEach((g2) => {
    const m = new THREE.Mesh(g2, emat);
    m.frustumCulled = false;
    group.add(m);
  });
  const setOffset = (frames: number) => {
    const o2 = (((frames / n) % 1) + 1) % 1;
    maps.forEach((m) => (m.offset.x = o2));
  };
  const dispose = () => {
    geo.dispose();
    edgeGeos.forEach((g2) => g2.dispose());
    mat.dispose();
    gmat.dispose();
    emat.dispose();
    maps.forEach((m) => m.dispose());
  };
  return { group, mesh, maps, total, setOffset, dispose };
}
