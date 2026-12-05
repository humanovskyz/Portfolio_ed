import * as THREE from 'three';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';
import { PROJECTS, LONGFORM, REEL, HERO_TEXTURES } from './projects.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const LANG = document.documentElement.lang.startsWith('en') ? 'en' : 'pt';
const BASE = LANG === 'en' ? '../' : '';
let LITE = false;
try { LITE = localStorage.getItem('lite') === '1'; } catch (e) {}
if (LITE) document.documentElement.classList.add('lite');
const REDUCED = LITE || matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINE = !LITE && matchMedia('(hover:hover) and (pointer:fine)').matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;

gsap.registerPlugin(ScrollTrigger);

/* ---------- Lenis ---------- */
let lenis = null;
if (!REDUCED && window.Lenis) {
  lenis = new Lenis({ duration: 1.15, easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  lenis.stop();
}
const scrollToEl = (target) => {
  const el = typeof target === 'string' ? $(target) : target;
  if (!el) return;
  const y0 = scrollY;
  const dest = () => Math.max(0, Math.round(el.getBoundingClientRect().top + scrollY));
  if (lenis) {
    lenis.start();
    lenis.scrollTo(el, { force: true, duration: 1.6, easing: t => 1 - Math.pow(1 - t, 4) });
    // plano B: se por algum motivo o Lenis não se mover, rola direto
    setTimeout(() => { if (Math.abs(scrollY - y0) < 2 && Math.abs(scrollY - dest()) > 4) window.scrollTo(0, dest()); }, 600);
  } else window.scrollTo({ top: dest(), behavior: REDUCED ? 'auto' : 'smooth' });
};

/* ---------- split ---------- */
function splitWords(el, { mask = true, cls = 'w' } = {}) {
  const out = [];
  const walk = (node) => {
    [...node.childNodes].forEach(ch => {
      if (ch.nodeType === 3) {
        const frag = document.createDocumentFragment();
        ch.textContent.split(/(\s+)/).forEach(part => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
          const w = document.createElement('span'); w.className = cls; w.textContent = part;
          if (mask) { const m = document.createElement('span'); m.className = 'wm'; m.appendChild(w); frag.appendChild(m); }
          else frag.appendChild(w);
          out.push(w);
        });
        ch.replaceWith(frag);
      } else if (ch.nodeType === 1) {
        if (ch.classList.contains('pill')) { ch.classList.add(cls); out.push(ch); }
        else walk(ch);
      }
    });
  };
  walk(el);
  el.classList.add('is-split');
  return out;
}
function splitChars(el) {
  const txt = el.textContent; el.textContent = '';
  const out = [];
  [...txt].forEach(c => {
    const m = document.createElement('span'); m.className = 'cm';
    const s = document.createElement('span'); s.className = 'ch'; s.textContent = c === ' ' ? ' ' : c;
    m.appendChild(s); el.appendChild(m); out.push(s);
  });
  el.classList.add('is-split');
  return out;
}

/* ---------- toast ---------- */
const toastEl = $('#toast');
let toastT;
function toast(msg) {
  if (!toastEl) return;
  toastEl.textContent = msg; toastEl.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('show'), 2600);
}

/* ==========================================================
   3D — turbina de frames
   ========================================================== */
const gl = { ok: false, progress: 0, mx: 0, my: 0, visible: true };

function frameTexture(i, n) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 384;
  const g = c.getContext('2d');
  const hue = [[223, 36, 31], [242, 239, 234], [60, 60, 70], [125, 13, 10]][i % 4];
  const grad = g.createLinearGradient(0, 0, 256, 384);
  grad.addColorStop(0, `rgba(${hue[0]},${hue[1]},${hue[2]},1)`);
  grad.addColorStop(1, '#0a0a0c');
  g.fillStyle = grad; g.fillRect(0, 0, 256, 384);
  // formas abstratas
  g.globalCompositeOperation = 'overlay';
  for (let k = 0; k < 5; k++) {
    g.fillStyle = `rgba(255,255,255,${.06 + Math.random() * .12})`;
    g.beginPath(); g.arc(Math.random() * 256, Math.random() * 384, 30 + Math.random() * 90, 0, 7); g.fill();
  }
  g.globalCompositeOperation = 'source-over';
  // grão
  for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(255,255,255,${Math.random() * .08})`; g.fillRect(Math.random() * 256, Math.random() * 384, 1.5, 1.5); }
  // moldura
  g.strokeStyle = 'rgba(242,239,234,.55)'; g.lineWidth = 2; g.strokeRect(14, 14, 228, 356);
  g.fillStyle = 'rgba(242,239,234,.85)'; g.font = '500 20px monospace';
  g.fillText('REC ' + String(i + 1).padStart(2, '0') + '/' + n, 26, 46);
  g.font = '400 16px monospace'; g.fillText('00:0' + (i % 10) + ':' + String((i * 7) % 24).padStart(2, '0'), 26, 356);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

function initGL() {
  const canvas = $('#gl');
  if (!canvas) return;
  if (LITE) { document.documentElement.classList.add('no-webgl'); return; }
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) { document.documentElement.classList.add('no-webgl'); return; }
  gl.ok = true;
  let dpr = Math.min(devicePixelRatio, 1.25);
  renderer.setPixelRatio(dpr);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.fog = new THREE.FogExp2(0x050506, 0.035);

  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  const rig = new THREE.Group(); scene.add(rig);

  const N = 14, R = 2.7;
  const blades = new THREE.Group(); rig.add(blades);
  const bodyGeo = new RoundedBoxGeometry(1.15, 1.7, 0.09, 4, 0.07);
  const metal = new THREE.MeshStandardMaterial({ color: 0x1b1b1f, metalness: 1, roughness: .28 });
  const screenGeo = new THREE.PlaneGeometry(.98, 1.52);
  // vídeos reais dentro de algumas lâminas (clipes pequenos, já com a cor da marca)
  const vids = [];
  const vtex = innerWidth < 700 ? [] : (HERO_TEXTURES || []).filter(Boolean).map(src => {
    const v = document.createElement('video');
    v.src = BASE + src; v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto';
    vids.push(v);
    const t = new THREE.VideoTexture(v); t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const holder = new THREE.Group();
    holder.position.set(Math.cos(a) * R, Math.sin(a) * R, 0);
    holder.rotation.z = a - Math.PI / 2;
    const tilt = new THREE.Group(); tilt.rotation.y = .62; holder.add(tilt);
    const body = new THREE.Mesh(bodyGeo, metal); tilt.add(body);
    const scr = new THREE.Mesh(screenGeo, new THREE.MeshBasicMaterial({ map: (vtex.length && i % 3 === 1) ? vtex[Math.floor(i / 3) % vtex.length] : frameTexture(i, N), toneMapped: false }));
    scr.position.z = .048; tilt.add(scr);
    blades.add(holder);
  }
  // aro
  const ring = new THREE.Mesh(new THREE.TorusGeometry(R + .95, .03, 16, 160), new THREE.MeshStandardMaterial({ color: 0xdf241f, emissive: 0xdf241f, emissiveIntensity: 1.6, metalness: .6, roughness: .3 }));
  rig.add(ring);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(R - 1.35, .02, 12, 120), new THREE.MeshStandardMaterial({ color: 0xf2efea, metalness: 1, roughness: .15 }));
  rig.add(ring2);
  // hub
  const hub = new THREE.Group(); rig.add(hub);
  const core = new THREE.Mesh(new THREE.SphereGeometry(.62, 40, 40), new THREE.MeshStandardMaterial({ color: 0xdadada, metalness: 1, roughness: .1 }));
  hub.add(core);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(.95, .045, 16, 90), new THREE.MeshStandardMaterial({ color: 0xdf241f, emissive: 0x8a0f0c, emissiveIntensity: 1, metalness: .8, roughness: .25 }));
  halo.rotation.x = Math.PI / 2.4; hub.add(halo);
  const halo2 = halo.clone(); halo2.rotation.x = -Math.PI / 2.6; halo2.rotation.y = .6; halo2.scale.setScalar(1.25); hub.add(halo2);
  // partículas
  const pc = 320, pg = new THREE.BufferGeometry(), pp = new Float32Array(pc * 3);
  for (let i = 0; i < pc; i++) { const r = 3 + Math.random() * 9, a = Math.random() * 6.283; pp[i * 3] = Math.cos(a) * r; pp[i * 3 + 1] = Math.sin(a) * r; pp[i * 3 + 2] = -6 + Math.random() * 18; }
  pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const pts = new THREE.Points(pg, new THREE.PointsMaterial({ size: .028, color: 0xf2efea, transparent: true, opacity: .55, sizeAttenuation: true }));
  scene.add(pts);
  // luzes
  const l1 = new THREE.PointLight(0xdf241f, 40, 30); l1.position.set(-3, 2, 4); scene.add(l1);
  const l2 = new THREE.PointLight(0xffffff, 22, 30); l2.position.set(4, -2, 5); scene.add(l2);
  const l3 = new THREE.PointLight(0xdf241f, 30, 20); l3.position.set(0, 0, -2); scene.add(l3);

  const cur = { p: 0, mx: 0, my: 0 };
  const hudRec = $('#hud-t');

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // enquadra: em telas estreitas afasta a câmera
    camera.userData.k = clamp(1.25 / camera.aspect, 1, 2.1);
    camera.updateProjectionMatrix();
  }
  resize(); addEventListener('resize', resize);

  let raf = 0, last = performance.now(), acc = 0, nf = 0;
  new IntersectionObserver(([e]) => {
    gl.visible = e.isIntersecting;
    if (gl.visible && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
    else if (!gl.visible) { cancelAnimationFrame(raf); raf = 0; }
    vids.forEach(v => gl.visible ? v.play().catch(() => {}) : v.pause());
  }, { threshold: 0 }).observe($('.hero'));

  const clock = new THREE.Clock();
  function frame() {
    raf = requestAnimationFrame(frame);
    const now = performance.now(); acc += now - last; last = now;
    if (++nf === 60) {
      const avg = acc / 60;
      if (avg > 26 && dpr > 1) { dpr = 1; renderer.setPixelRatio(1); resize(); }
      else if (avg > 42 && !gl.hinted) { gl.hinted = true; toast(document.body.dataset.liteHint || ''); }
      acc = 0; nf = 0;
    }
    const t = clock.getElapsedTime();
    cur.p = lerp(cur.p, gl.progress, .07);
    cur.mx = lerp(cur.mx, gl.mx, .05); cur.my = lerp(cur.my, gl.my, .05);
    const p = cur.p, k = camera.userData.k || 1;

    // voo da câmera: afastada -> atravessa o centro da turbina
    const zFar = 11.5 * k;
    const fly = clamp((p - .12) / .78, 0, 1);
    const ease = fly * fly * (3 - 2 * fly);
    camera.position.set(cur.mx * .9 * (1 - ease), cur.my * .6 * (1 - ease), lerp(zFar, -3.5, ease));
    camera.lookAt(0, 0, camera.position.z - 6);

    blades.rotation.z = t * (REDUCED ? 0 : .09) + p * 2.2;
    ring.rotation.z = -t * .05 - p * 1.1;
    ring2.rotation.z = t * .12;
    rig.rotation.y = cur.mx * .22; rig.rotation.x = -cur.my * .16;
    hub.rotation.y = t * .4; hub.rotation.x = t * .22;
    pts.rotation.z = t * .02 + p * .6;
    l1.position.x = -3 + Math.sin(t * .5) * 1.5; l2.position.y = -2 + Math.cos(t * .4) * 1.5;

    renderer.render(scene, camera);
    if (hudRec) { const v = String(Math.floor(p * 99)).padStart(2, '0'); if (hudRec.textContent !== v) hudRec.textContent = v; }
  }
  frame();
}

/* ==========================================================
   LOADER → intro
   ========================================================== */
function runLoader() {
  const loader = $('.loader');
  const count = $('.loader-count');
  const bar = $('.loader-bar');
  const done = () => {
    document.body.classList.remove('is-loading');
    document.body.classList.add('is-ready');
    lenis && lenis.start();
    intro();
  };
  if (!loader || REDUCED) { loader && loader.remove(); done(); return; }
  const o = { v: 0 };
  const tl = gsap.timeline();
  tl.to(o, { v: 100, duration: 1.7, ease: 'power2.inOut', onUpdate: () => { count.textContent = String(Math.round(o.v)).padStart(2, '0'); } }, 0)
    .to(bar, { scaleX: 1, duration: 1.7, ease: 'power2.inOut' }, 0)
    .to('.loader-ui', { opacity: 0, duration: .35 }, '>-.05')
    .to('.loader-top', { yPercent: -100, duration: 1.1, ease: 'expo.inOut' }, '>-.05')
    .to('.loader-bot', { yPercent: 100, duration: 1.1, ease: 'expo.inOut' }, '<')
    .add(() => { loader.classList.add('done'); done(); }, '>-.55');
}

function intro() {
  const hero = $('.hero');
  const l1 = splitChars($('.hero-title .l1'));
  const l2 = splitChars($('.hero-title .l2'));
  if (REDUCED) { ScrollTrigger.refresh(); return; }
  $('.hero-title').classList.add('flip');
  const from = { '--rx': '-90deg', '--sy': 1.5, opacity: 0 }, to = { '--rx': '0deg', '--sy': 1, opacity: 1, duration: 1.2, ease: 'power3.out' };
  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
  tl.fromTo(l1, from, { ...to, stagger: { each: .06, from: 'random' } }, 0)
    .fromTo(l2, from, { ...to, stagger: { each: .06, from: 'random' } }, .2)
    .from('.hero-bottom > *', { y: 30, opacity: 0, duration: 1.1, stagger: .12 }, .5)
    .from('.hud > *', { opacity: 0, duration: 1, stagger: .08 }, .6)
    .from('.nav > *', { y: -24, opacity: 0, duration: 1, stagger: .1 }, .4)
    .from('#gl', { opacity: 0, scale: 1.12, duration: 2.2, ease: 'power3.out' }, 0);
  // saída: letras viram de volta ao rolar (como no Cappen)
  gsap.fromTo([...l1, ...l2], { '--rx': '0deg', '--sy': 1, opacity: 1 }, { '--rx': '90deg', '--sy': 1.5, opacity: 0, ease: 'none', immediateRender: false, stagger: { each: .02, from: 'start' },
    scrollTrigger: { trigger: '.hero', start: '6% top', end: '44% top', scrub: true } });
}

/* ==========================================================
   Scroll animations
   ========================================================== */
function setupScroll() {
  // progresso
  gsap.to('.progress', { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: .2 } });

  // hero
  ScrollTrigger.create({
    trigger: '.hero', start: 'top top', end: 'bottom bottom', scrub: true,
    onUpdate: s => { gl.progress = s.progress; }
  });
  gsap.to('.hero-bottom', { yPercent: -30, opacity: 0, ease: 'none', scrollTrigger: { trigger: '.hero', start: '5% top', end: '42% top', scrub: true } });
  const floodEl = $('.hero-flood');
  ScrollTrigger.create({ trigger: '.hero', start: 'top top', end: 'bottom bottom', onUpdate: s => { floodEl.style.opacity = clamp((s.progress - .78) / .18, 0, 1); } });
  gsap.to('.hud', { opacity: 0, ease: 'none', scrollTrigger: { trigger: '.hero', start: '55% top', end: '75% top', scrub: true } });

  // marquee
  let mqOn = true;
  new IntersectionObserver(([e]) => { mqOn = e.isIntersecting; }, { rootMargin: '120px' }).observe($('.marquee'));
  const rows = $$('.marquee-row');
  rows.forEach((row, i) => {
    const dir = i % 2 ? 1 : -1;
    const item = row.firstElementChild;
    const w = () => item.getBoundingClientRect().width;
    const st = { x: i % 2 ? -w() : 0, v: 0 };
    const base = (i % 2 ? 1 : -1) * 70;
    let last = 0;
    gsap.ticker.add((time, dt) => {
      if (!mqOn) return;
      const vel = lenis ? lenis.velocity : 0;
      const speed = base * (1 + Math.min(Math.abs(vel) * .35, 6)) * (vel < 0 ? -1 : 1) * (REDUCED ? 0 : 1);
      st.x += speed * dt / 1000;
      const W = w();
      if (st.x <= -W) st.x += W; if (st.x > 0) st.x -= W;
      row.style.transform = `translate3d(${st.x}px,0,0)`;
    });
  });

  // statement
  const stext = $('.statement-text');
  if (stext) {
    const words = splitWords(stext, { mask: false, cls: 'sw' });
    stext.classList.add('is-split');
    gsap.to(words, { opacity: 1, ease: 'none', stagger: .12, scrollTrigger: { trigger: stext, start: 'top 82%', end: 'bottom 55%', scrub: true } });
    $$('.pill', stext).forEach(p => gsap.from(p, { scaleX: 0, ease: 'power3.out', scrollTrigger: { trigger: p, start: 'top 88%', end: 'top 60%', scrub: true } }));
  }

  // headings split
  $$('[data-split="words"]').forEach(el => {
    el.classList.add('flip-w');
    const ws = splitWords(el);
    gsap.fromTo(ws, { '--rx': '-90deg', '--sy': 1.4, opacity: 0 }, { '--rx': '0deg', '--sy': 1, opacity: 1, duration: 1.05, ease: 'power3.out', stagger: .08, scrollTrigger: { trigger: el, start: 'top 86%' } });
  });
  $$('[data-reveal]').forEach(el => {
    gsap.fromTo(el, { opacity: 0, y: 36 }, { opacity: 1, y: 0, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 90%' } });
  });

  // manifesto
  $$('.mline').forEach(l => {
    ScrollTrigger.create({
      trigger: l, start: 'top 85%', end: 'bottom 45%', scrub: true,
      onUpdate: s => l.style.setProperty('--p', (s.progress * 100).toFixed(2))
    });
  });
  gsap.to('.manifesto .badge', { yPercent: -60, ease: 'none', scrollTrigger: { trigger: '.manifesto', start: 'top bottom', end: 'bottom top', scrub: true } });

  // processo (pilha)
  const pc = $$('.pcard');
  pc.forEach((c, i) => {
    const next = pc[i + 1];
    if (!next) return;
    gsap.to(c, { scale: .93, '--d': .55, ease: 'none', scrollTrigger: { trigger: next, start: 'top 80%', end: 'top 14%', scrub: true } });
  });

  // sobre
  const c3 = $('.card3d-inner');
  if (c3) {
    gsap.from(c3, { rotateY: -28, rotateX: 12, y: 80, opacity: 0, duration: 1.6, ease: 'expo.out', scrollTrigger: { trigger: c3, start: 'top 85%' } });
    if (FINE) {
      const wrap = $('.card3d');
      wrap.addEventListener('pointermove', e => {
        const r = wrap.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        gsap.to(c3, { rotateY: x * 22, rotateX: -y * 18, duration: .6, ease: 'power3.out' });
        c3.style.setProperty('--mx', (x + .5) * 100 + '%'); c3.style.setProperty('--my', (y + .5) * 100 + '%');
      });
      wrap.addEventListener('pointerleave', () => gsap.to(c3, { rotateY: 0, rotateX: 0, duration: 1, ease: 'elastic.out(1,.6)' }));
    }
  }

  // contato
  gsap.from('.contact-big', { yPercent: 30, ease: 'none', scrollTrigger: { trigger: '.contact', start: 'center bottom', end: 'bottom bottom', scrub: true } });
}

/* ==========================================================
   Trabalhos
   ========================================================== */
function buildWork() {
  const track = $('.work-track');
  const end = $('.work-end');
  if (!track) return;
  const L = track.dataset;
  PROJECTS.forEach((p, i) => {
    const has = !!p.src;
    const card = document.createElement('article');
    card.className = 'card' + (has ? ' has-video' : '');
    const n = String(i + 1).padStart(2, '0');
    if (p.ratio) card.style.aspectRatio = p.ratio;
    card.innerHTML = `
      <div class="card-num" aria-hidden="true">${n}</div>
      <div class="card-scroll"><div class="card-tilt">
        <div class="card-face" ${has ? `role="button" tabindex="0" data-cursor="${L.play}"` : `data-cursor="${L.soon}"`}>
          <div class="card-bg"></div>
          ${has ? `<video muted loop playsinline preload="metadata" ${p.poster ? `poster="${BASE}${p.poster}"` : ''} src="${BASE}${p.src}"></video>` : ''}
          <i class="crop tl"></i><i class="crop tr"></i><i class="crop bl"></i><i class="crop br"></i>
          <div class="card-top mono"><span class="card-chip">${has ? 'REC' : L.slot}</span><span>${n} / ${String(PROJECTS.length).padStart(2, '0')}</span></div>
          <div class="card-mid">
            <div class="slot-icon">${has ? '▶' : '+'}</div>
            ${has ? '' : `<div class="slot-tc">00:00:00:00</div><div class="slot-note mono">${L.note}</div>`}
          </div>
          <div class="card-bottom"><h3>${p.title[LANG]}</h3><div class="card-tags mono">${p.tags.map(t => `<span>${t}</span>`).join('')}</div></div>
          <div class="glare"></div>
        </div>
        <div class="card-shadow"></div>
      </div></div>`;
    track.insertBefore(card, end);
    const face = $('.card-face', card), tilt = $('.card-tilt', card), vid = $('video', card);
    if (FINE) {
      // ouve no .card (caixa estável) e não no face (que se mexe com o tilt) -> evita o loop enter/leave que piscava
      let playing = false;
      card.addEventListener('pointermove', e => {
        const r = card.getBoundingClientRect(), x = clamp((e.clientX - r.left) / r.width, 0, 1), y = clamp((e.clientY - r.top) / r.height, 0, 1);
        tilt.style.transform = `perspective(900px) rotateY(${(x - .5) * 16}deg) rotateX(${-(y - .5) * 12}deg)`;
        face.style.setProperty('--mx', x * 100 + '%'); face.style.setProperty('--my', y * 100 + '%');
        if (vid && !playing) { playing = true; vid.play().catch(() => {}); }
      });
      card.addEventListener('pointerleave', () => { tilt.style.transform = ''; playing = false; vid && vid.pause(); });
    }
    card.addEventListener('click', e => has ? openLightbox(BASE + p.src, e.clientX, e.clientY) : toast(L.toast));
    face.addEventListener('keydown', e => { if (has && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openLightbox(BASE + p.src, innerWidth / 2, innerHeight / 2); } });
  });

  const tot = $('#work-total'); if (tot) tot.textContent = String(PROJECTS.length).padStart(2, '0');
  const mm = gsap.matchMedia();
  mm.add('(min-width: 900px)', () => {
    const pin = $('.work-pin');
    const dist = () => Math.max(0, track.scrollWidth - innerWidth);
    const tween = gsap.to(track, {
      x: () => -dist(), ease: 'none',
      scrollTrigger: {
        trigger: pin, start: 'top top', end: () => '+=' + dist(), pin: true, scrub: .4, anticipatePin: 1, invalidateOnRefresh: true,
        onUpdate: s => {
          const bar = $('.work-bar i'); if (bar) bar.style.transform = `scaleX(${s.progress})`;
          const cnt = $('#work-count'); if (cnt) cnt.textContent = String(clamp(Math.round(s.progress * PROJECTS.length + .0001), 1, PROJECTS.length)).padStart(2, '0');
        }
      }
    });
    $$('.card').forEach(card => {
      const sc = $('.card-scroll', card);
      gsap.fromTo(sc, { rotateY: 30, transformPerspective: 1400 }, { rotateY: -30, transformPerspective: 1400, ease: 'none', scrollTrigger: { trigger: card, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true } });
      gsap.fromTo(sc, { y: 40 }, { y: -40, ease: 'none', scrollTrigger: { trigger: card, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true } });
      gsap.fromTo($('.card-num', card), { x: 120 }, { x: -120, ease: 'none', scrollTrigger: { trigger: card, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true } });
    });
  });
  mm.add('(max-width: 899px)', () => {
    $$('.card').forEach(card => gsap.from(card, { opacity: 0, y: 60, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: card, start: 'top 92%' } }));
  });
}

/* lightbox */
const lb = $('.lightbox');
function openLightbox(src, x, y) {
  if (!lb) return;
  const v = $('video', lb); v.src = src;
  lb.classList.add('open');
  lb.style.clipPath = `circle(0% at ${x}px ${y}px)`;
  lenis && lenis.stop();
  gsap.to(lb, { clipPath: `circle(150% at ${x}px ${y}px)`, duration: 1, ease: 'power3.inOut', onComplete: () => v.play().catch(() => {}) });
}
function closeLightbox() {
  if (!lb || !lb.classList.contains('open')) return;
  const v = $('video', lb); v.pause();
  gsap.to(lb, { clipPath: 'circle(0% at 50% 50%)', duration: .7, ease: 'power3.inOut', onComplete: () => { lb.classList.remove('open'); v.removeAttribute('src'); v.load(); lenis && lenis.start(); } });
}
$('.lightbox-close')?.addEventListener('click', closeLightbox);
lb?.addEventListener('click', e => { if (e.target === lb) closeLightbox(); });
addEventListener('keydown', e => { if (e.key === 'Escape') { closeLightbox(); closeMenu(); } });

/* ==========================================================
   Menu
   ========================================================== */
const menu = $('.menu');
let menuOpen = false;
function openMenu() {
  menuOpen = true; document.body.classList.add('menu-open'); lenis && lenis.stop();
  menu.style.visibility = 'visible';
  const tl = gsap.timeline();
  tl.to(menu, { clipPath: 'circle(150% at calc(100% - 64px) 47px)', duration: 1, ease: 'power3.inOut' })
    .from('.menu-list li a', { yPercent: 110, duration: .9, ease: 'expo.out', stagger: .07 }, .35)
    .from('.menu-foot', { opacity: 0, y: 20, duration: .8 }, .7);
}
function closeMenu() {
  if (!menuOpen) return;
  menuOpen = false; document.body.classList.remove('menu-open');
  gsap.to(menu, { clipPath: 'circle(0% at calc(100% - 64px) 47px)', duration: .8, ease: 'power3.inOut', onComplete: () => { menu.style.visibility = 'hidden'; lenis && lenis.start(); } });
}
$('.menu-btn')?.addEventListener('click', () => menuOpen ? closeMenu() : openMenu());
$$('[data-nav]').forEach(a => a.addEventListener('click', e => {
  const h = a.getAttribute('href');
  if (h && h.startsWith('#')) {
    e.preventDefault();
    const wasOpen = menuOpen; closeMenu(); lenis && lenis.start();
    setTimeout(() => scrollToEl(h), wasOpen ? 500 : 0);
  }
}));

/* ==========================================================
   Cursor + magnético
   ========================================================== */
function setupCursor() {
  if (!FINE) return;
  document.documentElement.classList.add('has-cursor');
  const dot = $('.cursor-dot'), ring = $('.cursor-ring'), lab = $('span', ring);
  let x = innerWidth / 2, y = innerHeight / 2, rx = x, ry = y;
  addEventListener('pointermove', e => {
    x = e.clientX; y = e.clientY; dot.classList.add('on'); ring.classList.add('on');
    gl.mx = (e.clientX / innerWidth - .5) * 2; gl.my = (e.clientY / innerHeight - .5) * 2;
    const t = e.target.closest ? e.target.closest('[data-cursor],a,button,select,input,[role=button]') : null;
    const txt = t && t.dataset ? t.dataset.cursor : null;
    ring.classList.toggle('label', !!txt); ring.classList.toggle('link', !!t && !txt);
    lab.textContent = txt || '';
  });
  gsap.ticker.add(() => {
    rx = lerp(rx, x, .18); ry = lerp(ry, y, .18);
    dot.style.transform = `translate3d(${x}px,${y}px,0)`;
    ring.style.transform = `translate3d(${rx}px,${ry}px,0)`;
  });
  $$('.button,.menu-btn,.nav-brand').forEach(b => {
    b.addEventListener('pointermove', e => {
      const r = b.getBoundingClientRect();
      gsap.to(b, { x: (e.clientX - r.left - r.width / 2) * .28, y: (e.clientY - r.top - r.height / 2) * .38, duration: .5, ease: 'power3.out' });
    });
    b.addEventListener('pointerleave', () => gsap.to(b, { x: 0, y: 0, duration: .9, ease: 'elastic.out(1,.5)' }));
  });
}

/* ---------- vídeos longos (vaga reservada) ---------- */
function buildLong() {
  const list = $('#long-list'); if (!list) return;
  const L = list.dataset;
  LONGFORM.forEach(p => {
    const has = !!p.src;
    const el = document.createElement('div');
    el.className = 'lcard' + (has ? ' has-video' : '');
    el.style.aspectRatio = p.ratio || '16/9';
    el.setAttribute('role', 'button'); el.tabIndex = 0;
    el.dataset.cursor = has ? L.play : L.soon;
    el.innerHTML = `<div class="card-bg"></div>
      ${has ? `<video muted loop playsinline preload="metadata" ${p.poster ? `poster="${BASE}${p.poster}"` : ''} src="${BASE}${p.src}"></video>` : ''}
      <i class="crop tl"></i><i class="crop tr"></i><i class="crop bl"></i><i class="crop br"></i>
      <div class="card-top mono"><span class="card-chip">${has ? 'REC' : L.slot}</span><span>16:9</span></div>
      <div class="lcard-mid"><div class="slot-icon">${has ? '▶' : '+'}</div>${has ? '' : `<div class="slot-tc">00:00:00:00</div><div class="slot-note mono">${L.note}</div>`}</div>
      <div class="lcard-title">${p.title[LANG]}</div>`;
    const go = e => has ? openLightbox(BASE + p.src, e.clientX || innerWidth / 2, e.clientY || innerHeight / 2) : toast(L.toast);
    el.addEventListener('click', go);
    el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(e); } });
    const vid = $('video', el);
    if (vid && FINE) { el.addEventListener('pointerenter', () => vid.play().catch(() => {})); el.addEventListener('pointerleave', () => vid.pause()); }
    list.appendChild(el);
  });
}

/* ---------- serviços: tilt 3D ---------- */
function setupServices() {
  if (!FINE) return;
  $$('.svc').forEach(wrap => {
    const inner = $('.svc-in', wrap);
    wrap.addEventListener('pointermove', e => {
      const r = wrap.getBoundingClientRect(), x = clamp((e.clientX - r.left) / r.width, 0, 1), y = clamp((e.clientY - r.top) / r.height, 0, 1);
      inner.style.transform = `perspective(1100px) rotateY(${(x - .5) * 7}deg) rotateX(${-(y - .5) * 6}deg)`;
      inner.style.setProperty('--mx', x * 100 + '%'); inner.style.setProperty('--my', y * 100 + '%');
    });
    wrap.addEventListener('pointerleave', () => { inner.style.transform = ''; });
  });
}

/* ---------- antes x depois (a agulha) ---------- */
function setupBA() {
  const st = $('#ba'); if (!st) return;
  const raw = $('.ba-raw', st), fin = $('.ba-fin', st), rng = $('.ba-range', st);
  const needle = $('.ba-needle', st);
  const set = v => { v = clamp(v, 0, 100); st.style.setProperty('--x', v + '%'); rng.value = v; };
  set(50);
  let touched = false;
  rng.addEventListener('input', () => { touched = true; st.classList.add('used'); set(+rng.value); });
  // sincronia: o editado manda, o bruto segue
  let on = false, raf = 0;
  const tick = () => {
    if (!on) return;
    const t = fin.currentTime;
    if (t <= raw.duration - .05) { if (raw.paused) raw.play().catch(() => {}); if (Math.abs(raw.currentTime - t) > .12) raw.currentTime = t; }
    else raw.pause();
    raf = requestAnimationFrame(tick);
  };
  const io = new IntersectionObserver(([e]) => {
    on = e.isIntersecting;
    if (on) { fin.play().catch(() => {}); raw.play().catch(() => {}); cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); }
    else { fin.pause(); raw.pause(); cancelAnimationFrame(raf); }
  }, { threshold: .25 });
  io.observe(st);
  // varredura de demonstração até a pessoa mexer
  if (!REDUCED) {
    const o = { v: 50 };
    ScrollTrigger.create({ trigger: st, start: 'top 65%', once: true, onEnter: () => {
      gsap.timeline({ onComplete: () => { if (!touched) set(50); } })
        .to(o, { v: 14, duration: 1.1, ease: 'power2.inOut', onUpdate: () => !touched && set(o.v) })
        .to(o, { v: 86, duration: 1.5, ease: 'power2.inOut', onUpdate: () => !touched && set(o.v) })
        .to(o, { v: 50, duration: 1, ease: 'power2.inOut', onUpdate: () => !touched && set(o.v) });
    } });
  }
}

/* ---------- botão fixo, modo leve, reel ---------- */
function setupExtras() {
  ScrollTrigger.create({ trigger: '.marquee', start: 'top 60%', endTrigger: '.contact', end: 'top 72%', toggleClass: { targets: '.fab', className: 'show' } });
  $$('[data-lite]').forEach(btn => {
    btn.textContent = LITE ? btn.dataset.on : btn.dataset.off;
    btn.setAttribute('aria-pressed', LITE ? 'true' : 'false');
    btn.addEventListener('click', () => {
      try { localStorage.setItem('lite', LITE ? '0' : '1'); } catch (e) {}
      location.reload();
    });
  });
  const acts = $('.hero-actions');
  if (acts && REEL && REEL.src) {
    const r = document.createElement('button'); r.type = 'button'; r.className = 'button button-ghost'; r.textContent = acts.dataset.reel || 'Reel';
    r.addEventListener('click', e => openLightbox(BASE + REEL.src, e.clientX, e.clientY));
    acts.appendChild(r);
  }
}

/* ---------- roll nos botões ---------- */
function setupRoll() {
  $$('.button').forEach(b => {
    const txt = b.textContent.trim(); if (!txt || b.children.length) return;
    b.textContent = '';
    const roll = document.createElement('span'); roll.className = 'roll'; roll.setAttribute('aria-label', txt);
    [1, 2].forEach(n => {
      const l = document.createElement('span'); l.className = 'rl' + (n === 2 ? ' r2' : ''); l.setAttribute('aria-hidden', 'true');
      [...txt].forEach((ch, i) => { const c = document.createElement('span'); c.className = 'rc'; c.style.setProperty('--i', i); c.textContent = ch; l.appendChild(c); });
      roll.appendChild(l);
    });
    b.appendChild(roll);
  });
}

/* ---------- processo: 3D interativo ---------- */
function setupProcessVis() {
  $$('.pcard-vis').forEach(vis => {
    const inner = vis.querySelector('.sb,.tline,.fin'); if (!inner) return;
    const rx = gsap.quickTo(inner, 'rotationX', { duration: .7, ease: 'power3.out' });
    const ry = gsap.quickTo(inner, 'rotationY', { duration: .7, ease: 'power3.out' });
    vis.addEventListener('pointermove', e => {
      const r = vis.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      ry(x * 34); rx(-y * 26);
    });
    vis.addEventListener('pointerleave', () => { rx(0); ry(0); });
  });
  $$('.sb i').forEach(i => i.addEventListener('click', () => { i.classList.toggle('on'); i.style.animation = 'none'; }));
  // timeline: agulha arrastável
  const tl = $('.tline'), head = $('.tline-head');
  if (tl && head) {
    let drag = false, idle;
    const move = e => {
      const r = tl.getBoundingClientRect();
      const x = clamp(e.clientX - r.left, 20, r.width - 22);
      head.style.animation = 'none'; head.style.left = x + 'px';
      const hx = head.getBoundingClientRect().left;
      $$('.tline-row i', tl).forEach(c => { const cr = c.getBoundingClientRect(); c.classList.toggle('hit', hx >= cr.left && hx <= cr.right); });
      clearTimeout(idle); idle = setTimeout(() => { head.style.animation = ''; head.style.left = ''; $$('.tline-row i', tl).forEach(c => c.classList.remove('hit')); }, 3200);
    };
    tl.addEventListener('pointerdown', e => { drag = true; tl.setPointerCapture(e.pointerId); move(e); });
    tl.addEventListener('pointermove', e => { if (drag) move(e); });
    ['pointerup', 'pointercancel'].forEach(ev => tl.addEventListener(ev, () => { drag = false; }));
  }
  // acabamento: arrastar muda a cor
  const fin = $('.fin');
  if (fin) {
    let drag = false, sx = 0, hue = 0, h0 = 0;
    fin.addEventListener('pointerdown', e => { drag = true; sx = e.clientX; h0 = hue; fin.setPointerCapture(e.pointerId); fin.style.cursor = 'grabbing'; });
    fin.addEventListener('pointermove', e => { if (!drag) return; hue = h0 + (e.clientX - sx) * 1.2; fin.style.setProperty('--hue', hue + 'deg'); });
    ['pointerup', 'pointercancel'].forEach(ev => fin.addEventListener(ev, () => { drag = false; fin.style.cursor = ''; }));
  }
}

/* ==========================================================
   Contato — frase
   ========================================================== */
function setupContact() {
  const form = $('.sentence'); if (!form) return;
  const name = $('#f-name'), kind = $('#f-kind'), when = $('#f-when');
  const fit = () => { name.style.width = Math.max(4.4, (name.value.length || name.placeholder.length) * .52 + .6) + 'em'; };
  name.addEventListener('input', fit); fit();
  const btn = $('#send');
  btn.addEventListener('click', async () => {
    const msg = form.dataset.tpl.replace('{name}', name.value.trim() || form.dataset.anon).replace('{kind}', kind.value).replace('{when}', when.value);
    try { await navigator.clipboard.writeText(msg); toast(form.dataset.copied); } catch (e) { toast(form.dataset.manual); }
    setTimeout(() => window.open(btn.dataset.href, '_blank', 'noopener'), 900);
  });
}

/* ==========================================================
   Boot
   ========================================================== */
function boot() {
  setupCursor();
  initGL();
  buildWork();
  setupScroll();
  setupContact();
  buildLong();
  setupServices();
  setupBA();
  setupExtras();
  setupRoll();
  setupProcessVis();
  ScrollTrigger.create({ trigger: '.statement', start: 'top 40px', end: 'bottom 40px', toggleClass: { targets: '.nav', className: 'on-light' } });
  const io = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('off', !e.isIntersecting)), { rootMargin: '80px' });
  $$('.statement,.work,.manifesto,.process,.ba,.services,.about,.contact').forEach(s => io.observe(s));
  runLoader();
  const refresh = () => ScrollTrigger.refresh();
  addEventListener('load', refresh);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(refresh);
}

const fontsReady = document.fonts && document.fonts.ready ? Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1800))]) : Promise.resolve();
fontsReady.then(boot);
