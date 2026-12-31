import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export type StageState = {
  hover: number;
  x: number;
  y: number;
  opening: boolean;
  selected: number;
  paused: boolean;
  invalidate?: () => void;
};

// Pixel bounds of the three printed panels on the local texture sheet.
const panels = [
  [8, 513],
  [535, 509],
  [1059, 512],
];
const width = 1.72,
  height = 2.86;

function printTexture(sheet: HTMLImageElement, index: number, name: string) {
  const c = document.createElement("canvas");
  c.width = 640;
  c.height = 1064;
  const ctx = c.getContext("2d")!;
  const [left, size] = panels[index];
  ctx.drawImage(sheet, left, 7, size, 978, 0, 0, c.width, c.height);
  ctx.font = '700 156px "Dancing Script Variable", cursive';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = "#610500";
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 6;
  const ink = ctx.createLinearGradient(0, 345, 0, 495);
  ink.addColorStop(0, "#fff7c7");
  ink.addColorStop(0.68, "#ffe58a");
  ink.addColorStop(1, "#ffc549");
  ctx.fillStyle = ink;
  ctx.fillText(name, 320, 429);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// A soft contact shadow is attached to each moving envelope.
function shadowMap() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 384;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#360000";
  ctx.shadowColor = "#360000";
  ctx.shadowBlur = 22;
  ctx.shadowOffsetX = 320;
  ctx.fillRect(38 - 320, 40, 180, 302);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export async function createScene(
  canvas: HTMLCanvasElement,
  state: StageState,
  names: string[],
  signal: AbortSignal,
) {
  const sheet = new Image();
  sheet.src = "/art/bao.webp";
  await Promise.all([
    sheet.decode(),
    document.fonts.load('700 100px "Dancing Script Variable"', names.join(" ")),
  ]);
  if (signal.aborted) return;
  const context = canvas.getContext("webgl2", {
    antialias: true,
    alpha: true,
    powerPreference: "low-power",
  });
  if (!context) return;
  const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-3.5, 3.5, 2, -2, 0.1, 30);
  camera.position.z = 10;

  const light = new THREE.DirectionalLight(0xffefd1, 1.05);
  light.position.set(1, 3, 6);
  scene.add(new THREE.AmbientLight(0xffffff, 2.42), light);
  const box = new RoundedBoxGeometry(width, height, 0.085, 3, 0.04);
  const side = new THREE.MeshPhongMaterial({ color: 0xc5280a, specular: 0xffcb66, shininess: 40 });
  const shadow = new THREE.MeshBasicMaterial({
    map: shadowMap(),
    transparent: true,
    opacity: 0.57,
    depthWrite: false,
  });
  const shadowPlane = new THREE.PlaneGeometry(width * 1.34, height * 1.22);
  const sealGeometry = new THREE.TorusGeometry(0.263, 0.012, 8, 48);
  const gilt = new THREE.MeshPhongMaterial({ color: 0xffb933, shininess: 50, specular: 0xffec99 });
  const packets = names.map((name, i) => {
    const group = new THREE.Group();
    const face = new THREE.MeshPhongMaterial({
      map: printTexture(sheet, i, name),
      specular: 0x301900,
      shininess: 34,
    });
    const packet = new THREE.Mesh(box, [side, side, side, side, face, side]);
    const seal = new THREE.Mesh(sealGeometry, gilt);
    seal.position.set(0, 0.81, 0.049);
    seal.scale.y = 1.04;
    const drop = new THREE.Mesh(shadowPlane, shadow);
    drop.position.set(0, -0.065, -0.09);
    group.add(packet, seal, drop);
    scene.add(group);
    return { group, face };
  });

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let frame = 0,
    time = 0,
    previous = 0,
    progress = 0;
  const invalidate = () => {
    cancelAnimationFrame(frame);
    previous = 0;
    frame = requestAnimationFrame(render);
  };
  state.invalidate = invalidate;
  reduced.addEventListener("change", invalidate);
  const resize = () => {
    const ratio = Math.min(2, devicePixelRatio, 1500 / Math.max(canvas.clientWidth, 1));
    renderer.setPixelRatio(ratio);
    renderer.setSize(Math.max(1, canvas.clientWidth), Math.max(1, canvas.clientHeight), false);
    invalidate();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  function render(now: number) {
    if (signal.aborted) return;
    const still = reduced.matches;
    if (!still && !state.paused) frame = requestAnimationFrame(render);
    const fps = state.opening || state.hover !== -1 ? 60 : 30;
    if (previous && now - previous < 1000 / fps - 1) return;
    const dt = previous ? Math.min((now - previous) / 1000, 0.05) : 0;
    time += dt;
    const follow = previous && !still ? 1 - Math.exp(-dt * (state.opening ? 18 : 11)) : 1;
    previous = now;
    progress = state.opening ? Math.min(1, progress + dt * 1.7) : 0;
    const lift = progress * progress * (3 - 2 * progress);
    light.position.x = 1 + state.x * 6;
    packets.forEach(({ group }, i) => {
      const center = i === 1;
      const side = i - 1;
      const hot = state.hover === i && !state.opening && !still;
      const picked = i === state.selected;
      const scale = center ? 1.08 : 0.97;
      const breathe = still ? 0 : 0.038 * Math.sin(time * 1.6 + i * 1.9);
      const x = side * 1.87 * (1 + lift * 0.5);
      const y = (center ? 0.135 : -0.12) + breathe + (hot ? 0.17 : 0);
      const z = center ? 0.48 : 0;
      group.position.x = THREE.MathUtils.lerp(
        group.position.x,
        picked ? x * (1 - lift) : x,
        follow,
      );
      group.position.y = THREE.MathUtils.lerp(
        group.position.y,
        y + (picked ? 0.25 : -1.1) * lift,
        follow,
      );
      group.position.z = z + (hot ? 0.23 : 0) + (picked ? lift : 0);
      group.rotation.z = THREE.MathUtils.lerp(
        group.rotation.z,
        -side * 0.2 * (1 - (hot ? 0.4 : 0)) * (picked ? 1 - lift : 1),
        follow,
      );
      group.rotation.y = THREE.MathUtils.lerp(
        group.rotation.y,
        still ? 0 : -side * 0.065 + state.x * 0.26 + (picked ? Math.PI * 2 * lift : 0),
        follow,
      );
      group.rotation.x = THREE.MathUtils.lerp(group.rotation.x, still ? 0 : state.y * 0.22, follow);
      const size = scale + (hot ? 0.045 : 0) + (picked ? 0.13 : -0.62) * lift;
      group.scale.setScalar(THREE.MathUtils.lerp(group.scale.x, size, follow));
    });
    renderer.render(scene, camera);
  }

  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    delete state.invalidate;
    reduced.removeEventListener("change", invalidate);
    for (const { face } of packets) {
      face.map?.dispose();
      face.dispose();
    }
    shadow.map?.dispose();
    for (const resource of [box, side, sealGeometry, gilt, shadow, shadowPlane]) resource.dispose();
    renderer.dispose();
  };
}
