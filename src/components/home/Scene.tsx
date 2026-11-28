'use client';
import { useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { THEME, VOICES } from '@/config/theme';
import { fx } from '@/lib/fx';
import type { Quality } from '@/lib/quality';
import { Carousel, mod } from './carousel';
import { buildFilm, buildLaptop, buildSpotlight, disposeObject, hitFilm } from './builders';
import { paintFilmTexture } from './filmTexture';
import { PreviewScreen, type PreviewData } from './previewScreen';

interface Props {
  car: Carousel;
  quality: Quality;
  preview: PreviewData;
  /** se true, in caso di fps bassi chiede di scendere a qualita' ridotta */
  watchFps: boolean;
  onLowFps: () => void;
}

const GRADE = THEME.grade;

const vintageShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    grain: { value: GRADE.grain },
    leak: { value: GRADE.leak },
    fade: { value: GRADE.fade },
    sat: { value: GRADE.saturation },
    vig: { value: GRADE.vignette },
    asp: { value: 1 },
    seed: { value: 0 },
    tS: { value: new THREE.Vector3(...GRADE.shadowTint) },
    tH: { value: new THREE.Vector3(...GRADE.highlightTint) },
    leakC: { value: new THREE.Vector3(...GRADE.leakColor) },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec3 tS,tH,leakC; uniform float grain,leak,fade,sat,vig,asp,seed; varying vec2 vUv;
  float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+seed)*43758.5453); }
  void main(){
    vec3 c = texture2D(tDiffuse, vUv).rgb;
    float l = dot(c, vec3(.299,.587,.114));
    c = mix(vec3(l), c, sat);
    c = mix(c*tS, c*tH, smoothstep(.15,.75,l));
    c = c*(1.0-fade) + vec3(.10,.065,.04)*fade;
    float lk = smoothstep(.55,0.0,vUv.x)*smoothstep(0.1,.7,vUv.y)*(1.0-smoothstep(.75,1.0,vUv.y));
    float lk2 = smoothstep(.7,1.0,vUv.x)*smoothstep(0.55,.95,vUv.y);
    c += leakC*lk*leak*.38 + leakC*vec3(1.0,.6,.8)*lk2*leak*.25;
    float n = h(vUv*vec2(1200.0,1200.0/asp)+seed)-.5; c += n*grain;
    float v = smoothstep(.95,.25,length((vUv-.5)*vec2(1.0,asp>1.0?1.0:.85)));
    c *= mix(vig,1.0,v);
    gl_FragColor = vec4(c,1.0);
  }`,
};

const FOCUS = new THREE.Vector3(0, 9, -3);

function Content({ car, quality, preview, watchFps, onLowFps }: Props) {
  const { gl, scene, camera, size } = useThree();
  const objs = useRef<{
    film?: ReturnType<typeof buildFilm>;
    laptop?: ReturnType<typeof buildLaptop>;
    spot?: ReturnType<typeof buildSpotlight>;
    tex?: THREE.Texture;
    screen?: PreviewScreen;
    rim?: THREE.DirectionalLight;
    glowLight?: THREE.PointLight;
  }>({});
  const composer = useRef<EffectComposer | null>(null);
  const vint = useRef<ShaderPass | null>(null);
  const previewRef = useRef(preview);
  previewRef.current = preview;
  const fps = useRef({ frames: 0, acc: 0, fired: false });
  const accent = useRef(new THREE.Color());
  const tmp = useRef(new THREE.Color());
  const par = useRef({ x: 0, y: 0 });
  const t0 = useRef(performance.now());

  // costruzione della scena
  useEffect(() => {
    let alive = true;
    scene.background = new THREE.Color(0x030201);
    scene.fog = new THREE.Fog(0x030201, 70, 200);
    const pm = new THREE.PMREMGenerator(gl);
    const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = 0.28;
    const group = new THREE.Group();
    scene.add(group);

    group.add(new THREE.HemisphereLight(0xffe6c0, 0x120a06, 0.12));
    const key = new THREE.SpotLight(0xffd7a0, 1500, 0, 0.55, 0.7, 1.6);
    key.position.set(-30, 48, 36);
    key.target.position.set(0, 4, 0);
    group.add(key, key.target);
    const rim = new THREE.DirectionalLight(0xffffff, 2.4);
    rim.position.set(30, 22, -30);
    group.add(rim);
    const rim2 = new THREE.DirectionalLight(0xffb070, 0.7);
    rim2.position.set(-30, 10, -20);
    group.add(rim2);
    const glowLight = new THREE.PointLight(0xffffff, 60, 40, 1.8);
    glowLight.position.set(0, 12, -9);
    group.add(glowLight);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(400, 400),
      new THREE.MeshStandardMaterial({ color: 0x0a0807, roughness: 0.55, metalness: 0.2 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.01;
    group.add(floor);

    const screen = new PreviewScreen(quality === 'low' ? 800 : 1280, quality === 'low' ? 500 : 800);
    const laptop = buildLaptop(screen.texture);
    group.add(laptop.group);
    const spot = buildSpotlight(quality);
    group.add(spot.group);
    objs.current = { ...objs.current, laptop, spot, screen, rim, glowLight };

    paintFilmTexture(quality === 'low' ? 4 : gl.capabilities.getMaxAnisotropy(), quality === 'low').then((tex) => {
      if (!alive) return tex.dispose();
      const film = buildFilm(tex, quality);
      group.add(film.mesh);
      objs.current.film = film;
      objs.current.tex = tex;
      car.hit = (cx, cy) => {
        const r = gl.domElement.getBoundingClientRect();
        const x = ((cx - r.left) / r.width) * 2 - 1;
        const y = -(((cy - r.top) / r.height) * 2 - 1);
        if (x < -1 || x > 1 || y < -1 || y > 1) return null;
        const d = hitFilm(film.mesh, camera, new THREE.Vector2(x, y), car.pos);
        return d !== null && Math.abs(d) <= 3 ? d : null;
      };
    });

    return () => {
      alive = false;
      car.hit = undefined;
      scene.remove(group);
      disposeObject(group);
      screen.dispose();
      env.dispose();
      pm.dispose();
      scene.environment = null;
      objs.current = {};
    };
  }, [gl, scene, camera, quality, car]);

  // post-processing (solo qualita' alta)
  useEffect(() => {
    if (quality !== 'high') return;
    try {
      const dpr = gl.getPixelRatio();
      const rt = new THREE.WebGLRenderTarget(size.width * dpr, size.height * dpr, { type: THREE.HalfFloatType, samples: 4 });
      const c = new EffectComposer(gl, rt);
      c.setPixelRatio(dpr);
      c.addPass(new RenderPass(scene, camera));
      c.addPass(new UnrealBloomPass(new THREE.Vector2(size.width, size.height), 0.22, 0.6, 0.88));
      c.addPass(new OutputPass());
      const v = new ShaderPass(vintageShader);
      c.addPass(v);
      composer.current = c;
      vint.current = v;
    } catch (e) {
      console.warn('Post-processing non disponibile', e);
      composer.current = null;
    }
    return () => {
      composer.current?.dispose();
      composer.current = null;
      vint.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quality, gl, scene, camera]);

  useEffect(() => {
    composer.current?.setSize(size.width, size.height);
    if (vint.current) vint.current.uniforms.asp.value = size.width / size.height;
  }, [size]);

  // eventuale parallasse col puntatore (solo dispositivi con mouse)
  useEffect(() => {
    if (!matchMedia('(pointer: fine)').matches) return;
    const mv = (e: PointerEvent) => {
      par.current.x = (e.clientX / innerWidth) * 2 - 1;
      par.current.y = (e.clientY / innerHeight) * 2 - 1;
    };
    window.addEventListener('pointermove', mv);
    return () => window.removeEventListener('pointermove', mv);
  }, []);

  const pc = useRef({ x: 0, y: 0 });
  useFrame((state, dt) => {
    const o = objs.current;
    const p = car.pos;

    // --- inquadratura adattiva (telefono / tablet / desktop) ---
    const cam = camera as THREE.PerspectiveCamera;
    const aspect = size.width / size.height;
    const fov = 32;
    const tan = Math.tan(THREE.MathUtils.degToRad(fov / 2));
    const distV = (34 / 2 / tan) * 1.04;
    const distH = (35 / 2 / (tan * aspect)) * 1.0;
    const dist = Math.max(distV, distH);
    const tt = THREE.MathUtils.clamp((aspect - 0.7) / 0.6, 0, 1);
    const elev = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(24, 16, tt));
    pc.current.x += (par.current.x - pc.current.x) * Math.min(1, dt * 3);
    pc.current.y += (par.current.y - pc.current.y) * Math.min(1, dt * 3);
    cam.fov = fov;
    cam.position.set(FOCUS.x + pc.current.x * 1.6, FOCUS.y + Math.sin(elev) * dist - pc.current.y * 0.6, FOCUS.z + Math.cos(elev) * dist);
    cam.lookAt(FOCUS);
    cam.aspect = aspect;
    cam.updateProjectionMatrix();

    // --- colore del bagliore: interpolazione tra le voci vicine ---
    const i0 = Math.floor(p);
    const f = p - i0;
    accent.current.set(VOICES[mod(i0)].color).lerp(tmp.current.set(VOICES[mod(i0 + 1)].color), f);
    o.rim?.color.copy(accent.current);
    o.glowLight?.color.copy(accent.current);

    // --- pellicola, schermo, faro ---
    if (o.tex) o.tex.offset.x = ((p / 5) % 1 + 1) % 1;
    if (o.film) o.film.mat.color.setScalar(1 - fx.flicker * 0.5);
    if (o.laptop) o.laptop.screenMat.color.setRGB(0.78, 0.753, 0.706).multiplyScalar(1 - fx.flicker);
    if (o.spot) {
      o.spot.coneMat.uniforms.uOp.value = THEME.spotlight.opacity * (1 + fx.boost * 1.8);
      o.spot.poolMat.opacity = THEME.spotlight.pool * (1 + fx.boost * 1.2);
      if (o.spot.dust) o.spot.dust.position.y = Math.sin(state.clock.elapsedTime * 0.3) * 0.8;
    }
    o.screen?.update(mod(Math.round(p)), (performance.now() - t0.current) / 1000, previewRef.current);

    // --- grana animata e rendering ---
    if (vint.current) vint.current.uniforms.seed.value = Math.floor(state.clock.elapsedTime * 24) * 1.37;
    if (quality === 'high') {
      const c = composer.current;
      if (c) c.render(dt);
      else gl.render(scene, camera);
    }

    // --- controllo prestazioni ---
    if (watchFps && !fps.current.fired && quality === 'high') {
      const s = fps.current;
      s.frames++;
      if (s.frames > 30) s.acc += dt;
      if (s.frames > 150) {
        if (150 - 30 > 0 && (s.frames - 30) / s.acc < 36) {
          s.fired = true;
          onLowFps();
        } else s.fired = true;
      }
    }
  }, quality === 'high' ? 1 : 0);

  return null;
}

export default function Scene(props: Props) {
  const low = props.quality === 'low';
  return (
    <Canvas
      dpr={low ? 1 : [1, 1.75]}
      gl={{ antialias: !low, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 0.85 }}
      camera={{ fov: 32, near: 0.1, far: 400, position: [0, 30, 90] }}
      style={{ touchAction: 'none' }}
    >
      <Content {...props} />
    </Canvas>
  );
}
