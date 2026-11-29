// scroll -> camera tilt, dusk->night, comet head flies from the hero onto the path; stops light as it passes; dawn at the end
import { boot, $, $$, clamp, ease, mix, docTop, root, film } from '../b6/shell';
import { createSky, type SkyState } from './sky';
import { createStill } from '../b6/still';

let sky: ReturnType<typeof createSky> | NonNullable<ReturnType<typeof createStill>> | null = null;
try { const c = $<HTMLCanvasElement>('#sky'); sky = createStill(c) ?? createSky(c); } catch { root.classList.add('no-gl'); }

const path = $('.path'), fill = $('.path i');
const stops = $$('.stop'), nodes = stops.map((s) => $('.node', s));
let pathTop = 0, pathBot = 1, pathX = 0, nodeY: number[] = [];
const st: SkyState & { lift: number } = { lift: 0, tilt: 0, night: 0, head: [0, 0], ang: 0, len: 400, split: 0, glow: 1 };
let lit = -1;

boot({
  measure(v) {
    const r = path.getBoundingClientRect();
    pathTop = r.top + scrollY - film.pre; pathBot = r.bottom + scrollY - film.pre; pathX = r.left + 0.5;
    nodeY = nodes.map((n) => docTop(n) + 4);
    sky?.size(v.W, v.H);
  },
  frame(y, t, { W, H, maxY, phone }) {
    // hero head: high on the right, tail streaming up and away from the set sun
    const hx = phone ? W * 0.74 : W * 0.73, hy = phone ? H * 0.6 : H * 0.42;
    const y1 = Math.max(1, pathTop - H * 0.5); // scroll where the head meets the path start
    const p = ease(clamp(y / y1));
    const headDoc = Math.min(Math.max(y + H * 0.5, pathTop), pathBot);
    st.head[0] = mix(hx, pathX, p);
    st.head[1] = p < 1 ? mix(hy, H * 0.5, p) : headDoc - y;
    st.ang = mix(-0.64, -Math.PI / 2, p);
    st.len = mix(phone ? W * 0.9 : W * 0.5, H * 0.42, p);
    st.split = 0.35 + 0.65 * p;
    st.glow = mix(1.15, 0.9, p);
    // last screen: camera drops back, first light returns under the contact block
    const dawn = ease(clamp((y - (maxY - H * 1.3)) / (H * 1.3)));
    st.lift = ease(clamp(y / (H * 1.15)));
    st.tilt = mix(ease(clamp(y / (H * 1.15))), 0.22, dawn);
    st.night = mix(clamp(0.85 * clamp(y / y1) + 0.15 * clamp((y - y1) / (H * 2))), 0.38, dawn);
    sky?.render(t, st);

    // trail on the path, behind the head
    fill.style.setProperty('--fill', `${(p < 1 ? 0 : clamp(headDoc - pathTop, 0, pathBot - pathTop)).toFixed(1)}px`);
    let n = -1;
    for (let i = 0; i < nodeY.length; i++) if (p >= 1 && nodeY[i] <= headDoc + 2) n = i;
    if (n !== lit) { stops.forEach((s, i) => s.classList.toggle('lit', i <= n)); lit = n; }
  },
});
