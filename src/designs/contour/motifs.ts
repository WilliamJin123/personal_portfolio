// per-project motif fields; isolines of f drawn in the same language as the landscape
// p: y in [-1, 1], x in [-aspect, aspect]; t: seconds while the plate is open
export const MOTIF_IDS = [
  'autobrowse', 'food-for-good', 'backtrack', 'solana-sdk', 'csc', 'tract',
  'swarm-rag', 'kan-cppn', 'stitch', 'hiya', 'batch', 'volleyclip',
] as const;

export const MOTIF_FRAG = /* glsl */ `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform int uM;
uniform float uT;
uniform float uPx;
out vec4 o;

float box(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
float seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h); }
float smin(float a, float b, float k){ float h = clamp(.5 + .5 * (b - a) / k, 0., 1.); return mix(b, a, h) - k * h * (1. - h); }
float hash(float n){ return fract(sin(n * 91.345) * 47453.21); }
float gs(vec2 p, vec2 c, float s){ vec2 q = p - c; return exp(-dot(q, q) / (s * s)); }
// waveform ring split at [a0, a1]: inside = the arc in the window, else the rest
float ringd(vec2 p, float a0, float a1, float t, bool inside){
  float r = length(p), a = atan(p.y, p.x);
  float da = mod(a - a0, 6.2832), span = mod(a1 - a0, 6.2832);
  if ((da < span) == inside) return abs(r - .5 - .035 * sin(a * 18. + t * 3.) * (.6 + .4 * sin(a * 5.)));
  vec2 e0 = .5 * vec2(cos(a0), sin(a0)), e1 = .5 * vec2(cos(a1), sin(a1));
  return min(length(p - e0), length(p - e1));
}

// mode 0: f is a distance; rings fade out from the shape. mode 1: f is a height field
float field(vec2 p, out float mode, out float k){
  float t = uT; mode = 0.; k = 15.;
  if (uM == 0) { // autobrowse: page frames + replayed cursor path
    float d = 1e3;
    for (int i = 0; i < 3; i++) d = min(d, abs(box(p - vec2(-1.05 + float(i) * 1.05, 0.), vec2(.42, .62))));
    vec2 a = vec2(-1.3, -.4), b = vec2(-.7, .3), c = vec2(.1, -.2), e = vec2(.6, .45), f = vec2(1.25, -.35);
    float path = min(min(seg(p, a, b), seg(p, b, c)), min(seg(p, c, e), seg(p, e, f)));
    float s = fract(t * .18) * 4.;
    vec2 cur = s < 1. ? mix(a, b, s) : s < 2. ? mix(b, c, s - 1.) : s < 3. ? mix(c, e, s - 2.) : mix(e, f, s - 3.);
    return min(min(d, path), abs(length(p - cur) - .07));
  }
  if (uM == 1) { // food for good: week grid of shifts, heights = weighted scores
    mode = 1.; k = 9.; float v = 0.;
    for (int i = 0; i < 7; i++) for (int j = 0; j < 3; j++) {
      vec2 c = vec2(-1.2 + float(i) * .4, -.5 + float(j) * .5);
      float h = hash(float(i * 3 + j)) * .8 + .2;
      h *= .6 + .4 * sin(t * .9 + float(i + j) * .7);
      vec2 q = abs(p - c) / .17; float r = pow(pow(q.x, 4.) + pow(q.y, 4.), .25);
      v += h * exp(-r * r * 1.4);
    }
    return v;
  }
  if (uM == 2) { // backtrack: ring buffer of waveform; the last stretch lifted out
    k = 24.;
    float a0 = .2 - t * .5, a1 = a0 + 1.0, mid = a0 + .5;
    float ring = ringd(p, a0, a1, t, false);
    float arc = ringd(p - .42 * vec2(cos(mid), sin(mid)), a0, a1, t, true);
    return min(ring, arc);
  }
  if (uM == 3) { // solana sdk: two keys meeting; handshake saddle
    mode = 1.; k = 10.;
    float g = .62 - .1 * sin(t * .8);
    return gs(p, vec2(-g, 0.), .42) + gs(p, vec2(g, 0.), .42) + .55 * gs(p, vec2(0., 0.), .14);
  }
  if (uM == 4) { // csc: answer with threads back to source paragraphs
    float d = box(p - vec2(-.75, 0.), vec2(.32, .38));
    for (int i = 0; i < 4; i++) {
      float y = .6 - float(i) * .4;
      vec2 c = vec2(.85, y);
      d = min(d, box(p - c, vec2(.38, .07)));
      float on = step(.5, hash(float(i) + floor(t * .7)));
      if (i == 0 || i == 2 || on > .5) d = min(d, seg(p, vec2(-.43, .2 - float(i) * .12), c - vec2(.38, 0.)) + .002);
    }
    return abs(d);
  }
  if (uM == 5) { // tract: commit DAG branching and merging
    float d = seg(p, vec2(-1.5, -.25), vec2(1.5, -.25));
    vec2 b0 = vec2(-.8, -.25), b1 = vec2(-.45, .35), b2 = vec2(.45, .35), b3 = vec2(.8, -.25);
    d = min(d, min(seg(p, b0, b1), min(seg(p, b1, b2), seg(p, b2, b3))));
    float c = 1e3;
    for (int i = 0; i < 7; i++) c = min(c, length(p - vec2(-1.2 + float(i) * .4, -.25)));
    for (int i = 0; i < 3; i++) c = min(c, length(p - mix(b1, b2, float(i) * .5)));
    float pulse = fract(t * .25) * 3.4 - 1.7;
    d -= .05 * gs(p, vec2(pulse, -.25), .15);
    return smin(d, c - .05, .08);
  }
  if (uM == 6) { // swarm rag: pheromone trails across a graph
    mode = 1.; k = 8.;
    vec2 n[8]; n[0] = vec2(-1.3, .3); n[1] = vec2(-.7, -.45); n[2] = vec2(-.45, .5); n[3] = vec2(0., -.05);
    n[4] = vec2(.35, .62); n[5] = vec2(.55, -.55); n[6] = vec2(1.05, .15); n[7] = vec2(1.35, -.5);
    float v = 0.;
    for (int i = 0; i < 8; i++) v += .45 * gs(p, n[i], .12);
    float e = 1e3;
    e = min(e, seg(p, n[0], n[2])); e = min(e, seg(p, n[2], n[3])); e = min(e, seg(p, n[3], n[5]));
    e = min(e, seg(p, n[5], n[7])); e = min(e, seg(p, n[3], n[6]));
    float w = .6 + .4 * sin(t * 1.2);
    float e2 = min(seg(p, n[0], n[1]), min(seg(p, n[1], n[3]), seg(p, n[4], n[6])));
    v += .5 * w * exp(-e * e / .004) + .22 * exp(-e2 * e2 / .004);
    return v;
  }
  if (uM == 7) { // kan-cppn: smooth spline fields from (x, y, r)
    mode = 1.; k = 7.;
    float r = length(p);
    return sin(2.1 * p.x + 1.4 * sin(1.7 * p.y + t * .5)) + .8 * cos(2.6 * p.y - 1.1 * p.x) + 1.2 * exp(-r * r * 1.8) + .3 * sin(4. * r - t * .7);
  }
  if (uM == 8) { // stitch: clips sliding on a timeline
    float d = 1e3;
    for (int r = 0; r < 3; r++) for (int i = 0; i < 4; i++) {
      float n = float(r * 4 + i);
      float len = .18 + hash(n) * .28;
      float x = -1.35 + float(i) * .75 + hash(n + 9.) * .2 + (r == 1 ? .12 * sin(t * .9) : 0.);
      d = min(d, box(p - vec2(x, .48 - float(r) * .48), vec2(len, .13)));
    }
    float px = mod(t * .3 + .2, 2.8) - 1.4;
    d = min(d, seg(p, vec2(px, -.85), vec2(px, .85)));
    return abs(d);
  }
  if (uM == 9) { // hiya: FM, carrier bent by modulator
    mode = 1.; k = 6.;
    float I = 1.6 + .9 * sin(t * .6);
    return p.y * 2.2 - .55 * sin(5.5 * p.x + I * sin(2.2 * p.x + t * .4));
  }
  if (uM == 10) { // batch: version chain forking and folding back
    float d = seg(p, vec2(-1.5, 0.), vec2(-.85, 0.));
    d = min(d, seg(p, vec2(.85, 0.), vec2(1.5, 0.)));
    float c = 1e3;
    for (int s = 0; s < 2; s++) {
      float sg = s == 0 ? 1. : -1.;
      vec2 prev = vec2(-.85, 0.);
      for (int i = 1; i <= 6; i++) {
        float u = float(i) / 6.;
        vec2 q = vec2(-.85 + 1.7 * u, sg * .5 * sin(3.1416 * u) * (s == 1 ? .8 + .2 * sin(t * .8) : 1.));
        d = min(d, seg(p, prev, q)); c = min(c, length(p - q)); prev = q;
      }
    }
    c = min(c, min(length(p - vec2(-.85, 0.)), length(p - vec2(-1.3, 0.))));
    return smin(d, c - .055, .06);
  }
  // volleyclip: long video strip, matching plays cut out below
  float strip = box(p - vec2(0., .32), vec2(1.45, .16));
  float d = strip;
  float cuts = 1e3;
  for (int i = 0; i < 4; i++) {
    float x = -1.0 + float(i) * .68 + hash(float(i)) * .15;
    float w = .1 + hash(float(i) + 3.) * .08;
    d = max(d, -box(p - vec2(x, .32), vec2(w, .2)));
    float drop = .62 + .05 * sin(t * 1.1 + float(i));
    cuts = min(cuts, box(p - vec2(x, .32 - drop), vec2(w * .92, .14)));
  }
  return abs(min(d, cuts));
}

void main(){
  vec2 p = (gl_FragCoord.xy - .5 * uRes) / (.5 * uRes.y);
  float mode, k;
  float f = field(p, mode, k);
  float c = f * k + mode * .5;  // height fields: plateau sits between levels
  float fw = max(fwidth(c), 1e-4);
  float d = abs(fract(c + .5) - .5) / fw;
  float idx = mod(floor(c + .5), 4.) == 0. ? 1.6 : 1.;
  float a = 1. - smoothstep(idx * uPx * .5 - .5, idx * uPx * .5 + .5, d);
  if (mode < .5) a *= step(floor(c + .5), 3.);  // three offset rings, crisp cut
  a *= 1. - smoothstep(.5, .9, fw);
  o = vec4(vec3(0.055, 0.04, 0.035) * a, a);
}`;
