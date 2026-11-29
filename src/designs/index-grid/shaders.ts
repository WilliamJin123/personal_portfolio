// one fragment shader, 12 motifs; uA/uB pick motif, uMix dissolves B -> A
// units: height = 1, x spans aspect; lines in css px via uDpr

export const motifVert = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

export const motifFrag = /* glsl */ `
precision highp float;
uniform float uTime;
uniform float uA;
uniform float uB;
uniform float uMix;
uniform vec2 uRes;
uniform float uDpr;
varying vec2 vUv;

#define INK vec3(0.074, 0.074, 0.070)
#define PAP vec3(0.925, 0.918, 0.898)
#define ACC vec3(1.0, 0.31, 0.10)
#define TAU 6.2831853

float PX;
float AR;

float h1(float n){ return fract(sin(n * 91.3458) * 47453.5453); }
float h2(vec2 p){ p = fract(p * vec2(233.34, 851.73)); p += dot(p, p + 23.45); return fract(p.x * p.y); }
vec2 h22(vec2 p){ float n = h2(p); return vec2(n, h2(p + n * 17.17 + 3.1)); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1, 0)), u.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), u.x), u.y);
}
// x = distance, y = distance along segment
vec2 segp(vec2 p, vec2 a, vec2 b){
  vec2 pa = p - a, ba = b - a; float l = length(ba);
  float h = clamp(dot(pa, ba) / (l * l), 0.0, 1.0);
  return vec2(length(pa - ba * h), h * l);
}
float seg(vec2 p, vec2 a, vec2 b){ return segp(p, a, b).x; }
float box(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
// w = half width, css px
float ln(float d, float w){ float hw = max(w * uDpr * PX, PX * 0.5); return clamp((hw - d) / PX + 0.5, 0.0, 1.0); }
float fill(float d){ return clamp(0.5 - d / PX, 0.0, 1.0); }
float dash(float along, float period){ return step(0.5, fract(along / period)); }
float tri(vec2 p, vec2 p0, vec2 p1, vec2 p2){
  vec2 e0 = p1 - p0, e1 = p2 - p1, e2 = p0 - p2;
  vec2 v0 = p - p0, v1 = p - p1, v2 = p - p2;
  vec2 q0 = v0 - e0 * clamp(dot(v0, e0) / dot(e0, e0), 0.0, 1.0);
  vec2 q1 = v1 - e1 * clamp(dot(v1, e1) / dot(e1, e1), 0.0, 1.0);
  vec2 q2 = v2 - e2 * clamp(dot(v2, e2) / dot(e2, e2), 0.0, 1.0);
  float s = sign(e0.x * e2.y - e0.y * e2.x);
  vec2 d = min(min(vec2(dot(q0, q0), s * (v0.x * e0.y - v0.y * e0.x)),
                   vec2(dot(q1, q1), s * (v1.x * e1.y - v1.y * e1.x))),
                   vec2(dot(q2, q2), s * (v2.x * e2.y - v2.y * e2.x)));
  return -sqrt(d.x) * sign(d.y);
}
// pointer glyph, tip at o
vec3 pointer(vec3 c, vec2 p, vec2 o, vec3 col){
  float d = tri(p, o, o + vec2(0.0, -0.052), o + vec2(0.036, -0.036));
  c = mix(c, INK, fill(d - 0.004));
  return mix(c, col, fill(d));
}

// 0 autobrowse: cursor path replayed across page frames
vec2 abT(float k){
  float j = mod(k, 3.0) - 1.0;
  return vec2(j * 0.44 + (h1(k * 1.7 + 0.3) - 0.5) * 0.2, (h1(k * 2.9 + 1.1) - 0.5) * 0.3 - 0.03);
}
vec3 m0(vec2 p, float t){
  vec3 c = INK;
  float fi = floor((p.x + 0.22) / 0.44);
  vec2 q = vec2(p.x - fi * 0.44, p.y);
  float fr = box(q, vec2(0.19, 0.27));
  c = mix(c, PAP * 0.42, ln(abs(fr), 0.5));
  c = mix(c, PAP * 0.42, ln(abs(q.y - 0.215), 0.5) * step(abs(q.x), 0.19));
  for (int i = 0; i < 3; i++) c = mix(c, PAP * 0.42, fill(length(q - vec2(-0.166 + float(i) * 0.02, 0.243)) - 0.0055));
  for (int i = 0; i < 5; i++){
    float fy = 0.16 - float(i) * 0.075;
    float w = 0.04 + 0.11 * h2(vec2(fi, float(i)));
    c = mix(c, PAP * 0.2, fill(box(q - vec2(-0.15 + w, fy), vec2(w, 0.016))));
  }
  float s = t / 1.4; float k = floor(s); float f = fract(s);
  float e = smoothstep(0.0, 0.7, f);
  vec2 cur = mix(abT(k), abT(k + 1.0), e);
  for (int i = 1; i < 5; i++){
    float kk = k - float(i);
    vec2 sp = segp(p, abT(kk), abT(kk + 1.0));
    float age = (float(i) - 1.0 + f) / 4.0;
    c = mix(c, PAP * 0.75, ln(sp.x, 0.5) * dash(sp.y, 0.016) * (1.0 - age));
    c = mix(c, PAP * 0.75, ln(abs(length(p - abT(kk + 1.0)) - 0.011), 0.5) * (1.0 - age));
  }
  vec2 sc = segp(p, abT(k), cur);
  c = mix(c, PAP, ln(sc.x, 0.5) * dash(sc.y, 0.016));
  float rr = 0.012 + f * 0.07;
  c = mix(c, ACC, ln(abs(length(p - abT(k)) - rr), 0.7) * (1.0 - f));
  c = mix(c, ACC, fill(length(p - abT(k)) - 0.008));
  return pointer(c, p, cur, PAP);
}

// 1 Food For Good: shifts filling a week grid by weighted score
vec3 m1(vec2 p, float t){
  vec3 c = INK;
  float s = 0.078;
  vec2 g = (p + vec2(0.0, 0.039)) / s;
  vec2 id = floor(g); vec2 f = fract(g) - 0.5;
  float inside = step(abs(id.y + 0.5), 5.0) * step(abs(p.x), AR * 0.5 - 0.05);
  vec2 gd = (0.5 - abs(f)) * s;
  c = mix(c, PAP * 0.14, ln(min(gd.x, gd.y), 0.5) * inside);
  float dayCol = mod(id.x, 7.0);
  float wkEdge = abs(p.x - (id.x - dayCol) * s);
  c = mix(c, PAP * 0.4, ln(wkEdge, 0.5) * inside);
  float ph = fract(t / 9.0) * 1.3;
  float score = h2(id + 0.31);
  float open = step(0.14, h2(id + 7.7));
  float start = (1.0 - score) * 0.95;
  float k = clamp((ph - start) / 0.035, 0.0, 1.0);
  float fade = 1.0 - smoothstep(1.12, 1.28, ph);
  float w = 0.5 * s - 0.008;
  float bx = box(vec2(f.x * s + w - k * w, f.y * s), vec2(k * w, w));
  float weight = 0.25 + 0.6 * h2(id + 2.9);
  float fresh = 1.0 - smoothstep(0.0, 0.08, ph - start);
  vec3 cellC = mix(PAP * weight, ACC, fresh * step(0.0, ph - start));
  c = mix(c, cellC, fill(bx) * inside * open * fade * step(0.001, k));
  // closed slots: cross
  float x1 = abs(abs(f.x) - abs(f.y)) * s;
  c = mix(c, PAP * 0.18, ln(x1, 0.5) * (1.0 - open) * inside * step(max(abs(f.x), abs(f.y)), 0.4));
  // day header ticks
  float hy = 6.0 * s - 0.039 + 0.022;
  c = mix(c, PAP * 0.55, fill(box(vec2(f.x * s, p.y - hy), vec2(0.012 + 0.008 * step(4.5, dayCol), 0.003))) * step(abs(p.x), AR * 0.5 - 0.05));
  return c;
}

// 2 Backtrack: ring buffer of waveform, last arc lifted out
vec3 m2(vec2 p, float t){
  vec3 c = INK;
  float R = 0.27, N = 144.0, sp = 0.35;
  float head = mod(t * sp, TAU);
  float r = length(p);
  float an = mod(atan(p.y, p.x), TAU);
  float b = floor(an / TAU * N);
  float ac = (b + 0.5) / N * TAU;
  float age = mod(head - ac, TAU);
  float lap = floor((t * sp - ac) / TAU);
  float amp = 0.12 + 0.88 * pow(vnoise(vec2(b * 0.23, lap * 3.7)), 1.6) * (0.55 + 0.45 * sin(b * 0.37 + lap));
  float ph = fract(t / 6.0);
  float lift = 0.075 * smoothstep(0.15, 0.4, ph) * (1.0 - smoothstep(0.8, 0.98, ph));
  float isL = step(age, TAU / 6.0);
  float rr = r - lift * isL;
  float dA = r * abs(sin(an - ac));
  float dR = max(abs(rr - R) - amp * 0.07, 0.0);
  float d = length(vec2(dA, dR));
  c = mix(c, PAP * 0.13, ln(abs(r - R), 0.5));
  // minute ticks
  float tb = floor(an / TAU * 30.0); float tc = (tb + 0.5) / 30.0 * TAU;
  float td = length(vec2(r * abs(sin(an - tc)), max(abs(r - 0.135) - 0.008, 0.0)));
  c = mix(c, PAP * 0.35, ln(td, 0.5));
  c = mix(c, isL > 0.5 ? ACC : PAP * 0.72, ln(d, 0.5));
  vec2 hd = vec2(cos(head), sin(head));
  c = mix(c, PAP, ln(seg(p, hd * 0.16, hd * (R + 0.14)), 0.5));
  c = mix(c, PAP, fill(length(p - hd * (R + 0.14)) - 0.007));
  // lift bracket
  vec2 h0 = vec2(cos(head - TAU / 6.0), sin(head - TAU / 6.0));
  float br = min(seg(p, h0 * (R + 0.09 + lift), h0 * (R + 0.12 + lift)), seg(p, hd * (R + 0.09 + lift), hd * (R + 0.1 + lift)));
  c = mix(c, ACC, ln(br, 0.5) * step(0.01, lift));
  c = mix(c, PAP, fill(r - 0.006));
  return c;
}

// 3 Solana SDK: two keys in a handshake over a symbol graph
vec2 gNode(vec2 cid, float gs){ return (cid + 0.5 + (h22(cid) - 0.5) * 0.7) * gs; }
vec3 m3(vec2 p, float t){
  vec3 c = INK;
  float gs = 0.09;
  vec2 id = floor(p / gs);
  float dm = 1e3, nd = 1e3;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++){
    vec2 cid = id + vec2(i, j);
    vec2 n0 = gNode(cid, gs);
    nd = min(nd, length(p - n0));
    if (h2(cid + 0.37) > 0.45) dm = min(dm, seg(p, n0, gNode(cid + vec2(1, 0), gs)));
    if (h2(cid + 0.71) > 0.55) dm = min(dm, seg(p, n0, gNode(cid + vec2(0, 1), gs)));
  }
  vec2 kL = vec2(-0.36, 0.0), kR = vec2(0.36, 0.0);
  float calm = smoothstep(0.05, 0.11, min(length(p - kL), length(p - kR)));
  c = mix(c, PAP * 0.13, ln(dm, 0.5) * calm);
  c = mix(c, PAP * 0.3, fill(nd - 0.0055) * calm);
  float ph = fract(t / 4.5);
  float x = p.x;
  float inA = step(abs(x), 0.36);
  for (int s = 0; s < 2; s++){
    float sg = s == 0 ? 1.0 : -1.0;
    float f = sg * 0.17 * (1.0 - x * x / 0.1296);
    float fp = sg * -0.34 * x / 0.1296;
    float d = abs(p.y - f) / sqrt(1.0 + fp * fp);
    c = mix(c, PAP * 0.55, ln(d, 0.5) * inA);
    float m = smoothstep(0.02, 0.5, ph);
    float px = s == 0 ? mix(-0.36, 0.36, m) : mix(0.36, -0.36, m);
    vec2 pp = vec2(px, sg * 0.17 * (1.0 - px * px / 0.1296));
    c = mix(c, PAP, fill(length(p - pp) - 0.011) * step(ph, 0.52));
  }
  float shared = smoothstep(0.5, 0.56, ph) * (1.0 - smoothstep(0.9, 1.0, ph));
  vec2 sl = segp(p, kL + vec2(0.05, 0.0), kR - vec2(0.05, 0.0));
  c = mix(c, ACC, ln(sl.x, 0.5) * dash(sl.y, 0.02) * shared);
  for (int s = 0; s < 2; s++){
    vec2 k = s == 0 ? kL : kR;
    float dk = length(p - k);
    c = mix(c, PAP, ln(abs(dk - 0.045), 0.6));
    c = mix(c, mix(PAP, ACC, shared), fill(dk - 0.016));
    c = mix(c, ACC, ln(abs(dk - 0.045 - 0.03 * shared), 0.5) * shared * (1.0 - smoothstep(0.56, 0.8, ph)));
  }
  return c;
}

// 4 policy chatbot: answer threads back to source paragraphs
vec3 m4(vec2 p, float t){
  vec3 c = INK;
  float x0 = max(-0.6, -AR * 0.5 + 0.06), x1 = -0.1, W = x1 - x0;
  float lh = 0.034, top = 0.41;
  float li = floor((top - p.y) / lh);
  float fy = p.y - (top - (li + 0.5) * lh);
  float para = floor(li / 4.0); float inP = li - para * 4.0;
  float ph = fract(t / 7.0);
  float ok = step(0.0, li) * step(li, 23.0) * step(inP, 2.0);
  float wl = inP == 2.0 ? 0.35 + 0.4 * h2(vec2(li, 3.0)) : 0.8 + 0.2 * h2(vec2(li, 1.0));
  float bar = fill(box(vec2(p.x - (x0 + wl * W * 0.5), fy), vec2(wl * W * 0.5, 0.0065))) * ok;
  float cited = 0.0;
  float ya[3]; ya[0] = 0.13; ya[1] = 0.04; ya[2] = -0.05;
  float pr[3]; pr[0] = 1.0; pr[1] = 4.0; pr[2] = 2.0;
  for (int i = 0; i < 3; i++){
    float st = 0.08 + float(i) * 0.17;
    float g = clamp((ph - st) / 0.16, 0.0, 1.0) * (1.0 - smoothstep(0.9, 0.98, ph));
    float ys = top - (pr[i] * 4.0 + 1.5) * lh;
    if (para == pr[i] && g >= 1.0) cited = 1.0;
    float s = clamp((p.x - x1) / (0.12 - x1), 0.0, 1.0);
    float y = mix(ys, ya[i], s * s * (3.0 - 2.0 * s));
    float dy = (ya[i] - ys) * 6.0 * s * (1.0 - s) / (0.12 - x1);
    float d = abs(p.y - y) / sqrt(1.0 + dy * dy);
    float reach = mix(0.12, x1, g);
    float on = step(reach, p.x) * step(p.x, 0.12) * step(0.001, g);
    c = mix(c, ACC, ln(d, 0.5) * on);
    c = mix(c, ACC, fill(length(p - vec2(x1 + 0.012, ys)) - 0.006) * step(1.0, g));
    // footnote marker on answer line
    c = mix(c, ACC, fill(length(p - vec2(0.12, ya[i])) - 0.006) * step(0.001, g));
  }
  c = mix(c, mix(PAP * 0.26, ACC * 0.9, cited), bar);
  // answer block
  c = mix(c, PAP * 0.85, fill(box(p - vec2(0.14 + 0.12, 0.23), vec2(0.12, 0.012))));
  for (int i = 0; i < 6; i++){
    float y = 0.13 - float(i) * 0.045;
    float w = i == 5 ? 0.12 : 0.18 + 0.03 * h1(float(i) + 2.0);
    c = mix(c, PAP * 0.7, fill(box(p - vec2(0.14 + w, y), vec2(w, 0.0075))));
  }
  c = mix(c, PAP * 0.35, ln(abs(box(p - vec2(0.34, 0.06), vec2(0.24, 0.24))), 0.5) * step(0.12, p.x));
  return c;
}

// 5 Tract: commit DAG branching and merging
float tAct(float L, float cc){
  if (L < 0.5) return 1.0;
  float x = cc + L * 2.0;
  float b = floor(x / 5.0); float loc = x - b * 5.0;
  return step(0.3, h2(vec2(b, L * 7.1))) * step(0.5, loc) * step(loc, 3.5);
}
vec3 m5(vec2 p, float t){
  vec3 c = INK;
  float s = 0.1;
  float xp = p.x + t * 0.05;
  float c0 = floor(xp / s);
  float dl = 1e3, dm = abs(p.y + 0.18);
  for (int k = -1; k <= 0; k++){
    float ci = c0 + float(k);
    for (int l = 1; l < 4; l++){
      float L = float(l); float yL = -0.18 + L * 0.12;
      float a0 = tAct(L, ci), a1 = tAct(L, ci + 1.0);
      vec2 P0 = vec2(ci * s, a0 > 0.5 ? yL : -0.18);
      vec2 P1 = vec2((ci + 1.0) * s, a1 > 0.5 ? yL : -0.18);
      if (a0 + a1 > 0.5) dl = min(dl, seg(vec2(xp, p.y), P0, P1));
    }
  }
  c = mix(c, PAP * 0.5, ln(dl, 0.5));
  c = mix(c, PAP * 0.85, ln(dm, 0.5));
  float cn = floor(xp / s + 0.5);
  for (int k = -1; k <= 1; k++){
    float ci = cn + float(k);
    vec2 q = vec2(xp - ci * s, p.y);
    float merge = 0.0;
    for (int l = 1; l < 4; l++){
      float L = float(l); float yL = -0.18 + L * 0.12;
      if (tAct(L, ci) > 0.5){
        float dd = length(q - vec2(0.0, yL));
        c = mix(c, INK, fill(dd - 0.014));
        c = mix(c, PAP * 0.8, fill(dd - 0.009));
      }
      if (tAct(L, ci - 1.0) > 0.5 && tAct(L, ci) < 0.5) merge = max(merge, 0.5 + 0.5 * step(0.6, h2(vec2(ci, 9.0))));
    }
    float dd = length(q - vec2(0.0, -0.18));
    c = mix(c, INK, fill(dd - 0.017));
    // merge = 0.5 plain, 1.0 llm-resolved conflict
    c = mix(c, merge > 0.75 ? ACC : PAP, fill(dd - (merge > 0.25 ? 0.013 : 0.009)));
    c = mix(c, merge > 0.75 ? ACC : PAP * 0.6, ln(abs(dd - 0.024), 0.5) * step(0.25, merge));
  }
  // HEAD marker
  float hx = AR * 0.5 - 0.12;
  c = mix(c, PAP * 0.35, ln(abs(p.x - hx), 0.5) * dash(p.y, 0.02));
  return c;
}

// 6 Swarm RAG: ants laying pheromone trails on a graph
vec2 sNode(vec2 cid){ return (cid + 0.5 + (h22(cid * 1.3) - 0.5) * 0.55) * 0.085; }
float sPath(float x){ return 0.13 * sin(x * 3.6 + 0.7) - 0.02; }
vec3 m6(vec2 p, float t){
  vec3 c = INK;
  vec2 id = floor(p / 0.085);
  float cyc = fract(t / 12.0);
  float grow = smoothstep(0.0, 0.4, cyc) * (1.0 - smoothstep(0.9, 1.0, cyc));
  float nd = 1e3;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++){
    vec2 cid = id + vec2(i, j);
    vec2 n0 = sNode(cid);
    nd = min(nd, length(p - n0));
    for (int e = 0; e < 3; e++){
      vec2 off = e == 0 ? vec2(1, 0) : (e == 1 ? vec2(0, 1) : vec2(1, 1));
      float hh = h2(cid + float(e) * 3.3);
      if (e == 2 && hh < 0.5) continue;
      if (e < 2 && hh < 0.12) continue;
      vec2 n1 = sNode(cid + off);
      vec2 mid = (n0 + n1) * 0.5;
      float onP = exp(-pow((mid.y - sPath(mid.x)) / 0.045, 2.0));
      float reach = smoothstep(-0.05, 0.05, mix(-AR * 0.5, AR * 0.5, grow) - mid.x);
      float ph = onP * reach;
      float d = seg(p, n0, n1);
      c = mix(c, mix(PAP * 0.15, ACC, ph), ln(d, 0.5 + ph * 0.5));
      float explore = step(0.82, h2(cid * 3.1 + float(e)));
      if (ph > 0.25 || explore > 0.5){
        vec2 a = n0, b = n1;
        if (b.x < a.x){ a = n1; b = n0; }
        float u = fract(t * (ph > 0.25 ? 0.6 : 0.25) + hh * 7.0);
        vec2 ap = mix(a, b, u);
        c = mix(c, ph > 0.25 ? PAP : PAP * 0.6, fill(length(p - ap) - 0.0065));
      }
    }
  }
  c = mix(c, PAP * 0.35, fill(nd - 0.005));
  vec2 nest = vec2(-AR * 0.5 + 0.09, sPath(-AR * 0.5 + 0.09));
  vec2 food = vec2(AR * 0.5 - 0.09, sPath(AR * 0.5 - 0.09));
  c = mix(c, INK, fill(length(p - nest) - 0.03));
  c = mix(c, PAP, ln(abs(length(p - nest) - 0.022), 0.6));
  c = mix(c, INK, fill(length(p - food) - 0.03));
  c = mix(c, ACC, fill(length(p - food) - 0.014));
  c = mix(c, ACC, ln(abs(length(p - food) - 0.026), 0.5));
  return c;
}

// 7 KAN-CPPN: colour field from (x, y, r)
vec3 m7(vec2 p, float t){
  vec2 q = p * 2.6; float r = length(q);
  float a = sin(q.x * 1.6 + 1.2 * sin(q.y * 2.0 + t * 0.25));
  float b = cos(r * 2.8 - t * 0.18 + q.x * q.y * 0.5);
  float v = 0.5 + 0.5 * sin(a * 1.9 + b * 2.3 + r * 0.8 + t * 0.1);
  vec3 c = v < 0.5 ? mix(INK, PAP * 0.26, v / 0.5) : (v < 0.68 ? mix(PAP * 0.26, ACC, (v - 0.5) / 0.18) : (v < 0.8 ? mix(ACC, PAP * 0.62, (v - 0.68) / 0.12) : mix(PAP * 0.62, PAP * 0.4, (v - 0.8) / 0.2)));
  float vv = v * 12.0;
  float cd = abs(fract(vv + 0.5) - 0.5) / max(fwidth(vv), 1e-4);
  c = mix(c, INK, clamp(1.0 - cd, 0.0, 1.0) * 0.45);
  vec2 g = fract(p / 0.04 + 0.5) - 0.5;
  float dotc = fill(length(g) * 0.04 - 0.0022);
  c = mix(c, vec3(1.0) - c, dotc * 0.3);
  return c;
}

// 8 Stitch: clips on a timeline under an agent cursor
vec3 m8(vec2 p, float t){
  vec3 c = INK;
  float ph = fract(t / 6.0);
  float mv = smoothstep(0.12, 0.42, ph) - smoothstep(0.6, 0.9, ph);
  float lift = 0.022 * (smoothstep(0.08, 0.14, ph) - smoothstep(0.42, 0.48, ph) + smoothstep(0.56, 0.62, ph) - smoothstep(0.9, 0.96, ph));
  // ruler
  float ry = 0.27;
  float tk = abs(fract(p.x / 0.04 + 0.5) - 0.5) * 0.04;
  float big = step(abs(fract(p.x / 0.2 + 0.5) - 0.5) * 0.2, 0.02);
  c = mix(c, PAP * 0.4, ln(tk, 0.5) * step(abs(p.y - ry - 0.012), 0.012 * (0.5 + big)));
  c = mix(c, PAP * 0.25, ln(abs(p.y - ry), 0.5));
  for (int k = 0; k < 3; k++){
    float ty = 0.14 - float(k) * 0.14;
    float xp = p.x + float(k) * 0.11;
    float cell = floor(xp / 0.27);
    float hA = h2(vec2(cell, float(k))), hB = h2(vec2(cell, float(k) + 9.0));
    float xs = cell * 0.27 + 0.012 + 0.05 * hA, xe = cell * 0.27 + 0.27 - 0.012 - 0.07 * hB;
    float has = step(0.12, h2(vec2(cell, float(k) + 4.0)));
    if (k == 1) has *= step(0.42, abs(p.x - 0.03));
    vec2 q = vec2(xp - (xs + xe) * 0.5, p.y - ty);
    float bd = box(q, vec2((xe - xs) * 0.5, 0.048));
    c = mix(c, INK + 0.035, fill(bd) * has);
    if (k == 0){
      float st = abs(fract((xp - xs) / 0.05) - 0.5) * 0.05;
      c = mix(c, PAP * 0.18, ln(st, 0.5) * fill(bd + 0.004) * has);
    }
    if (k == 2){
      float wv = 0.035 * vnoise(vec2(xp * 60.0, float(k)));
      c = mix(c, PAP * 0.35, fill(abs(q.y) - wv) * fill(bd + 0.008) * has * step(fract(xp * 250.0), 0.5));
    }
    c = mix(c, PAP * 0.45, ln(abs(bd), 0.5) * has);
  }
  // dragged clip
  float cx = mix(-0.16, 0.2, mv);
  vec2 cc = vec2(cx, 0.0 + lift);
  float dbd = box(p - cc, vec2(0.11, 0.048));
  vec2 ghost = vec2(mix(-0.16, 0.2, step(0.5, mv)), 0.0);
  c = mix(c, PAP * 0.3, ln(abs(box(p - ghost, vec2(0.11, 0.048))), 0.5) * dash(p.x + p.y, 0.014) * step(0.02, lift / 0.022));
  c = mix(c, INK, fill(dbd - 0.004));
  c = mix(c, ACC * 0.22 + INK, fill(dbd));
  c = mix(c, ACC, ln(abs(dbd), 0.6));
  c = mix(c, ACC * 0.55, fill(box(p - cc - vec2(-0.07, 0.0), vec2(0.03, 0.022))));
  c = pointer(c, p, cc + vec2(0.035, -0.012), PAP);
  // playhead
  float px = -AR * 0.5 + fract(t * 0.05) * AR;
  c = mix(c, PAP, ln(abs(p.x - px), 0.5) * step(abs(p.y + 0.01), 0.27));
  c = mix(c, PAP, fill(tri(p, vec2(px - 0.012, ry + 0.02), vec2(px + 0.012, ry + 0.02), vec2(px, ry))));
  return c;
}

// 9 Hiya: FM, carrier bent by a modulator
vec3 m9(vec2 p, float t){
  vec3 c = INK;
  for (int i = 0; i < 9; i++){
    float fi = float(i);
    float y0 = (4.0 - fi) * 0.085;
    float I = fi * 0.55;
    float wc = 24.0, wm = 5.5;
    float ph = wm * p.x + t * 0.8 + fi * 0.35;
    float phi = wc * p.x + I * sin(ph) - t * 1.4;
    float Am = 0.026 * (0.65 + 0.35 * sin(p.x * 2.2 + fi));
    float f = y0 + Am * sin(phi);
    float fp = Am * cos(phi) * (wc + I * wm * cos(ph));
    float d = abs(p.y - f) / sqrt(1.0 + fp * fp);
    c = mix(c, i == 6 ? ACC : PAP * (0.4 + fi * 0.05), ln(d, i == 6 ? 0.6 : 0.5));
  }
  return c;
}

// 10 Batch: version chain forking and folding back
vec3 m10(vec2 p, float t){
  vec3 c = INK;
  float sp = 0.085, ys = -0.02;
  float xp = p.x + t * 0.04;
  float ci = floor(xp / sp);
  for (int k = 0; k < 8; k++){
    float i = ci - float(k);
    float hh = h2(vec2(i, 3.0));
    if (hh < 0.34) continue;
    float up = hh > 0.58 ? 1.0 : -1.0;
    float span = up > 0.0 ? 2.0 + floor(h2(vec2(i, 7.0)) * 4.0) : 2.0 + floor(h2(vec2(i, 5.0)) * 2.0);
    float x0 = i * sp, x1 = (i + span) * sp;
    float ctr = (x0 + x1) * 0.5, rad = (x1 - x0) * 0.5;
    vec2 q = vec2(xp - ctr, (p.y - ys) * up / 0.85);
    float d = abs(length(q) - rad) * 0.85;
    float open = step(0.92, h2(vec2(i, 13.0)));
    float side = open > 0.5 ? step(q.x, 0.0) : 1.0;
    float acc = step(0.8, h2(vec2(i, 11.0))) * step(0.0, up);
    c = mix(c, acc > 0.5 ? ACC : PAP * (up > 0.0 ? 0.55 : 0.32), ln(d, 0.5) * step(0.0, q.y) * side);
    vec2 top = vec2(ctr, ys + up * rad * 0.85);
    float dt = length(vec2(xp, p.y) - top);
    c = mix(c, INK, fill(dt - 0.013) * step(0.0, up));
    c = mix(c, acc > 0.5 ? ACC : PAP * 0.8, (open > 0.5 ? ln(abs(dt - 0.009), 0.5) : fill(dt - 0.008)) * step(0.0, up));
  }
  c = mix(c, PAP * 0.85, ln(abs(p.y - ys), 0.5));
  float cn = floor(xp / sp + 0.5);
  float dd = length(vec2(xp - cn * sp, p.y - ys));
  c = mix(c, INK, fill(dd - 0.015));
  c = mix(c, PAP, fill(dd - 0.009));
  return c;
}

// 11 VolleyClip: VOD strip, matching plays cut out
vec3 vFrame(vec3 c, vec2 q, float i, float fw, float isMatch){
  float bd = box(q, vec2(fw * 0.5 - 0.007, 0.062));
  float base = 0.16 + 0.12 * vnoise(q * 18.0 + i * 3.1);
  vec3 fc = PAP * base;
  float court = abs(q.y + 0.02 - 0.02 * h2(vec2(i, 1.0)));
  fc = mix(fc, PAP * 0.5, ln(court, 0.5));
  vec2 pl = vec2((h2(vec2(i, 2.0)) - 0.5) * fw * 0.6, 0.0 + 0.01 * h2(vec2(i, 4.0)));
  fc = mix(fc, isMatch > 0.5 ? ACC : PAP * 0.6, fill(box(q - pl, vec2(0.006, 0.016))));
  vec2 ball = pl + vec2(0.02, 0.035 * h2(vec2(i, 5.0)) + 0.015);
  fc = mix(fc, PAP * 0.8, fill(length(q - ball) - 0.0045));
  c = mix(c, fc, fill(bd));
  return mix(c, isMatch > 0.5 ? ACC : PAP * 0.3, ln(abs(bd), 0.5) * isMatch);
}
vec3 m11(vec2 p, float t){
  vec3 c = INK;
  float fw = 0.15, sy = -0.1;
  float xp = p.x + t * 0.05;
  float i = floor(xp / fw);
  float lx = xp - (i + 0.5) * fw;
  float xs = (i + 0.5) * fw - t * 0.05;
  float cut = 0.08;
  float mt = step(0.5, h2(vec2(floor(i / 2.0), 2.0)));
  float lift = 0.24 * smoothstep(cut, cut - 0.2, xs) * mt;
  // strip body + sprockets
  c = mix(c, INK + 0.02, fill(abs(p.y - sy) - 0.085));
  vec2 sq = vec2(fract(xp / 0.03) - 0.5, 0.0) * 0.03;
  float spk = min(box(vec2(sq.x, p.y - sy - 0.075), vec2(0.0055, 0.0045)), box(vec2(sq.x, p.y - sy + 0.075), vec2(0.0055, 0.0045)));
  c = mix(c, PAP * 0.3, fill(spk));
  if (lift > 0.06){
    float bd = box(vec2(lx, p.y - sy), vec2(fw * 0.5 - 0.007, 0.062));
    c = mix(c, PAP * 0.25, ln(abs(bd), 0.5) * dash(lx + p.y, 0.012));
  } else {
    c = vFrame(c, vec2(lx, p.y - sy - lift), i, fw, 0.0);
  }
  if (lift > 0.06) c = vFrame(c, vec2(lx, p.y - sy - lift), i, fw, 1.0);
  c = mix(c, ACC, ln(abs(p.x - cut), 0.5) * dash(p.y, 0.016) * step(abs(p.y - 0.02), 0.32));
  return c;
}

vec3 motif(float id, vec2 p, float t){
  if (id < 0.5) return m0(p, t);
  if (id < 1.5) return m1(p, t);
  if (id < 2.5) return m2(p, t);
  if (id < 3.5) return m3(p, t);
  if (id < 4.5) return m4(p, t);
  if (id < 5.5) return m5(p, t);
  if (id < 6.5) return m6(p, t);
  if (id < 7.5) return m7(p, t);
  if (id < 8.5) return m8(p, t);
  if (id < 9.5) return m9(p, t);
  if (id < 10.5) return m10(p, t);
  return m11(p, t);
}

void main(){
  PX = 1.0 / uRes.y;
  AR = uRes.x / uRes.y;
  vec2 p = (vUv - 0.5) * vec2(AR, 1.0);
  vec3 c = motif(uA, p, uTime);
  if (uMix < 0.999){
    // top-down wipe, hairline seam
    vec3 cb = motif(uB, p, uTime);
    float e = uMix * 1.04 - 0.02;
    float y = 1.0 - vUv.y;
    c = mix(cb, c, step(y, e));
    c = mix(c, ACC, ln(abs(y - e) * 1.0, 0.5) * step(0.001, uMix));
  }
  c += (h2(gl_FragCoord.xy + fract(uTime * 7.0) * 113.0) - 0.5) * 0.05;
  gl_FragColor = vec4(c, 1.0);
}
`;

// floating plane: lagging middle on velocity, liquid wobble, rgb split
export const planeVert = /* glsl */ `
uniform vec2 uView;
uniform vec4 uRect;
uniform vec2 uVel;
uniform float uScale;
varying vec2 vUv;
void main(){
  vUv = uv;
  float bend = sin(uv.x * 3.14159) * sin(uv.y * 3.14159);
  vec2 q = position.xy;
  vec2 pos = uRect.xy + vec2(q.x * uRect.z, -q.y * uRect.w) * uScale;
  pos -= uVel * bend * 2.2;
  pos.x += q.y * uVel.x * 0.6;
  gl_Position = vec4(pos.x / uView.x * 2.0 - 1.0, 1.0 - pos.y / uView.y * 2.0, 0.0, 1.0);
}
`;

export const planeFrag = /* glsl */ `
precision highp float;
uniform sampler2D uTex;
uniform vec2 uVel;
uniform float uAlpha;
uniform float uReveal;
uniform float uTime;
varying vec2 vUv;
void main(){
  vec2 uv = vUv;
  float sp = length(uVel);
  float k = clamp(sp / 40.0, 0.0, 1.0);
  uv += vec2(sin(uv.y * 11.0 + uTime * 3.0), cos(uv.x * 9.0 - uTime * 2.4)) * 0.012 * k;
  vec2 dir = sp > 0.001 ? uVel / sp : vec2(0.0);
  vec2 o = vec2(dir.x, -dir.y) * 0.012 * k;
  vec3 c = vec3(texture2D(uTex, uv + o).r, texture2D(uTex, uv).g, texture2D(uTex, uv - o).b);
  float edge = step(1.0 - uReveal, vUv.y);
  gl_FragColor = vec4(c, uAlpha * edge);
}
`;
