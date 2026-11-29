// one sky object per sight, drawn from its motif. each fits a radius of ~2.6 at the origin
import * as THREE from 'three';
import { glowPoints, fatLine, softSphere, rng, ss, clamp } from './kit';
import { PASTEL } from './data';

export interface SkyObj { group: THREE.Group; tick(t: number): void }
type Builder = () => SkyObj;
const V = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);
const WHITE = '#fff8ee';
const hair = (color: string, opacity: number) => new THREE.LineBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });

// autobrowse: a comet replaying one recorded path; each stop flares as it passes
const comet: Builder = () => {
  const g = new THREE.Group();
  const stops = [V(-2.3, -1.1, 0), V(-1.25, 0.75, 0.2), V(-0.05, -0.35, -0.2), V(0.95, 1.35, 0), V(2.2, 0.15, 0.1)];
  const curve = new THREE.CatmullRomCurve3(stops, false, 'centripetal');
  const pts = curve.getSpacedPoints(160);
  g.add(fatLine(pts, PASTEL.peach, 1.4, 0.32, true));
  const us = stops.map((s) => { let best = 0, bd = 1e9; pts.forEach((p, i) => { const d = p.distanceTo(s); if (d < bd) { bd = d; best = i; } }); return best / 160; });
  const clicks = glowPoints(stops.length, { twinkle: 0.1 });
  stops.forEach((s, i) => clicks.set(i, s.x, s.y, s.z, PASTEL.peach, 0.42, 0.7));
  g.add(clicks.pts);
  const TAIL = 48;
  const head = glowPoints(TAIL, { twinkle: 0 });
  g.add(head.pts);
  const p = new THREE.Vector3();
  return {
    group: g,
    tick(t) {
      const cyc = (t * 0.085) % 1.25, u = Math.min(1, cyc), fade = 1 - ss(1.0, 1.2, cyc);
      for (let j = 0; j < TAIL; j++) {
        const uj = clamp(u - j * 0.0045);
        curve.getPointAt(uj, p);
        const k = 1 - j / TAIL;
        head.set(j, p.x, p.y, p.z, j < 2 ? WHITE : PASTEL.peach, j === 0 ? 0.62 : 0.26 * k + 0.05, (j === 0 ? 1.4 : k * k * 0.9) * fade * ss(0, 0.03, u));
      }
      head.dirty();
      us.forEach((ui, i) => clicks.L.setX(i, 0.55 + 1.6 * Math.exp(-Math.pow((u - ui) * 22, 2)) * fade + (u > ui ? 0.25 * fade : 0)));
      clicks.L.needsUpdate = true;
      clicks.mat.uniforms.uT.value = t;
    },
  };
};

// csc: one answer, threads back to source paragraphs (220 faint stars in rows)
const radiant: Builder = () => {
  const g = new THREE.Group();
  const r = rng(7);
  const c = V(0.15, 0.1, 0);
  const blocks: THREE.Vector3[] = [];
  const NB = 16;
  for (let i = 0; i < NB; i++) { const a = (i / NB) * Math.PI * 2 + r() * 0.25; const rad = 1.75 + r() * 0.65; blocks.push(V(c.x + Math.cos(a) * rad * 1.08, c.y + Math.sin(a) * rad * 0.92, (r() - 0.5) * 0.6)); }
  const words: { x: number; y: number; z: number; b: number }[] = [];
  let n = 0;
  blocks.forEach((b, bi) => { for (let row = 0; row < 3 && n < 220; row++) { const len = 4 + Math.floor(r() * 4) - (row === 2 ? 2 : 0); for (let k = 0; k < len && n < 220; k++, n++) words.push({ x: b.x - 0.3 + k * 0.1, y: b.y + 0.12 - row * 0.12, z: b.z, b: bi }); } });
  while (n < 220) { const b = blocks[n % NB]; words.push({ x: b.x + 0.4 + r() * 0.1, y: b.y - 0.12, z: b.z, b: n % NB }); n++; }
  const chosen = [1, 4, 6, 9, 12, 14];
  const wp = glowPoints(words.length, { twinkle: 0.15, core: 0.3 });
  words.forEach((w, i) => wp.set(i, w.x, w.y, w.z, chosen.includes(w.b) ? PASTEL.butter : '#d8dcff', 0.09, chosen.includes(w.b) ? 1 : 0.4));
  g.add(wp.pts);
  const threads = chosen.map((bi, k) => {
    const s = blocks[bi], mid = s.clone().lerp(c, 0.5); const nrm = V(-(c.y - s.y), c.x - s.x, 0).normalize().multiplyScalar((k % 2 ? 1 : -1) * 0.35);
    return new THREE.QuadraticBezierCurve3(s, mid.add(nrm), c);
  });
  threads.forEach((cv) => g.add(fatLine(cv.getPoints(40), PASTEL.butter, 1.2, 0.22)));
  const PER = 4;
  const pulses = glowPoints(threads.length * PER, { twinkle: 0 });
  g.add(pulses.pts);
  const ans = glowPoints(2, { twinkle: 0.08 });
  ans.set(0, c.x, c.y, c.z, PASTEL.butter, 1.5, 0.9); ans.set(1, c.x, c.y, c.z, WHITE, 0.55, 1.2);
  g.add(ans.pts);
  const p = new THREE.Vector3();
  return {
    group: g,
    tick(t) {
      threads.forEach((cv, k) => { for (let j = 0; j < PER; j++) { const u = (t * 0.16 + j / PER + k * 0.13) % 1; cv.getPoint(u, p); pulses.set(k * PER + j, p.x, p.y, p.z, PASTEL.butter, 0.2, Math.sin(Math.PI * u) * 1.1); } });
      pulses.dirty();
      ans.L.setX(0, 0.85 + 0.15 * Math.sin(t * 1.4)); ans.L.needsUpdate = true;
      wp.mat.uniforms.uT.value = t;
    },
  };
};

// solana: two stars in a handshake orbit, a stream between them, a web of symbols around
const binary: Builder = () => {
  const g = new THREE.Group();
  const r = rng(11);
  const NODES = 54, nodes: THREE.Vector3[] = [];
  for (let i = 0; i < NODES; i++) { const a = r() * Math.PI * 2, rad = 1.7 + r() * 0.95; nodes.push(V(Math.cos(a) * rad, Math.sin(a) * rad * 0.82, (r() - 0.5) * 0.8)); }
  const web = glowPoints(NODES, { twinkle: 0.35, core: 0.35 });
  nodes.forEach((p, i) => web.set(i, p.x, p.y, p.z, i % 5 ? '#d9d4ff' : PASTEL.pink, 0.11 + r() * 0.08, 0.55));
  g.add(web.pts);
  const seg: number[] = [];
  nodes.forEach((p, i) => { const near = nodes.map((q, j) => ({ j, d: p.distanceTo(q) })).filter((o) => o.j > i).sort((a, b) => a.d - b.d).slice(0, 2); near.forEach((o) => { if (o.d < 1.1) seg.push(p.x, p.y, p.z, nodes[o.j].x, nodes[o.j].y, nodes[o.j].z); }); });
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3));
  g.add(new THREE.LineSegments(sg, hair('#c9c2ff', 0.16)));
  const stars = glowPoints(4, { twinkle: 0.05 });
  g.add(stars.pts);
  const S = 90, stream = glowPoints(S, { twinkle: 0 });
  g.add(stream.pts);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), m = new THREE.Vector3(), p = new THREE.Vector3();
  const cv = new THREE.QuadraticBezierCurve3(a, m, b);
  return {
    group: g,
    tick(t) {
      const ang = t * 0.35;
      a.set(Math.cos(ang) * 1.05, Math.sin(ang) * 0.5, Math.sin(ang) * 0.3);
      b.set(-Math.cos(ang) * 0.85, -Math.sin(ang) * 0.4, -Math.sin(ang) * 0.23);
      m.copy(a).lerp(b, 0.5).add(p.set(-Math.sin(ang) * 0.35, Math.cos(ang) * 0.35, 0));
      stars.set(0, a.x, a.y, a.z, PASTEL.pink, 1.7, 1); stars.set(1, a.x, a.y, a.z, WHITE, 0.45, 1.3);
      stars.set(2, b.x, b.y, b.z, PASTEL.mint, 1.45, 1); stars.set(3, b.x, b.y, b.z, WHITE, 0.4, 1.3);
      stars.dirty();
      for (let i = 0; i < S; i++) {
        const u = (i / S + t * 0.12) % 1, dir = i % 2;
        cv.getPoint(dir ? u : 1 - u, p);
        stream.set(i, p.x, p.y, p.z, dir ? PASTEL.pink : PASTEL.mint, 0.15, Math.sin(Math.PI * u) * 1.2);
      }
      stream.dirty();
      web.mat.uniforms.uT.value = t;
      g.rotation.y = Math.sin(t * 0.1) * 0.15;
    },
  };
};

// food for good: an open cluster laid out as a week; stars fill by score
const cluster: Builder = () => {
  const g = new THREE.Group();
  const r = rng(5);
  const C = 7, R = 5, N = C * R;
  const gp = glowPoints(N, { twinkle: 0.2 });
  const pos: THREE.Vector3[] = [];
  for (let i = 0; i < N; i++) { const cx = i % C, ry = Math.floor(i / C); pos.push(V((cx - 3) * 0.66 + (r() - 0.5) * 0.12, (2 - ry) * 0.6 + (r() - 0.5) * 0.12, (r() - 0.5) * 0.3)); }
  const order = pos.map((_, i) => ({ i, s: r() })).sort((a, b) => a.s - b.s).map((o) => o.i);
  const rank = new Array(N); order.forEach((i, k) => (rank[i] = k));
  g.add(gp.pts);
  const halo = glowPoints(1, { twinkle: 0 }); halo.set(0, 0, 0, 0, PASTEL.butter, 6.5, 0.12); g.add(halo.pts);
  g.rotation.x = -0.28; g.rotation.z = 0.06;
  return {
    group: g,
    tick(t) {
      const cyc = (t * 0.5) % 21, k = cyc * 2.2, reset = ss(18.5, 20.5, cyc);
      for (let i = 0; i < N; i++) {
        const f = ss(rank[i], rank[i] + 0.8, k) * (1 - reset);
        const next = rank[i] === Math.floor(k) && reset === 0 ? 0.5 + 0.5 * Math.sin(t * 9) : 0;
        gp.set(i, pos[i].x, pos[i].y, pos[i].z, f > 0.05 ? PASTEL.butter : '#cfd6ff', 0.16 + f * 0.26, 0.3 + f * 1.0 + next * 0.5);
      }
      gp.dirty();
      gp.mat.uniforms.uT.value = t;
    },
  };
};

// tract: a constellation shaped like a commit DAG; light sweeps through its history
const dag: Builder = () => {
  const g = new THREE.Group();
  const main = [V(-2.4, -1.25), V(-1.75, -0.95), V(-1.1, -0.6), V(-0.45, -0.3), V(0.2, 0.0), V(0.85, 0.3), V(1.5, 0.62), V(2.15, 0.95)];
  const br1 = [main[1], V(-1.2, 0.15, 0.2), V(-0.5, 0.65, 0.2), V(0.25, 0.95, 0.1), main[5]];
  const br2 = [main[3], V(0.05, -0.95, -0.2), V(0.75, -0.85, -0.2), main[6]];
  const br3 = [main[6], V(1.75, 1.55, 0.1)];
  const all = [...main, br1[1], br1[2], br1[3], br2[1], br2[2], br3[1]];
  const sm = (pts: THREE.Vector3[]) => new THREE.CatmullRomCurve3(pts, false, 'centripetal').getPoints(60);
  g.add(fatLine(main, PASTEL.lilac, 2.2, 0.5));
  g.add(fatLine(sm(br1), PASTEL.lilac, 1.8, 0.42));
  g.add(fatLine(sm(br2), PASTEL.lilac, 1.8, 0.42));
  g.add(fatLine(br3, PASTEL.lilac, 1.3, 0.3, true));
  const merges = new Set([5, 6]);
  const gp = glowPoints(all.length, { twinkle: 0.12 });
  g.add(gp.pts);
  return {
    group: g,
    tick(t) {
      const sx = ((t * 0.38) % 6.5) - 3.2;
      all.forEach((p, i) => {
        const hit = Math.exp(-Math.pow((p.x - sx) * 1.8, 2));
        gp.set(i, p.x, p.y, p.z, merges.has(i) ? PASTEL.butter : PASTEL.lilac, merges.has(i) ? 0.5 : 0.36, 0.6 + hit * 1.1 + (p.x < sx ? 0.15 : 0));
      });
      gp.dirty();
      gp.mat.uniforms.uT.value = t;
    },
  };
};

// swarm rag: ants walk a star graph and pile onto the strongest trail
const swarm: Builder = () => {
  const g = new THREE.Group();
  const r = rng(23);
  const nodes: THREE.Vector3[] = [];
  while (nodes.length < 34) { const a = r() * Math.PI * 2, rad = Math.sqrt(r()) * 2.5; const p = V(Math.cos(a) * rad * 1.05, Math.sin(a) * rad * 0.85, (r() - 0.5) * 0.6); if (nodes.every((q) => q.distanceTo(p) > 0.55)) nodes.push(p); }
  const adj: number[][] = nodes.map(() => []);
  nodes.forEach((p, i) => nodes.map((q, j) => ({ j, d: p.distanceTo(q) })).filter((o) => o.j !== i).sort((a, b) => a.d - b.d).slice(0, 3).forEach((o) => { if (!adj[i].includes(o.j)) { adj[i].push(o.j); adj[o.j].push(i); } }));
  // strongest trail: west-most to east-most by BFS
  const s0 = nodes.reduce((b, p, i) => (p.x < nodes[b].x ? i : b), 0), s1 = nodes.reduce((b, p, i) => (p.x > nodes[b].x ? i : b), 0);
  const prev = new Array(nodes.length).fill(-1); prev[s0] = s0; const q = [s0];
  while (q.length) { const u = q.shift()!; for (const v of adj[u]) if (prev[v] < 0) { prev[v] = u; q.push(v); } }
  const path: number[] = []; for (let u = s1; u !== s0 && u >= 0; u = prev[u]) path.unshift(u); path.unshift(s0);
  const onPath = new Map(path.map((n, k) => [n, k]));
  const seg: number[] = [];
  adj.forEach((ns, i) => ns.forEach((j) => { if (j > i) seg.push(nodes[i].x, nodes[i].y, nodes[i].z, nodes[j].x, nodes[j].y, nodes[j].z); }));
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3));
  g.add(new THREE.LineSegments(sg, hair('#bfeee0', 0.13)));
  const trail = fatLine(path.map((i) => nodes[i]), PASTEL.mint, 2, 0.3);
  g.add(trail);
  const np = glowPoints(nodes.length, { twinkle: 0.25 });
  nodes.forEach((p, i) => np.set(i, p.x, p.y, p.z, onPath.has(i) ? PASTEL.mint : '#e8ecff', onPath.has(i) ? 0.34 : 0.22, onPath.has(i) ? 1 : 0.55));
  g.add(np.pts);
  const A = 300;
  const ants = Array.from({ length: A }, () => { const a = Math.floor(r() * nodes.length); return { a, b: adj[a][0], u: r(), v: 0.5 + r() * 0.6 }; });
  const ap = glowPoints(A, { twinkle: 0, core: 0.8 });
  g.add(ap.pts);
  let last = 0;
  const p = new THREE.Vector3();
  return {
    group: g,
    tick(t) {
      const dt = Math.min(0.05, Math.max(0, t - last)); last = t;
      ants.forEach((ant, i) => {
        const L = nodes[ant.a].distanceTo(nodes[ant.b]) || 1;
        ant.u += (dt * ant.v) / L;
        if (ant.u >= 1) {
          const at = ant.b; let nx: number;
          const k = onPath.get(at);
          if (k !== undefined && k < path.length - 1 && r() < 0.8) nx = path[k + 1];
          else if (at === s1) nx = adj[at][Math.floor(r() * adj[at].length)];
          else { const opts = adj[at].filter((j) => j !== ant.a); const pref = opts.filter((j) => onPath.has(j)); nx = pref.length && r() < 0.45 ? pref[0] : opts[Math.floor(r() * opts.length)] ?? ant.a; }
          ant.a = at; ant.b = nx; ant.u = 0;
        }
        p.copy(nodes[ant.a]).lerp(nodes[ant.b], ant.u);
        const hot = onPath.has(ant.a) && onPath.has(ant.b);
        ap.set(i, p.x, p.y, p.z, hot ? PASTEL.mint : '#f2fff8', hot ? 0.085 : 0.06, hot ? 1.0 : 0.45);
      });
      ap.dirty();
      np.mat.uniforms.uT.value = t;
    },
  };
};

// backtrack: ringed planet; the ring is a waveform, the last arc lifted out
const ringed: Builder = () => {
  const g = new THREE.Group();
  const { mesh, mat } = softSphere(0.95, '#8fd3c3', { light: V(-0.8, 0.5, 0.6), bands: 18, rim: PASTEL.mint });
  g.add(mesh);
  const halo = glowPoints(1, { twinkle: 0 }); halo.set(0, 0, 0, 0, PASTEL.mint, 5.5, 0.18); g.add(halo.pts);
  const ringG = new THREE.Group(); ringG.rotation.set(1.18, 0, 0.32); g.add(ringG);
  const B = 320, R0 = 1.38;
  const wave = (a: number) => 0.08 + 0.38 * Math.abs(Math.sin(a * 7) * 0.55 + Math.sin(a * 23 + 1.3) * 0.3 + Math.sin(a * 61) * 0.15);
  const pos = new Float32Array(B * 6), col = new Float32Array(B * 6);
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); rg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const rm = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  ringG.add(new THREE.LineSegments(rg, rm));
  const LIFT = 56;
  const lpos = new Float32Array(LIFT * 6);
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(lpos, 3));
  const lifted = new THREE.LineSegments(lg, hair(PASTEL.peach, 0.95));
  ringG.add(lifted);
  const mint = new THREE.Color(PASTEL.mint), dim = new THREE.Color('#5d7f78');
  const HEAD = -0.6; // write head angle in ring frame
  return {
    group: g,
    tick(t) {
      const rot = t * 0.12;
      for (let i = 0; i < B; i++) {
        const a = (i / B) * Math.PI * 2, src = a - rot, h = wave(src);
        const c = Math.cos(a), s = Math.sin(a);
        pos.set([c * R0, 0, s * R0, c * (R0 + h), 0, s * (R0 + h)], i * 6);
        let d = ((a - HEAD) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2); // 0..2pi behind head
        const inLift = d > Math.PI * 2 - (LIFT / B) * Math.PI * 2;
        const cc = inLift ? dim.clone().multiplyScalar(0.25) : dim.clone().lerp(mint, 0.35 + 0.65 * (1 - d / (Math.PI * 2)));
        col.set([cc.r, cc.g, cc.b, cc.r, cc.g, cc.b], i * 6);
      }
      rg.attributes.position.needsUpdate = true; rg.attributes.color.needsUpdate = true;
      const lift = 0.32 + Math.sin(t * 0.8) * 0.03;
      for (let k = 0; k < LIFT; k++) {
        const a = HEAD - (k / B) * Math.PI * 2, h = wave(a - rot), c = Math.cos(a), s = Math.sin(a), r1 = R0 + 0.12;
        lpos.set([c * r1, lift, s * r1, c * (r1 + h), lift, s * (r1 + h)], k * 6);
      }
      lg.attributes.position.needsUpdate = true;
      mat.uniforms.uT.value = t;
      g.rotation.y = Math.sin(t * 0.08) * 0.1;
    },
  };
};

// kan-cppn: a nebula from a CPPN-style function of (x, y, r)
const nebula: Builder = () => {
  const g = new THREE.Group();
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uT: { value: 0 }, uA: { value: new THREE.Color(PASTEL.pink) }, uB: { value: new THREE.Color(PASTEL.peach) }, uC: { value: new THREE.Color(PASTEL.mint) }, uD: { value: new THREE.Color(PASTEL.lilac) } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: /* glsl */ `uniform float uT; uniform vec3 uA, uB, uC, uD; varying vec2 vP;
      float spl(float x){ x = clamp(abs(x), 0.0, 2.0); return x < 1.0 ? (4.0 - 6.0*x*x + 3.0*x*x*x)/6.0 : pow(2.0 - x, 3.0)/6.0; }
      void main(){
        vec2 p = vP / 3.0; float t = uT * 0.07;
        float r = length(p);
        float h1 = sin(4.0 * p.x + 1.6 * sin(3.0 * p.y + t));
        float h2 = sin(17.0 * r - 2.0 * t + 2.4 * h1);
        float h3 = spl(1.9 * length(p - vec2(0.3 * sin(t), -0.18)));
        float h4 = sin(14.0 * p.x * p.y + h2);
        // thin bright contour bands of h2, hue walks the bands, faint fill under them
        float band = pow(0.5 + 0.5 * h2, 4.0);
        float hue = fract(0.5 + 0.5 * h1 + 0.35 * r + 0.15 * h4);
        vec3 c = hue < 0.25 ? mix(uA, uB, hue * 4.0) : hue < 0.5 ? mix(uB, uC, (hue - 0.25) * 4.0) : hue < 0.75 ? mix(uC, uD, (hue - 0.5) * 4.0) : mix(uD, uA, (hue - 0.75) * 4.0);
        float body = spl(1.25 * r + 0.35 * h1);
        float a = body * (band * 1.7 + 0.14) + h3 * 0.2 * band;
        a *= smoothstep(1.05, 0.55, r);
        gl_FragColor = vec4(c, clamp(a, 0.0, 1.0) * 0.75);
      }`,
  });
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), m);
  g.add(pl);
  const r = rng(3);
  const st = glowPoints(34, { twinkle: 0.4 });
  for (let i = 0; i < 34; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 2.3; st.set(i, Math.cos(a) * d, Math.sin(a) * d, 0.2, i % 4 ? WHITE : PASTEL.pink, 0.08 + r() * 0.16, 0.5 + r() * 0.6); }
  g.add(st.pts);
  return { group: g, tick(t) { m.uniforms.uT.value = t; st.mat.uniforms.uT.value = t; pl.rotation.z = t * 0.01; } };
};

// hiya: a pulsar; each ring is an FM curve, a carrier bent by a modulator
const pulsar: Builder = () => {
  const g = new THREE.Group();
  const K = 7;
  const rings = Array.from({ length: K }, (_, k) => {
    const beta = 0.6 + k * 0.45, pts: THREE.Vector3[] = [];
    for (let i = 0; i < 160; i++) { const th = (i / 160) * Math.PI * 2; const rr = 1 + 0.07 * Math.sin(6 * th + beta * Math.sin(3 * th)); pts.push(V(Math.cos(th) * rr, Math.sin(th) * rr, 0)); }
    const l = fatLine(pts, k % 2 ? PASTEL.peach : PASTEL.pink, 1.5, 0.5, false, true);
    g.add(l); return l;
  });
  const core = glowPoints(3, { twinkle: 0 });
  core.set(0, 0, 0, 0, PASTEL.peach, 2.2, 0.5); core.set(1, 0, 0, 0, WHITE, 0.5, 1.3); core.set(2, 0, 0, 0, PASTEL.pink, 4.5, 0.12);
  g.add(core.pts);
  g.rotation.x = -0.5;
  return {
    group: g,
    tick(t) {
      rings.forEach((l, k) => {
        const u = (t * 0.07 + k / K) % 1, s = 0.25 + u * 2.4;
        l.scale.setScalar(s); l.rotation.z = u * 0.6 + k;
        (l.material as THREE.Material & { opacity: number }).opacity = Math.sin(Math.PI * Math.pow(u, 0.7)) * 0.6;
      });
      core.L.setX(1, 1.1 + 0.3 * Math.sin(t * 3)); core.L.needsUpdate = true;
    },
  };
};

// stitch: moons on a line, moved into place one by one by a small bright cursor
const moons: Builder = () => {
  const g = new THREE.Group();
  g.add(fatLine([V(-2.7, 0), V(2.7, 0)], PASTEL.butter, 1.2, 0.22));
  const ticks = glowPoints(7, { twinkle: 0 });
  for (let i = 0; i < 7; i++) ticks.set(i, -2.4 + i * 0.8, 0, 0, PASTEL.butter, 0.08, 0.6);
  g.add(ticks.pts);
  const tones = [PASTEL.peach, PASTEL.butter, PASTEL.pink, PASTEL.mint, PASTEL.lilac, PASTEL.sky];
  const ms = tones.map((c, i) => { const s = softSphere(0.2 + (i % 3) * 0.05, c, { light: V(-0.7, 0.6, 0.5), rim: c, seg: 32 }); g.add(s.mesh); return s; });
  const slot = (k: number) => -2.0 + k * 0.8;
  let order = ms.map((_, i) => i);
  const from = ms.map((_, i) => slot(i)), to = from.slice();
  let mover = -1, since = 0, lastCyc = -1;
  const r = rng(9);
  const cur = glowPoints(2, { twinkle: 0 }); g.add(cur.pts);
  g.rotation.z = 0.14; g.rotation.x = -0.15;
  return {
    group: g,
    tick(t) {
      const cyc = Math.floor(t / 3.2);
      if (cyc !== lastCyc) {
        lastCyc = cyc; since = cyc * 3.2;
        ms.forEach((_, i) => (from[i] = to[i]));
        const k = Math.floor(r() * order.length); let j = Math.floor(r() * order.length); if (j === k) j = (k + 2) % order.length;
        mover = order[k]; order.splice(k, 1); order.splice(j, 0, mover);
        order.forEach((m, s) => (to[m] = slot(s)));
      }
      const u = ss(0.2, 1.6, t - since);
      ms.forEach((s, i) => {
        const x = from[i] + (to[i] - from[i]) * u;
        const y = i === mover ? Math.sin(Math.PI * u) * 0.75 : 0;
        s.mesh.position.set(x, y + 0.02, 0);
        if (i === mover) { cur.set(0, x + 0.28, y + 0.34, 0.1, WHITE, 0.24, Math.sin(Math.PI * ss(0, 1.8, t - since)) * 1.3); cur.set(1, x + 0.28, y + 0.34, 0.1, PASTEL.butter, 0.8, Math.sin(Math.PI * ss(0, 1.8, t - since)) * 0.4); }
      });
      cur.dirty();
    },
  };
};

// batch: an orbit that forks into a variant and folds back
const fork: Builder = () => {
  const g = new THREE.Group();
  const A = 2.05, Bm = 1.2;
  const mainAt = (a: number, out: THREE.Vector3) => out.set(Math.cos(a) * A, Math.sin(a) * Bm, 0);
  const a0 = 0.35, a1 = 2.05;
  const varAt = (a: number, out: THREE.Vector3) => { const u = (a - a0) / (a1 - a0); const k = 1 + 0.6 * Math.sin(Math.PI * u); return out.set(Math.cos(a) * A * k, Math.sin(a) * Bm * k + 0.1 * Math.sin(Math.PI * u), 0); };
  const mp: THREE.Vector3[] = [], vp: THREE.Vector3[] = [], p0 = new THREE.Vector3();
  for (let i = 0; i <= 160; i++) mp.push(mainAt((i / 160) * Math.PI * 2, V(0, 0)));
  for (let i = 0; i <= 50; i++) vp.push(varAt(a0 + (i / 50) * (a1 - a0), V(0, 0)));
  g.add(fatLine(mp, PASTEL.mint, 7, 0.12));
  g.add(fatLine(mp, PASTEL.mint, 2.4, 0.62));
  g.add(fatLine(vp, PASTEL.butter, 9, 0.16));
  g.add(fatLine(vp, PASTEL.butter, 2.8, 0.95, true));
  const core = glowPoints(10, { twinkle: 0.15 });
  core.set(0, 0, 0, 0, PASTEL.mint, 2.2, 0.45);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + Math.PI / 6; core.set(i + 1, Math.cos(a) * 0.32, Math.sin(a) * 0.32, 0, WHITE, 0.2, 0.95); }
  // fork and merge knots
  mainAt(a0, p0); core.set(7, p0.x, p0.y, 0, PASTEL.peach, 0.75, 0.9);
  mainAt(a1, p0); core.set(8, p0.x, p0.y, 0, PASTEL.peach, 0.75, 0.9);
  core.set(9, 0, 0, 0, WHITE, 0.4, 1.1);
  g.add(core.pts);
  const NB = 16, beads = glowPoints(NB, { twinkle: 0 }); g.add(beads.pts);
  const p = new THREE.Vector3();
  g.rotation.x = -0.5; g.rotation.z = -0.12;
  return {
    group: g,
    tick(t) {
      for (let i = 0; i < NB; i++) {
        const a = ((t * 0.22 + (i / NB) * Math.PI * 2) % (Math.PI * 2));
        const alt = i % 2 === 1 && a > a0 && a < a1;
        if (alt) varAt(a, p); else mainAt(a, p);
        beads.set(i, p.x, p.y, p.z, alt ? PASTEL.butter : PASTEL.mint, 0.4, 1.2);
      }
      beads.dirty();
      core.mat.uniforms.uT.value = t;
      g.rotation.z = -0.12 + Math.sin(t * 0.1) * 0.05;
    },
  };
};

// volleyclip: a long band of stars; the best stretches lift out of it
const band: Builder = () => {
  const g = new THREE.Group();
  const r = rng(17);
  const L = 7.2, N = 1500;
  const cuts = [-2.2, -0.6, 0.55, 1.9];
  const CW = 0.42;
  const inCut = (x: number) => cuts.findIndex((c) => Math.abs(x - c) < CW / 2);
  const gauss = () => (r() + r() + r() - 1.5) / 1.5;
  const bp = glowPoints(N, { twinkle: 0.3, core: 0.4 });
  const segPts: { x: number; y: number; z: number; s: number }[][] = cuts.map(() => []);
  let n = 0;
  for (let i = 0; i < N * 1.2 && n < N; i++) {
    const x = (r() - 0.5) * L, y = gauss() * 0.36, z = gauss() * 0.3, k = inCut(x);
    if (k >= 0) { if (segPts[k].length < 90) segPts[k].push({ x, y, z, s: 0.05 + r() * 0.06 }); continue; }
    const c = r() < 0.08 ? PASTEL.pink : r() < 0.5 ? '#e9e4ff' : '#fff2e6';
    bp.set(n++, x, y, z, c, 0.04 + r() * 0.07, (0.35 + r() * 0.5) * (1 - Math.abs(x) / L));
  }
  for (; n < N; n++) bp.set(n, 0, 0, -99, '#000', 0, 0);
  const band = new THREE.Group(); band.add(bp.pts); g.add(band);
  const segs = segPts.map((sp) => { const s = glowPoints(sp.length, { twinkle: 0.15 }); sp.forEach((q, i) => s.set(i, q.x, q.y, q.z, PASTEL.pink, q.s * 1.4, 1.1)); band.add(s.pts); return s; });
  const glow = glowPoints(1, { twinkle: 0 }); glow.set(0, 0, 0, 0, '#c9c2ff', 7, 0.08); band.add(glow.pts);
  band.rotation.z = 0.32;
  return {
    group: g,
    tick(t) {
      segs.forEach((s, k) => { const u = ss(0, 1, Math.sin(t * 0.45 - k * 0.9) * 0.5 + 0.5); s.pts.position.y = 0.25 + u * 0.55; s.pts.position.x = 0; s.mat.uniforms.uT.value = t; });
      bp.mat.uniforms.uT.value = t;
    },
  };
};

// earlier jobs: two small worlds, further out
const pair: Builder = () => {
  const g = new THREE.Group();
  const a = softSphere(0.62, '#a9d2ec', { light: V(-0.9, 0.5, 0.4), rim: PASTEL.sky, bands: 9 });
  a.mesh.position.set(-1.05, 0.45, 0); g.add(a.mesh);
  const b = softSphere(0.42, '#d6c6f2', { light: V(-0.9, 0.5, 0.4), rim: PASTEL.lilac });
  b.mesh.position.set(1.2, -0.55, -0.3); g.add(b.mesh);
  const orb = (c: THREE.Vector3, rad: number, col: string) => { const pts: THREE.Vector3[] = []; for (let i = 0; i < 96; i++) { const th = (i / 96) * 6.283; pts.push(V(c.x + Math.cos(th) * rad, c.y + Math.sin(th) * rad * 0.28, c.z + Math.sin(th) * 0.1)); } g.add(fatLine(pts, col, 1.1, 0.25, true, true)); };
  orb(a.mesh.position, 1.05, PASTEL.sky); orb(b.mesh.position, 0.75, PASTEL.lilac);
  const moon = glowPoints(4, { twinkle: 0 }); g.add(moon.pts);
  const halo = glowPoints(2, { twinkle: 0 }); halo.set(0, -1.05, 0.45, -0.1, PASTEL.sky, 3.5, 0.14); halo.set(1, 1.2, -0.55, -0.4, PASTEL.lilac, 2.6, 0.12); g.add(halo.pts);
  return {
    group: g,
    tick(t) {
      const u = t * 0.35, v = t * 0.5 + 2;
      moon.set(0, -1.05 + Math.cos(u) * 1.05, 0.45 + Math.sin(u) * 0.29, Math.sin(u) * 0.3, WHITE, 0.16, 1);
      moon.set(1, -1.05 + Math.cos(u) * 1.05, 0.45 + Math.sin(u) * 0.29, Math.sin(u) * 0.3, PASTEL.sky, 0.5, 0.3);
      moon.set(2, 1.2 + Math.cos(v) * 0.75, -0.55 + Math.sin(v) * 0.21, Math.sin(v) * 0.3 - 0.3, WHITE, 0.13, 1);
      moon.set(3, 1.2 + Math.cos(v) * 0.75, -0.55 + Math.sin(v) * 0.21, Math.sin(v) * 0.3 - 0.3, PASTEL.lilac, 0.4, 0.3);
      moon.dirty();
      a.mat.uniforms.uT.value = t;
    },
  };
};

export const BUILD: Record<string, Builder> = {
  autobrowse: comet, csc: radiant, 'solana-sdk': binary, 'food-for-good': cluster, tract: dag, 'swarm-rag': swarm,
  backtrack: ringed, 'kan-cppn': nebula, hiya: pulsar, stitch: moons, batch: fork, volleyclip: band, earlier: pair,
};
