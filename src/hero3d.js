/* Los—IT · 3D-сцена для первого экрана
   Собирается в static/js/hero3d.js (esbuild, three.js внутри — без CDN).
   Сцена: объёмная версия пиксельного знака из логотипа + глянцевые фигуры вокруг.
   Реагирует на мышь и скролл, ставится на паузу, когда экран не виден. */
import { ACESFilmicToneMapping, AmbientLight, CapsuleGeometry, ConeGeometry, DirectionalLight, Group, IcosahedronGeometry, Mesh, MeshPhysicalMaterial, PMREMGenerator, PerspectiveCamera, SRGBColorSpace, Scene, SphereGeometry, TorusGeometry, TorusKnotGeometry, Vector3, WebGLRenderer } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const canvas = document.querySelector('[data-hero3d]');
if (canvas) init(canvas);

function init(canvas) {
  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) {
    document.documentElement.classList.add('no-webgl');
    return;
  }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isSmall = matchMedia('(max-width: 760px)').matches;

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = SRGBColorSpace;

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(0, 0, 16);

  const key = new DirectionalLight(0xffffff, 2.2);
  key.position.set(5, 8, 6);
  scene.add(key);
  const rim = new DirectionalLight(0xc8ff2e, 1.4);
  rim.position.set(-6, -3, -4);
  scene.add(rim);
  scene.add(new AmbientLight(0xffffff, 0.35));

  const mat = (color, o = {}) => new MeshPhysicalMaterial({
    color, roughness: 0.18, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.08, ...o,
  });

  const root = new Group();
  scene.add(root);

  /* --- Знак из логотипа: белая плашка + зелёные пиксели --- */
  const mark = new Group();
  const toX = (x) => (x - 28) / 10;
  const toY = (y) => -(y - 28) / 10;
  const plate = new Mesh(new RoundedBoxGeometry(3.42, 3.575, 0.55, 4, 0.12), mat(0xf7f7f2, { roughness: 0.3 }));
  plate.position.set(toX(10.8758 + 34.2484 / 2), toY(10.1438 + 35.7505 / 2), 0);
  mark.add(plate);
  const green = mat(0x069d7c, { iridescence: 0.6, iridescenceIOR: 1.4 });
  [
    [16.5839, 15.8518, 5.70806, 5.70806],
    [16.5839, 27.268, 5.70806, 12.9182],
    [22.2745, 21.5425, 17.1503, 5.75163],
    [28.0262, 15.8431, 5.69935, 24.366],
    [33.7081, 34.4782, 5.70806, 5.70806],
  ].forEach(([x, y, w, h], i) => {
    const m = new Mesh(new RoundedBoxGeometry(w / 10, h / 10, 0.6, 3, 0.07), green);
    m.position.set(toX(x + w / 2), toY(y + h / 2), 0.45);
    m.userData.baseZ = 0.45;
    m.userData.phase = i * 0.9;
    mark.add(m);
  });
  const ring = new Mesh(new TorusGeometry(3.05, 0.16, 32, 160), mat(0x069d7c, { metalness: 0.3 }));
  ring.rotation.x = 0.25;
  mark.add(ring);
  mark.position.set(isSmall ? 0.25 : 4.1, isSmall ? 2.5 : 0.2, 0);
  mark.scale.setScalar(isSmall ? 0.42 : 0.9);
  root.add(mark);

  /* --- Глянцевые фигуры-спутники --- */
  const floaters = [];
  const add = (geo, material, pos, s = 1) => {
    const m = new Mesh(geo, material);
    m.position.set(...pos);
    m.scale.setScalar(s);
    m.userData = { base: new Vector3(...pos), speed: 0.4 + Math.random() * 0.5, phase: Math.random() * 6, spin: (Math.random() - 0.5) * 0.6 };
    root.add(m);
    floaters.push(m);
    return m;
  };
  add(new TorusGeometry(0.7, 0.3, 32, 80), mat(0xc8ff2e), [6.6, 2.9, -1], 1);
  add(new SphereGeometry(0.62, 48, 48), mat(0xff5c39), [1.4, -2.6, 1.2], 1);
  add(new RoundedBoxGeometry(1.1, 1.1, 1.1, 4, 0.22), mat(0xa99bff, { iridescence: 1 }), [6.8, -2.6, 0.5], 1);
  add(new CapsuleGeometry(0.35, 1.1, 12, 24), mat(0x111114, { roughness: 0.25 }), [2.6, 3.4, -2], 1);
  if (!isSmall) {
    add(new IcosahedronGeometry(0.55, 0), mat(0x8fd3ff, { flatShading: true }), [1.6, -3.3, -2], 1);
    add(new TorusKnotGeometry(0.42, 0.14, 120, 16), mat(0xf7f7f2), [8.6, 0.2, -2.5], 1);
    add(new ConeGeometry(0.5, 0.9, 4), mat(0xc8ff2e), [9.2, -3.4, -3], 1);
  }
  if (isSmall) floaters.forEach((f) => { const b = f.userData.base; b.set(b.x * 0.45 - 1.4, b.y * 0.35 + 2.6, b.z); f.position.copy(b); f.scale.setScalar(0.5); });

  /* --- Взаимодействие --- */
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  window.addEventListener('pointermove', (e) => {
    mouse.tx = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.ty = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });
  let scrollK = 0;
  window.addEventListener('scroll', () => { scrollK = Math.min(window.scrollY / window.innerHeight, 1.5); }, { passive: true });

  // клик по знаку — «взрыв» пикселей
  let burst = 0;
  canvas.addEventListener('pointerdown', () => { burst = 1; });

  function resize() {
    const r = canvas.getBoundingClientRect();
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / r.height;
    camera.updateProjectionMatrix();
    if (!isSmall) mark.position.x = Math.max(2.2, Math.min(4.1, Math.tan(Math.PI / 180 * 16) * 16 * camera.aspect - 3));
  }
  resize();
  window.addEventListener('resize', resize);

  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) loop(); }).observe(canvas);

  const t0 = performance.now();
  let raf = 0;
  function loop() {
    cancelAnimationFrame(raf);
    if (!visible) return;
    raf = requestAnimationFrame(loop);
    const t = (performance.now() - t0) / 1000;
    mouse.x += (mouse.tx - mouse.x) * 0.06;
    mouse.y += (mouse.ty - mouse.y) * 0.06;
    burst *= 0.94;

    const m = reduce ? 0.2 : 1;
    mark.rotation.y = Math.sin(t * 0.5) * 0.35 * m + mouse.x * 0.5;
    mark.rotation.x = Math.cos(t * 0.4) * 0.12 * m + mouse.y * 0.35;
    mark.position.y = (isSmall ? 2.5 : 0.2) + Math.sin(t * 0.8) * 0.15 * m;
    mark.children.forEach((c) => {
      if (c.userData.baseZ === undefined) return;
      c.position.z = c.userData.baseZ + (Math.sin(t * 1.6 + c.userData.phase) * 0.12 * m) + burst * (1.4 + c.userData.phase * 0.4);
    });
    ring.rotation.z = t * 0.25;

    floaters.forEach((f) => {
      const u = f.userData;
      f.position.x = u.base.x + Math.cos(t * u.speed + u.phase) * 0.25 * m - mouse.x * 0.6 + scrollK * (u.base.x - 3) * 0.5;
      f.position.y = u.base.y + Math.sin(t * u.speed * 1.3 + u.phase) * 0.35 * m + mouse.y * 0.5 + scrollK * 2;
      f.rotation.x += 0.004 + u.spin * 0.01;
      f.rotation.y += 0.006 + u.spin * 0.01;
    });
    root.position.y = scrollK * 1.8;
    root.rotation.z = scrollK * -0.15;
    renderer.render(scene, camera);
  }
  loop();
  document.documentElement.classList.add('webgl-ready');
}
