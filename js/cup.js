// The Coffee Dose paper cup in 3D: the real cup artwork (drips, caravan,
// wordmark, mountain sleeve) is painted on a canvas and wrapped around it.
// It lives in "slots" (hero, anatomy); in anatomy it opens into four layers.
import * as THREE from '../vendor/three.module.min.js';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';

const loadImg = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const damp = (cur, target, k, dt) => cur + (target - cur) * (1 - Math.exp(-k * dt));

// seeded random so the artwork is identical on every load
function rng(seed) { return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; }

async function paintCupTexture() {
  // the real cup artwork, unwrapped straight from the brand mockup (front: Coffee Dose, back: جرعة قهوة)
  const photo = await loadImg('assets/img/cup-wrap.webp?v=7');
  if (photo) {
    const t = new THREE.Texture(photo); t.needsUpdate = true;
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.offset.x = 0.5; t.anisotropy = 8;
    return t;
  }
  return paintCupFallback();
}

async function paintCupFallback() {
  // Matches the real cup: kraft paper with a soft marbled grain, outlined drip waves
  // under the rim, caravan + wordmark (front) / جرعة قهوة (back), a rocky mountain
  // sleeve and a dark brown base band.
  const W = 2048, H = 840;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const R = rng(7);
  const [car, word] = await Promise.all([loadImg('assets/img/caravan.png'), loadImg('assets/img/wordmark.webp')]);
  try { await Promise.race([document.fonts.load('150px Lalezar'), new Promise((r) => setTimeout(r, 1500))]); } catch (e) {}
  const LINE = '#3A281D';

  // kraft paper: base, big soft mottling, fine fibres
  const paper = g.createLinearGradient(0, 0, 0, H);
  paper.addColorStop(0, '#E6CCAA'); paper.addColorStop(.55, '#DDBF9B'); paper.addColorStop(1, '#D6B691');
  g.fillStyle = paper; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 70; i++) {
    const x = R() * W, y = R() * H, r = 60 + R() * 220;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    const dark = R() > .5;
    gr.addColorStop(0, dark ? 'rgba(150,110,75,.10)' : 'rgba(255,240,220,.14)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 1800; i++) {
    g.fillStyle = R() > .5 ? 'rgba(110,80,50,.06)' : 'rgba(255,245,230,.09)';
    g.fillRect(R() * W, R() * H, 3 + R() * 30, 1 + R() * 1.5);
  }

  // drip waves under the rim: smooth lobes, each layer outlined with a thin dark line
  const TAU = Math.PI * 2;
  const wave = (base, amp, k, phase, fill, seed) => {
    const r = rng(seed);
    const ph2 = r() * TAU, ph3 = r() * TAU;
    const y = (x) => base + amp * (.55 * Math.sin((x / W) * TAU * k + phase) + .3 * Math.sin((x / W) * TAU * (k * 2 + 1) + ph2) + .15 * Math.sin((x / W) * TAU * (k * 3 + 2) + ph3));
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, y(0));
    for (let x = 0; x <= W; x += 8) g.lineTo(x, y(x));
    g.lineTo(W, 0); g.closePath();
    g.fillStyle = fill; g.fill();
    g.beginPath(); g.moveTo(0, y(0)); for (let x = 0; x <= W; x += 8) g.lineTo(x, y(x));
    g.lineWidth = 2.6; g.strokeStyle = LINE; g.stroke();
    return y;
  };
  // integer k keeps every wave seamless around the cup
  wave(150, 46, 5, .4, '#D3B08B', 3);
  const yMid = wave(104, 34, 6, 1.7, '#BE9874', 11);
  wave(52, 18, 7, 2.6, '#A88261', 23);
  // rounded coffee drops hanging from the middle wave
  const drops = [130, 470, 760, 1150, 1420, 1760];
  drops.forEach((x, i) => {
    const top = yMid(x) - 6, len = 34 + (i % 3) * 22, w = 46 + (i % 2) * 18;
    g.beginPath();
    g.moveTo(x - w / 2, top);
    g.bezierCurveTo(x - w / 2, top + len * .7, x - w * .42, top + len + w * .45, x, top + len + w * .45);
    g.bezierCurveTo(x + w * .42, top + len + w * .45, x + w / 2, top + len * .7, x + w / 2, top);
    g.closePath();
    g.fillStyle = '#8F6B4D'; g.fill(); g.lineWidth = 2.6; g.strokeStyle = LINE; g.stroke();
  });

  // rocky mountain sleeve
  const mBase = 700;
  const ridge = [];
  { const r = rng(5); let x = 0; ridge.push([0, mBase - 40]);
    while (x < W) { const w = 60 + r() * 110; const h = 40 + r() * 95 + (r() > .8 ? 40 : 0); ridge.push([x + w * .5, mBase - h]); ridge.push([x + w, mBase - 20 - r() * 35]); x += w; }
    ridge[ridge.length - 1] = [W, mBase - 40]; }
  g.beginPath(); g.moveTo(0, 790); ridge.forEach(([x, y]) => g.lineTo(x, y)); g.lineTo(W, 790); g.closePath();
  const rock = g.createLinearGradient(0, mBase - 140, 0, 790);
  rock.addColorStop(0, '#5E4331'); rock.addColorStop(.6, '#4A3324'); rock.addColorStop(1, '#3B281B');
  g.fillStyle = rock; g.fill();
  g.save(); g.clip();
  // rock facets: light strokes falling from each peak, dark cracks between
  const r2 = rng(19);
  for (let i = 1; i < ridge.length - 1; i += 2) {
    const [px, py] = ridge[i];
    for (let j = 0; j < 7; j++) {
      const len = 30 + r2() * 90, dx = (r2() - .5) * 70;
      g.beginPath(); g.moveTo(px + (r2() - .5) * 20, py + 4 + r2() * 10);
      g.quadraticCurveTo(px + dx * .4, py + len * .5, px + dx, py + len);
      g.lineWidth = 1.5 + r2() * 2.5; g.strokeStyle = r2() > .4 ? 'rgba(160,125,95,.38)' : 'rgba(25,15,8,.45)'; g.stroke();
    }
  }
  for (let i = 0; i < 260; i++) { g.fillStyle = r2() > .5 ? 'rgba(140,105,78,.25)' : 'rgba(20,12,6,.3)'; g.fillRect(r2() * W, mBase - 120 + r2() * 210, 2 + r2() * 10, 1 + r2() * 2); }
  g.restore();
  g.beginPath(); ridge.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.lineWidth = 2.2; g.strokeStyle = '#2E1F15'; g.stroke();
  // base band
  const base = g.createLinearGradient(0, 790, 0, H);
  base.addColorStop(0, '#4E3526'); base.addColorStop(1, '#3E2A1D');
  g.fillStyle = base; g.fillRect(0, 790, W, H - 790);
  g.fillStyle = 'rgba(255,230,200,.12)'; g.fillRect(0, 790, W, 2);

  const ink = '#2A1D16';
  const tinted = (img) => {
    const t = document.createElement('canvas'); t.width = img.width; t.height = img.height;
    const tg = t.getContext('2d'); tg.drawImage(img, 0, 0); tg.globalCompositeOperation = 'source-in'; tg.fillStyle = ink; tg.fillRect(0, 0, t.width, t.height); return t;
  };
  // front: caravan + Coffee Dose (centre of canvas = front of cup after offset)
  const front = (cx) => {
    if (car) { const w = 200, h = w * car.height / car.width; g.drawImage(car, cx - w / 2, 270, w, h); }
    if (word) { const w = 420, h = w * word.height / word.width; g.drawImage(tinted(word), cx - w / 2, 445, w, h); }
  };
  // back: caravan + جرعة قهوة
  const back = (cx) => {
    if (car) { const w = 200, h = w * car.height / car.width; g.drawImage(car, cx - w / 2, 270, w, h); }
    g.save(); g.fillStyle = ink; g.font = '128px Lalezar, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.direction = 'rtl';
    g.fillText('جرعة قهوة', cx, 590); g.restore();
  };
  front(W / 2);
  back(0); back(W);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.offset.x = 0.5;
  tex.anisotropy = 8;
  return tex;
}

function radialTexture(inner, outer) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, inner); gr.addColorStop(1, outer); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export async function createCup({ canvas, mobile, reduced }) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
  camera.position.set(0, 0, 14);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const key = new THREE.DirectionalLight(0xffe2b8, 2.4); key.position.set(-4, 6, 6); scene.add(key);
  const rim = new THREE.DirectionalLight(0xffb35a, 1.6); rim.position.set(5, 2, -4); scene.add(rim);
  const hemi = new THREE.HemisphereLight(0xfff2e0, 0x3a1f12, .6); scene.add(hemi);

  const tex = await paintCupTexture();

  // ---- the cup
  const root = new THREE.Group(); scene.add(root);
  const tilt = new THREE.Group(); root.add(tilt);
  const spin = new THREE.Group(); tilt.add(spin);

  const cupG = new THREE.Group(); spin.add(cupG);
  const prof = [new THREE.Vector2(0.74, -1.44), new THREE.Vector2(0.87, -0.17), new THREE.Vector2(1.0, 1.1)];
  const wallGeo = new THREE.LatheGeometry(prof, 128);
  const wall = new THREE.Mesh(wallGeo, new THREE.MeshStandardMaterial({ map: tex, roughness: .75, metalness: 0, envMapIntensity: .35 }));
  cupG.add(wall);
  const inner = new THREE.Mesh(wallGeo, new THREE.MeshStandardMaterial({ color: 0xd9bc97, roughness: .9, side: THREE.BackSide }));
  inner.scale.setScalar(.995); cupG.add(inner);
  const rimM = new THREE.Mesh(new THREE.TorusGeometry(1.0, .035, 12, 128), new THREE.MeshStandardMaterial({ color: 0xe3c7a4, roughness: .55 }));
  rimM.rotation.x = Math.PI / 2; rimM.position.y = 1.1; cupG.add(rimM);
  const bottom = new THREE.Mesh(new THREE.CircleGeometry(.74, 64), new THREE.MeshStandardMaterial({ color: 0x4c3425, roughness: .8 }));
  bottom.rotation.x = Math.PI / 2; bottom.position.y = -1.44; cupG.add(bottom);

  // lid
  const lidG = new THREE.Group(); spin.add(lidG);
  const lp = [[0, .30], [.30, .30], [.62, .27], [.80, .20], [.86, .12], [.95, .11], [1.06, .07], [1.075, 0], [1.06, -.07], [1.0, -.08], [.99, -.02]].map(([r, y]) => new THREE.Vector2(r, y));
  const lidMat = new THREE.MeshStandardMaterial({ color: 0x38271f, roughness: .45, metalness: 0, envMapIntensity: .6, side: THREE.DoubleSide });
  const lid = new THREE.Mesh(new THREE.LatheGeometry(lp, 128), lidMat);
  lidG.add(lid);
  const hole = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), new THREE.MeshStandardMaterial({ color: 0x120804, roughness: .9 }));
  hole.scale.set(.15, .035, .07); hole.position.set(0, .255, .62); hole.rotation.x = .35; lidG.add(hole);
  lidG.position.y = 1.1;

  // drink layers (hidden inside the cup until the anatomy opens it)
  const layerDefs = [
    { name: 'foam', color: 0xf6ebda, rough: .95, r: .95, h: .3, y0: .85 },
    { name: 'milk', color: 0xe2c39b, rough: .55, r: .9, h: .75, y0: .28 },
    { name: 'espresso', color: 0x3b1c0e, rough: .22, r: .82, h: .62, y0: -.5 },
  ];
  const layers = layerDefs.map((d) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(d.r, d.r * .97, d.h, 96, 1), new THREE.MeshStandardMaterial({ color: d.color, roughness: d.rough, envMapIntensity: .7, emissive: 0xf2a63a, emissiveIntensity: 0 }));
    m.position.y = d.y0; m.visible = false; spin.add(m); m.userData = d; return m;
  });
  // foam gets a soft dome
  const dome = new THREE.Mesh(new THREE.SphereGeometry(.95, 64, 16, 0, Math.PI * 2, 0, Math.PI / 2), layers[0].material);
  dome.scale.y = .18; dome.position.y = .15; layers[0].add(dome);
  // crema on the espresso
  const crema = new THREE.Mesh(new THREE.CircleGeometry(.82, 64), new THREE.MeshStandardMaterial({ color: 0xa8642c, roughness: .4 }));
  crema.rotation.x = -Math.PI / 2; crema.position.y = .311; layers[2].add(crema);

  // steam (hero only)
  const steamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vUv; uniform float uTime; uniform float uOpacity;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){ vec2 uv=vUv; float t=uTime*.4;
        float sway=(n(vec2(uv.y*2.5-t,3.))-.5)*.5*uv.y;
        float x1=abs(uv.x-.38-sway), x2=abs(uv.x-.62+sway*.8);
        float wisp=smoothstep(.13,.0,x1)+smoothstep(.11,.0,x2)*.8;
        float grain=n(vec2(uv.x*5.,uv.y*6.-t*2.2))*.7+.3;
        float a=wisp*grain*smoothstep(0.,.3,uv.y)*smoothstep(1.,.35,uv.y)*uOpacity;
        gl_FragColor=vec4(1.,.97,.92,a*.5); }`,
  });
  const steam = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.2), steamMat);
  root.add(steam);

  // soft shadow / glow under the cup
  const shadowMat = new THREE.MeshBasicMaterial({ map: radialTexture('rgba(40,18,6,.55)', 'rgba(40,18,6,0)'), transparent: true, depthWrite: false });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.2, .9), shadowMat);
  root.add(shadow);

  // ---- state
  const st = {
    w: 1, h: 1, vis: 0, scale: 0, x: 0, y: 0, mode: 'hero',
    rotY: -.5, rotX: 0, px: 0, py: 0, open: 0, active: -1, intro: 0, flare: 0, lastVisible: false,
  };
  const tmp = new THREE.Vector3();

  function setTheme(t) {
    const dark = t === 'dark';
    key.intensity = dark ? 1.7 : 2.4; key.color.set(dark ? 0xffc98a : 0xffe2b8);
    rim.intensity = dark ? 2.6 : 1.5; hemi.intensity = dark ? .35 : .6;
    renderer.toneMappingExposure = dark ? 1.08 : 1.0;
    shadowMat.map = dark ? radialTexture('rgba(255,170,70,.32)', 'rgba(255,170,70,0)') : radialTexture('rgba(40,18,6,.55)', 'rgba(40,18,6,0)');
    shadowMat.needsUpdate = true;
  }

  function resize(w, h) {
    st.w = w; st.h = h;
    const dpr = Math.min(window.devicePixelRatio || 1, mobile ? 2 : 1.75);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }

  const unitsPerPx = () => (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z) / st.h;

  // where each layer sits when opened (bottom → top: cup, espresso, milk, foam, lid)
  function layout(open) {
    const e = open;
    cupG.position.y = -0.7 * e;
    layers[2].position.y = THREE.MathUtils.lerp(-.5, 1.05, e);
    layers[1].position.y = THREE.MathUtils.lerp(.28, 1.95, e);
    layers[0].position.y = THREE.MathUtils.lerp(.85, 2.75, e);
    lidG.position.y = THREE.MathUtils.lerp(1.1, 3.55, e);
    const show = e > .02;
    layers.forEach((l) => (l.visible = show));
  }

  /**
   * slot: { cx, cy, w, h, vis } in px; mode 'hero' | 'anatomy'; open 0..1; active -1..3
   */
  function update(dt, time, slot, mode, opts = {}) {
    let vis = slot ? slot.vis : 0;
    // hop: shrink away, switch mode while invisible, pop up in the next slot
    if (mode !== st.mode) { vis = 0; if (st.vis < .04) st.mode = mode; }
    st.vis = damp(st.vis, vis, 10, dt);
    if (!slot) slot = { cx: st.w / 2, cy: st.h / 2, w: 300, h: 400 };
    const curMode = st.mode;

    st.open = damp(st.open, curMode === 'anatomy' ? (opts.open || 0) : 0, 7, dt);
    if (st.open < .002) st.open = 0;
    layout(st.open);
    st.active = curMode === 'anatomy' ? opts.active : -1;

    // fit to slot
    const upp = unitsPerPx();
    const top = THREE.MathUtils.lerp(1.45, 3.9, st.open), bot = THREE.MathUtils.lerp(-1.5, -2.1, st.open);
    const contentH = top - bot, contentW = 2.3;
    const fit = Math.min((slot.h * upp) / contentH, (slot.w * upp) / contentW);
    const pop = st.vis < .001 ? 0 : 1 - Math.pow(1 - st.vis, 3);
    const targetScale = fit * pop * (1 + .04 * (opts.flare || 0));
    st.scale = damp(st.scale, targetScale, 14, dt);
    const tx = (slot.cx - st.w / 2) * upp, ty = -(slot.cy - st.h / 2) * upp;
    st.x = damp(st.x, tx, 18, dt); st.y = damp(st.y, ty, 18, dt);
    root.position.set(st.x, st.y - ((top + bot) / 2) * st.scale, 0);
    root.scale.setScalar(Math.max(st.scale, 1e-4));

    // pointer tilt + motion
    st.px = damp(st.px, opts.pointerX || 0, 4, dt);
    st.py = damp(st.py, opts.pointerY || 0, 4, dt);
    const calm = reduced ? .4 : 1;
    if (curMode === 'hero') {
      const spinTarget = -.5 + (opts.scrollSpin || 0) + time * .18 * calm;
      st.rotY = damp(st.rotY, spinTarget, 6, dt);
      tilt.rotation.set(.16 + st.py * .12 * calm, 0, -.1 + st.px * .06 * calm);
      spin.position.y = Math.sin(time * 1.3) * .05 * calm;
    } else {
      const spinTarget = (opts.progress || 0) * Math.PI * 2 + time * .08 * calm;
      st.rotY = damp(st.rotY, spinTarget, 5, dt);
      tilt.rotation.set(.22 + st.py * .08 * calm, 0, st.px * .04 * calm);
      spin.position.y = Math.sin(time * 1.1) * .03 * calm;
    }
    spin.rotation.y = st.rotY;

    // highlight the active layer (0 lid, 1 foam, 2 milk, 3 espresso)
    const targets = [lidG, layers[0], layers[1], layers[2]];
    targets.forEach((obj, i) => {
      const on = st.active === i && st.open > .5;
      const s = damp(obj.scale.x, on ? 1.07 : 1, 10, dt); obj.scale.setScalar(s);
      const mat = i === 0 ? lidMat : layers[i - 1].material;
      mat.emissiveIntensity = damp(mat.emissiveIntensity || 0, on ? .22 : 0, 8, dt);
      if (i === 0) lidMat.emissive.set(0xf2a63a);
    });

    // steam over the lid in hero mode
    steamMat.uniforms.uTime.value = time;
    steamMat.uniforms.uOpacity.value = damp(steamMat.uniforms.uOpacity.value, curMode === 'hero' ? 1 : 0, 5, dt);
    steam.visible = steamMat.uniforms.uOpacity.value > .02;
    steam.position.set(0, 2.55 + spin.position.y, .2);
    shadow.position.set(0, -1.25 - st.open * .7, -.6);
  }

  function render() {
    const visible = st.scale > .002;
    if (visible || st.lastVisible) renderer.render(scene, camera);
    st.lastVisible = visible;
  }

  // screen points of each layer's side, for the anatomy wires
  function anchors() {
    const out = [];
    const objs = [lidG, layers[0], layers[1], layers[2]];
    const radii = [1.05, .95, .9, .82];
    root.updateMatrixWorld(true);
    objs.forEach((o, i) => {
      const pts = [];
      for (const side of [-1, 1]) {
        tmp.set(side * radii[i], i === 0 ? .1 : 0, 0);
        // side points in "tilt" space so they don't spin with the cup
        tmp.y += o.position.y + spin.position.y;
        tilt.localToWorld(tmp);
        tmp.project(camera);
        pts.push({ x: (tmp.x * .5 + .5) * st.w, y: (-tmp.y * .5 + .5) * st.h });
      }
      out.push(pts);
    });
    return out;
  }

  function compileNow() { renderer.compile(scene, camera); layout(1); renderer.compile(scene, camera); layout(0); }

  return { update, render, resize, setTheme, anchors, compileNow, renderer, get scale() { return st.scale; } };
}
