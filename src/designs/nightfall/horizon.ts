// the observer's horizon: tree, figure at a telescope, a rocket on a dashed arc. SVG over the canvas
// units: figure = 100 tall, y up is negative. placed on the planet's limb each frame
import { rng } from './noise';

const NS = 'http://www.w3.org/2000/svg';
const el = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}, parent?: Element) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, String(attrs[k]));
  parent?.appendChild(e);
  return e;
};
const f1 = (n: number) => n.toFixed(1);

// bare tree: tapered branches, seeded
function treePath(seed: number) {
  const r = rng(seed);
  let d = '';
  const seg = (x: number, y: number, ang: number, len: number, w: number, depth: number) => {
    const bend = (r() - 0.5) * 0.35;
    const x2 = x + Math.sin(ang) * len, y2 = y - Math.cos(ang) * len;
    const mx = x + Math.sin(ang + bend) * len * 0.5, my = y - Math.cos(ang + bend) * len * 0.5;
    const w2 = w * 0.68;
    const nx = Math.cos(ang), ny = Math.sin(ang);
    d += `M${f1(x - nx * w / 2)} ${f1(y - ny * w / 2)}Q${f1(mx - nx * (w + w2) / 4)} ${f1(my - ny * (w + w2) / 4)} ${f1(x2 - nx * w2 / 2)} ${f1(y2 - ny * w2 / 2)}L${f1(x2 + nx * w2 / 2)} ${f1(y2 + ny * w2 / 2)}Q${f1(mx + nx * (w + w2) / 4)} ${f1(my + ny * (w + w2) / 4)} ${f1(x + nx * w / 2)} ${f1(y + ny * w / 2)}Z`;
    if (depth === 0 || w2 < 0.5) return;
    const kids = depth > 6 ? 2 : r() < 0.55 ? 2 : 3;
    for (let i = 0; i < kids; i++) {
      const spread = 0.42 + r() * 0.22;
      const a = ang + (i - (kids - 1) / 2) * spread * (kids === 3 ? 0.9 : 1.1) + (r() - 0.5) * 0.25 - ang * 0.12;
      const f = 0.68 + r() * 0.14;
      // children start a little below the tip so joints read solid
      seg(x2 - Math.sin(ang) * len * 0.04, y2 + Math.cos(ang) * len * 0.04, a, len * f, w2 * (0.78 + r() * 0.12), depth - 1);
    }
  };
  seg(0, 0.5, 0.03, 84, 10, 9);
  // roots flare
  d += 'M-9 1Q-4 -3 -4 -10L4 -10Q4 -3 10 1Z';
  return d;
}

// grass tufts as fine strokes
function tuft(x: number, seed: number, n = 5, h = 7) {
  const r = rng(seed);
  let d = '';
  for (let i = 0; i < n; i++) {
    const bx = x + (r() - 0.5) * 6, a = (r() - 0.5) * 0.9, l = h * (0.5 + r() * 0.6);
    d += `M${f1(bx)} 1Q${f1(bx + Math.sin(a) * l * 0.3)} ${f1(-l * 0.6)} ${f1(bx + Math.sin(a) * l)} ${f1(-l)}`;
  }
  return d;
}

export function createHorizon(svg: SVGSVGElement, reduce: boolean) {
  const root = el('g', { class: 'hz-root' }, svg);
  // rocket arc in screen px
  const arc = el('path', { class: 'hz-arc' }, root);
  const rocket = el('g', { class: 'hz-rocket' }, root);
  el('path', { class: 'hz-flame', d: 'M-13 0L-21 -0.9L-27 0L-21 0.9Z' }, rocket);
  // slim body, ogive nose, swept fins, one port (even-odd cut)
  el('path', {
    class: 'hz-ship', 'fill-rule': 'evenodd',
    d: 'M14 0C11 -1.6 8 -2.6 4 -2.7L-9 -2.7L-12 -2.2L-12 2.2L-9 2.7L4 2.7C8 2.6 11 1.6 14 0Z M3.6 0a1.3 1.3 0 1 0 -2.6 0a1.3 1.3 0 1 0 2.6 0Z M-6 -2.7L-12.5 -7L-13 -6.4L-11 -2.7Z M-6 2.7L-12.5 7L-13 6.4L-11 2.7Z M-12 -1.6L-14 -1.3L-14 1.3L-12 1.6Z',
  }, rocket);

  // sightline from the scope
  const sight = el('path', { class: 'hz-sight' }, root);
  const reticle = el('g', { class: 'hz-ret' }, root);
  el('circle', { r: 7 }, reticle);
  el('path', { d: 'M-12 0H-9M9 0H12M0 -12V-9M0 9V12' }, reticle);

  // tree group
  const tree = el('g', { class: 'hz-sil' }, root);
  el('path', { d: treePath(7) }, tree);
  el('path', { class: 'hz-grass', d: tuft(-16, 3) + tuft(14, 4, 4) + tuft(30, 9, 3, 5) }, tree);

  // observer group
  const obs = el('g', { class: 'hz-sil' }, root);
  el('path', { class: 'hz-grass', d: tuft(-14, 5, 4) + tuft(44, 6, 5) }, obs);
  // legs + shoes, coat skirt: fixed
  el('path', { d: 'M-6.5 -47L-7.6 -1.5L-3.6 -1.5L-2 -30L-1 -47Z M0.5 -47L3 -30L4.4 -1.5L8.4 -1.5L4.8 -47Z M-8.2 -2.6H-2.6L1 -0.8L1 0.6H-8.2Z M3.8 -2.6H9L13 -0.8L13 0.6H3.8Z' }, obs);
  el('path', { d: 'M-8 -52L6 -52L8.5 -27L-9.5 -27Z' }, obs);
  const torso = el('path', {}, obs);
  const head = el('ellipse', { rx: 5.1, ry: 6.3 }, obs);
  const arm = el('path', { class: 'hz-arm' }, obs);
  // telescope: tripod fixed, tube turns about the mount
  const PX = 60, PY = -91;
  el('path', { class: 'hz-leg', d: `M${PX} ${PY + 4}L${PX - 17} 0M${PX} ${PY + 4}L${PX + 15} 0M${PX} ${PY + 4}L${PX + 3} 0M${PX - 9} ${PY + 52}L${PX + 8} ${PY + 52}` }, obs);
  el('path', { d: `M${PX - 3} ${PY - 1}h6v7h-6Z` }, obs);
  const tube = el('g', {}, obs);
  el('path', {
    d: [
      'M-30 -3.1L28 -3.6L28 3.6L-30 3.1Z', // main tube
      'M26 -4.6L46 -4.6L46 4.6L26 4.6Z', // dew shield
      'M-6 -4.2h2v8.4h-2Z M12 -4.4h2v8.8h-2Z', // rings
      'M-16 -6L2 -6L2 -9.4L-16 -9.4Z', // finder
      'M-12 -3.2v-3h1.4v3Z M-2 -3.2v-3h1.4v3Z', // finder feet
      'M-35 -2.6L-30 -2.6L-30 2.6L-35 2.6Z', // diagonal
      'M-35 -2.6L-35 -10.5L-31.4 -10.5L-31.4 -2.6Z', // eyepiece
      'M-36 -12.5h6.2v2.4h-6.2Z',
      'M-6 3h4L-1 7H-5Z', // dovetail to mount
    ].join(''),
  }, tube);

  let aim = 0.62;
  let W = 1, H = 1, scale = 0.44, treeScale = 0.44;
  let arcLen = 1;
  let lastArc = '';

  function layout(w: number, h: number) {
    W = w; H = h;
    const phone = w < 720;
    scale = phone ? 0.3 : Math.min(0.5, Math.max(0.36, w / 2900));
    treeScale = scale * (phone ? 0.98 : 1);
  }

  // rocket path: from the horizon out past the moon
  function arcD(x0: number, y0: number, mx: number, my: number) {
    if (W < 720) {
      // phone: a short climb out to the right, under the moon
      return `M${f1(x0)} ${f1(y0)}C${f1(x0 + W * 0.02)} ${f1(y0 - H * 0.2)} ${f1(x0 + W * 0.08)} ${f1(my + H * 0.15)} ${f1(W * 1.06)} ${f1(my + H * 0.11)}`;
    }
    // up from the horizon, over the top, out under the moon
    return `M${f1(x0)} ${f1(y0)}C${f1(x0 + W * 0.03)} ${f1(y0 - H * 0.5)} ${f1(mx - W * 0.12)} ${f1(my - H * 0.16)} ${f1(W * 1.04)} ${f1(my + H * 0.15)}`;
  }

  type Pt = { x: number; y: number; ang: number; facing: number; len: number };
  // hz(phi) gives the limb; moon in px; ptr in px or null; vis 0..1
  function update(t: number, hz: (phi: number) => Pt, moonPx: { x: number; y: number }, ptr: { x: number; y: number } | null, vis: number) {
    root.style.opacity = vis.toFixed(3);
    if (vis < 0.01) return;
    const phone = W < 720;
    const P = hz(0);
    // place by screen offset along the limb
    const at = (dx: number) => { let lo = -0.6, hi = 0.6; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (hz(m).x < P.x + dx) lo = m; else hi = m; } return hz((lo + hi) / 2); };
    const tp = at(phone ? -W * 0.3 : -W * 0.17);
    const op = at(phone ? -W * 0.06 : -W * 0.06);
    const rp = at(phone ? W * 0.3 : W * 0.15);
    const deg = (a: number) => (a * 180) / Math.PI;
    tree.setAttribute('transform', `translate(${f1(tp.x)} ${f1(tp.y + 1)}) rotate(${f1(deg(tp.ang))}) scale(${treeScale.toFixed(3)})`);
    obs.setAttribute('transform', `translate(${f1(op.x)} ${f1(op.y + 1)}) rotate(${f1(deg(op.ang))}) scale(${scale.toFixed(3)})`);

    // rocket
    const d = arcD(rp.x, rp.y, moonPx.x, moonPx.y);
    if (d !== lastArc) { arc.setAttribute('d', d); arcLen = (arc as SVGPathElement).getTotalLength(); lastArc = d; }
    const u = reduce ? 0.46 : ((t * 0.021 + 0.38) % 1);
    const L = arcLen * u;
    const p = (arc as SVGPathElement).getPointAtLength(L), p2 = (arc as SVGPathElement).getPointAtLength(Math.min(arcLen, L + 1));
    const ra = Math.atan2(p2.y - p.y, p2.x - p.x);
    const rs = phone ? 0.85 : 1.05;
    rocket.setAttribute('transform', `translate(${f1(p.x)} ${f1(p.y)}) rotate(${f1(deg(ra))}) scale(${rs})`);
    rocket.style.opacity = String(Math.min(1, u / 0.06, (1 - u) / 0.04));

    // telescope: pointer, else the rocket
    const pivot = { x: PX * scale, y: PY * scale };
    const ca = Math.cos(op.ang), sa = Math.sin(op.ang);
    const pvx = op.x + pivot.x * ca - pivot.y * sa, pvy = op.y + pivot.x * sa + pivot.y * ca;
    const tgt = ptr && ptr.y < pvy - 20 ? ptr : p;
    const world = Math.atan2(-(tgt.y - pvy), tgt.x - pvx); // up positive
    const aimT = Math.min(1.15, Math.max(0.32, world + op.ang));
    aim += (aimT - aim) * (reduce ? 1 : 0.08);
    tube.setAttribute('transform', `translate(${PX} ${PY}) rotate(${f1(-deg(aim))})`);
    // body leans so the eye meets the eyepiece
    const ex = PX - 33 * Math.cos(aim) - 11 * Math.sin(aim), ey = PY + 33 * Math.sin(aim) - 11 * Math.cos(aim);
    const hipX = -1, hipY = -50;
    const dx = ex - 5 - hipX, dy = ey - 1 - hipY, dl = Math.hypot(dx, dy);
    const ux = dx / dl, uy = dy / dl, nx = -uy, ny = ux;
    const S = { x: hipX + ux * 30, y: hipY + uy * 30 };
    torso.setAttribute('d', `M${f1(hipX - nx * 7)} ${f1(hipY - ny * 7)}L${f1(S.x - nx * 7.6)} ${f1(S.y - ny * 7.6)}Q${f1(S.x + ux * 3)} ${f1(S.y + uy * 3)} ${f1(S.x + nx * 7.6)} ${f1(S.y + ny * 7.6)}L${f1(hipX + nx * 6.4)} ${f1(hipY + ny * 6.4)}Z M${f1(S.x - nx * 1.8)} ${f1(S.y - ny * 1.8)}L${f1(S.x + ux * 4.5 - nx * 1.6)} ${f1(S.y + uy * 4.5 - ny * 1.6)}L${f1(S.x + ux * 4.5 + nx * 1.6)} ${f1(S.y + uy * 4.5 + ny * 1.6)}L${f1(S.x + nx * 1.8)} ${f1(S.y + ny * 1.8)}Z`);
    const hx = hipX + ux * 39.5, hy = hipY + uy * 39.5;
    head.setAttribute('cx', f1(hx)); head.setAttribute('cy', f1(hy));
    head.setAttribute('transform', `rotate(${f1(deg(Math.atan2(uy, ux)) + 90)} ${f1(hx)} ${f1(hy)})`);
    // arm: shoulder -> elbow -> hand on the tube
    const hand = { x: PX + Math.cos(aim) * -20 + Math.sin(aim) * 3.5, y: PY - Math.sin(aim) * -20 + Math.cos(aim) * 3.5 };
    const sh = { x: S.x + nx * 4, y: S.y + ny * 4 };
    const el2 = { x: (sh.x + hand.x) / 2 + 2, y: Math.max(sh.y, hand.y) + 6 };
    arm.setAttribute('d', `M${f1(sh.x)} ${f1(sh.y)}L${f1(el2.x)} ${f1(el2.y)}L${f1(hand.x)} ${f1(hand.y)}`);

    // sightline: objective -> target, faint dashes
    const ox = PX + Math.cos(aim) * 46, oy = PY - Math.sin(aim) * 46;
    const owx = op.x + (ox * ca - oy * sa) * scale, owy = op.y + (ox * sa + oy * ca) * scale;
    const wa = aim - op.ang;
    const far = Math.hypot(tgt.x - owx, tgt.y - owy);
    const tx = owx + Math.cos(wa) * far, ty = owy - Math.sin(wa) * far;
    sight.setAttribute('d', `M${f1(owx + Math.cos(wa) * 6)} ${f1(owy - Math.sin(wa) * 6)}L${f1(tx - Math.cos(wa) * 13)} ${f1(ty + Math.sin(wa) * 13)}`);
    reticle.setAttribute('transform', `translate(${f1(tx)} ${f1(ty)})`);
    reticle.style.opacity = tgt === ptr ? '1' : '0'; // reticle only for the pointer
  }
  return { layout, update };
}
