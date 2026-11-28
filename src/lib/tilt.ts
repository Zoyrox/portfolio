// Inclinazione del telefono (giroscopio) per la parallasse. Su iOS serve il consenso al primo tocco.
export const tilt = { x: 0, y: 0, active: false };

let started = false;
export function enableTilt() {
  if (started || typeof window === 'undefined') return;
  started = true;
  if (typeof DeviceOrientationEvent === 'undefined' || !matchMedia('(pointer: coarse)').matches) return;
  let tx = 0;
  let ty = 0;
  const handler = (e: DeviceOrientationEvent) => {
    if (e.gamma === null || e.beta === null) return;
    tx = Math.max(-1, Math.min(1, e.gamma / 28));
    ty = Math.max(-1, Math.min(1, (e.beta - 50) / 28));
    tilt.active = true;
  };
  const smooth = () => {
    tilt.x += (tx - tilt.x) * 0.08;
    tilt.y += (ty - tilt.y) * 0.08;
    requestAnimationFrame(smooth);
  };
  const start = () => {
    window.addEventListener('deviceorientation', handler);
    requestAnimationFrame(smooth);
  };
  const req = (DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> }).requestPermission;
  if (typeof req === 'function') {
    const onFirst = async () => {
      try {
        if ((await req()) === 'granted') start();
      } catch {}
    };
    window.addEventListener('pointerdown', onFirst, { once: true });
  } else start();
}
