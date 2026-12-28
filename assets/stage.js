/*
  The 3D centerpiece and the opening title sequence.

  One object throughout: a violet core with six gold arms, one engine and its
  six surfaces. It is drawn once offscreen and copied into each place it
  appears (opening, hero, engine section), so there is a single WebGL context.

  The page never depends on this file. Without WebGL the hero keeps its flat
  gold panel; with reduced motion the object is a still and the opening is off.
*/
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, Group, Mesh,
  MeshBasicMaterial, MeshPhysicalMaterial, PerspectiveCamera, PlaneGeometry, PMREMGenerator,
  Points, PointsMaterial, Quaternion, Scene, SphereGeometry, TorusGeometry, Vector3,
  WebGLRenderer, ACESFilmicToneMapping,
} from './vendor/three.module.min.js';

const root = document.documentElement;
const $ = (s) => document.querySelector(s);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const out = (t) => 1 - (1 - t) ** 3;
const span = (t, a, b) => clamp((t - a) / (b - a));

/* ---------- Object ---------- */

const RADIUS = 2.55; // center to the tip of an arm
const DIST = 13;     // resting camera distance

// Same order as the six links in the engine section.
const ARMS = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [-1, 0, 0], [0, -1, 0], [0, 0, -1]].map((v) => new Vector3(...v));

function build() {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0, 0);
  renderer.autoClear = true;

  // Studio lighting: long softboxes in a dark room, which is what makes gold read as gold.
  const studio = new Scene();
  studio.background = new Color(0x4a3a22);
  const box = (hex, power, w, h, x, y, z) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(hex).multiplyScalar(power), side: 2 }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    studio.add(m);
  };
  box(0xfff0cf, 2.6, 16, 12, 0, 9, 1);    // overhead
  box(0xfff4dc, 9, 5, 2, -3, 7, 6);       // key
  box(0xffe9bd, 1.7, 7, 12, -10, 2, 3);   // broad fill
  box(0xffe2b0, 5, 1.4, 10, 8, 1, 5);     // edge strip
  box(0xffedc8, 1.3, 9, 5, 2, 0, 11);     // front
  box(0xbfa2ff, 4, 4, 8, 7, 2, -8);       // violet rim
  box(0x8f6bff, 2, 8, 3, -5, -7, -4);
  const pmrem = new PMREMGenerator(renderer);

  const scene = new Scene();
  scene.environment = pmrem.fromScene(studio, 0.025).texture;
  pmrem.dispose();

  const gold = new MeshPhysicalMaterial({ color: 0xf0b93c, metalness: 1, roughness: 0.2, clearcoat: 0.5, clearcoatRoughness: 0.08 });
  const satin = new MeshPhysicalMaterial({ color: 0xdca735, metalness: 1, roughness: 0.38 });
  const violet = new MeshPhysicalMaterial({ color: 0x6a1cb0, metalness: 0.3, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04 });

  const object = new Group();
  object.add(new Mesh(new SphereGeometry(0.82, 64, 48), violet));
  const up = new Vector3(0, 1, 0);
  const rod = (from, to, r1, r2, mat) => {
    const m = new Mesh(new CylinderGeometry(r2, r1, from.distanceTo(to), 28), mat);
    m.position.copy(from).add(to).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(up, to.clone().sub(from).normalize());
    object.add(m);
  };
  const tips = ARMS.map((dir) => {
    const at = (d) => dir.clone().multiplyScalar(d);
    rod(at(0.7), at(1.95), 0.17, 0.085, gold);
    const ring = new Mesh(new TorusGeometry(0.2, 0.055, 16, 40), satin);
    ring.position.copy(at(0.92));
    ring.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), dir);
    object.add(ring);
    const tip = new Mesh(new SphereGeometry(0.44, 48, 32), gold.clone());
    tip.position.copy(at(2.11));
    object.add(tip);
    return tip;
  });
  // The frame that ties the six arms together.
  ARMS.forEach((a, i) => ARMS.forEach((b, j) => {
    if (j > i && a.dot(b) === 0) rod(a.clone().multiplyScalar(2.11), b.clone().multiplyScalar(2.11), 0.028, 0.028, satin);
  }));
  const orbit = new Mesh(new TorusGeometry(1.32, 0.03, 12, 120), gold);
  orbit.rotation.set(1.1, 0.5, 0);
  object.add(orbit);
  scene.add(object);

  // Gold dust, only lit during the opening.
  const n = 260;
  const pos = new Float32Array(n * 3);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n; i++) pos.set([(rnd() - 0.5) * 16, (rnd() - 0.5) * 9, (rnd() - 0.5) * 12], i * 3);
  const dots = new BufferGeometry();
  dots.setAttribute('position', new BufferAttribute(pos, 3));
  const glow = document.createElement('canvas');
  glow.width = glow.height = 32;
  const g2 = glow.getContext('2d');
  const grad = g2.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, '#fff'); grad.addColorStop(0.35, 'rgba(255,255,255,.5)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
  g2.fillStyle = grad;
  g2.fillRect(0, 0, 32, 32);
  const dust = new Points(dots, new PointsMaterial({ color: 0xf0c75a, map: new CanvasTexture(glow), size: 0.075, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false }));
  scene.add(dust);

  return { renderer, scene, object, tips, orbit, dust, camera: new PerspectiveCamera(30, 1, 0.05, 60) };
}

let gl;
try { gl = build(); } catch { gl = null; }

/*
  Draw the object into a 2D canvas so that its center lands on pixel (x, y)
  and an arm is `size` pixels long. The camera is shifted instead of the
  object, so it looks identical whatever canvas it is drawn into. That is
  what lets the opening hand over to the hero without a jump.
*/
const eye = new Vector3();
const sizeNow = [0, 0];
function draw(canvas, w, h, { x, y, size, cam = null, look = null, zoom = 1 }) {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const W = Math.round(w * dpr), H = Math.round(h * dpr);
  if (!W || !H) return;
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  if (W > sizeNow[0] || H > sizeNow[1]) {
    sizeNow[0] = Math.max(W, sizeNow[0]); sizeNow[1] = Math.max(H, sizeNow[1]);
    gl.renderer.setSize(sizeNow[0], sizeNow[1], false);
  }
  gl.renderer.setViewport(0, 0, W, H);
  gl.renderer.setScissor(0, 0, W, H);
  gl.renderer.setScissorTest(true);
  const c = gl.camera;
  c.position.copy(cam ?? eye.set(0, 0, DIST));
  c.lookAt(look ?? eye.set(0, 0, 0));
  c.aspect = w / h;
  c.fov = (2 * Math.atan(h / (2 * (size * zoom * DIST) / RADIUS)) * 180) / Math.PI;
  c.setViewOffset(w, h, w / 2 - x, h / 2 - y, w, h);
  c.updateProjectionMatrix();
  gl.renderer.render(gl.scene, c);
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(gl.renderer.domElement, 0, sizeNow[1] - H, W, H, 0, 0, W, H);
}

/* ---------- Places on the page ---------- */

const hero = $('.hero');
const heroCanvas = $('.hero-3d');
const portrait = $('.portrait');
const engine = $('.shot');
const engineCanvas = $('.shot-3d');
const doors = [...document.querySelectorAll('.doors a')];

// Where the object rests in the hero, in hero coordinates.
function heroSpot() {
  const r = hero.getBoundingClientRect();
  if (portrait) {
    const p = portrait.getBoundingClientRect();
    return { w: r.width, h: r.height, x: p.left - r.left + p.width * 0.57, y: p.top - r.top + p.height * 0.24, size: p.width * 0.57 };
  }
  return { w: r.width, h: r.height, x: Math.min(r.width * 0.84, r.width / 2 + 430), y: r.height * 0.5, size: r.height * 0.42 };
}

// At rest the object faces the reader down its long diagonal, so all six arms
// show as an even star. The roll keeps the arms from standing straight up or
// lying level behind the portrait's head.
const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
const turn = (axis, angle) => new Quaternion().setFromAxisAngle(axis, angle);
const REST = new Quaternion().setFromUnitVectors(new Vector3(1, 1, 1).normalize(), Z);
REST.premultiply(turn(Z, 0.3 - Math.atan2(...(({ x, y }) => [y, x])(X.clone().applyQuaternion(REST)))));
const spun = (pitch, yaw, roll = 0) => turn(X, pitch).multiply(turn(Y, yaw)).multiply(turn(Z, roll)).multiply(REST);

const pointer = { x: 0, y: 0 };
const heroQ = REST.clone();
const engineQ = REST.clone();
const lit = ARMS.map(() => 0);
let drift = 0, active = -1, filming = false, awake = 0, running = false, last = 0;

const seen = (el) => {
  if (!el) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.bottom > 0 && r.top < innerHeight;
};

function drawHero() {
  const s = heroSpot();
  gl.object.quaternion.copy(heroQ);
  gl.scene.environmentRotation.set(0, drift * 0.8 + pointer.x * 0.5, 0);
  draw(heroCanvas, s.w, s.h, s);
}

function drawEngine() {
  const r = engine.getBoundingClientRect();
  const narrow = r.width < 640;
  gl.object.quaternion.copy(engineQ);
  gl.scene.environmentRotation.set(0, drift + scrollY * 0.0016, 0);
  gl.tips.forEach((t, i) => { t.material.emissive.setHex(0x9b6bff); t.material.emissiveIntensity = lit[i] * 0.85; });
  draw(engineCanvas, r.width, r.height, { x: r.width * (narrow ? 0.72 : 0.7), y: r.height * (narrow ? 0.43 : 0.5), size: r.height * (narrow ? 0.4 : 0.47) });
  gl.tips.forEach((t) => { t.material.emissiveIntensity = 0; });
}

/*
  Motion follows the reader. Pointer and scroll wake the loop; a few seconds
  after the last input everything eases to a stop and nothing more is drawn.
*/
function frame(now) {
  if (filming) { running = false; return; }
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  drift += dt * 0.5 * clamp((awake - now) / 2500);
  const k = 1 - Math.exp(-dt * 4);
  if (seen(heroCanvas)) {
    heroQ.slerp(spun(pointer.y * 0.35, Math.sin(drift) * 0.32 + pointer.x * 0.6, -scrollY * 0.0009), k);
    drawHero();
  }
  if (seen(engine)) {
    const at = engine.getBoundingClientRect().top / innerHeight;
    const goal = active < 0
      ? spun(pointer.y * 0.15, drift + pointer.x * 0.3 - at * 1.9)
      : new Quaternion().setFromUnitVectors(ARMS[active], new Vector3(-0.8, 0.12, 0.62).normalize());
    engineQ.slerp(goal, k);
    lit.forEach((v, i) => { lit[i] = mix(v, i === active ? 1 : 0, k); });
    drawEngine();
  }
  if (now < awake) requestAnimationFrame(frame); else running = false;
}
function wake(ms = 4500) {
  if (still || filming) return;
  const now = performance.now();
  awake = Math.max(awake, now + ms);
  if (!running) { running = true; last = now; requestAnimationFrame(frame); }
}
function redraw() {
  if (filming) return;
  if (seen(heroCanvas)) drawHero();
  if (engine) drawEngine();
}

/* ---------- Opening title sequence ---------- */

const film = $('.film');
const LENGTH = 7.4;
const LAND = 5.7;
const V = (x, y, z) => new Vector3(x, y, z);
// Each shot moves the camera from one place to another and holds one title.
const SHOTS = [
  { a: 0.15, b: 2.05, from: [V(3.4, 1.2, 3.6), V(1.3, 0.5, 0)], to: [V(1.6, 1.9, 4.9), V(0.5, 0.05, 0)], zoom: 1.15, yaw: [0.1, 0.55] },
  { a: 2.05, b: 3.95, from: [V(-3.6, 5.2, 3.4), V(-0.5, 0.3, 0)], to: [V(-1, 4.2, 6.4), V(0, -0.35, 0)], zoom: 1.1, yaw: [1.2, 1.8] },
  { a: 3.95, b: LAND, from: [V(0, -3.2, 7), V(0, 0, 0)], to: [V(0, 0, DIST), V(0, 0, 0)], zoom: 1, yaw: [-2.6, -0.5] },
];

function playFilm(done) {
  const canvas = film.querySelector('canvas');
  const cards = [...film.querySelectorAll('.card')];
  const set = film.querySelector('.set');
  const beams = [...film.querySelectorAll('.beam')];
  let start = null, over = false;
  filming = true;
  root.classList.add('film-on');
  scrollTo({ top: 0, behavior: 'instant' });

  const finish = () => {
    if (over) return;
    over = true;
    filming = false;
    gl.dust.material.opacity = 0;
    heroQ.copy(spun(0, 0));
    drift = 0;
    drawHero();
    root.classList.remove('film-on', 'film-wait', 'landing');
    root.classList.add('landed');
    ['keydown', 'wheel', 'touchmove'].forEach((e) => removeEventListener(e, skip));
    done();
    wake(5000);
  };
  const skip = (e) => { if (e.type !== 'keydown' || !['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) finish(); };
  ['keydown', 'wheel', 'touchmove'].forEach((e) => addEventListener(e, skip, { passive: true }));
  film.querySelector('.cut').onclick = finish;

  const tick = (now) => {
    if (over) return;
    start ??= now;
    const t = (now - start) / 1000;
    if (t >= LENGTH) { finish(); return; }
    const w = innerWidth, h = innerHeight;
    const wide = Math.min(w * 0.36, h * 0.4);

    cards.forEach((c, i) => {
      const s = SHOTS[i];
      const p = span(t, s.a, s.b);
      c.style.opacity = Math.min(span(t, s.a + 0.12, s.a + 0.6), 1 - span(t, s.b - 0.35, s.b - 0.04));
      c.style.letterSpacing = `${mix(-0.035, -0.012, p)}em`;
    });
    beams.forEach((b, i) => {
      b.style.transform = `rotate(${[-34, 30][i] + Math.sin(t * 0.9 + i * 2) * 14}deg)`;
      b.style.opacity = 0.9 * span(t, 0.2, 1) * (1 - span(t, LAND, LAND + 0.6));
    });
    gl.dust.material.opacity = 0.75 * span(t, 0.1, 0.9) * (1 - span(t, LAND, LAND + 0.4));
    gl.dust.rotation.y = t * 0.05;

    const spot = heroSpot();
    const box = hero.getBoundingClientRect();
    if (t < LAND) {
      const s = SHOTS.find((q) => t < q.b);
      const p = span(t, s.a, s.b);
      const e = s === SHOTS[2] ? out(p) : p;
      gl.object.quaternion.copy(spun(0, mix(s.yaw[0], s.yaw[1], e)));
      gl.scene.environmentRotation.set(0, t * 0.9, 0);
      draw(canvas, w, h, {
        x: w / 2, y: h * 0.46, size: wide, zoom: s.zoom,
        cam: s.from[0].clone().lerp(s.to[0], e), look: s.from[1].clone().lerp(s.to[1], e),
      });
      canvas.style.opacity = span(t, 0.1, 0.7);
    } else {
      // Landing: the stage lights come up and the object flies to its mark behind the portrait.
      root.classList.add('landing');
      const e = ease(span(t, LAND, LENGTH - 0.25));
      gl.object.quaternion.copy(spun(0, mix(-0.5, 0, e)));
      gl.scene.environmentRotation.set(0, mix(LAND * 0.9, Math.PI * 2, e), 0);
      draw(canvas, w, h, { x: mix(w / 2, spot.x + box.left, e), y: mix(h * 0.46, spot.y + box.top, e), size: mix(wide, spot.size, e) });
      set.style.opacity = 1 - ease(span(t, LAND + 0.1, LENGTH - 0.55));
    }
    requestAnimationFrame(tick);
  };
  set.style.opacity = 1;
  requestAnimationFrame(tick);
}

/* ---------- Start ---------- */

if (!gl) {
  root.classList.remove('film-wait');
} else {
  root.classList.add('has-3d');
  redraw();
  const play = () => playFilm(() => { try { sessionStorage.setItem('opening', 'seen'); } catch { /* private mode */ } });
  if (root.classList.contains('film-wait') && film) document.fonts.ready.then(play);
  else wake(5000);

  const replay = $('.replay');
  if (replay && !still) {
    replay.hidden = false;
    replay.addEventListener('click', () => { root.classList.remove('landed'); play(); });
  }
  addEventListener('resize', redraw);
  addEventListener('load', redraw);
  addEventListener('scroll', () => wake(2600), { passive: true });
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    pointer.x = e.clientX / innerWidth - 0.5;
    pointer.y = e.clientY / innerHeight - 0.5;
    wake(2600);
  }, { passive: true });
  doors.forEach((a, i) => {
    const on = () => { active = i; wake(); };
    const off = () => { active = -1; wake(); };
    a.addEventListener('pointerenter', on); a.addEventListener('focus', on);
    a.addEventListener('pointerleave', off); a.addEventListener('blur', off);
  });
}
