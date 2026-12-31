// The 3D results stage: three columns at true scale and a coin that lands on the chosen one.
// home.js builds the buttons and loads this file only when the hero is on screen.
import {WebGLRenderer, Scene, PerspectiveCamera, HemisphereLight, DirectionalLight, MeshStandardMaterial, Mesh, Group,
  CylinderGeometry, TorusGeometry, PlaneGeometry, ShadowMaterial, Shape, ExtrudeGeometry, PCFSoftShadowMap, Vector3} from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const wrap = document.querySelector('.stage3d');
const canvas = wrap.querySelector('canvas');
const buttons = [...wrap.querySelectorAll('button')];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const material = (color, roughness = 0.55) => new MeshStandardMaterial({color, roughness});
const M = {green: material('#15845c'), deep: material('#0f4a36'), mint: material('#d5e6c9', 0.8), paper: material('#fdfdfb', 0.8), gold: material('#ffd95c', 0.4), amber: material('#d9a92c', 0.5)};

function mesh(geometry, m, x = 0, y = 0, z = 0) {
  const object = new Mesh(geometry, m);
  object.position.set(x, y, z);
  object.castShadow = object.receiveShadow = true;
  return object;
}
const box = (w, h, d, m, x, y, z, r = 0.1) => mesh(new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2, h / 2, d / 2)), m, x, y, z);
const disc = (r, h, m, x, y, z) => mesh(new CylinderGeometry(r, r, h, 56), m, x, y, z);
function spark(size, m, depth) {
  const group = new Group();
  for (let i = 0; i < 4; i++) {
    const bar = box(size * 0.17, size, depth, m, 0, 0, 0, 0.04);
    bar.rotation.z = i * Math.PI / 4;
    group.add(bar);
  }
  return group;
}
function makeCoin(r) {
  const group = new Group();
  const body = disc(r, r * 0.24, M.gold);
  body.rotation.x = Math.PI / 2;
  group.add(body);
  for (const side of [1, -1]) {
    const mark = spark(r * 0.95, M.amber, r * 0.08);
    mark.position.z = side * r * 0.12;
    group.add(mesh(new TorusGeometry(r * 0.86, r * 0.05, 10, 48), M.amber, 0, 0, side * r * 0.12), mark);
  }
  return group;
}
function makeArrow(s, m) {
  const shape = new Shape();
  [[-0.16, -0.8], [0.16, -0.8], [0.16, 0.1], [0.5, 0.1], [0, 0.8], [-0.5, 0.1], [-0.16, 0.1]]
    .forEach(([x, y], i) => i ? shape.lineTo(x * s, y * s) : shape.moveTo(x * s, y * s));
  return mesh(new ExtrudeGeometry(shape, {depth: 0.2 * s, bevelEnabled: true, bevelSize: 0.05 * s, bevelThickness: 0.05 * s, bevelSegments: 3}), m);
}

function run() {
  const renderer = new WebGLRenderer({canvas, alpha: true, antialias: true, powerPreference: 'low-power'});
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  const scene = new Scene();
  const camera = new PerspectiveCamera(26, 1, 0.1, 80);
  scene.add(new HemisphereLight('#ffffff', '#cfe0c6', 2.1));
  const sun = new DirectionalLight('#fff6df', 2.3);
  sun.position.set(-4, 9, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 5;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, {left: -5, right: 5, top: 5, bottom: -5, far: 30});
  scene.add(sun);
  const floor = mesh(new PlaneGeometry(80, 40), new ShadowMaterial({color: '#093b2b', opacity: 0.13}));
  floor.rotation.x = -Math.PI / 2;
  floor.castShadow = false;
  scene.add(floor);

  const world = new Group();
  scene.add(world);
  world.add(disc(3.15, 0.22, M.mint, 0, 0.11, 0), disc(2.85, 0.1, M.paper, 0, 0.27, 0));
  const X = [1.75, 0, -1.75];
  const H = buttons.map(button => Number(button.dataset.value));
  const unit = 2.6 / Math.max(...H); // Heights start at zero, so columns compare honestly.
  const columns = H.map((value, i) => {
    H[i] = value * unit;
    const group = new Group();
    group.position.set(X[i], 0.32, i === 1 ? 0.25 : -0.1);
    const body = box(1.15, H[i], 1.15, M.green, 0, H[i] / 2, 0, 0.13);
    group.add(body);
    world.add(group);
    return {group, body, grown: 0.02, lift: 0};
  });
  const coin = makeCoin(0.46);
  const star = spark(0.62, M.gold, 0.16);
  star.position.set(-2.75, 3.7, -0.8);
  const arrow = makeArrow(0.62, M.deep);
  arrow.position.set(2.85, 3.2, -0.9);
  arrow.rotation.z = -0.5;
  [star, arrow].forEach(object => object.traverse(part => { part.castShadow = false; }));
  world.add(coin, star, arrow);

  let on = 0, raf = 0, seen = false, last = 0, clock = 0, width = 1, height = 1;
  let coinX = X[0], coinY = 5, hop = 0, spin = 0, spinTo = 0, drag = null, slow = 0, still = false, wake = 0;
  const mouse = {x: 0, y: 0, sx: 0, sy: 0};
  const point = new Vector3();
  const ease = (from, to, dt, speed = 6) => calm.matches ? to : from + (to - from) * (1 - Math.exp(-dt * speed));
  const kick = () => { wake = 2.5; if (!raf && seen && !document.hidden) { last = 0; raf = requestAnimationFrame(loop); } };

  function draw(t, dt) {
    clock += dt;
    mouse.sx = ease(mouse.sx, mouse.x, dt, 5);
    mouse.sy = ease(mouse.sy, mouse.y, dt, 5);
    spin = ease(spin, spinTo, dt);
    const move = calm.matches ? 0 : 1;
    world.rotation.y = -0.32 + spin + mouse.sx * 0.16 + move * Math.sin(t * 0.35) * 0.04;
    world.rotation.x = mouse.sy * 0.04;
    columns.forEach((column, i) => {
      column.grown = ease(column.grown, calm.matches || clock > i * 0.16 ? 1 : 0, dt, 4);
      column.body.scale.y = Math.max(0.02, column.grown);
      column.body.position.y = H[i] * column.grown / 2;
      column.lift = ease(column.lift, i === on ? 0.12 : 0, dt);
      column.group.position.y = 0.32 + column.lift;
    });
    const target = 0.32 + columns[on].lift + H[on] * columns[on].grown + 0.52;
    coinX = ease(coinX, X[on], dt, 5);
    coinY = ease(coinY, target, dt, 5);
    hop = Math.max(0, hop - dt * 1.5);
    coin.position.set(coinX, coinY + Math.sin(hop * Math.PI) * 0.75, columns[on].group.position.z);
    coin.rotation.y = move ? t * 0.8 + hop * 5 : 0.3;
    star.rotation.z = move * t * 0.25;
    star.position.y = 3.7 + move * Math.sin(t * 0.9) * 0.1;
    arrow.position.y = 3.2 + move * Math.sin(t * 0.9 + 2) * 0.1;
    world.updateMatrixWorld();
    columns.forEach((column, i) => {
      point.set(0, H[i] * 0.5 * column.grown, 0.6).applyMatrix4(column.group.matrixWorld).project(camera);
      buttons[i].style.transform = `translate(-50%,-50%) translate(${((point.x + 1) / 2 * width).toFixed(1)}px,${((1 - point.y) / 2 * height).toFixed(1)}px)`;
    });
  }
  function loop(now) {
    raf = 0;
    const gap = last ? (now - last) / 1000 : 0.016;
    last = now;
    // A struggling device settles, then redraws only when touched.
    slow = gap > 0.07 && gap < 1 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 12) still = true;
    const dt = Math.min(0.05, gap);
    wake -= dt;
    draw(now / 1000, dt);
    renderer.render(scene, camera);
    if (seen && !document.hidden && (wake > 0 || !(still || calm.matches))) raf = requestAnimationFrame(loop);
  }

  wrap.addEventListener('pick', () => {
    on = Number(wrap.dataset.on);
    hop = calm.matches ? 0 : 1;
    columns.forEach((column, i) => { column.body.material = i === on ? M.deep : M.green; });
    kick();
  });
  on = Number(wrap.dataset.on);
  columns[on].body.material = M.deep;
  coinX = X[on];
  wrap.addEventListener('pointermove', event => {
    if (calm.matches || event.pointerType !== 'mouse') return;
    const area = wrap.getBoundingClientRect();
    mouse.x = ((event.clientX - area.left) / area.width - 0.5) * 2;
    mouse.y = ((event.clientY - area.top) / area.height - 0.5) * 2;
    kick();
  }, {passive: true});
  wrap.addEventListener('pointerleave', () => { mouse.x = mouse.y = 0; kick(); });
  canvas.addEventListener('pointerdown', event => { drag = {x: event.clientX, spin: spinTo}; canvas.setPointerCapture(event.pointerId); });
  canvas.addEventListener('pointermove', event => {
    if (!drag) return;
    spinTo = Math.max(-0.7, Math.min(0.7, drag.spin + (event.clientX - drag.x) * 0.006));
    kick();
  });
  for (const name of ['pointerup', 'pointercancel']) canvas.addEventListener(name, () => { drag = null; spinTo = 0; kick(); });

  new ResizeObserver(() => {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 700 ? 1.5 : 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    const distance = Math.max(14.5, 16.4 / camera.aspect);
    camera.position.set(0, distance * 0.36, distance);
    camera.lookAt(0, 1.75, 0);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    kick();
  }).observe(canvas);
  new IntersectionObserver(entries => { seen = entries[0].isIntersecting; kick(); }, {rootMargin: '80px'}).observe(canvas);
  document.addEventListener('visibilitychange', kick);
  calm.addEventListener('change', kick);
  canvas.addEventListener('webglcontextlost', () => document.documentElement.classList.remove('has-3d'));
  wrap.classList.add('is-ready');
}
try { run(); } catch { document.documentElement.classList.remove('has-3d'); }
