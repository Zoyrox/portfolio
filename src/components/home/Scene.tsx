'use client';
import { useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { THEME, VOICES } from '@/config/theme';
import { fx } from '@/lib/fx';
import { tilt } from '@/lib/tilt';
import type { Quality } from '@/lib/quality';
import { loadIconImage } from '@/icons/icons';
import { Carousel, mod } from './carousel';
import { buildStrip, paintFilm, PITCH, type Strip } from './film';
import { clamp01, easeInCubic, makeBeam, makePost, setupEnvironment, type BeamObj, type Post } from './filmWorld';

interface Props {
  car: Carousel;
  quality: Quality;
  /** se true, in caso di fps bassi chiede di scendere a qualita' ridotta */
  watchFps: boolean;
  onLowFps: () => void;
  onReady: () => void;
}

const DESK_PTS = [[-44, 0, 12], [-16, 0.2, 8], [8, 0.6, -4], [24, 1.4, -26], [28, 2.6, -54], [14, 3.8, -84], [-8, 5, -112]];
const PHONE_PTS = [[-40, 0, 12], [-15, 0.2, 7], [7, 0.6, -4], [22, 1.3, -24], [26, 2.4, -50], [13, 3.6, -80], [-8, 4.8, -108]];
const FOCUS_FRAC = 0.2;

// pose della camera relative al fotogramma in primo piano (cp)
const POSE_DESK = { pos: new THREE.Vector3(8, 4.2, 36), look: new THREE.Vector3(7.5, -0.9, -10), fov: 38 };
const POSE_PHONE = { pos: new THREE.Vector3(2.2, 3.2, 33), look: new THREE.Vector3(3.4, -0.9, -14), fov: 50 };
const POSE_DOLLY = { pos: new THREE.Vector3(0.8, 0.5, 8.6), look: new THREE.Vector3(0, 0, 0) };

function Content({ car, quality, watchFps, onLowFps, onReady }: Props) {
  const { gl, scene, camera, size } = useThree();
  const st = useRef<{ strip?: Strip; cp?: THREE.Vector3; beam?: BeamObj; post?: Post | null; key?: THREE.SpotLight; fill?: THREE.PointLight }>({});
  const fps = useRef({ frames: 0, acc: 0, fired: false });
  const ready = useRef(false);
  const par = useRef({ x: 0, y: 0, sx: 0, sy: 0 });
  const accent = useRef(new THREE.Color());
  const tmp = useRef(new THREE.Color());
  const vA = useRef(new THREE.Vector3());
  const vB = useRef(new THREE.Vector3());

  useEffect(() => {
    let alive = true;
    const root = new THREE.Group();
    scene.add(root);
    const env = setupEnvironment(gl, scene, root);
    const phone = size.width / size.height < 0.8;
    const curve = new THREE.CatmullRomCurve3((phone ? PHONE_PTS : DESK_PTS).map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, 'catmullrom', 0.5);
    const focusS = curve.getLength() * FOCUS_FRAC;
    const cp = curve.getPointAt(FOCUS_FRAC);
    st.current.cp = cp;
    let strip: Strip | null = null;

    // luci
    const key = new THREE.SpotLight(0xfff0dc, 3000, 0, 0.3, 0.65, 1.3);
    key.position.set(cp.x - 3, cp.y + 42, cp.z + 6);
    key.target.position.copy(cp);
    const fill = new THREE.PointLight(0xffb060, 160, 60, 1.6);
    fill.position.set(cp.x + 10, cp.y - 3, cp.z + 14);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), new THREE.MeshStandardMaterial({ color: 0x0b0806, roughness: 0.3, metalness: 0.6 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -6.6;
    root.add(key, key.target, fill, floor);
    const beam = makeBeam(cp, quality);
    root.add(beam.group);
    st.current.beam = beam;
    st.current.key = key;
    st.current.fill = fill;

    (async () => {
      const icons = await Promise.all(VOICES.map((v) => loadIconImage(v.icon, '#120904', '#d28a2e')));
      if (!alive) return;
      await new Promise((r) => setTimeout(r, 0)); // lascia respirare l'interfaccia
      const low = quality === 'low';
      const painted = paintFilm(
        5,
        (g, x, y, fw, fh, i) => {
          g.save();
          g.filter = 'none';
          g.fillStyle = 'rgba(50,20,4,.30)';
          g.beginPath();
          g.moveTo(x, y + fh);
          g.lineTo(x + fw * (0.25 + 0.08 * i), y + fh * 0.35);
          g.lineTo(x + fw * 0.68, y + fh * 0.74);
          g.lineTo(x + fw, y + fh * (0.3 + 0.08 * (i % 3)));
          g.lineTo(x + fw, y + fh);
          g.fill();
          g.restore();
          const s = fh * 0.74;
          g.save();
          g.shadowColor = 'rgba(255,205,130,.35)';
          g.shadowBlur = fh * 0.04;
          g.drawImage(icons[i], x + fw / 2 - s / 2, y + fh / 2 - s / 2, s, s);
          g.restore();
        },
        { mm: low ? 22 : 40, lite: low },
      );
      strip = buildStrip(curve, painted, { n: 5, focusIndex: 0, focusS, repeat: true, dimK: 0.55, lite: low, aniso: low ? 4 : gl.capabilities.getMaxAnisotropy() });
      root.add(strip.group);
      st.current.strip = strip;
      car.hit = (cx, cy) => {
        if (!st.current.strip) return null;
        const r = gl.domElement.getBoundingClientRect();
        const x = ((cx - r.left) / r.width) * 2 - 1;
        const y = -(((cy - r.top) / r.height) * 2 - 1);
        if (x < -1 || x > 1 || y < -1 || y > 1) return null;
        const rc = new THREE.Raycaster();
        rc.setFromCamera(new THREE.Vector2(x, y), camera);
        const hit = rc.intersectObject(st.current.strip.mesh, false)[0];
        if (!hit || !hit.uv) return null;
        const s = (hit.uv.x - 0.5 / 5) * PITCH * 5 + focusS; // ascissa curvilinea del punto colpito
        const k = Math.round(car.pos + (s - focusS) / PITCH);
        const d = k - Math.round(car.pos);
        return Math.abs(d) <= 3 ? d : null;
      };
    })();

    return () => {
      alive = false;
      car.hit = undefined;
      scene.remove(root);
      strip?.dispose();
      beam.dispose();
      floor.geometry.dispose();
      (floor.material as THREE.Material).dispose();
      env.dispose();
      st.current = {};
    };
  }, [gl, scene, camera, quality, car, size.width, size.height]);

  useEffect(() => {
    if (quality !== 'high') return;
    let post: Post | null = null;
    try {
      post = makePost(gl, scene, camera, size.width, size.height);
      post.U.glow.value = 0; // il bagliore colorato e' gia' sovrapposto in CSS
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
    const cam = camera as THREE.PerspectiveCamera;
    if (!cp) return;
    const aspect = size.width / size.height;
    const tt = THREE.MathUtils.clamp((aspect - 0.7) / 0.6, 0, 1);
    const d = easeInCubic(clamp01(fx.dolly));
    // pose di riposo (interpolata tra telefono e desktop) e tuffo nel fotogramma
    const p0 = vA.current.lerpVectors(POSE_PHONE.pos, POSE_DESK.pos, tt);
    const l0 = vB.current.lerpVectors(POSE_PHONE.look, POSE_DESK.look, tt);
    const gx = tilt.active ? tilt.x : par.current.x;
    const gy = tilt.active ? tilt.y : par.current.y;
    par.current.sx += (gx - par.current.sx) * Math.min(1, dt * 3);
    par.current.sy += (gy - par.current.sy) * Math.min(1, dt * 3);
    const sway = Math.sin(state.clock.elapsedTime * 0.35) * 0.18;
    const px = (par.current.sx * 1.4 + sway) * (1 - d);
    cam.position.set(cp.x + THREE.MathUtils.lerp(p0.x + px, POSE_DOLLY.pos.x, d), cp.y + THREE.MathUtils.lerp(p0.y - par.current.sy * 0.5, POSE_DOLLY.pos.y, d), cp.z + THREE.MathUtils.lerp(p0.z, POSE_DOLLY.pos.z, d));
    cam.lookAt(cp.x + THREE.MathUtils.lerp(l0.x, POSE_DOLLY.look.x, d), cp.y + THREE.MathUtils.lerp(l0.y, POSE_DOLLY.look.y, d), cp.z + THREE.MathUtils.lerp(l0.z, POSE_DOLLY.look.z, d));
    cam.fov = THREE.MathUtils.lerp(POSE_PHONE.fov, POSE_DESK.fov, tt);
    cam.aspect = aspect;
    cam.updateProjectionMatrix();

    const p = car.pos;
    o.strip?.setOffset(p);
    const i0 = Math.floor(p);
    accent.current.set(VOICES[mod(i0)].color).lerp(tmp.current.set(VOICES[mod(i0 + 1)].color), p - i0);

    const boost = fx.boost;
    if (o.beam) {
      o.beam.mat.uniforms.uOp.value = THEME.spotlight.opacity * (1 + boost * 2);
      if (o.beam.dust) o.beam.dust.position.y = Math.sin(state.clock.elapsedTime * 0.3) * 0.8;
    }
    if (o.key) o.key.intensity = 3000 * (1 + boost * 0.6);
    const post = o.post;
    if (post) {
      post.U.acc.value = accent.current;
      post.U.flick.value = fx.flicker;
      post.U.expo.value = 1 + boost * 0.35;
      post.U.grain.value = THEME.grade.grain + boost * 0.25;
      post.U.seed.value = Math.floor(state.clock.elapsedTime * 24) * 1.37 + 1;
      (post.bokeh.uniforms as unknown as { focus: { value: number } }).focus.value = cam.position.distanceTo(cp);
      post.composer.render(dt);
    } else if (quality === 'high') gl.render(scene, camera);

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

export default function Scene(props: Props) {
  const low = props.quality === 'low';
  return (
    <Canvas
      dpr={low ? 1 : [1, 1.6]}
      gl={{ antialias: !low, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 0.9 }}
      camera={{ fov: 38, near: 0.1, far: 800, position: [0, 30, 90] }}
      style={{ touchAction: 'none' }}
    >
      <Content {...props} />
    </Canvas>
  );
}
