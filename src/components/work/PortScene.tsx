'use client';
import { useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { THEME } from '@/config/theme';
import { tilt } from '@/lib/tilt';
import type { Quality } from '@/lib/quality';
import { buildStrip, paintFilm, type Strip } from '@/components/home/film';
import { clamp01, easeInOutCubic, easeOutCubic, makeBeam, makePost, setupEnvironment, type BeamObj, type Post } from '@/components/home/filmWorld';

export interface PortNav {
  /** posizione animata (in lavori) usata per far scorrere la pellicola sullo sfondo */
  pos: number;
  /** 0..1: ingresso (la camera esce dal fotogramma) */
  enter: number;
  /** colore del bagliore (sRGB 0..1), animato dal portfolio */
  acc: [number, number, number];
}

interface Props {
  covers: (string | null)[];
  accent: string;
  quality: Quality;
  nav: PortNav;
  onReady: () => void;
  onLowFps: () => void;
  watchFps: boolean;
}

const PTS_D = [[-46, 0, 6], [-20, 0.2, 0], [4, 0.5, -12], [22, 1.2, -34], [28, 2.4, -62], [14, 3.6, -92]];
const PTS_P = [[-34, 0, 8], [-14, 0.2, 2], [6, 0.4, -12], [20, 1, -34], [22, 2, -60], [10, 3, -88]];
const FRAC = 0.22;

const loadImg = (src: string) =>
  new Promise<HTMLImageElement | null>((res) => {
    const im = new Image();
    if (!src.startsWith('data:')) im.crossOrigin = 'anonymous';
    im.onload = () => res(im);
    im.onerror = () => res(null);
    im.src = src;
  });

function Content({ covers, accent, quality, nav, onReady, onLowFps, watchFps }: Props) {
  const { gl, scene, camera, size } = useThree();
  const st = useRef<{ strip?: Strip; cp?: THREE.Vector3; post?: Post | null; beam?: BeamObj }>({});
  const ready = useRef(false);
  const fps = useRef({ frames: 0, acc: 0, fired: false });
  const acc = useRef(new THREE.Color(accent));
  const par = useRef({ x: 0, y: 0, sx: 0, sy: 0 });
  const A = useRef(new THREE.Vector3());
  const B = useRef(new THREE.Vector3());

  useEffect(() => {
    let alive = true;
    const root = new THREE.Group();
    scene.add(root);
    const env = setupEnvironment(gl, scene, root);
    const phone = size.width / size.height < 0.8;
    const curve = new THREE.CatmullRomCurve3((phone ? PTS_P : PTS_D).map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, 'catmullrom', 0.5);
    const focusS = curve.getLength() * FRAC;
    const cp = curve.getPointAt(FRAC);
    st.current.cp = cp;
    const key = new THREE.SpotLight(0xfff0dc, 3000, 0, 0.34, 0.7, 1.3);
    key.position.set(cp.x - 3, cp.y + 40, cp.z + 8);
    key.target.position.copy(cp);
    const fill = new THREE.PointLight(0xffb060, 140, 60, 1.6);
    fill.position.set(cp.x + 8, cp.y - 3, cp.z + 14);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), new THREE.MeshStandardMaterial({ color: 0x0b0806, roughness: 0.3, metalness: 0.6 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -6.6;
    root.add(key, key.target, fill, floor);
    const beam = makeBeam(cp, quality, 64, 0.1);
    root.add(beam.group);
    st.current.beam = beam;
    let strip: Strip | null = null;
    (async () => {
      const imgs = await Promise.all(covers.slice(0, 5).map((c) => (c ? loadImg(c) : Promise.resolve(null))));
      if (!alive) return;
      await new Promise((r) => setTimeout(r, 0));
      const low = quality === 'low';
      const painted = paintFilm(
        5,
        (g, x, y, fw, fh, i) => {
          const im = imgs[i % Math.max(1, imgs.length)];
          if (im) {
            const s = Math.max(fw / im.width, fh / im.height);
            g.globalAlpha = 0.92;
            g.drawImage(im, x + (fw - im.width * s) / 2, y + (fh - im.height * s) / 2, im.width * s, im.height * s);
            g.globalAlpha = 1;
            g.globalCompositeOperation = 'soft-light';
            g.fillStyle = 'rgba(255,150,60,.5)';
            g.fillRect(x, y, fw, fh);
            g.globalCompositeOperation = 'source-over';
          } else {
            g.fillStyle = 'rgba(50,20,4,.28)';
            g.beginPath();
            g.moveTo(x, y + fh);
            g.lineTo(x + fw * 0.3, y + fh * 0.4);
            g.lineTo(x + fw * 0.6, y + fh * 0.75);
            g.lineTo(x + fw, y + fh * 0.35);
            g.lineTo(x + fw, y + fh);
            g.fill();
          }
        },
        { mm: low ? 22 : 40, lite: low, seed: 7 },
      );
      strip = buildStrip(curve, painted, { n: 5, focusIndex: 0, focusS, repeat: true, dimK: 0.35, lite: low, aniso: low ? 4 : gl.capabilities.getMaxAnisotropy() });
      root.add(strip.group);
      st.current.strip = strip;
    })();
    return () => {
      alive = false;
      scene.remove(root);
      strip?.dispose();
      beam.dispose();
      floor.geometry.dispose();
      (floor.material as THREE.Material).dispose();
      env.dispose();
      st.current = {};
    };
    // le copertine cambiano raramente: ricostruisce solo se cambia l'insieme
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, scene, quality, covers.join('|'), size.width > size.height]);

  useEffect(() => {
    if (quality !== 'high') return;
    let post: Post | null = null;
    try {
      post = makePost(gl, scene, camera, size.width, size.height);
      post.U.glow.value = 0;
      (post.bokeh.uniforms as unknown as { aperture: { value: number }; maxblur: { value: number } }).aperture.value = 0.0005;
      (post.bokeh.uniforms as unknown as { maxblur: { value: number } }).maxblur.value = 0.02;
    } catch (e) {
      console.warn('Post-processing non disponibile', e);
    }
    st.current.post = post;
    return () => {
      post?.dispose();
      st.current.post = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quality, gl, scene, camera]);

  useEffect(() => {
    st.current.post?.resize(size.width, size.height);
  }, [size]);

  useEffect(() => {
    if (!matchMedia('(pointer: fine)').matches) return;
    const mv = (e: PointerEvent) => {
      par.current.x = (e.clientX / innerWidth) * 2 - 1;
      par.current.y = (e.clientY / innerHeight) * 2 - 1;
    };
    window.addEventListener('pointermove', mv);
    return () => window.removeEventListener('pointermove', mv);
  }, []);

  useFrame((state, dt) => {
    const o = st.current;
    const cp = o.cp;
    if (!cp) return;
    const cam = camera as THREE.PerspectiveCamera;
    const aspect = size.width / size.height;
    const phone = aspect < 0.8;
    const e = easeOutCubic(clamp01(nav.enter));
    // pose: dall'interno del fotogramma (enter=0) alla visione d'insieme (enter=1)
    const c0 = A.current.set(cp.x + 2, cp.y + 2.4, cp.z + 14);
    const l0 = B.current.set(cp.x + 4, cp.y + 0.4, cp.z - 4);
    const c1 = phone ? new THREE.Vector3(cp.x + 5, cp.y + 3, cp.z + 30) : new THREE.Vector3(cp.x + 12, cp.y + 3.5, cp.z + 30);
    const l1 = phone ? new THREE.Vector3(cp.x + 5, cp.y + 0.5, cp.z - 10) : new THREE.Vector3(cp.x + 10, cp.y + 0.8, cp.z - 10);
    const n = easeInOutCubic(0); // il movimento tra lavori e' gia' nella posizione animata
    void n;
    const tx = tilt.active ? tilt.x : par.current.x;
    const ty = tilt.active ? tilt.y : par.current.y;
    par.current.sx += (tx - par.current.sx) * Math.min(1, dt * 3);
    par.current.sy += (ty - par.current.sy) * Math.min(1, dt * 3);
    cam.position.set(THREE.MathUtils.lerp(c0.x, c1.x, e) + par.current.sx * 1.6 * e, THREE.MathUtils.lerp(c0.y, c1.y, e) - par.current.sy * 0.6 * e, THREE.MathUtils.lerp(c0.z, c1.z, e));
    cam.lookAt(THREE.MathUtils.lerp(l0.x, l1.x, e), THREE.MathUtils.lerp(l0.y, l1.y, e), THREE.MathUtils.lerp(l0.z, l1.z, e));
    cam.fov = phone ? 50 : 38;
    cam.aspect = aspect;
    cam.updateProjectionMatrix();
    o.strip?.setOffset(nav.pos);
    acc.current.setRGB(nav.acc[0], nav.acc[1], nav.acc[2], THREE.SRGBColorSpace);
    const post = o.post;
    if (post) {
      post.U.acc.value = acc.current;
      post.U.expo.value = THREE.MathUtils.lerp(1.25, 0.75, clamp01(nav.enter * 1.4));
      post.U.grain.value = THREE.MathUtils.lerp(0.35, THEME.grade.grain, clamp01(nav.enter * 1.2));
      post.U.seed.value = Math.floor(state.clock.elapsedTime * 24) * 1.37 + 1;
      const bu = post.bokeh.uniforms as unknown as { focus: { value: number }; aperture: { value: number } };
      bu.focus.value = cam.position.distanceTo(cp);
      bu.aperture.value = THREE.MathUtils.lerp(0.0009, 0.0005, e);
      post.composer.render(dt);
    } else if (quality === 'high') gl.render(scene, camera);
    if (o.beam?.dust) o.beam.dust.position.y = Math.sin(state.clock.elapsedTime * 0.3) * 0.8;
    if (o.strip && !ready.current) {
      ready.current = true;
      onReady();
    }
    if (watchFps && !fps.current.fired && quality === 'high') {
      const s = fps.current;
      s.frames++;
      if (s.frames > 40) s.acc += dt;
      if (s.frames > 190) {
        s.fired = true;
        if ((s.frames - 40) / s.acc < 30) onLowFps();
      }
    }
  }, quality === 'high' ? 1 : 0);
  return null;
}

export default function PortScene(props: Props) {
  const low = props.quality === 'low';
  return (
    <Canvas
      dpr={low ? 1 : [1, 1.5]}
      gl={{ antialias: !low, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 0.9 }}
      camera={{ fov: 38, near: 0.1, far: 800, position: [0, 30, 90] }}
      style={{ touchAction: 'none' }}
    >
      <Content {...props} />
    </Canvas>
  );
}
