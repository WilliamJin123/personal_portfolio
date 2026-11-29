// the star system: a butter-white star, four hairline orbits with ticks, one detailed body per piece of work
import * as THREE from 'three';
import { planetMat, atmMat, ringMat, sunMat, setMap } from './mats';
import { paint, glowCanvas } from './textures';
import { BODIES, RINGS, PAL, type Body } from './data';

const TAU = Math.PI * 2;

export interface Orb { b: Body; group: THREE.Group; spin: THREE.Group; pos: THREE.Vector3; extra?: (t: number) => void; mats: THREE.ShaderMaterial[] }

function hairCircle(r: number, color: string, opacity: number, n = 512) {
  const pts = Array.from({ length: n + 1 }, (_, i) => new THREE.Vector3(Math.cos((i / n) * TAU) * r, 0, Math.sin((i / n) * TAU) * r));
  return new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
}

export function buildSystem(scene: THREE.Scene, S: THREE.Vector3, mobile: boolean) {
  const root = new THREE.Group(); root.position.copy(S); scene.add(root);
  const sunW = S.clone();

  // star
  const sunM = sunMat();
  const star = new THREE.Mesh(new THREE.SphereGeometry(1.15, 96, 64), sunM); root.add(star);
  const glow = (stops: [number, string][], sc: number, op: number) => {
    const t = new THREE.CanvasTexture(glowCanvas(stops)); t.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, opacity: op, blending: THREE.AdditiveBlending }));
    s.scale.setScalar(sc); root.add(s);
    // glare sits behind the star along the view ray (same angular size), so bodies in front occlude it
    const gv = new THREE.Vector3();
    s.onBeforeRender = (_r, _s, cam) => {
      gv.subVectors(sunW, cam.position); const d = gv.length();
      s.position.copy(gv).multiplyScalar(20 / d).add(sunW).sub(root.position);
      s.scale.setScalar(sc * (d + 20) / d); s.updateMatrixWorld();
    };
    return s;
  };
  glow([[0, 'rgba(255,246,222,1)'], [0.18, 'rgba(255,240,210,0.55)'], [0.4, 'rgba(246,196,166,0.12)'], [1, 'rgba(246,196,166,0)']], 6.5, 0.85);
  glow([[0, 'rgba(201,188,244,0.22)'], [0.5, 'rgba(201,188,244,0.05)'], [1, 'rgba(201,188,244,0)']], 26, 0.7);

  // orbits: hairline + tick ruler on the inside edge; faint spokes every 30 degrees
  const tq = new THREE.Quaternion(), ax = new THREE.Vector3(1, 0, 0);
  RINGS.forEach((R, k) => {
    const g = new THREE.Group(); g.rotation.x = R.tilt; root.add(g);
    g.add(hairCircle(R.r, R.color, 0.55));
    const tk: number[] = [];
    for (let i = 0; i < 360; i += 2) {
      const a = (i / 360) * TAU, c = Math.cos(a), s = Math.sin(a);
      const len = i % 30 === 0 ? 0.34 : i % 10 === 0 ? 0.17 : 0.07;
      tk.push(c * R.r, 0, s * R.r, c * (R.r - len), 0, s * (R.r - len));
    }
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(tk, 3));
    g.add(new THREE.LineSegments(tg, new THREE.LineBasicMaterial({ color: R.color, transparent: true, opacity: 0.4, depthWrite: false })));
    if (k === RINGS.length - 1) {
      const sp: number[] = [];
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; sp.push(Math.cos(a) * 1.8, 0, Math.sin(a) * 1.8, Math.cos(a) * (R.r + 1.2), 0, Math.sin(a) * (R.r + 1.2)); }
      const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
      root.add(new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ color: PAL.lilac, transparent: true, opacity: 0.09, depthWrite: false })));
      root.add(hairCircle(R.r + 1.2, PAL.lilac, 0.1));
    }
  });

  const seg = mobile ? 96 : 128;
  const sphere = new THREE.SphereGeometry(1, seg, seg / 2);
  const shell = new THREE.SphereGeometry(1.018, 96, 48);
  const texW = mobile ? 1024 : 2048;
  const queue: (() => THREE.Texture)[] = [];

  const orbs: Orb[] = BODIES.map((b) => {
    const group = new THREE.Group(), spin = new THREE.Group();
    group.add(spin); root.add(group);
    spin.rotation.z = 0.32;
    const mats: THREE.ShaderMaterial[] = [];
    const orb: Orb = { b, group, spin, pos: new THREE.Vector3(), mats };
    const id = b.w.id, r = b.r, L = b.look;
    const mk = (seed: number, base = L.base) => {
      const m = planetMat({ base, sun: sunW, point: true, rimLit: L.rimLit, rimDark: L.rimDark, relief: L.relief, seed, crater: 0.16, night: '#121735', fill: 0.15 });
      mats.push(m); return m;
    };
    const body = (scale: number, seed: number, look = L) => {
      const m = mk(seed, look.base);
      const mesh = new THREE.Mesh(sphere, m); mesh.scale.setScalar(scale);
      const a = new THREE.Mesh(shell, atmMat({ sun: sunW, point: true, lit: look.rimLit, dark: look.rimDark, scale: 1.018, amt: 1.1 }));
      a.scale.setScalar(scale);
      const tw = b.frame.kind === 'limb' && !mobile ? 4096 : texW; // limb close-up needs the texels
      queue.push(() => { const t = new THREE.CanvasTexture(paint(id, look, tw, seed * 100 + b.i)); t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping; setMap(m, t); return t; });
      return { mesh, a, m };
    };

    if (id === 'solana-sdk') {
      // two keys meeting: a binary pair with a handshake line
      const pair = new THREE.Group(); spin.add(pair);
      const looks = [L, { ...L, base: '#9fcfbd', ink: '#2c5148', hi: PAL.lilac }];
      const ms = looks.map((lk, k) => { const o = body(r * 0.62, k + 2, lk); o.mesh.position.x = o.a.position.x = (k ? 1 : -1) * r * 0.95; pair.add(o.mesh, o.a); return o; });
      const arc = Array.from({ length: 65 }, (_, i) => { const u = i / 64; return new THREE.Vector3((u - 0.5) * 2 * r * 0.95, Math.sin(u * Math.PI) * r * 0.75, 0); });
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(arc), new THREE.LineDashedMaterial({ color: PAL.butter, dashSize: 0.025, gapSize: 0.02, transparent: true, opacity: 0.85 }));
      line.computeLineDistances(); pair.add(line);
      spin.rotation.z = 0.1;
      const wa = new THREE.Vector3(), wb = new THREE.Vector3();
      orb.extra = (t) => {
        pair.rotation.y = 0.35 + Math.sin(t * 0.05) * 0.25;
        ms[0].mesh.rotation.y = t * 0.06; ms[1].mesh.rotation.y = -t * 0.05;
        ms[0].mesh.getWorldPosition(wa); ms[1].mesh.getWorldPosition(wb);
        ms[0].m.uniforms.uOcc.value.set(wb.x, wb.y, wb.z, r * 0.62); ms[1].m.uniforms.uOcc.value.set(wa.x, wa.y, wa.z, r * 0.62);
      };
      return orb;
    }

    const main = body(r, b.i + 1);
    spin.add(main.mesh); group.add(main.a);
    main.a.scale.setScalar(r);
    // limb close-up: grazing angles everywhere, so the rim and shell back off
    if (b.frame.kind === 'limb') { main.m.uniforms.uAtm.value = 0.35; (main.a.material as THREE.ShaderMaterial).uniforms.uAmt.value = 0.45; }

    if (id === 'backtrack') {
      // banded ring + a waveform ring of radial hairlines; the last twelfth lifted out
      const tilt = new THREE.Group(); tilt.rotation.set(-0.42, 0, 0.16); group.add(tilt);
      const rm = ringMat({ inner: r * 1.45, outer: r * 2.25, color: '#e9d9cc', sun: sunW, seed: 3 });
      const ring = new THREE.Mesh(new THREE.RingGeometry(r * 1.45, r * 2.25, 256, 1), rm); ring.rotation.x = -Math.PI / 2; tilt.add(ring);
      // waveform as one hairline outside the ring; the last twelfth in peach, lifted
      const n = 720, mkp = (i: number) => {
        const th = (i / n) * TAU, last = i >= n - 60;
        const h = 0.12 * r * Math.abs(Math.sin(i * 0.065) * Math.sin(i * 0.0155 + 1) + 0.3 * Math.sin(i * 0.355));
        const R0 = r * 2.4 + (last ? r * 0.1 : 0) + h;
        return new THREE.Vector3(Math.cos(th) * R0, 0, Math.sin(th) * R0);
      };
      const line = (from: number, to: number, c: string, o: number) => new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: to - from + 1 }, (_, k) => mkp(from + k))), new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false }));
      const wave = new THREE.Group(); wave.add(line(0, n - 61, '#efe6d8', 0.55), line(n - 60, n, PAL.peach, 1), hairCircle(r * 2.36, '#efe6d8', 0.22)); tilt.add(wave);
      const wp = new THREE.Vector3(), nrm = new THREE.Vector3();
      orb.extra = (t) => {
        wave.rotation.y = -t * 0.05;
        main.mesh.getWorldPosition(wp); rm.uniforms.uC.value.copy(wp); rm.uniforms.uR.value = r;
        rm.uniforms.uNrm.value.copy(nrm.set(0, 1, 0).applyQuaternion(tilt.getWorldQuaternion(tq)));
      };
    }
    if (id === 'hiya') {
      // carrier and its FM-bent copy: two hairline circles held face-on to the sun, so the eclipse frames them
      const ring = new THREE.Group(); group.add(ring);
      const mkc = (amp: number, lobes: number, R: number, c: string, o: number) => new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 1441 }, (_, i) => {
        const th = (i / 1440) * TAU, rr = r * (R + amp * Math.sin(th * lobes + 2.2 * Math.sin(th * 5)));
        return new THREE.Vector3(Math.cos(th) * rr, Math.sin(th) * rr, 0);
      })), new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false }));
      const fm = mkc(0.035, 36, 1.3, PAL.peach, 0.9);
      ring.add(mkc(0, 1, 1.2, '#efe6d8', 0.4), fm);
      const sw = new THREE.Vector3();
      orb.extra = (t) => { ring.getWorldPosition(sw); ring.lookAt(sw.multiplyScalar(2).sub(sunW)); fm.rotation.z = t * 0.05; };
    }
    if (id === 'stitch') {
      // a ring timeline of clips, an agent cursor riding it
      const tl = new THREE.Group(); tl.rotation.set(0.12, 0, -0.1); group.add(tl);
      let a = 0, k = 0; const tints = [PAL.lilac, PAL.peach, '#e8ecf8', PAL.mint, PAL.butter];
      while (a < TAU - 0.25) {
        const len = 0.22 + ((k * 0.37) % 0.42);
        const m = new THREE.Mesh(new THREE.RingGeometry(r * 1.55, r * 1.78, Math.max(8, Math.round(len * 40)), 1, a, len), new THREE.MeshBasicMaterial({ color: tints[k % 5], transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
        m.rotation.x = -Math.PI / 2; tl.add(m);
        a += len + 0.05; k++;
      }
      tl.add(hairCircle(r * 1.9, '#e8ecf8', 0.5), hairCircle(r * 1.47, '#e8ecf8', 0.35));
      const cur = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.05, 0, 0.12), new THREE.Vector3(-0.03, 0, 0.1)].map((v) => v.multiplyScalar(r))), new THREE.MeshBasicMaterial({ color: PAL.butter, side: THREE.DoubleSide }));
      tl.add(cur);
      orb.extra = (t) => { tl.rotation.y = t * 0.04; const th = -t * 0.18; cur.position.set(Math.cos(th) * r * 1.96, 0, Math.sin(th) * r * 1.96); cur.rotation.y = -th + Math.PI; };
    }
    if (id === 'autobrowse') {
      // page frames on hairline orbits
      const frames = [0, 1, 2].map((k) => {
        const o = new THREE.Group(); o.rotation.set(0.25 + k * 0.32, k * 1.3, -0.15 + k * 0.1); group.add(o);
        o.add(hairCircle(r * (1.5 + k * 0.3), '#e8ecf8', 0.28));
        const card = new THREE.Mesh(new THREE.BoxGeometry(r * 0.22, r * 0.16, r * 0.012), mk(9 + k, '#e9efe8'));
        o.add(card); return { o, card, R: r * (1.5 + k * 0.3) };
      });
      orb.extra = (t) => frames.forEach((f, k) => { const th = t * (0.11 - k * 0.025) + k * 2.1; f.card.position.set(Math.cos(th) * f.R, 0, Math.sin(th) * f.R); f.card.rotation.y = -th; });
    }
    return orb;
  });

  const local = new THREE.Vector3();
  function place(t: number) {
    orbs.forEach((o) => {
      const R = RINGS[o.b.ring];
      const th = R.start + (o.b.slot / o.b.n) * TAU + t * R.speed;
      local.set(Math.cos(th) * R.r, 0, Math.sin(th) * R.r).applyQuaternion(tq.setFromAxisAngle(ax, R.tilt));
      o.group.position.copy(local);
      o.pos.copy(local).add(S);
      o.spin.rotation.y = t * 0.03 + o.b.i;
      o.extra?.(t);
    });
  }

  return {
    root, orbs, star,
    update(t: number) { place(t); sunM.uniforms.uT.value = t; },
    // paint one surface per call; null when done
    paintNext() { const f = queue.shift(); return f ? f() : null; },
    ringPoint(k: number, out: THREE.Vector3) {
      const R = RINGS[k], th = Math.PI * 0.5 + 0.5;
      return out.set(Math.cos(th) * R.r, 0, Math.sin(th) * R.r).applyQuaternion(tq.setFromAxisAngle(ax, R.tilt)).add(S);
    },
  };
}
