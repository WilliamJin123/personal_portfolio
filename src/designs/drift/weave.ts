// weave: 1-2 silk ribbons wound round the hero name in a slow helix (camera space).
// depth vs uPlane splits each ribbon: back half in the sky pass (letters hide it), front half in the weave canvas
import * as THREE from 'three';

type Uni = Record<string, { value: unknown }>;
type Box = { x0: number; x1: number; y0: number; y1: number };

const N = 240;
const FOV = 36;

export function createWeave(uni: Uni, mobile: boolean) {
  const frag = /* glsl */ `
    uniform float uNear; uniform float uNearK; uniform float uPlane; uniform vec3 uLow; uniform vec3 uHigh; uniform float uFlip; uniform float uGain; uniform vec3 uStreak; uniform float uStreakAmt;
    varying vec3 vRb; varying float vDepth;
    void main(){
      float s = vRb.x, w = abs(vRb.y);
      float core = exp(-w * w * 5.0);
      float body = 1.0 - smoothstep(0.45, 1.0, w); // soft edge
      float I = (0.4 * body + 0.9 * core) * vRb.z;
      I *= smoothstep(0.0, 0.12, s) * smoothstep(1.0, 0.88, s);
      float k = mix(s, 1.0 - s, uFlip);
      vec3 c = mix(uLow, uHigh, smoothstep(0.2, 0.85, k));
      c *= c; // squared: deeper hue, reads on the pale letters
      float tz = step(0.001, uStreakAmt); // ?tone= only: streak colour on the thin ribbon, and the main ribbon's centre line
      c = mix(c, uStreak, tz * mix(core * 0.65, 0.85, uFlip));
      c = mix(c, vec3(1.0), core * 0.1);
      float fr = smoothstep(uPlane + 2.0, uPlane - 2.0, vDepth); // 1 = nearer than the name
      float part = uNear > 0.5 && uNear < 1.5 ? fr : 1.0 - fr;
      vec3 L = 1.0 - exp(-c * I * part * uNearK * uGain);
      if (uNear > 0.5 && uNear < 1.5) {
        // front: band covers the strokes, ~0.78 at centre, soft to the edges
        float cov = 0.78 * (0.3 * body + 0.7 * core) * mix(0.75, 1.0, vRb.z) * min(1.0, uGain * 1.2);
        cov *= smoothstep(0.0, 0.12, s) * smoothstep(1.0, 0.88, s) * part * uNearK;
        gl_FragColor = vec4(c * cov, cov); // premultiplied silk: hides the stroke, no white-out
      } else {
        gl_FragColor = vec4(L, uNear > 0.5 ? max(L.r, max(L.g, L.b)) : 1.0); // spill pass: alpha = coverage
      }
    }`;
  const vert = /* glsl */ `
    attribute vec3 aRb; // s along, w across (-1..1), brightness (twist)
    varying vec3 vRb; varying float vDepth;
    void main(){
      vRb = aRb;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vDepth = -mv.z;
      gl_Position = projectionMatrix * mv;
    }`;

  // [phase offset, period scale, amp scale, width scale, depth amp, gain, colour flip]
  const defs = [
    [0, 1, 1, 0.4, 9, 1.45, 0],
    [Math.PI * 0.85, 1.1, 0.8, 0.12, 7, 0.45, 1],
  ];
  const ribbons = defs.map((d) => {
    const pos = new Float32Array((N + 1) * 2 * 3), rb = new Float32Array((N + 1) * 2 * 3);
    const idx: number[] = [];
    for (let i = 0; i < N; i++) { const o = i * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    const g = new THREE.BufferGeometry();
    const pa = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
    const ra = new THREE.BufferAttribute(rb, 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', pa); g.setAttribute('aRb', ra); g.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...uni, uFlip: { value: d[6] }, uGain: { value: d[5] } },
      vertexShader: vert, fragmentShader: frag,
      transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
      // max: where the band folds over itself at a crest it never doubles up
      blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    });
    const m = new THREE.Mesh(g, mat);
    m.frustumCulled = false; m.renderOrder = 2;
    return { d, m, pos, rb, pa, ra };
  });

  const tanV = Math.tan((FOV / 2) * Math.PI / 180);
  const P = new THREE.Vector3(), Q = new THREE.Vector3(), Nn = new THREE.Vector3();
  const fF = mobile ? 0.44 : 0.28; // front crossing (share of name width): over "ill"
  const per = mobile ? 0.74 : 0.6; // helix period (share of name width): behind "W" and "am"

  return {
    meshes: ribbons.map((r) => r.m),
    update(box: Box, W: number, H: number, cam: THREE.PerspectiveCamera, D: number, t: number, on: boolean) {
      ribbons.forEach((r) => (r.m.visible = on));
      if (!on) return;
      const tanH = tanV * cam.aspect;
      const X = (px: number) => ((px / W) * 2 - 1) * D * tanH;
      const Y = (py: number) => (1 - (py / H) * 2) * D * tanV;
      const X0 = X(box.x0), X1 = X(box.x1), Yc = (Y(box.y0) + Y(box.y1)) / 2, hh = (Y(box.y0) - Y(box.y1)) / 2;
      const nw = X1 - X0, xl = -1.45 * D * tanH, xr = 1.45 * D * tanH; // ends fade off screen
      for (const r of ribbons) {
        const [ph, ps, as, ws, b, , ] = r.d;
        const Pp = per * nw * ps, Xf = X0 + fF * nw;
        const at = (s: number, out: THREE.Vector3) => {
          const x = xl + (xr - xl) * s;
          const f = (2 * Math.PI * (x - Xf)) / Pp + Math.PI / 2 + ph + t * 0.075 + 0.25 * Math.sin(t * 0.11 + ph);
          const A = hh * 0.82 * as * (1 + 0.08 * Math.sin(s * 3.1 + t * 0.13));
          return out.set(x, Yc + hh * 0.08 + A * Math.cos(f) + hh * 0.06 * Math.sin(s * 5 + t * 0.2), -(D - b * Math.sin(f)));
        };
        for (let i = 0; i <= N; i++) {
          const s = i / N;
          at(s, P); at(s + 1e-3, Q);
          const tx = Q.x - P.x, ty = Q.y - P.y, tl = Math.hypot(tx, ty) || 1;
          Nn.set(-0.9 * ty / tl, 0.1 + 0.9 * tx / tl, 0).normalize(); // near the curve normal: round crests (period/amp keep crest radius > half width)
          const th = 0.42 * Math.sin(s * 5.5 + t * 0.12 + ph * 2); // twist: tilts the band toward the viewer
          const ct = Math.cos(th), st = Math.sin(th);
          const w = hh * ws * (0.85 + 0.15 * Math.sin(s * 7 + t * 0.15 + ph));
          const ox = Nn.x * ct * w, oy = Nn.y * ct * w, oz = st * w;
          r.pos.set([P.x + ox, P.y + oy, P.z + oz, P.x - ox, P.y - oy, P.z - oz], i * 6);
          const br = 0.4 + 0.6 * ct * ct * ct; // twist shown as brightness, not width
          r.rb.set([s, 1, br, s, -1, br], i * 6);
        }
        r.pa.needsUpdate = true; r.ra.needsUpdate = true;
      }
    },
  };
}
