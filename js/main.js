// Coffee Dose — one clock (gsap.ticker) drives Lenis, the 3D cup and every
// scroll-linked piece. Layout is measured on refresh only; per frame we just do math.
import { C } from './menu-data.js';

const gsap = window.gsap;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const damp = (c, t, k, dt) => c + (t - c) * (1 - Math.exp(-k * dt));
const esc = (s) => String(s).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
const html = document.documentElement;
const mqMobile = matchMedia('(max-width: 760px)');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const WA = '201041614422';

let mobile = mqMobile.matches;
let vw = innerWidth, vh = innerHeight;

/* ---------------------------------------------------------
   Odometer
   --------------------------------------------------------- */
function makeOdo(el) {
  const n = +el.dataset.digits || el.textContent.trim().length;
  el.textContent = '';
  const cols = [];
  for (let i = 0; i < n; i++) {
    const d = document.createElement('span'); d.className = 'odo__d';
    const s = document.createElement('span'); s.className = 'odo__s';
    for (let k = 0; k < 10; k++) { const x = document.createElement('span'); x.textContent = k; s.appendChild(x); }
    d.appendChild(s); el.appendChild(d); cols.push(s);
  }
  el.setAttribute('aria-hidden', 'true');
  el.set = (v) => {
    const str = String(Math.max(0, Math.round(v))).padStart(n, '0').slice(-n);
    cols.forEach((s, i) => { s.style.transitionDelay = `${i * 60}ms`; s.style.transform = `translateY(${-(+str[i])}em)`; });
  };
  return el;
}
const odos = Object.fromEntries($$('.odo').map((el) => [el.id, makeOdo(el)]));

/* ---------------------------------------------------------
   Lenis (smooth scroll) on the GSAP clock
   --------------------------------------------------------- */
// if the Lenis file ever fails to load, fall back to native scrolling so nothing breaks
function nativeScroller() {
  return {
    get scroll() { return window.scrollY; },
    raf() {}, on() {},
    stop() { html.style.overflow = 'hidden'; },
    start() { html.style.overflow = ''; },
    scrollTo(t, o = {}) {
      const top = typeof t === 'number' ? t : t.getBoundingClientRect().top + window.scrollY + (o.offset || 0);
      window.scrollTo({ top, behavior: o.immediate || reduced ? 'instant' : 'smooth' });
    },
  };
}
const lenis = typeof window.Lenis === 'function'
  ? new window.Lenis({ lerp: reduced ? .2 : .1, smoothWheel: true, wheelMultiplier: 1, touchMultiplier: 1.4 })
  : nativeScroller();
gsap.ticker.lagSmoothing(120, 33);
lenis.stop();

/* ---------------------------------------------------------
   Rattan lamp in the nav: just swings when touched (daylight only, no theme switch)
   --------------------------------------------------------- */
const themeBtn = $('#themeBtn');
const swing = () => { themeBtn.classList.remove('is-swing'); void themeBtn.offsetWidth; themeBtn.classList.add('is-swing'); };
themeBtn.addEventListener('click', swing);
themeBtn.addEventListener('pointerenter', swing);

/* ---------------------------------------------------------
   Hanging rattan lamps (decor, built from data-lamps="x:cord:scale ...")
   --------------------------------------------------------- */
const DOME = '<svg viewBox="0 0 104 84" aria-hidden="true"><path d="M8 66C8 30 28 6 52 6S96 30 96 66Z" fill="url(#weave)"/>' +
  '<path d="M8 66C8 30 28 6 52 6S96 30 96 66Z" fill="url(#domeShade)"/><path d="M8 66C8 30 28 6 52 6S96 30 96 66" fill="none" stroke="#6E4527" stroke-width="2"/>' +
  '<rect x="46" y="1" width="12" height="7" rx="2" fill="#4A3020"/><ellipse cx="52" cy="66" rx="44" ry="6" fill="#7A5232"/>' +
  '<ellipse cx="52" cy="66" rx="36" ry="3.6" fill="#FFE7B8"/><ellipse cx="52" cy="69" rx="9" ry="4.5" fill="#FFF4DC"/></svg>';
$$('[data-lamps]').forEach((sec, si) => {
  const wrap = document.createElement('div'); wrap.className = 'cave-lamps'; wrap.setAttribute('aria-hidden', 'true');
  wrap.innerHTML = sec.dataset.lamps.split(' ').map((spec, i) => {
    const [x, cord, sc] = spec.split(':');
    return `<div class="clamp" style="--x:${x}%;--cord:${cord}px;--s:${sc};--t:${6 + ((si + i) % 3)}s;--d:${-((si * 1.7 + i * 2.3) % 5).toFixed(1)}s"><i class="clamp__cord"></i>${DOME}</div>`;
  }).join('');
  sec.prepend(wrap);
});

/* ---------------------------------------------------------
   Mobile sheet nav + anchor links through Lenis
   --------------------------------------------------------- */
const burger = $('#burger'), sheetnav = $('#sheetnav');
function setSheet(open) {
  sheetnav.classList.toggle('is-open', open); burger.setAttribute('aria-expanded', open);
  sheetnav.setAttribute('aria-hidden', !open);
  open ? lenis.stop() : lenis.start();
}
burger.addEventListener('click', () => setSheet(!sheetnav.classList.contains('is-open')));
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  const id = a.getAttribute('href');
  const target = id === '#' ? null : $(id);
  if (!target) return;
  e.preventDefault();
  if (sheetnav.classList.contains('is-open')) setSheet(false);
  const off = id === '#menu' ? 0 : 0;
  lenis.scrollTo(target, { offset: off, duration: 1.4, easing: (t) => 1 - Math.pow(1 - t, 4) });
});

/* ---------------------------------------------------------
   Menu
   --------------------------------------------------------- */
const DOTS = ['#9A6A3E', '#C9A46E', '#6B4426', '#B8956A', '#8A5C34', '#D2B488', '#5C3A24', '#A57B4C'];
const priceParts = (x) => x[2].split('|').map(Number);
const sizesOf = (x) => (x[3] || '').split('|').filter(Boolean);
const optsOf = (x) => (x[4] || '').split('|').filter(Boolean);
const sizeLabel = (s) => ({ L: 'L', M: 'M', D: 'دوبل', S: 'سينجل' }[s] || s);

function priceHTML(x) {
  const p = priceParts(x), s = sizesOf(x);
  if (p.length === 2) {
    const labels = s.length === 2 ? s : ['L', 'M'];
    return labels.map((l, i) => `<span><small>${esc(sizeLabel(l))}</small>${p[i]}</span>`).join('') + '<span class="cur">ج</span>';
  }
  return `<span>${p[0]}</span><span class="cur">ج</span>`;
}

const menuBody = $('#menuBody'), catsBar = $('#cats'), search = $('#search');
const pager = { idx: -1, n: 0, lock: -1, prev: $('#mPrev'), next: $('#mNext'), count: $('#mCount'), nextName: $('#mNextName'), prevName: $('#mPrevName') };
let catLinks = [], menuPages = [];
const itemHTML = (x, ci, i) => {
  const tags = [...sizesOf(x).filter((t) => !['L', 'M'].includes(t)).map(sizeLabel), ...optsOf(x)];
  return `<button class="item" type="button" data-c="${ci}" data-i="${i}">
    <span class="item__name"><b>${esc(x[0])}</b><small>${esc(x[1])}</small>${tags.length ? `<span class="item__tags">${tags.map((t) => `<span>${esc(t)}</span>`).join('')}</span>` : ''}</span>
    <span class="item__price">${priceHTML(x)}</span></button>`;
};
const pageHTML = (cat, ci, items) => `<section class="mcat" id="cat-${cat[0]}" data-cat="${cat[0]}" style="--dot:${DOTS[ci % DOTS.length]}">
  <div class="mcat__head"><span class="mcat__dot"></span><h3>${esc(cat[1])}</h3><em>${esc(cat[2])}</em><span class="mcat__count">${items.length} صنف</span></div>
  <div class="mcat__grid">${items.map(([x, i]) => itemHTML(x, ci, i)).join('')}</div></section>`;

// One category per page. Pages sit side by side and snap: swipe, use the arrows, or pick a pill.
// Search collapses everything into a single results page.
function renderMenu(q = '') {
  const query = q.trim().toLowerCase();
  let out = [], count = 0;
  if (!query) {
    out = C.map((cat, ci) => { count += cat[3].length; return pageHTML(cat, ci, cat[3].map((x, i) => [x, i])); });
  } else {
    const hits = [];
    C.forEach((cat, ci) => cat[3].forEach((x, i) => { if ((cat[1] + ' ' + cat[2] + ' ' + x.join(' ')).toLowerCase().includes(query)) hits.push([x, i, ci]); }));
    count = hits.length;
    if (count) out = [`<section class="mcat mcat--results" data-cat="" style="--dot:#9A6A3E">
      <div class="mcat__head"><span class="mcat__dot"></span><h3>نتايج البحث</h3><em>“${esc(q.trim())}”</em><span class="mcat__count">${count} صنف</span></div>
      <div class="mcat__grid">${hits.map(([x, i, ci]) => itemHTML(x, ci, i)).join('')}</div></section>`];
  }
  menuBody.innerHTML = out.join('');
  menuBody.classList.toggle('is-search', !!query);
  $('#menuEmpty').style.display = count ? 'none' : 'block';
  menuPages = $$('.mcat', menuBody); pager.n = menuPages.length;
  menuBody.scrollTo({ left: 0, behavior: 'instant' }); pager.idx = -1; setPage(0, true);
}
function setPage(i, instant = false) {
  if (!pager.n) { menuBody.style.height = ''; pager.count.textContent = ''; return; }
  i = Math.max(0, Math.min(pager.n - 1, i));
  const changed = i !== pager.idx; pager.idx = i;
  const page = menuPages[i];
  menuBody.style.height = page.offsetHeight + 'px';
  menuPages.forEach((p, k) => p.classList.toggle('is-on', k === i));
  const isSearch = menuBody.classList.contains('is-search');
  pager.count.textContent = isSearch ? '' : `${String(i + 1).padStart(2, '0')} / ${String(pager.n).padStart(2, '0')}`;
  pager.prev.disabled = isSearch || i === 0; pager.next.disabled = isSearch || i === pager.n - 1;
  pager.prevName.textContent = !isSearch && i > 0 ? C[i - 1][1] : '';
  pager.nextName.textContent = !isSearch && i < pager.n - 1 ? C[i + 1][1] : '';
  if (!isSearch && changed) {
    const cid = page.dataset.cat;
    catLinks.forEach((a) => {
      const on = a.dataset.cat === cid; a.classList.toggle('is-on', on);
      if (on) catsBar.scrollTo({ left: a.offsetLeft - catsBar.clientWidth / 2 + a.offsetWidth / 2, behavior: instant ? 'instant' : 'smooth' });
    });
  }
  clearTimeout(setPage.t); setPage.t = setTimeout(() => measure(), 560);
}
function goPage(i) {
  i = Math.max(0, Math.min(pager.n - 1, i));
  // RTL: page 1 is on the right, so later pages sit at negative scrollLeft.
  // Snapping is paused during the jump, or it would stop on the first page it passes.
  menuBody.classList.add('is-jump'); pager.lock = i;
  menuBody.scrollTo({ left: -i * menuBody.clientWidth, behavior: reduced ? 'instant' : 'smooth' });
  setPage(i);
  clearTimeout(goPage.t);
  const target = -i * menuBody.clientWidth;
  const done = () => {
    clearTimeout(goPage.t); menuBody.removeEventListener('scrollend', done);
    // land exactly on the chosen page before snapping comes back
    if (Math.abs(menuBody.scrollLeft - target) > 2) menuBody.scrollTo({ left: target, behavior: 'instant' });
    pager.lock = -1; menuBody.classList.remove('is-jump');
  };
  menuBody.addEventListener('scrollend', done); goPage.t = setTimeout(done, 1600);
}
menuBody.addEventListener('scroll', () => {
  if (pager.lock >= 0) return; // a jump is in flight; it already set the page
  const i = Math.round(Math.abs(menuBody.scrollLeft) / Math.max(1, menuBody.clientWidth));
  if (i !== pager.idx) setPage(i);
}, { passive: true });
pager.prev.addEventListener('click', () => goPage(pager.idx - 1));
pager.next.addEventListener('click', () => goPage(pager.idx + 1));
catsBar.innerHTML = C.map((c, i) => `<button type="button" data-cat="${c[0]}" data-i="${i}">${esc(c[1])}</button>`).join('');
catLinks = $$('button', catsBar);
catsBar.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (search.value) { search.value = ''; renderMenu(''); }
  goPage(+b.dataset.i);
  const top = $('#menubar').getBoundingClientRect().top;
  if (top < 0 || top > innerHeight * .6) lenis.scrollTo('#menubar', { offset: -90, duration: 1 });
});
renderMenu();
let searchT;
search.addEventListener('input', () => { clearTimeout(searchT); searchT = setTimeout(() => renderMenu(search.value), 140); });
addEventListener('resize', () => {
  if (!pager.n) return;
  menuBody.scrollTo({ left: -pager.idx * menuBody.clientWidth, behavior: 'instant' });
  menuBody.style.height = menuPages[pager.idx].offsetHeight + 'px';
});

// item sheet
const isheet = $('#isheet');
function openItem(ci, i) {
  const cat = C[ci], x = cat[3][i];
  if (!x) return;
  $('#isCat').textContent = cat[1] + ' · ' + cat[2];
  $('#isName').textContent = x[0];
  $('#isEn').textContent = x[1];
  const p = priceParts(x), s = sizesOf(x);
  $('#isPrices').innerHTML = p.length === 2
    ? (s.length === 2 ? s : ['L', 'M']).map((l, k) => `<div><small>${esc(sizeLabel(l))}</small><b>${p[k]} ج</b></div>`).join('')
    : `<div><small>السعر</small><b>${p[0]} ج</b></div>`;
  const opts = optsOf(x);
  $('#isOpts').innerHTML = opts.map((o) => `<span>${esc(o)}</span>`).join('');
  $('#isAsk').href = `https://wa.me/${WA}?text=${encodeURIComponent('أهلًا Coffee Dose، عايز أسأل عن: ' + x[0])}`;
  isheet.classList.add('is-open'); isheet.setAttribute('aria-hidden', 'false');
  lenis.stop();
  setTimeout(() => $('#isClose').focus({ preventScroll: true }), 50);
}
function closeItem() {
  if (!isheet.classList.contains('is-open')) return;
  isheet.classList.remove('is-open'); isheet.setAttribute('aria-hidden', 'true');
  $('.isheet__card').style.transform = '';
  lenis.start();
}
document.addEventListener('click', (e) => {
  const it = e.target.closest('.item, .mood__list li');
  if (it) openItem(+it.dataset.c, +it.dataset.i);
});
$('#isClose').addEventListener('click', closeItem);
isheet.addEventListener('click', (e) => { if (e.target === isheet) closeItem(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeItem(); if (sheetnav.classList.contains('is-open')) setSheet(false); } });
(() => { // swipe down to close on phones
  const card = $('.isheet__card'); let y0 = 0, dy = 0, on = false;
  card.addEventListener('touchstart', (e) => { if (card.scrollTop > 0) return; on = true; y0 = e.touches[0].clientY; dy = 0; card.style.transition = 'none'; }, { passive: true });
  card.addEventListener('touchmove', (e) => { if (!on) return; dy = Math.max(0, e.touches[0].clientY - y0); card.style.transform = `translateY(${dy}px)`; }, { passive: true });
  card.addEventListener('touchend', () => { card.style.transition = ''; if (on && dy > 100) closeItem(); else card.style.transform = ''; on = false; }, { passive: true });
})();

/* ---------------------------------------------------------
   Mood picker (real items + prices from the menu)
   --------------------------------------------------------- */
const find = (catId, name) => {
  const ci = C.findIndex((c) => c[0] === catId); if (ci < 0) return null;
  const i = C[ci][3].findIndex((x) => x[0] === name); return i < 0 ? null : [ci, i];
};
const MOODS = [
  { label: 'عايز أفوق', items: [['signature', 'إسبريسو دبل'], ['hot', 'أمريكانو'], ['special', 'V60'], ['special', 'كولد برو'], ['ice', 'ايس ديرتي اسبرسو']] },
  { label: 'نفسي في حاجة حلوة', items: [['hot', 'إسبانش لاتيه'], ['hot', 'نوتيلا لاتيه'], ['sahlab', 'سحلب لوتس'], ['hot-special', 'هوت شوكليت مرشملو'], ['desserts', 'تيراميسو']] },
  { label: 'الجو حر', items: [['frappe', 'فرابيه كراميل'], ['soda', 'موهيتو باشن'], ['smoothie', 'سموزي مانجو'], ['ice', 'ايس سبانش لاتيه'], ['milkshake', 'ميلك شيك لوتس']] },
  { label: 'عايز أهدى', items: [['classic', 'شاي كرك'], ['matcha', 'ماتشا اسبانش'], ['classic', 'مكس أعشاب'], ['classic', 'قهوة تركي محوج'], ['classic', 'هوت ابل سايدر']] },
  { label: 'جعان', items: [['bakery', 'كرواسون حادق دوز'], ['bakery', 'ساندوتش دوز'], ['desserts', 'سينابون مكسرات'], ['desserts', 'مولتن كيك'], ['desserts', 'تشيزكيك']] },
];
const moodSec = $('#mood'), moodChips = $('#moodChips'), moodList = $('#moodList');
moodChips.innerHTML = MOODS.map((m, i) => `<button class="chip" role="tab" type="button" data-m="${i}" aria-selected="${i === 0}">${esc(m.label)}</button>`).join('');
function renderMood(mi) {
  moodSec.dataset.mood = mi;
  $$('.chip', moodChips).forEach((b) => b.setAttribute('aria-selected', +b.dataset.m === mi));
  moodList.innerHTML = MOODS[mi].items.map(([cat, name]) => find(cat, name)).filter(Boolean).map(([ci, i], k) => {
    const x = C[ci][3][i]; const p = priceParts(x); const s = sizesOf(x);
    const pr = p.length === 2 ? (s.length === 2 ? s : ['L', 'M']).map((l, j) => `<span><small>${esc(sizeLabel(l))}</small>${p[j]}</span>`).join('') : `<span>${p[0]}</span>`;
    return `<li class="row-in" style="animation-delay:${k * 70}ms" data-c="${ci}" data-i="${i}" tabindex="0"><span class="n">0${k + 1}</span><span class="nm"><b>${esc(x[0])}</b><i>${esc(x[1])}</i></span><span class="pr">${pr}</span></li>`;
  }).join('');
}
moodChips.addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (b) renderMood(+b.dataset.m); });
moodList.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const li = e.target.closest('li'); if (li) openItem(+li.dataset.c, +li.dataset.i); } });
renderMood(0);

/* ---------------------------------------------------------
   Place rail
   --------------------------------------------------------- */
const PHOTOS = [
  ['c649b7a4229a', 'الواجهة بالليل'], ['1190bc84a491', 'اليافطة منوّرة'], ['f43c1ad81c8d', 'Good Coffee, Good Mood'], ['422d0ae587a5', 'الممر للباب'],
  ['1e3c9f6d591a', 'القعدة تحت اللمبات'], ['d3efe9c06079', 'الشبابيك المدوّرة'], ['3707cfc043fb', 'Your Coffee, Your Dose'], ['a053e87bf474', 'First Coffee… وبعدين نتحكي'],
  ['afc4f552e90a', 'رفوف الحيطة'], ['3618dd975cc5', 'لمبات الخوص'], ['b5de19b0fc6c', 'Take a Photo'], ['6d2df88b63e5', 'العربية على الحيطة'],
  ['2df97c2b5590', 'ركن هادي'], ['f32d7fc40e92', 'نور الضهر'], ['df2c35359f48', 'ركن الصحاب'], ['14125b43156f', 'أجواء المساء'],
];
const SHAPES = ['arch', 'round', 'tall', 'blob'];
const placeRail = $('#placeRail');
placeRail.innerHTML = PHOTOS.map(([f, t], i) => `<figure class="shot shot--${SHAPES[i % 4]}"><div class="shot__img"><img src="assets/photos/${f}.webp" alt="${esc(t)} — Coffee Dose" loading="lazy" decoding="async"></div><figcaption><span>${String(i + 1).padStart(2, '0')}</span>${esc(t)}</figcaption></figure>`).join('');
$('#placeCount').textContent = `01 / ${String(PHOTOS.length).padStart(2, '0')}`;
// Free sideways rail: native swipe on touch, drag with the mouse, arrows, keyboard.
const placeShots = $$('.shot', placeRail);
const placeProgEl = $('#placeProg'), placeCountEl = $('#placeCount'), placePrev = $('#placePrev'), placeNext = $('#placeNext');
let placeIdx = -1;
function placeSync() {
  const over = Math.max(1, placeRail.scrollWidth - placeRail.clientWidth);
  const x = Math.abs(placeRail.scrollLeft);
  placeProgEl.style.transform = `scaleX(${Math.min(1, x / over)})`;
  // the shot nearest the rail's start edge (right, in RTL)
  const edge = placeRail.getBoundingClientRect().right;
  let best = 0, bd = Infinity;
  placeShots.forEach((sh, i) => { const d = Math.abs(sh.getBoundingClientRect().right - edge - 0); if (d < bd) { bd = d; best = i; } });
  if (x >= over - 4) best = placeShots.length - 1;
  if (best !== placeIdx) { placeIdx = best; placeCountEl.textContent = `${String(best + 1).padStart(2, '0')} / ${String(PHOTOS.length).padStart(2, '0')}`; }
  placePrev.disabled = x < 4; placeNext.disabled = x >= over - 4;
}
let placeRaf = 0;
placeRail.addEventListener('scroll', () => { if (!placeRaf) placeRaf = requestAnimationFrame(() => { placeRaf = 0; placeSync(); }); }, { passive: true });
function placeStep(dir) {
  const i = Math.max(0, Math.min(placeShots.length - 1, placeIdx + dir));
  const sh = placeShots[i], rail = placeRail.getBoundingClientRect(), r = sh.getBoundingClientRect();
  const pad = parseFloat(getComputedStyle(placeRail).paddingRight) || 0;
  placeRail.scrollBy({ left: r.right - (rail.right - pad), behavior: reduced ? 'instant' : 'smooth' });
}
placePrev.addEventListener('click', () => placeStep(-1));
placeNext.addEventListener('click', () => placeStep(1));
placeRail.tabIndex = 0;
placeRail.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') { e.preventDefault(); placeStep(1); } if (e.key === 'ArrowRight') { e.preventDefault(); placeStep(-1); } });
// mouse drag with a little momentum (touch keeps the native swipe)
(() => {
  let down = false, x0 = 0, s0 = 0, lastX = 0, lastT = 0, v = 0, moved = 0;
  placeRail.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    down = true; moved = 0; x0 = lastX = e.clientX; s0 = placeRail.scrollLeft; lastT = performance.now(); v = 0;
    placeRail.classList.add('is-drag'); placeRail.setPointerCapture(e.pointerId);
  });
  placeRail.addEventListener('pointermove', (e) => {
    if (!down) return;
    const now = performance.now(), dx = e.clientX - x0; moved = Math.max(moved, Math.abs(dx));
    placeRail.scrollLeft = s0 - dx;
    v = (e.clientX - lastX) / Math.max(1, now - lastT); lastX = e.clientX; lastT = now;
  });
  const up = () => {
    if (!down) return; down = false;
    const start = placeRail.scrollLeft, dist = -v * 260;
    placeRail.classList.remove('is-drag');
    if (Math.abs(dist) > 8) placeRail.scrollTo({ left: start + dist, behavior: 'smooth' });
  };
  placeRail.addEventListener('pointerup', up); placeRail.addEventListener('pointercancel', up);
  placeRail.addEventListener('click', (e) => { if (moved > 6) { e.preventDefault(); e.stopPropagation(); } }, true);
  placeRail.addEventListener('dragstart', (e) => e.preventDefault());
})();
requestAnimationFrame(placeSync);

/* ---------------------------------------------------------
   Story words
   --------------------------------------------------------- */
const storyText = $('#storyText');
(function splitWords(node) {
  [...node.childNodes].forEach((n) => {
    if (n.nodeType === 3) {
      const frag = document.createDocumentFragment();
      n.textContent.split(/(\s+)/).forEach((w) => {
        if (!w) return;
        if (/^\s+$/.test(w)) frag.appendChild(document.createTextNode(w));
        else { const s = document.createElement('span'); s.className = 'w'; s.textContent = w; frag.appendChild(s); }
      });
      n.replaceWith(frag);
    } else if (n.nodeType === 1) splitWords(n);
  });
})(storyText);
const storyWords = $$('.w', storyText);
// words grouped by chapter: chapter k belongs to road stop k (العربية، الريحة، الناس، الكهف)
const storyCh = [0, 1, 2, 3].map((k) => storyWords.filter((w) => w.closest('.ch').dataset.ch == k));
const storyChEls = $$('.ch', storyText);
const smooth = (t) => t * t * (3 - 2 * t);

/* headings: words rise from a mask when they enter */
function splitHeading(h) {
  const walk = (node) => {
    [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach((w) => {
          if (!w) return;
          if (/^\s+$/.test(w)) { frag.appendChild(document.createTextNode(' ')); return; }
          const m = document.createElement('span'); m.className = 'wm';
          const i = document.createElement('span'); i.className = 'wi'; i.textContent = w;
          m.appendChild(i); frag.appendChild(m);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1) walk(n);
    });
  };
  walk(h);
  $$('.wi', h).forEach((w, k) => w.style.setProperty('--k', k));
  h.classList.add('split');
}
$$('.mood .h-xl, .place .h-xl, .booking .h-xl, .reviews .h-xl, .visit .h-xl, .anatomy .h-xl').forEach(splitHeading);

/* reveal on enter */
var revealIO = null;
function observeReveals(root = document) {
  if (!revealIO) revealIO = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add('is-in'); revealIO.unobserve(e.target);
  }), { rootMargin: '0px 0px -10% 0px', threshold: .05 });
  $$('.reveal, .split, [data-rv]', root).forEach((el) => revealIO.observe(el));
}
$$('.notes .note, .visit__cards .vcard, .receipt, .bform, .mood__chips, .stats, .label').forEach((el, i) => el.setAttribute('data-rv', ''));
observeReveals();

// stats roll when the menu head appears
new IntersectionObserver((es, io) => es.forEach((e) => {
  if (!e.isIntersecting) return;
  const items = C.reduce((n, c) => n + c[3].length, 0);
  const min = Math.min(...C.flatMap((c) => c[3].flatMap((x) => priceParts(x))));
  odos.statItems.set(items); odos.statCats.set(C.length); odos.statFrom.set(min);
  io.disconnect();
}), { threshold: .4 }).observe($('.stats'));

/* ---------------------------------------------------------
   Booking: chips, stepper, live receipt, WhatsApp
   --------------------------------------------------------- */
const TYPES = [
  ['طاولة لفردين', 2], ['طاولة لـ 4 أشخاص', 4], ['طاولة عائلية (6 أو أكتر)', 6], ['ركن الكتب', 0], ['حفلة / عيد ميلاد', 0], ['اجتماع', 0],
];
const form = $('#bookingForm'), typeChips = $('#typeChips'), receiptLines = $('#receiptLines'), guestsOut = $('#guestsOut');
let bType = '', guests = 2;
typeChips.innerHTML = TYPES.map(([t, g]) => `<button class="chip" type="button" data-t="${esc(t)}" data-g="${g}" aria-pressed="false">${esc(t)}</button>`).join('');
const dateIn = form.elements.date; const today = new Date();
dateIn.min = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const fmtDate = (v) => { if (!v) return ''; try { return new Date(v + 'T12:00').toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' }); } catch (e) { return v; } };
const fmtTime = (v) => { if (!v) return ''; const [h, m] = v.split(':').map(Number); const pm = h >= 12; const hh = ((h + 11) % 12) + 1; return `${hh}:${String(m).padStart(2, '0')} ${pm ? 'م' : 'ص'}`; };
let lastReceipt = {};
function receipt() {
  const f = form.elements;
  const rows = [
    ['النوع', bType], ['العدد', guests + (guests === 1 ? ' شخص' : ' أشخاص')], ['التاريخ', fmtDate(f.date.value)], ['الوقت', fmtTime(f.time.value)],
    ['الاسم', f.name.value.trim()], ['الموبايل', f.phone.value.trim()], ['ملاحظات', f.notes.value.trim()],
  ];
  receiptLines.innerHTML = rows.map(([k, v]) => `<div><dt>${k}</dt><dd class="${v ? '' : 'empty'}${v && lastReceipt[k] !== v ? ' pop' : ''}">${v ? esc(v) : '—'}</dd></div>`).join('');
  lastReceipt = Object.fromEntries(rows);
}
typeChips.addEventListener('click', (e) => {
  const b = e.target.closest('.chip'); if (!b) return;
  bType = b.dataset.t; $$('.chip', typeChips).forEach((c) => { c.classList.toggle('is-on', c === b); c.setAttribute('aria-pressed', c === b); });
  if (+b.dataset.g) { guests = +b.dataset.g; guestsOut.textContent = guests; }
  receipt();
});
$$('.stepper button').forEach((b) => b.addEventListener('click', () => { guests = clamp(guests + +b.dataset.step, 1, 50); guestsOut.textContent = guests; receipt(); }));
form.addEventListener('input', (e) => { e.target.classList.remove('is-bad'); receipt(); });
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const f = form.elements, miss = [];
  [['name', 'الاسم'], ['phone', 'رقم الموبايل'], ['date', 'التاريخ'], ['time', 'الوقت']].forEach(([n, l]) => {
    const ok = n === 'phone' ? /^01[0-9]{9}$/.test(f[n].value.trim()) : !!f[n].value.trim();
    f[n].classList.toggle('is-bad', !ok); if (!ok) miss.push(n === 'phone' && f[n].value ? 'رقم موبايل صحيح (01 + 9 أرقام)' : l);
  });
  if (!bType) miss.unshift('نوع الحجز');
  const err = $('#formErr');
  if (miss.length) { err.textContent = 'ناقص: ' + miss.join('، '); return; }
  err.textContent = '';
  const msg = ['أهلًا Coffee Dose، عايز أستفسر عن الحجز.', `الاسم: ${f.name.value.trim()}`, `رقم الموبايل: ${f.phone.value.trim()}`, `التاريخ: ${f.date.value}`, `الوقت: ${f.time.value}`, `نوع الحجز: ${bType}`, `عدد الأشخاص: ${guests}`, f.notes.value.trim() ? `ملاحظات: ${f.notes.value.trim()}` : ''].filter(Boolean).join('\n');
  window.open(`https://wa.me/${WA}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
});
receipt();

/* ---------------------------------------------------------
   Layout cache (measured on refresh only)
   --------------------------------------------------------- */
const secs = $$('main > .sec');
const L = { secs: [], story: {}, anatomy: {}, place: {}, moments: {}, footer: {}, hero: {}, cards: [] };
const docTop = (el) => el.getBoundingClientRect().top + lenis.scroll;
function measure() {
  vw = innerWidth; vh = innerHeight;
  L.secs = secs.map((s) => ({ el: s, id: s.id, top: docTop(s), h: s.offsetHeight, label: s.dataset.label || '', fg: getComputedStyle(s).color }));
  const box = (el) => ({ top: docTop(el), h: el.offsetHeight });
  L.hero = { ...box($('#hero')), slot: $('#slotHero') };
  const hs = L.hero.slot.getBoundingClientRect();
  L.hero.slotRel = { x: hs.left + hs.width / 2, y: hs.top + lenis.scroll - L.hero.top + hs.height / 2, w: hs.width, h: hs.height };
  L.story = box($('#story'));
  L.road = { w: $('.road__line').offsetWidth };
  L.anatomy = box($('#anatomy'));
  const stage = $('#anatomyStage').getBoundingClientRect(), as = $('#slotAnatomy').getBoundingClientRect();
  L.anatomy.slotRel = { x: as.left + as.width / 2, y: as.top - stage.top + as.height / 2, w: as.width, h: as.height };
  L.cards = $$('.acard').map((c) => { const r = c.getBoundingClientRect(); return { x: r.left, y: r.top - stage.top, w: r.width, h: r.height, el: c }; });
  L.place = box($('#place'));
  L.moments = box($('#moments'));
  L.footer = box($('#footer'));
  L.menu = box($('#menu'));
  L.docH = document.documentElement.scrollHeight;
}
let resizeT;
addEventListener('resize', () => {
  const nw = innerWidth, nh = innerHeight;
  // phones resize the height constantly while the address bar moves: ignore small height-only changes
  if (nw === vw && Math.abs(nh - vh) < 220) return;
  clearTimeout(resizeT);
  resizeT = setTimeout(() => { mobile = mqMobile.matches; measure(); cup && cup.resize(vw, Math.max(vh, innerHeight)); }, 160);
});
addEventListener('load', () => measure());
document.fonts && document.fonts.ready.then(() => measure());

/* ---------------------------------------------------------
   3D cup (loaded lazily, never blocks the page)
   --------------------------------------------------------- */
let cup = null;
const cupReady = import('./cup.js?v=6').then(async ({ createCup }) => {
  try {
    cup = await createCup({ canvas: $('#stage3d'), mobile, reduced });
    cup.resize(innerWidth, innerHeight);
    cup.setTheme('light');
    cup.compileNow();
  } catch (err) { console.warn('3D cup unavailable', err); cup = null; }
}).catch(() => {});

/* ---------------------------------------------------------
   Pointer
   --------------------------------------------------------- */
const ptr = { x: 0, y: 0 };
addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; ptr.x = (e.clientX / vw) * 2 - 1; ptr.y = (e.clientY / vh) * 2 - 1; }, { passive: true });

/* ---------------------------------------------------------
   Per-frame
   --------------------------------------------------------- */
const el = {
  hudFill: $('#hudFill'), hudLabel: $('#hudLabel'), hud: $('.hud'), dock: $('#dock'), nav: $('#nav'),
  roadFill: $('#roadFill'), roadCar: $('#roadCar'), roadCave: $('#roadCave'), stops: $$('.road__stops li'),
  wires: $$('#wires path'), cards: $$('.acard'), beans: $$('.bean'), heroBack: $('.hero__back span'), heroFront: $('.hero__front'),
  placeProg: $('#placeProg'), placeCount: $('#placeCount'), moments: $('#moments'), momentWords: $$('.moment'), momentImgs: $$('#momentFrame img'),
  footCar: $('#footCar'), navLinks: $$('.nav__links a'),
};
const state = { lit: -1, stop: -1, layer: -2, moment: -1, place: -1, sec: -1, cat: '', dock: null, introDone: false, heroOut: 0 };
const progress = (box, s) => clamp((s - box.top) / Math.max(1, box.h - vh));
let last = performance.now() / 1000, time = 0;
const beanSt = el.beans.map(() => ({ x: 0, y: 0 }));

function frame() {
  const now = performance.now() / 1000; const dt = Math.min(.05, now - last); last = now; time += dt;
  const s = lenis.scroll;

  // hero: parallax words + beans
  const hp = clamp(s / Math.max(1, L.hero.h || vh));
  if (state.introDone) {
    el.heroBack.style.transform = `translate3d(0, ${hp * 22}vh, 0) scale(${1 - hp * .08})`;
    el.heroFront.style.transform = `translate3d(0, ${-hp * 8}vh, 0)`;
  }
  el.beans.forEach((b, i) => {
    const bs = beanSt[i]; const depth = [1.4, .7, 1, 1.8][i];
    bs.x = damp(bs.x, -ptr.x * 26 * depth, 3, dt); bs.y = damp(bs.y, -ptr.y * 20 * depth - s * .35 * depth, 6, dt);
    b.style.transform = `translate3d(${bs.x}px, ${bs.y}px, 0) rotate(${time * 14 * (i % 2 ? -1 : 1) + i * 40}deg)`;
  });

  // story
  if (L.story.h) {
    // One shared clock: chapter 0 lights while the caravan waits at stop 1;
    // then for each leg k the caravan drives to stop k while chapter k lights word by word,
    // so a chapter is fully read exactly when the caravan reaches its stop.
    const p = progress(L.story, s);
    const PRE = .16, END = .92;
    const t0 = clamp(p / PRE);
    const d = clamp((p - PRE) / (END - PRE)) * 3;        // 0..3 legs driven
    const leg = Math.min(2, Math.floor(d)), lt = d - leg;  // current leg and its local time
    const carPos = d >= 3 ? 1 : (leg + smooth(clamp((lt - .08) / .84))) / 3;
    let lit = Math.floor(t0 * storyCh[0].length);
    if (t0 >= 1) { lit = storyCh[0].length; for (let k = 1; k <= 3; k++) { const tk = clamp(d - (k - 1)); lit += Math.floor(tk * storyCh[k].length); if (tk < 1) break; } }
    if (lit !== state.lit) { storyWords.forEach((w, i) => w.classList.toggle('is-lit', i < lit)); state.lit = lit; }
    el.roadFill.style.transform = `scaleX(${carPos})`;
    el.roadCar.style.transform = `translate3d(${-carPos * L.road.w}px, ${Math.sin(carPos * 60) * 1.5}px, 0)`;
    const stop = p < .02 ? -1 : d >= 3 ? 3 : t0 < 1 ? 0 : Math.min(3, Math.floor(carPos * 3 + .001));
    if (stop !== state.stop) {
      el.stops.forEach((li, i) => { li.classList.toggle('is-on', i <= stop); li.classList.toggle('is-now', i === stop); });
      storyChEls.forEach((c, i) => c.classList.toggle('is-now', i === Math.max(0, stop)));
      el.roadCave.classList.toggle('is-on', stop === 3); state.stop = stop;
    }
  }

  // anatomy
  let anatomySlot = null, anOpen = 0, anActive = -1, anP = 0;
  if (L.anatomy.h) {
    anP = progress(L.anatomy, s);
    const av = L.anatomy.top - s; const stickyTop = av > 0 ? av : Math.min(0, av + L.anatomy.h - vh);
    const inView = L.anatomy.top - s < vh && L.anatomy.top + L.anatomy.h - s > 0;
    anOpen = clamp((anP - .06) / .22); anOpen = anOpen * anOpen * (3 - 2 * anOpen);
    anActive = anP < .3 ? -1 : Math.min(3, Math.floor((anP - .3) / .68 * 4));
    if (anActive !== state.layer) {
      el.cards.forEach((c, i) => c.classList.toggle('is-on', i === anActive));
      el.wires.forEach((w, i) => w.classList.toggle('is-on', i === anActive));
      odos.layerOdo.set(Math.max(1, anActive + 1)); state.layer = anActive;
    }
    if (inView) {
      const r = L.anatomy.slotRel;
      const cy = stickyTop + r.y;
      const vis = clamp(1 - (Math.abs(cy - vh / 2) - vh * .35) / (vh * .3));
      anatomySlot = { cx: r.x, cy, w: r.w, h: r.h, vis };
      if (cup && cup.scale > .01 && anOpen > .3) {
        const pts = cup.anchors();
        L.cards.forEach((c, i) => {
          const cx = c.x + c.w / 2, cyC = stickyTop + c.y + c.h / 2;
          let sx, sy, ex, ey;
          if (mobile) { sx = cx; sy = stickyTop + c.y; const a = pts[i][c.x + c.w / 2 > vw / 2 ? 1 : 0]; ex = a.x; ey = a.y; }
          else if (cx > vw / 2) { sx = c.x; sy = cyC; ex = pts[i][1].x; ey = pts[i][1].y; }
          else { sx = c.x + c.w; sy = cyC; ex = pts[i][0].x; ey = pts[i][0].y; }
          const mx = (sx + ex) / 2;
          const d = mobile ? `M${sx},${sy} C${sx},${(sy + ey) / 2} ${ex},${(sy + ey) / 2} ${ex},${ey}` : `M${sx},${sy} C${mx},${sy} ${mx},${ey} ${ex},${ey}`;
          el.wires[i].setAttribute('d', d);
          el.wires[i].style.opacity = '';
        });
      } else el.wires.forEach((w) => (w.style.opacity = 0));
    }
  }

  // hero slot
  let heroSlot = null;
  if (L.hero.slotRel) {
    const r = L.hero.slotRel; const cy = L.hero.top - s + r.y;
    const vis = state.introDone || state.cupIntro ? clamp(1 - (Math.abs(cy - vh / 2) - vh * .32) / (vh * .3)) : 0;
    heroSlot = { cx: r.x, cy, w: r.w, h: r.h, vis };
  }

  // cup
  if (cup) {
    const useAnat = anatomySlot && anatomySlot.vis > (heroSlot ? heroSlot.vis : 0);
    const slot = useAnat ? anatomySlot : heroSlot;
    cup.update(dt, time, slot, useAnat ? 'anatomy' : 'hero', {
      open: anOpen, active: anActive, progress: anP, pointerX: ptr.x, pointerY: ptr.y, scrollSpin: s * .0025,
    });
    cup.render();
  }

  // moments
  if (L.moments.h) {
    const p = progress(L.moments, s);
    const idx = Math.min(3, Math.floor(p * 4));
    if (idx !== state.moment) {
      el.moments.dataset.tone = idx;
      el.momentWords.forEach((w, i) => { w.classList.toggle('is-on', i === idx); w.classList.toggle('is-out', i < idx); });
      el.momentImgs.forEach((im, i) => im.classList.toggle('is-on', i === idx));
      odos.momentOdo.set(idx + 1); state.moment = idx;
    }
  }

  // footer caravan drives along
  if (L.footer.h) {
    const p = clamp((s + vh - L.footer.top) / (L.footer.h + vh * .2));
    el.footCar.style.transform = `translate3d(${-p * vw * .62}px, ${Math.sin(p * 40) * 2}px, 0) rotate(${-6 + p * 6}deg)`;
  }

  // current section → HUD, nav, dock
  const mid = s + vh * .45;
  let si = 0; for (let i = 0; i < L.secs.length; i++) if (L.secs[i].top <= mid) si = i;
  if (si !== state.sec && L.secs[si]) {
    state.sec = si; const cur = L.secs[si];
    el.hud.style.setProperty('--hud', cur.fg);
    el.hudLabel.textContent = String(si + 1).padStart(2, '0') + ' — ' + cur.label;
    el.navLinks.forEach((a) => a.classList.toggle('is-on', a.getAttribute('href') === '#' + cur.id));
  }
  el.hudFill.style.transform = `scaleY(${clamp(s / Math.max(1, L.docH - vh))})`;
  const curId = L.secs[si] && L.secs[si].id;
  const dockOn = state.introDone && s > vh * .7 && !['booking', 'visit', 'anatomy', 'moments', 'story', 'place'].includes(curId) && s < L.footer.top - vh * .9;
  if (dockOn !== state.dock) { el.dock.classList.toggle('is-on', dockOn); state.dock = dockOn; }
}

/* ---------------------------------------------------------
   Intro → hero
   --------------------------------------------------------- */
const blockScroll = (e) => { if (html.classList.contains('is-intro')) e.preventDefault(); };
const blockKeys = (e) => { if (html.classList.contains('is-intro') && ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'Home', 'End'].includes(e.key)) e.preventDefault(); };
addEventListener('wheel', blockScroll, { passive: false });
addEventListener('touchmove', blockScroll, { passive: false });
addEventListener('keydown', blockKeys);

function finishIntro() {
  if (state.introDone) return;
  state.introDone = true;
  html.classList.remove('is-intro');
  gsap.ticker.lagSmoothing(0);
  lenis.start();
  measure();
  removeEventListener('wheel', blockScroll); removeEventListener('touchmove', blockScroll); removeEventListener('keydown', blockKeys);
}
const safety = setTimeout(finishIntro, 9000);

async function runIntro() {
  measure();
  gsap.ticker.add(() => { lenis.raf(performance.now()); frame(); });
  window.scrollTo(0, 0);
  const fill = $('#introFill'), count = $('#introCount'), line = $('#introLine'), car = $('#introCar'), stateTxt = $('#introState');
  const panel = $('.intro__panel');
  try { await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1200))]); } catch (e) {}

  // hero words wait below their masks
  gsap.set('[data-hero-word]', { yPercent: 105, rotate: 3 });
  gsap.set('[data-hero-in]', { y: 30, opacity: 0 });

  const p = { v: 0 };
  let cupIsReady = false; cupReady.then(() => { cupIsReady = true; });
  const roadW = () => $('.intro__road').offsetWidth - car.offsetWidth;
  const draw = () => {
    const v = p.v;
    count.textContent = String(Math.round(v)).padStart(3, '0');
    line.style.transform = `scaleX(${v / 100})`;
    car.style.transform = `translate3d(${-(v / 100) * roadW()}px, ${Math.sin(v * .9) * 1.5}px, 0)`;
    // coffee level with a moving wave
    const lvl = 100 - v, t = performance.now() / 1000, pts = [];
    for (let i = 0; i <= 24; i++) { const x = (i / 24) * 100; const y = lvl + Math.sin(i * .8 + t * 4) * 2.2 * (v < 100 ? 1 : 0); pts.push(`${x}% ${y}%`); }
    fill.style.clipPath = `polygon(0% 100%, ${pts.join(', ')}, 100% 100%)`;
  };
  const waveTick = () => draw();
  gsap.ticker.add(waveTick);

  await new Promise((res) => {
    gsap.to(p, { v: 88, duration: reduced ? 1 : 2.2, ease: 'power2.inOut', onComplete: res });
  });
  // creep until the cup is ready (never looks stuck)
  const t0 = performance.now();
  while (!cupIsReady && performance.now() - t0 < 3500) {
    p.v = Math.min(98, p.v + .25);
    await new Promise((r) => setTimeout(r, 60));
  }
  await new Promise((res) => gsap.to(p, { v: 100, duration: .45, ease: 'power2.out', onComplete: res }));
  stateTxt.textContent = 'جرعتك جاهزة';
  gsap.ticker.remove(waveTick); draw();
  clearTimeout(safety);

  // panel lifts away, trailing its drips, while the hero lands
  gsap.ticker.lagSmoothing(0); // exit runs on wall-clock time, never drags
  state.cupIntro = true;
  const tl = gsap.timeline({ onComplete: finishIntro });
  tl.to('.intro__name, .intro__road, .intro__count, .intro__top', { y: -40, opacity: 0, duration: .5, ease: 'power2.in', stagger: .04 }, .15)
    .to(panel, { yPercent: -118, duration: 1.15, ease: 'power3.inOut' }, .35)
    .to('[data-hero-word]', { yPercent: 0, rotate: 0, duration: 1.2, ease: 'expo.out', stagger: .12 }, .85)
    .to('[data-hero-in]', { y: 0, opacity: 1, duration: .9, ease: 'expo.out', stagger: .07 }, 1.15);
}
window.scrollTo(0, 0);
runIntro();
window.__cd = { lenis, measure, get state() { return state; } };
