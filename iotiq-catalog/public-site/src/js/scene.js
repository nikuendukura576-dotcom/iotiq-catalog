// The one shared 3D module. Every product's model, before/after scene and room tour
// is built here from the per-product config in seed.json. No per-product code.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, BoxGeometry, CylinderGeometry, SphereGeometry,
  MeshToonMaterial, DataTexture, RedFormat, NearestFilter, AmbientLight, DirectionalLight, PointLight, Color, Vector3, Box3,
} from 'three';

const PIXEL = 3; // render at 1/3 size, upscale with image-rendering: pixelated
const grad = new DataTexture(new Uint8Array([70, 160, 255]), 3, 1, RedFormat);
grad.minFilter = grad.magFilter = NearestFilter;
grad.needsUpdate = true;
const mats = new Map();
const mat = (color, glow) => {
  const key = color + glow;
  if (!mats.has(key)) mats.set(key, new MeshToonMaterial({ color, gradientMap: grad, emissive: glow ? color : 0x000000, emissiveIntensity: glow ? 0.9 : 0 }));
  return mats.get(key);
};
const B = (w, h, d) => new BoxGeometry(w, h, d);
const C = (r, h, s = 14) => new CylinderGeometry(r, r, h, s);
const S = (r) => new SphereGeometry(r, 12, 8);
// part: geometry, colour, position, explode offset, glow, rotation
function part(g, c, p, e = [0, 0, 0], glow = false, r = [0, 0, 0]) {
  const m = new Mesh(g, mat(c, glow));
  m.position.set(...p);
  m.rotation.set(...r);
  m.userData.home = m.position.clone();
  m.userData.ex = new Vector3(...e);
  return m;
}
const X90 = [Math.PI / 2, 0, 0], Z90 = [0, 0, Math.PI / 2];
// IOTIQ palette: gold glow on forest green, ivory and cream rooms.
const GOLD = '#C39C67', DARK = '#121815';

const PRESETS = {
  panel(m) {
    let W = m.cols * 0.5 + 0.3, H = (m.rows || 1) * 0.9 + 0.3;
    if (m.vertical) [W, H] = [H, W + 0.6];
    const out = [part(B(W + 0.14, H + 0.14, 0.1), m.frame, [0, 0, -0.02], [0, 0, -0.5]), part(B(W, H, 0.08), DARK, [0, 0, 0.06], [0, 0, 0.4]), part(B(W * 0.8, H * 0.8, 0.45), '#4a4f5c', [0, 0, -0.32], [0, 0, -1.4])];
    const sock = m.sockets || 0, keyW = W - sock * 0.55, rows = m.vertical ? Math.ceil(m.keys) : m.rows || 1, per = Math.ceil(m.keys / rows);
    for (let i = 0; i < m.keys; i++) {
      const r = Math.floor(i / per), c = i % per;
      out.push(part(B(0.12, 0.12, 0.04), GOLD, [-W / 2 + 0.15 + (c + 0.5) * (keyW - 0.3) / per, H / 2 - 0.2 - (r + 0.5) * (H - 0.4) / rows, 0.12], [0, 0, 0.9], true));
    }
    for (let s = 0; s < sock; s++) out.push(part(C(0.2, 0.06), '#e8e8e8', [W / 2 - 0.32 - s * 0.5, 0, 0.12], [0, 0, 1.1], false, X90));
    return out;
  },
  box: (m) => [
    part(B(m.w, m.h * 0.7, m.d), m.color, [0, -m.h * 0.15, 0]),
    part(B(m.w, m.h * 0.3, m.d), '#b8bcc6', [0, m.h * 0.35, 0], [0, 0.8, 0]),
    ...Array.from({ length: m.leds }, (_, i) => part(S(0.05), GOLD, [-m.w / 2 + 0.2 + i * 0.15, -m.h * 0.35, m.d / 2], [0, 0, 0.6], true)),
  ],
  cube: (m) => [part(B(0.9, 0.9, 0.9), m.color, [0, 0, 0]), part(S(0.28), '#3a3a44', [0, 0, 0.42], [0, 0, 0.9]), part(B(0.3, 0.15, 0.4), '#9aa0a8', [0, 0.52, 0], [0, 0.8, 0])],
  puck: (m) => (m.tall
    ? [part(B(0.55, 1.4, 0.35), m.color, [0, 0, 0]), part(S(0.06), '#D9433B', [0, -0.5, 0.18], [0, 0, 0.6], true), part(B(0.5, 1.3, 0.05), '#d8d8d4', [0, 0, -0.2], [0, 0, -0.7])]
    : [part(C(1, 0.25, 24), m.color, [0, 0, 0]), part(S(0.3), '#d8d8d4', [0, -0.2, 0], [0, -0.8, 0]), part(C(0.8, 0.08, 24), '#b8bcc6', [0, 0.17, 0], [0, 0.8, 0])]),
  meter: (m) => [
    part(B(1.6, 1.2, 0.7), m.color, [0, 0, 0]), part(B(0.8, 0.35, 0.05), '#E2C48F', [-0.2, 0.2, 0.36], [0, 0, 0.7], true),
    ...Array.from({ length: 6 }, (_, i) => part(B(0.14, 0.14, 0.14), '#5b606b', [-0.6 + i * 0.24, -0.5, 0.3], [0, -0.6, 0])),
    part(B(1.6, 0.15, 0.2), '#8a8fa0', [0, 0, -0.42], [0, 0, -0.8]),
  ],
  phone: (m) => [part(B(0.9, 1.8, 0.1), m.color, [0, 0, 0]), part(B(0.8, 1.6, 0.02), GOLD, [0, 0, 0.06], [0, 0, 0.5], true), part(S(0.03), DARK, [0, 0.85, 0.07], [0, 0.3, 0.6])],
  handheld: (m) => [
    part(B(0.6, 2, 0.25), m.color, [0, 0, 0]),
    ...Array.from({ length: m.buttons }, (_, i) => part(C(0.12, 0.06), i === m.buttons - 1 ? '#D9433B' : '#2a2a33', [0, 0.7 - i * 0.35, 0.15], [0, 0, 0.6 + i * 0.1], i === m.buttons - 1, X90)),
  ],
  curtain: (m) => [
    part(B(3, 0.12, 0.15), '#d8d8d4', [0, 1.2, 0], [0, 0.6, 0]), part(C(0.12, 0.8), m.color, [1.6, 0.8, 0], [0.8, 0, 0]),
    ...Array.from({ length: 8 }, (_, i) => part(B(0.32, 2, 0.05), '#C39C67', [-1.3 + i * 0.34, 0.1, i % 2 ? 0.06 : -0.06], [(i - 3.5) * 0.15, 0, 0])),
  ],
  tank: (m) => [part(C(0.8, 1.6, 20), m.color, [0, 0, 0]), part(C(0.85, 0.1, 20), '#7fb7e6', [0, 0.85, 0], [0, 0.8, 0]), part(C(0.06, 1.5), '#8a8fa0', [1, 0, 0], [0.6, 0, 0]), part(B(0.6, 0.8, 0.2), '#f2f2ee', [0, 0, 0.95], [0, 0, 1]), part(B(0.45, 0.3, 0.02), GOLD, [0, 0.1, 1.06], [0, 0, 1.3], true)],
  gatemotor: (m) => [part(B(1, 1.2, 0.8), m.color, [0, 0, 0]), part(B(1.05, 0.3, 0.85), '#5d97c6', [0, 0.75, 0], [0, 0.7, 0]), part(C(0.25, 0.2), '#8a8fa0', [0, -0.3, 0.5], [0, 0, 0.7], false, X90)],
  lock: (m) => [part(B(0.5, 2, 0.15), m.color, [0, 0, 0]), part(B(0.36, 0.5, 0.03), DARK, [0, 0.5, 0.09], [0, 0, 0.5]), part(B(0.9, 0.15, 0.15), '#b0b4bc', [0.35, -0.1, 0.18], [0.7, 0, 0.3]), part(B(0.4, 1.4, 0.4), '#5b606b', [0, 0, -0.3], [0, 0, -0.8]), part(S(0.08), GOLD, [0, 0.1, 0.1], [0, 0, 0.6], true)],
  screen: (m) => {
    const [w, h] = m.wide ? [1.8, 1.2] : [0.7, 1.5];
    return [part(B(w, h, 0.12), m.color, [0, 0, 0]), part(B(w * 0.85, h * (m.wide ? 0.75 : 0.55), 0.02), m.glow || '#E2C48F', [0, m.wide ? 0 : 0.2, 0.07], [0, 0, 0.5], true), part(B(w * 0.8, h * 0.8, 0.3), '#5b606b', [0, 0, -0.22], [0, 0, -0.7])];
  },
  camera: (m) => [part(C(0.45, 0.12, 20), m.color, [-0.7, 0.4, 0], [-0.4, 0.4, 0]), part(S(0.35), '#2a2a33', [-0.7, 0.2, 0], [-0.4, -0.3, 0]), part(C(0.25, 0.9), m.color, [0.6, 0, 0], [0.6, 0, 0], false, Z90), part(S(0.12), '#1d1d22', [0.15, 0, 0], [0.2, 0, 0.5])],
  button: (m) => [part(B(1, 1, 0.25), m.color, [0, 0, 0], [0, 0, -0.4], false, [0, 0, Math.PI / 4]), part(C(0.32, 0.1, 20), '#D9433B', [0, 0, 0.16], [0, 0, 0.7], true, X90)],
  siren: (m) => [part(B(1.4, 1.4, 0.3), m.color, [0, 0, 0]), ...Array.from({ length: 5 }, (_, i) => part(B(1, 0.06, 0.04), '#3a3a44', [0, -0.4 + i * 0.2, 0.17], [0, 0, 0.5])), part(B(1.2, 1.2, 0.1), '#5b606b', [0, 0, -0.2], [0, 0, -0.7])],
  contact: (m) => [part(B(0.25, 1, 0.2), m.color, [-0.3, 0, 0], [-0.8, 0, 0]), part(B(0.35, 1.2, 0.25), m.color, [0.1, 0, 0], [0.6, 0, 0]), part(S(0.05), GOLD, [0.1, 0.4, 0.13], [0.6, 0, 0.4], true)],
  barrier: (m) => [
    part(B(0.5, 1.6, 0.5), m.color, [0, 0, 0]), part(B(0.3, 0.6, 0.02), GOLD, [0, 0.2, 0.26], [0, 0, 0.5], true),
    ...Array.from({ length: 6 }, (_, i) => part(B(0.5, 0.12, 0.08), i % 2 ? '#ffffff' : '#D9433B', [0.5 + i * 0.5, 0.6, 0], [0.2, 0.6, 0])),
    part(C(0.05, 1.8), '#5b606b', [-1, 0.1, 0], [-0.8, 0, 0]), part(B(0.35, 0.2, 0.2), '#e9ecf2', [-1, 1.05, 0.1], [-0.8, 0.5, 0]),
  ],
  rail(m) {
    const n = m.units, out = [part(B(n * 0.7 + 0.4, 0.12, 0.05), '#8a8fa0', [0, 0, -0.35], [0, 0, -0.8])];
    for (let i = 0; i < n; i++) out.push(part(B(0.6, 1.1, 0.6), m.color, [(i - (n - 1) / 2) * 0.7, 0, 0], [(i - (n - 1) / 2) * 0.4, 0, 0.3 + i * 0.1]), part(S(0.05), GOLD, [(i - (n - 1) / 2) * 0.7, 0.35, 0.31], [(i - (n - 1) / 2) * 0.4, 0, 0.8], true));
    if (m.shield) out.push(part(B(0.6, 0.7, 0.1), GOLD, [0, 0.95, 0.2], [0, 0.6, 0.9], true));
    return out;
  },
};

async function buildModel(cfg) {
  const g = new Group();
  if (cfg.glb) {
    const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
    const gltf = await new GLTFLoader().loadAsync(cfg.glb);
    const center = new Box3().setFromObject(gltf.scene).getCenter(new Vector3());
    gltf.scene.traverse((o) => { if (o.isMesh) { o.userData.home = o.position.clone(); o.userData.ex = o.getWorldPosition(new Vector3()).sub(center).normalize().multiplyScalar(0.8); } });
    g.add(gltf.scene);
  } else g.add(...PRESETS[cfg.model.preset](cfg.model));
  const box = new Box3().setFromObject(g), size = box.getSize(new Vector3()), c = box.getCenter(new Vector3());
  g.children.forEach((ch) => { ch.position.sub(c); ch.userData.home?.sub(c); }); // centre, keep explode homes in step
  g.userData.size = Math.max(size.x, size.y, size.z);
  return g;
}

function explode(g, t) {
  g.traverse((o) => { if (o.userData.home) o.position.copy(o.userData.home).addScaledVector(o.userData.ex, t); });
}

// Room anchors (where a product sits). Same names as SPOTS in pixel.mjs.
const ANCHOR = { wall: [0.4, 1.5, -2.9, 0], ceiling: [0, 3.55, -1, 0], window: [2, 2.2, -2.85, 0], door: [-0.4, 1.3, -2.85, 0], table: [0.6, 1, 0.8, 0], panel: [-3.85, 1.6, -1, Math.PI / 2], tank: [2.8, 1, -1.6, 0], gate: [0, 1, -2.2, 0], corner: [3.5, 3.3, -2.5, -0.6] };
const ROOM_COL = { living: ['#F4EFE2', '#C39C67'], bedroom: ['#F1EDE1', '#C39C67'], entrance: ['#F4EFE2', '#8A8FA0'], outdoor: ['#CFE3D6', '#8A8FA0'], utility: ['#E9ECF2', '#8A8FA0'] };

function buildRoom(type, product, spot) {
  const g = new Group(), [wall, floor] = ROOM_COL[type] || ROOM_COL.living;
  g.add(part(B(8, 0.1, 6), floor, [0, 0, 0]), part(B(8, 4, 0.1), wall, [0, 2, -3]), part(B(0.1, 4, 6), wall, [-4, 2, 0]));
  if (type !== 'outdoor') g.add(part(B(1.8, 1.4, 0.05), '#CFE3D6', [2, 2.2, -2.94]), part(B(2, 0.1, 0.1), '#24513A', [2, 1.45, -2.9]));
  const furniture = {
    living: [[B(3, 0.8, 1.2), '#24513A', [-1.5, 0.45, -1.8]], [B(3, 0.9, 0.3), '#24513A', [-1.5, 1, -2.4]], [B(1.2, 0.5, 0.8), '#C39C67', [0.6, 0.3, 0.8]]],
    bedroom: [[B(3.2, 0.6, 2.2), '#ffffff', [-1.4, 0.35, -1.6]], [B(3.2, 1.2, 0.2), '#24513A', [-1.4, 1, -2.8]], [B(1.2, 0.5, 0.8), '#C39C67', [0.6, 0.3, 0.8]]],
    entrance: [[B(1.6, 2.6, 0.1), '#8A6A3D', [-0.4, 1.35, -2.92]], [B(1.8, 0.05, 1), '#24513A', [-0.4, 0.08, -2.2]], [B(1.2, 0.5, 0.8), '#C39C67', [0.6, 0.3, 0.8]]],
    outdoor: [[B(4, 1.6, 0.1), '#C39C67', [0, 0.85, -2.3]], [B(0.3, 2, 0.3), '#8A8FA0', [-2.2, 1, -2.3]], [B(0.3, 2, 0.3), '#8A8FA0', [2.2, 1, -2.3]], [B(1.2, 0.5, 0.8), '#24513A', [0.6, 0.3, 0.8]]],
    utility: [[B(1.4, 2.2, 0.5), '#ffffff', [-3.6, 1.2, -1]], [B(1.2, 0.5, 0.8), '#C39C67', [0.6, 0.3, 0.8]]],
  };
  for (const [geo, c, p] of furniture[type] || furniture.living) g.add(part(geo, c, p));
  const [x, y, z, ry] = ANCHOR[spot] || ANCHOR.wall;
  const holder = new Group();
  holder.add(product);
  holder.scale.setScalar(0.9 / product.userData.size);
  holder.position.set(x, y, z + 0.1);
  holder.rotation.y = ry;
  const bad = part(B(0.25, 0.6, 0.05), '#D9433B', [x, y + 0.6, z + 0.3], undefined, true);
  const ring = part(C(0.6, 0.04, 20), GOLD, [x, y - 0.55, z + 0.3], undefined, true);
  g.add(holder, bad, ring);
  return { g, holder, bad, ring };
}

export async function mount(stage, cfg) {
  const mode = stage.dataset['3d'];
  const renderer = new WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(1);
  const canvas = renderer.domElement;
  canvas.className = 'pxi';
  canvas.setAttribute('aria-hidden', 'true');
  stage.append(canvas);
  const scene = new Scene(), camera = new PerspectiveCamera(mode === 'viewer' ? 35 : 50, 4 / 3, 0.1, 100);
  const amb = new AmbientLight(0xffffff, 0.7), sun = new DirectionalLight(0xffffff, 1.6), lamp = new PointLight('#ffe2b0', 0, 12);
  sun.position.set(3, 5, 4);
  lamp.position.set(0, 3.4, 0);
  scene.add(amb, sun, lamp);
  const model = await buildModel(cfg);
  let room, rotY = 0.5, rotX = 0.15, ex = 0, exTarget = 0, dragging = false, last, idle = true, visible = true;

  if (mode === 'viewer') {
    scene.add(model);
    const d = model.userData.size * 2.4;
    camera.position.set(0, 0, d);
    const btn = stage.parentElement.querySelector('[data-act=explode]');
    if (btn) {
      btn.disabled = false;
      btn.addEventListener('click', () => { exTarget = exTarget ? 0 : 1; btn.setAttribute('aria-pressed', String(!!exTarget)); });
    }
    canvas.addEventListener('pointerdown', (e) => { dragging = true; idle = false; last = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      rotY += (e.clientX - last[0]) * 0.01;
      rotX = Math.max(-1, Math.min(1, rotX + (e.clientY - last[1]) * 0.01));
      last = [e.clientX, e.clientY];
    });
    canvas.addEventListener('pointerup', () => { dragging = false; });
  } else {
    room = buildRoom(cfg.scene.room, model, cfg.scene.spot);
    scene.add(room.g);
    camera.position.set(1.2, 2.5, 7.2);
    camera.lookAt(0.2, 1.5, -1.5);
  }

  const ba = stage.closest('.ba'), range = ba?.querySelector('[data-act=split]');
  const setState = (after) => {
    amb.intensity = after ? 0.75 : 0.22;
    sun.intensity = after ? 1.6 : 0.45;
    lamp.intensity = after ? 6 : 0;
    room.holder.visible = room.ring.visible = after;
    room.bad.visible = !after;
  };
  const tmp = new Vector3();
  const placeHotspots = () => {
    for (const b of stage.querySelectorAll('.hotspot')) {
      const [x, y, z] = ANCHOR[b.dataset.spot] || ANCHOR.wall;
      tmp.set(x, y, z + 0.1).project(camera);
      b.style.left = `${(tmp.x + 1) * 50}%`;
      b.style.top = `${(1 - tmp.y) * 50}%`;
    }
  };

  const size = () => {
    const w = stage.clientWidth, h = stage.clientHeight;
    renderer.setSize(Math.max(1, Math.round(w / PIXEL)), Math.max(1, Math.round(h / PIXEL)), false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const draw = () => {
    if (mode === 'viewer') {
      model.rotation.set(rotX, rotY, 0);
      explode(model, ex);
      renderer.render(scene, camera);
    } else if (mode === 'compare') {
      const w = canvas.width, h = canvas.height, split = Math.round((w * (range ? +range.value : 50)) / 100);
      renderer.setScissorTest(true);
      setState(false); renderer.setScissor(0, 0, split, h); renderer.setViewport(0, 0, w, h); renderer.render(scene, camera);
      setState(true); renderer.setScissor(split, 0, w - split, h); renderer.render(scene, camera);
      renderer.setScissorTest(false);
    } else {
      setState(true);
      renderer.render(scene, camera);
      placeHotspots();
    }
  };
  const loop = () => {
    if (!visible) return;
    if (idle && !dragging) rotY += 0.006;
    ex += (exTarget - ex) * 0.12;
    draw();
    requestAnimationFrame(loop);
  };
  size();
  new ResizeObserver(() => { size(); draw(); }).observe(stage);
  if (mode === 'viewer') {
    new IntersectionObserver(([e]) => { const was = visible; visible = e.isIntersecting; if (visible && !was) loop(); }).observe(stage);
    loop();
  } else {
    range?.addEventListener('input', draw);
    draw();
  }
  stage.classList.add('live');
  ba?.classList.add('live');
}
