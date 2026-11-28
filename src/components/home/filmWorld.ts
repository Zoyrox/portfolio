// Elementi condivisi dalle scene 3D (home e portfolio): ambiente, faro, post-processing vintage.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { THEME } from '@/config/theme';
import type { Quality } from '@/lib/quality';

const GRADE = THEME.grade;

export interface BeamObj {
  group: THREE.Group;
  mat: THREE.ShaderMaterial;
  dust: THREE.Points | null;
  dispose: () => void;
}

/** Faro teatrale bianco a piombo: cono volumetrico morbido + polvere nel fascio. */
export function makeBeam(cp: THREE.Vector3, quality: Quality, top = 64, op: number = THEME.spotlight.opacity): BeamObj {
  const g = new THREE.Group();
  const h = top - cp.y;
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: { uBot: { value: cp.y }, uH: { value: h }, uOp: { value: op } },
    vertexShader: `varying vec3 vN;varying vec3 vV;varying float vH;uniform float uBot,uH;void main(){vec4 wp=modelMatrix*vec4(position,1.);vN=normalize(mat3(modelMatrix)*normal);vV=normalize(cameraPosition-wp.xyz);vH=(wp.y-uBot)/uH;gl_Position=projectionMatrix*viewMatrix*wp;}`,
    fragmentShader: `uniform float uOp;varying vec3 vN;varying vec3 vV;varying float vH;void main(){float f=pow(abs(dot(normalize(vN),normalize(vV))),1.5);float fb=smoothstep(0.,.16,vH);float ft=mix(.5,1.,smoothstep(0.,1.,vH));gl_FragColor=vec4(vec3(1.,.97,.9),uOp*f*fb*ft);}`,
  });
  const geo = new THREE.CylinderGeometry(2.8, 7.2, h, 48, 1, true);
  const cone = new THREE.Mesh(geo, mat);
  cone.position.set(cp.x, cp.y + h / 2, cp.z + 0.3);
  cone.renderOrder = 6;
  cone.raycast = () => {};
  g.add(cone);
  let dust: THREE.Points | null = null;
  let dg: THREE.BufferGeometry | null = null;
  if (quality === 'high') {
    const N = 150;
    const dp = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const y = cp.y + Math.random() * h * 0.85;
      const t = (y - cp.y) / h;
      const rr = (7.2 - 4.4 * t) * Math.sqrt(Math.random());
      const a = Math.random() * Math.PI * 2;
      dp[i * 3] = cp.x + Math.cos(a) * rr;
      dp[i * 3 + 1] = y;
      dp[i * 3 + 2] = cp.z + Math.sin(a) * rr;
    }
    dg = new THREE.BufferGeometry();
    dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
    dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: 0xfff1d6, size: 0.16, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    dust.raycast = () => {};
    g.add(dust);
  }
  return {
    group: g,
    mat,
    dust,
    dispose: () => {
      geo.dispose();
      mat.dispose();
      dg?.dispose();
      (dust?.material as THREE.Material | undefined)?.dispose();
    },
  };
}

export interface EnvObj {
  dispose: () => void;
}

/** Fondale scuro, nebbia, riflessi d'ambiente e luce di base. */
export function setupEnvironment(gl: THREE.WebGLRenderer, scene: THREE.Scene, root: THREE.Group, fogNear = 38, fogFar = 170): EnvObj {
  scene.background = new THREE.Color(0x030201);
  scene.fog = new THREE.Fog(0x030201, fogNear, fogFar);
  const pm = new THREE.PMREMGenerator(gl);
  const env = pm.fromScene(new RoomEnvironment(), 0.03).texture;
  scene.environment = env;
  scene.environmentIntensity = 0.55;
  root.add(new THREE.HemisphereLight(0xffe2bd, 0x0c0705, 0.25));
  return {
    dispose: () => {
      env.dispose();
      pm.dispose();
      scene.environment = null;
    },
  };
}

export interface Post {
  composer: EffectComposer;
  bokeh: BokehPass;
  U: Record<string, THREE.IUniform>;
  resize: (w: number, h: number) => void;
  dispose: () => void;
}

/** Catena: scena -> profondita' di campo -> bagliore -> tono -> resa vintage (grana, sbavature, vignetta). */
export function makePost(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, w: number, h: number): Post {
  const dpr = gl.getPixelRatio();
  const rt = new THREE.WebGLRenderTarget(w * dpr, h * dpr, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(gl, rt);
  composer.setPixelRatio(dpr);
  composer.setSize(w, h);
  composer.addPass(new RenderPass(scene, camera));
  const bokeh = new BokehPass(scene, camera, { focus: 25, aperture: 0.00028, maxblur: 0.011 });
  composer.addPass(bokeh);
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(w, h), 0.35, 0.7, 0.82));
  composer.addPass(new OutputPass());
  const U: Record<string, THREE.IUniform> = {
    grain: { value: GRADE.grain },
    flash: { value: 0 },
    expo: { value: 1 },
    leak: { value: GRADE.leak * 0.35 },
    seed: { value: 1 },
    asp: { value: w / h },
    acc: { value: new THREE.Color('#F59E0B') },
    glow: { value: THEME.glow * 0.9 },
    flick: { value: 0 },
    sat: { value: GRADE.saturation + 0.06 },
    tS: { value: new THREE.Vector3(...GRADE.shadowTint) },
    tH: { value: new THREE.Vector3(...GRADE.highlightTint) },
    leakC: { value: new THREE.Vector3(...GRADE.leakColor) },
    vig: { value: GRADE.vignette },
  };
  const vint = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, ...U },
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D tDiffuse;uniform float grain,flash,expo,leak,seed,asp,glow,flick,sat,vig;uniform vec3 acc,tS,tH,leakC;varying vec2 vUv;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+seed)*43758.5453);}
      void main(){
        vec3 c=texture2D(tDiffuse,vUv).rgb*expo*(1.-flick*.55);
        float l=dot(c,vec3(.299,.587,.114));
        c=mix(vec3(l),c,sat);
        c=mix(c*tS,c*tH,smoothstep(.15,.75,l));
        c=c*.92+vec3(.1,.065,.04)*.08;
        float lk=smoothstep(.55,0.,vUv.x)*smoothstep(.1,.7,vUv.y)*(1.-smoothstep(.75,1.,vUv.y));
        c+=leakC*lk*leak*.3;
        vec2 d=(vUv-vec2(.5,.0))*vec2(1.,.8);
        c+=acc*exp(-dot(d,d)*(asp>1.?6.:4.))*glow*.55;
        c+=(h(vUv*vec2(1300.,1300./asp)+seed)-.5)*grain;
        float v=smoothstep(.95,.25,length((vUv-.5)*vec2(1.,asp>1.?1.:.85)));
        c*=mix(vig,1.,v);
        c=mix(c,vec3(1.,.96,.88),flash);
        gl_FragColor=vec4(c,1.);
      }`,
  });
  composer.addPass(vint);
  return {
    composer,
    bokeh,
    U,
    resize: (ww, hh) => {
      composer.setSize(ww, hh);
      U.asp.value = ww / hh;
    },
    dispose: () => {
      composer.dispose();
      rt.dispose();
    },
  };
}

export const easeInCubic = (t: number) => t * t * t;
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
