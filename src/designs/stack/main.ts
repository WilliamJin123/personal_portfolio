// lenis scroll -> panel stack transforms + aurora edge height/palette; line-masked reveals
import Lenis from 'lenis';
import * as THREE from 'three';
import { createSky, type Sky, type Palette } from './sky';
import { readTone } from '../tones';

const root = document.documentElement;
const reduce = root.classList.contains('rm');
const $ = <T extends Element = HTMLElement>(s: string, el: ParentNode = document) => el.querySelector(s) as T;
const $$ = <T extends Element = HTMLElement>(s: string, el: ParentNode = document) => Array.from(el.querySelectorAll(s)) as T[];
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const pad = (n: number) => String(n).padStart(2, '0');

// clock
const clock = $('#clock');
const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', hour: '2-digit', minute: '2-digit', hour12: false, timeZoneName: 'short' });
const tick = () => { clock.textContent = fmt.format(new Date()).replace(',', ''); };
tick(); setInterval(tick, 15000);

// grain tile
{
  const c = document.createElement('canvas'); c.width = c.height = 180;
  const x = c.getContext('2d')!; const d = x.createImageData(180, 180);
  for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  x.putImageData(d, 0, 0);
  $('.grain').style.backgroundImage = `url(${c.toDataURL()})`;
}

// line split: words -> measured lines, each in a mask
const rvs = $$('.rv');
function split(el: HTMLElement) {
  const text = (el.dataset.text ??= (el.textContent ?? '').trim().replace(/\s+/g, ' '));
  el.textContent = '';
  const words = text.split(' ').map((w, i, a) => {
    const s = document.createElement('span'); s.textContent = w; s.style.whiteSpace = 'nowrap'; el.append(s);
    if (i < a.length - 1) el.append(' ');
    return s;
  });
  const lines: string[][] = []; let top = -1e9;
  for (const s of words) { const t = s.offsetTop; if (Math.abs(t - top) > 3) { lines.push([]); top = t; } lines[lines.length - 1].push(s.textContent!); }
  el.textContent = '';
  lines.forEach((l, i) => {
    const ln = document.createElement('span'); ln.className = 'ln';
    const li = document.createElement('span'); li.className = 'li'; li.style.setProperty('--i', String(i));
    li.textContent = l.join(' ') + (i < lines.length - 1 ? ' ' : '');
    ln.append(li); el.append(ln);
  });
  el.classList.add('split');
}
let splitW = 0;
const splitAll = () => { if (reduce || innerWidth === splitW) return; splitW = innerWidth; rvs.forEach(split); };

// reveals
const hero = $('.hero');
const reveals = $$('[data-reveal]');
function startReveals() {
  if (reduce) return;
  splitAll();
  requestAnimationFrame((n) => { weave.t0 = n; hero.classList.add('on'); $$('[data-reveal]', hero).concat(hero.querySelector('.name') as HTMLElement).forEach((e) => e.classList.add('in')); });
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: 0.18 });
  reveals.filter((e) => !hero.contains(e)).forEach((e) => io.observe(e));
}
if (!reduce) {
  // fonts first so lines measure right; never wait over 900 ms; re-split if fonts land late
  let go = false; const once = () => { if (!go) { go = true; startReveals(); } };
  const resplit = () => { if (go) { splitW = 0; splitAll(); measure(); } else once(); };
  document.fonts?.load('600 40px "Inter Tight"').then(resplit, once);
  document.fonts?.addEventListener?.('loadingdone', resplit);
  setTimeout(once, 900);
}

// aurora palettes: low edge / high tops / rose share
const P: Record<string, Palette> = {
  mint: { low: new THREE.Color('#a3f0d2'), high: new THREE.Color('#c2aeff'), warm: 0.4 },
  lilac: { low: new THREE.Color('#c6b6ff'), high: new THREE.Color('#efb6e6'), warm: 0.35 },
  peach: { low: new THREE.Color('#ffcbb0'), high: new THREE.Color('#d9b2ff'), warm: 0.8 },
};
const PAL = ['mint', 'lilac', 'peach'];

// ?tone=: curtains toward the tone (full at hero, most on later panels), streak rays, one CSS accent
const tone = readTone();
if (tone) {
  const lo = new THREE.Color(tone.low), hi = new THREE.Color(tone.high);
  P.mint.low.copy(lo); P.mint.high.copy(hi);
  for (const k of ['lilac', 'peach']) { P[k].low.lerp(lo, 0.7); P[k].high.lerp(hi, 0.7); P[k].warm *= 0.5; }
  P.mint.warm *= 0.5;
  for (const v of ['--mint', '--lilac', '--peach']) root.style.setProperty(v, tone.accent); // all pass AA on --panel
  root.classList.add('tone');
}

const mobile = matchMedia('(max-width: 760px)').matches;
const canvas = $<HTMLCanvasElement>('#gl');
let sky: Sky | null = null;
try { sky = createSky(canvas, mobile); } catch { root.classList.add('no-gl'); }
if (sky && tone) sky.setStreak(new THREE.Color(tone.streak), { base: 0, crown: 1, body: 2 }[tone.streakAt], tone.streakAmt);

// weave: hero name drawn into the scene as a plane; HTML h1 stays (transparent) for search + screen readers
const nameEl = $('.hero .name');
const weave = { on: false, x: 0, y: 0, w: 1, h: 1, lines: [] as { top: number; bot: number; d: number }[], shift: 0, rv: [reduce ? 1 : 0, reduce ? 1 : 0], t0: -1 };
function drawName() {
  if (!sky) return;
  root.classList.add('weave'); // .li transforms off: measure the settled layout
  const cs = getComputedStyle(nameEl), fs = parseFloat(cs.fontSize);
  const lns = $$('.ln', nameEl);
  const glyphs: { ch: string; x: number; b: number; o: boolean }[] = [];
  const boxes: { top: number; bot: number; d: number }[] = [];
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  lns.forEach((ln, li) => {
    const lr = ln.getBoundingClientRect(), inner = $('.li', ln);
    const probe = document.createElement('i');
    probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
    inner.appendChild(probe);
    const b = probe.getBoundingClientRect().top + scrollY;
    probe.remove();
    const top = lr.top + scrollY, bot = lr.bottom + scrollY;
    const same = boxes.find((q) => Math.abs(q.top - top) < 4);
    if (same) same.bot = Math.max(same.bot, bot); else boxes.push({ top, bot, d: li ? 0.1 : 0 });
    const tn = inner.firstChild as Text, txt = tn.textContent ?? '';
    for (let i = 0; i < txt.length; i++) {
      if (txt[i] === ' ') continue;
      const r = document.createRange(); r.setStart(tn, i); r.setEnd(tn, i + 1);
      const q = r.getBoundingClientRect();
      glyphs.push({ ch: txt[i], x: q.left, b, o: inner.classList.contains('o') });
      x0 = Math.min(x0, q.left); x1 = Math.max(x1, q.right);
    }
    y0 = Math.min(y0, top); y1 = Math.max(y1, bot);
  });
  const pad = fs * 0.1;
  weave.x = x0 - pad; weave.y = y0 - pad; weave.w = x1 - x0 + pad * 2; weave.h = y1 - y0 + pad * 2;
  const k = Math.min(devicePixelRatio || 1, 2), cv = document.createElement('canvas');
  cv.width = Math.ceil(weave.w * k); cv.height = Math.ceil(weave.h * k);
  const g = cv.getContext('2d')!;
  g.scale(k, k);
  g.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  g.textBaseline = 'alphabetic';
  // g = silhouette (depth), r = ink: fill, or a 1px stroke for the outline word
  g.fillStyle = '#00ff00';
  for (const c of glyphs) g.fillText(c.ch, c.x - weave.x, c.b - weave.y);
  g.globalCompositeOperation = 'lighter';
  g.fillStyle = '#ff0000'; g.strokeStyle = 'rgba(255,0,0,0.85)'; g.lineWidth = 1;
  for (const c of glyphs) (c.o ? g.strokeText : g.fillText).call(g, c.ch, c.x - weave.x, c.b - weave.y);
  weave.lines = boxes.map((q) => ({ top: (q.top - weave.y) / weave.h, bot: (q.bot - weave.y) / weave.h, d: q.d }));
  weave.lines[0].top = 0; weave.lines[weave.lines.length - 1].bot = 1;
  weave.shift = (fs * 0.8 * 1.1) / weave.h;
  sky.setName(cv, [236 / 255, 234 / 255, 246 / 255]);
  weave.on = true;
}
// line rise, same feel as the CSS reveal (expo out, 1 s)
function weaveTick(now: number) {
  if (weave.t0 < 0 || reduce) return;
  weave.lines.forEach((l, i) => { const p = clamp((now - weave.t0) / 1000 - 0.12 - l.d); weave.rv[i] = p >= 1 ? 1 : 1 - Math.pow(2, -10 * p); });
}
function placeName(y: number) {
  if (!sky || !weave.on) return;
  const [a, b] = weave.lines;
  sky.setLines([a.top, a.bot, weave.rv[0], weave.shift], b ? [b.top, b.bot, weave.rv[1], weave.shift] : [2, 2, 1, 0]);
  sky.placeName(weave.x, weave.y - y, weave.w, weave.h);
}

// stack geometry
const stackEl = $('#stack');
const panels = $$('.panel');
const cards = panels.map((p) => $('.card', p));
const NP = panels.length;
const cover = new Float32Array(NP);
const last = cards.map(() => '');
const wHead = $('.w-head');
let whBot = 0, whOp = '';
const fiN = $('#fi-n'), fiT = $('#fi-t'), ticks = $$('#fidx li');

let W = innerWidth, H = innerHeight, st = 120, hp = 600, step = 700, s0 = 0, sEnd = 0, expTop = 0, conTop = 0;
const maxDpr = Math.min(devicePixelRatio || 1, 2);
let dpr = mobile ? Math.min(maxDpr, 1.5) : maxDpr;
const abs = (el: HTMLElement) => el.getBoundingClientRect().top + scrollY;
function measure() {
  W = innerWidth; H = innerHeight;
  const cs = getComputedStyle(panels[0]);
  st = parseFloat(cs.top) || 120;
  hp = panels[0].offsetHeight;
  step = hp + (parseFloat(cs.marginBottom) || 0);
  s0 = abs(stackEl);
  sEnd = s0 + stackEl.offsetHeight;
  expTop = abs($('#experience'));
  conTop = abs($('#contact'));
  const wh = $('#work-h'); whBot = abs(wh) + wh.offsetHeight;
  sky?.setDpr(dpr); sky?.resize(W, H);
  drawName();
}
measure();
document.fonts?.ready.then(measure);
addEventListener('load', measure);

// panel j's natural top in the viewport; cover = how far it has slid over j-1
function stackAt(y: number) {
  let sum = 0;
  for (let j = 0; j < NP; j++) {
    const top = s0 + j * step - y;
    cover[j] = j === 0 ? 0 : clamp((st + hp - top) / hp);
    sum += cover[j];
  }
  return sum;
}
const DSTEP = mobile ? 8 : 12, DSCALE = mobile ? 0.035 : 0.042;
function applyStack(y: number) {
  // exit: stack leaves as one; fade before text reaches the frame
  const top = st - Math.max(0, y - (s0 + (NP - 1) * step - st));
  const fx = top >= st ? 1 : clamp((top - 44) / (st - 44)) ** 1.5;
  let d = 0;
  for (let i = NP - 1; i >= 0; i--) {
    const k = Math.min(d, 3);
    const op = clamp(4 - d) * fx;
    const ty = Math.round(-k * DSTEP), sc = (1 - k * DSCALE).toFixed(3);
    const key = `${ty}|${sc}|${(k * 0.2).toFixed(2)}|${op.toFixed(2)}`;
    if (key !== last[i]) {
      last[i] = key;
      const c = cards[i];
      c.style.transform = k > 0.001 ? `translate(0, ${ty}px) scale(${sc})` : '';
      c.style.setProperty('--sh', (k * 0.2).toFixed(2));
      c.style.opacity = op < 1 ? op.toFixed(2) : '';
      c.style.visibility = op <= 0 ? 'hidden' : '';
    }
    d += cover[i];
  }
}

// frame index
let shownIdx = -1, inStack = false, isPast = false;
function frameIdx(y: number, sum: number) {
  const on = y > s0 - H * 0.6 && y < sEnd - H * 0.75;
  if (on !== inStack) { inStack = on; root.classList.toggle('instack', on); }
  const past = reduce ? y > H * 0.8 : y > sEnd - H * 1.15;
  if (past !== isPast) { isPast = past; root.classList.toggle('past', past); }
  const k = Math.min(NP - 1, Math.round(sum));
  if (k === shownIdx) return; shownIdx = k;
  fiN.textContent = pad(k + 1);
  fiT.textContent = panels[k].dataset.title ?? '';
  ticks.forEach((t, i) => t.classList.toggle('on', i <= k));
}

// aurora: edge height, dim, calm, palette by scroll
const pal: Palette = { low: new THREE.Color(), high: new THREE.Color(), warm: 0 };
const eHero = mobile ? 0.57 : 0.6;
function look(y: number, sum: number) {
  const eWork = Math.max(0.06, (st - (mobile ? 30 : 38)) / H);
  const eOff = 0.015, eCon = mobile ? 0.7 : 0.72;
  const a = ss(0, s0 - st - H * 0.15, y); // hero -> work
  const b = ss(sEnd - H * 1.1, expTop - H * 0.1, y); // work -> off
  const c = ss(conTop - H * 0.9, conTop - H * 0.05, y); // off -> contact
  let e = eHero + (eWork - eHero) * a;
  e += (eOff - e) * b;
  e += (eCon - e) * c;
  const dim = 1 - 0.08 * a - 0.2 * b * (1 - c) + 0.08 * c;
  const calm = (1 - a + c) * (mobile ? 0 : 1);
  // palette: hero mint, panels cycle, contact lilac
  const f = clamp(sum, 0, NP - 1), i0 = Math.floor(f), t = ss(0.3, 0.7, f - i0);
  const pa = P[PAL[i0 % 3]], pb = P[PAL[Math.min(i0 + 1, NP - 1) % 3]];
  pal.low.copy(pa.low).lerp(pb.low, t); pal.high.copy(pa.high).lerp(pb.high, t); pal.warm = pa.warm + (pb.warm - pa.warm) * t;
  const L = P.lilac;
  pal.low.lerp(L.low, c); pal.high.lerp(L.high, c); pal.warm += (L.warm - pal.warm) * c;
  return { e, dim, calm };
}

// anchors: panels scroll to their natural stuck position
function targetOf(hash: string) {
  const el = document.getElementById(hash.slice(1));
  if (!el) return null;
  const i = panels.indexOf(el);
  return i >= 0 ? s0 + i * step - st : abs(el) - (el.id === 'top' ? 0 : 0);
}

const ptr = { nx: 0, ny: 0 };
addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; ptr.nx = (e.clientX / W) * 2 - 1; ptr.ny = (e.clientY / H) * 2 - 1; }, { passive: true });

if (reduce) {
  // still frames, redrawn only when the look changes
  let state = '';
  const draw = () => {
    const y = scrollY;
    root.classList.toggle('sc', y > 24);
    const sum = stackAt(y);
    frameIdx(y, sum);
    const lk = look(y, Math.round(sum));
    const key = `${lk.e.toFixed(2)}-${pal.low.getHexString()}-${W}-${y < H * 1.2 ? Math.round(y) : ''}`; // name plane follows scroll in the hero
    if (key === state || !sky) return; state = key;
    placeName(y);
    sky.setView(lk.e, 0, 0);
    sky.setLook(pal, lk.calm, 0.46, lk.dim);
    sky.render(24);
  };
  addEventListener('scroll', draw, { passive: true });
  const redo = () => { measure(); state = ''; draw(); }; // name texture needs the real font
  addEventListener('resize', redo);
  document.fonts?.load('600 40px "Inter Tight"').then(redo, () => {});
  document.fonts?.addEventListener?.('loadingdone', redo);
  draw();
} else {
  const lenis = new Lenis({ lerp: 0.1 });
  document.addEventListener('click', (e) => {
    const a = (e.target as Element).closest?.('a[href^="#"]') as HTMLAnchorElement | null;
    if (!a) return;
    const y = targetOf(a.getAttribute('href')!);
    if (y == null) return;
    e.preventDefault();
    lenis.scrollTo(y, { duration: 1.4 });
    history.replaceState(null, '', a.getAttribute('href'));
  });
  let rw = 0;
  addEventListener('resize', () => {
    measure(); last.fill('');
    clearTimeout(rw); rw = window.setTimeout(() => { splitAll(); measure(); }, 200);
  });
  let lastT = performance.now(), t = 6, visible = true, frames = 0, slow = 0, sx = 0, sy = 0, scd = false;
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; lastT = performance.now(); });
  const loop = (now: number) => {
    requestAnimationFrame(loop);
    lenis.raf(now);
    const dt = Math.min(0.05, Math.max(0, (now - lastT) / 1000)); lastT = now;
    if (!visible) return;
    t += dt;
    const y = lenis.animatedScroll ?? scrollY;
    if ((y > 24) !== scd) { scd = y > 24; root.classList.toggle('sc', scd); }
    const sum = stackAt(y);
    applyStack(y);
    const wo = clamp((whBot - y - 130) / 200); // head fades before the frame
    const wk = wo < 1 ? wo.toFixed(2) : '';
    if (wk !== whOp) { whOp = wk; wHead.style.opacity = wk; }
    frameIdx(y, sum);
    if (sky) {
      const lk = look(y, sum);
      const ke = 1 - Math.exp(-dt * 3);
      sx += ((mobile ? 0 : ptr.nx) - sx) * ke; sy += ((mobile ? 0 : ptr.ny) - sy) * ke;
      sky.setView(lk.e, sx, sy);
      sky.setLook(pal, lk.calm, 0.46, lk.dim);
      weaveTick(now); placeName(y);
      sky.render(t);
    }
    // DPR step-down on slow frames
    frames++;
    if (dt > 0.021) slow++;
    if (frames >= 90) {
      if (slow > 30 && dpr > 1) { dpr = Math.max(1, dpr - 0.25); sky?.setDpr(dpr); sky?.resize(W, H); }
      frames = slow = 0;
    }
  };
  requestAnimationFrame(loop);
}
