// engraving shaders: light drawn as hatch lines on ink-navy ground
import * as THREE from 'three';

// simplex 3D (Ashima, MIT)
const SNOISE = /* glsl */ `
vec3 m289(vec3 x){return x-floor(x*(1./289.))*289.;}
vec4 m289(vec4 x){return x-floor(x*(1./289.))*289.;}
vec4 perm(vec4 x){return m289(((x*34.)+1.)*x);}
vec4 tis(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1./6.,1./3.); const vec4 D=vec4(0.,.5,1.,2.);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
  i=m289(i);
  vec4 p=perm(perm(perm(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
  float n_=.142857142857; vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.*floor(p*ns.z*ns.z); vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.*x_);
  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.+1.; vec4 s1=floor(b1)*2.+1.; vec4 sh=-step(h,vec4(0.));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=tis(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
  vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.); m=m*m;
  return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}`;

// hatch set with octave LOD: spacing stays ~uSpace px at any zoom; half-width hw in px
const HATCH = /* glsl */ `
uniform float uDpr; uniform float uSpace;
float hatch(float x, float hw){
  float fw = max(fwidth(x), 1e-6);
  float lk = log2(1.0 / (fw * uSpace * uDpr));
  float l0 = floor(lk); float t = smoothstep(0.0, 1.0, fract(lk));
  float y = x * exp2(l0 + 1.0);
  float fy = max(fwidth(y), 1e-6);
  float d = abs(fract(y + 0.5) - 0.5) / fy;
  float c = clamp(hw * uDpr + 0.5 - d, 0.0, 1.0) * clamp(hw * uDpr * 2.5, 0.0, 1.0);
  float odd = mod(floor(y + 0.5), 2.0);
  return c * mix(1.0, t, odd);
}
// fixed-grid line (graticule, coast): coordinate units, width px
float iso(float x, float hw){
  float fw = max(fwidth(x), 1e-6);
  float d = abs(fract(x + 0.5) - 0.5) / fw;
  return clamp(hw * uDpr + 0.5 - d, 0.0, 1.0) * clamp(hw * uDpr * 2.5, 0.0, 1.0);
}`;

const VERT = /* glsl */ `
varying vec3 vO; varying vec3 vN; varying vec3 vW;
void main(){
  vO = position;
  vN = normalize(mat3(modelMatrix) * normal);
  vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export interface HatchOpts { ink: string; ground: string; light?: THREE.Vector3; space?: number; mode?: number; ax?: THREE.Vector3; }

// mode 0: lit body; 1: field-driven (kan); 2: self-lit (sun)
export function hatchMaterial(o: HatchOpts) {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uInk: { value: new THREE.Color(o.ink) },
      uGround: { value: new THREE.Color(o.ground) },
      uLight: { value: o.light ?? new THREE.Vector3(0, 0, 0) },
      uDpr: { value: 1 },
      uSpace: { value: o.space ?? 4.2 },
      uMode: { value: o.mode ?? 0 },
      uAx: { value: (o.ax ?? new THREE.Vector3(0.25, 1, 0.1)).normalize() },
      uOp: { value: 1 },
      uGlow: { value: 0 },
    },
    vertexShader: VERT,
    fragmentShader: /* glsl */ `
      uniform vec3 uInk; uniform vec3 uGround; uniform vec3 uLight; uniform int uMode; uniform vec3 uAx; uniform float uOp; uniform float uGlow;
      varying vec3 vO; varying vec3 vN; varying vec3 vW;
      ${HATCH}
      void main(){
        vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vW);
        vec3 L = normalize(uLight - vW);
        float lam = dot(N, L);
        float ndv0 = max(dot(N, V), 0.0);
        float tone = clamp(lam, 0.0, 1.0) + 0.2 * ndv0 * (1.0 - smoothstep(-0.2, 0.3, lam));
        vec3 o = normalize(vO);
        if (uMode == 1) { // CPPN-like field from (x, y, r)
          float f = sin(o.x * 5.0 + sin(o.y * 4.0) * 1.6) * 0.5 + 0.5;
          f = mix(f, 0.5 + 0.5 * cos(length(o.xz) * 9.0), 0.45);
          tone = mix(0.12, 1.0, f) * smoothstep(-0.25, 0.4, lam);
        }
        if (uMode == 2) tone = 0.55 + 0.45 * pow(max(dot(N, V), 0.0), 0.6);
        vec3 a2 = normalize(cross(uAx, vec3(0.3, 0.2, 1.0)));
        float h1 = hatch(dot(o, uAx) * 3.0, smoothstep(0.03, 0.95, tone) * 0.8);
        float h2 = hatch(dot(o, a2) * 3.0, smoothstep(0.5, 1.0, tone) * 0.6);
        float ndv = dot(N, V);
        float limb = clamp(1.1 * uDpr + 0.5 - ndv / max(fwidth(ndv), 1e-5), 0.0, 1.0);
        float c = max(max(h1, h2 * 0.85), limb * mix(0.45, 1.0, smoothstep(-0.1, 0.4, lam)));
        c = min(1.0, c + uGlow * 0.25 * tone);
        gl_FragColor = vec4(mix(uGround, uInk, c), uOp);
        #include <colorspace_fragment>
      }`,
  });
}

export function earthMaterial(ground: string, sea: string, land: string, grid: string, light: THREE.Vector3) {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uGround: { value: new THREE.Color(ground) },
      uSea: { value: new THREE.Color(sea) },
      uLand: { value: new THREE.Color(land) },
      uGrid: { value: new THREE.Color(grid) },
      uLight: { value: light },
      uDpr: { value: 1 },
      uSpace: { value: 4.0 },
      uOp: { value: 1 },
    },
    vertexShader: VERT,
    fragmentShader: /* glsl */ `
      uniform vec3 uGround; uniform vec3 uSea; uniform vec3 uLand; uniform vec3 uGrid; uniform vec3 uLight; uniform float uOp;
      varying vec3 vO; varying vec3 vN; varying vec3 vW;
      ${SNOISE}
      ${HATCH}
      void main(){
        vec3 o = normalize(vO);
        vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vW);
        float tone = clamp(dot(N, normalize(uLight)), 0.0, 1.0);
        // land: fbm isoline
        vec3 q = o * 1.8 + vec3(3.1, 0.7, 1.9);
        float n = snoise(q) * 0.62 + snoise(q * 2.3) * 0.26 + snoise(q * 5.1) * 0.12 + snoise(q * 11.0) * 0.05;
        float landM = smoothstep(-0.01, 0.01, n - 0.2);
        float fn = max(fwidth(n), 1e-6);
        float coast = clamp(0.6 * uDpr + 0.5 - abs(n - 0.2) / fn, 0.0, 1.0);
        float coast2 = clamp(0.4 * uDpr + 0.5 - abs(n - 0.3) / fn, 0.0, 1.0) * landM; // inland contour
        float coast3 = clamp(0.35 * uDpr + 0.5 - abs(n - 0.13) / fn, 0.0, 1.0) * (1.0 - landM); // shelf
        // sea: latitude rules; land: diagonal + cross
        float lat = asin(clamp(o.y, -1.0, 1.0)) / 3.14159265;
        float lon = atan(o.z, o.x) / 3.14159265;
        float sea = hatch(lat * 9.0, smoothstep(0.1, 1.0, tone) * 0.5);
        float l1 = hatch(dot(o, normalize(vec3(0.7, 0.7, 0.1))) * 4.0, smoothstep(0.0, 0.9, tone) * 0.7);
        float l2 = hatch(dot(o, normalize(vec3(-0.6, 0.6, 0.5))) * 4.0, smoothstep(0.45, 1.0, tone) * 0.5);
        float landH = max(l1, l2 * 0.8);
        // graticule, 15 deg
        float g = max(iso(lat * 12.0, 0.4), iso(lon * 12.0, 0.4) * smoothstep(0.97, 0.9, abs(o.y)));
        float ndv = dot(N, V);
        float limb = clamp(1.2 * uDpr + 0.5 - ndv / max(fwidth(ndv), 1e-5), 0.0, 1.0);
        vec3 c = uGround;
        c = mix(c, uSea, sea * 0.55 * (1.0 - landM));
        c = mix(c, uGrid, g * 0.5);
        c = mix(c, uLand, landH * landM * 0.6);
        c = mix(c, uLand, max(coast * 0.95, max(coast2 * 0.45, coast3 * 0.3)));
        c = mix(c, uSea, limb);
        gl_FragColor = vec4(c, uOp);
        #include <colorspace_fragment>
      }`,
  });
}

// star field: magnitude glyphs, twinkle
export function starMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uDpr: { value: 1 }, uT: { value: 0 }, uOp: { value: 1 }, uA: { value: new THREE.Color('#f5e6a8') }, uB: { value: new THREE.Color('#d9d4ff') }, uK: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute float aMag; attribute float aSeed;
      uniform float uDpr; uniform float uT; uniform float uK;
      varying float vMag; varying float vSize; varying float vTw;
      void main(){
        vMag = aMag;
        float s = (aMag < 1.6 ? 15.0 : mix(4.2, 1.4, clamp((aMag - 1.6) / 4.4, 0.0, 1.0))) * uK;
        vSize = s * uDpr;
        vTw = 0.82 + 0.18 * sin(uT * (0.6 + fract(aSeed * 7.3) * 1.6) + aSeed * 40.0);
        gl_PointSize = vSize;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uDpr; uniform float uOp; uniform vec3 uA; uniform vec3 uB;
      varying float vMag; varying float vSize; varying float vTw;
      void main(){
        vec2 p = (gl_PointCoord - 0.5) * vSize; float r = length(p);
        float a;
        if (vMag < 1.6) {
          float core = clamp(2.2 * uDpr + 0.5 - r, 0.0, 1.0);
          float ring = clamp(0.5 * uDpr + 0.5 - abs(r - 4.4 * uDpr), 0.0, 1.0) * 0.8;
          float sp = max(clamp(0.45 * uDpr + 0.5 - abs(p.x), 0.0, 1.0), clamp(0.45 * uDpr + 0.5 - abs(p.y), 0.0, 1.0));
          sp *= step(5.6 * uDpr, r) * (1.0 - smoothstep(5.6 * uDpr, vSize * 0.5, r));
          a = max(core, max(ring, sp * 0.9));
        } else {
          a = clamp(vSize * 0.5 - 0.3 * uDpr - r + 0.5, 0.0, 1.0) * mix(1.0, 0.55, clamp((vMag - 3.0) / 3.0, 0.0, 1.0));
        }
        if (a < 0.01) discard;
        vec3 col = mix(uA, uB, smoothstep(1.5, 3.6, vMag));
        gl_FragColor = vec4(col, a * uOp * vTw);
        #include <colorspace_fragment>
      }`,
  });
}
