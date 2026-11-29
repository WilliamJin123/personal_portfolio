// shared screen look: grain, falloff, rounded mask, bezel hairline. used by 3D screens and flat blits
export const GRAIN = /* glsl */ `
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }`;

export const screenVert = /* glsl */ `
uniform float uCamX; uniform float uRow; uniform float uCup; uniform float uVel; uniform float uMirror; uniform float uFloor;
varying vec2 vUv; varying float vRefl;
void main(){
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.);
  float dx = wp.x - uCamX;
  wp.z += uRow * dx * dx;                 // row wraps toward the viewer
  wp.z += uCup * position.x * position.x;  // each screen cupped
  wp.y += uVel * sin(dx * .55 + position.y * .4) * .12; // scroll sway
  vRefl = 0.;
  if (uMirror > .5) { wp.y = 2. * uFloor - wp.y; vRefl = wp.y - uFloor; }
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

export const screenFrag = /* glsl */ `
uniform sampler2D tMap; uniform float uTime; uniform float uLit; uniform vec2 uSize; uniform float uMirror; uniform float uFade;
varying vec2 vUv; varying float vRefl;
${GRAIN}
void main(){
  vec2 p = (vUv - .5) * uSize; float r = .035;
  vec2 q = abs(p) - (uSize * .5 - r);
  float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r;
  float aa = fwidth(d);
  float alpha = 1. - smoothstep(-aa, aa, d);
  vec3 c = texture2D(tMap, vUv).rgb;
  // glass falloff toward the edges
  c *= mix(.72, 1., smoothstep(.95, .25, length((vUv - .5) * vec2(1.1, 1.4))));
  c *= uLit;
  // bezel hairline
  c = mix(c, vec3(.26), smoothstep(aa * 1.5, 0., abs(d + aa * 1.2)) * .8);
  c += (hash12(gl_FragCoord.xy + fract(uTime * 7.) * 311.) - .5) * .045;
  if (uMirror > .5) { alpha *= .16 * smoothstep(-1.4, 0., vRefl) ; c *= .9; }
  gl_FragColor = vec4(c, alpha * uFade);
}`;

export const floorVert = /* glsl */ `
varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
export const floorFrag = /* glsl */ `
uniform vec3 uCam; uniform float uCell; uniform float uFocusX; uniform float uTime; uniform vec3 uBg;
varying vec3 vW;
${GRAIN}
void main(){
  vec2 g = vW.xz / uCell;
  vec2 w = fwidth(g);
  vec2 l = abs(fract(g - .5) - .5) / w;
  float line = 1. - min(min(l.x, l.y), 1.);
  float dist = length(vW.xz - uCam.xz);
  float fade = smoothstep(16., 3.5, dist) * smoothstep(-4., 1., vW.z - uCam.z + 10.);
  vec3 c = uBg + vec3(.115) * line * fade;
  // light pool under the screen in focus
  float pool = exp(-pow((vW.x - uFocusX) * .38, 2.) - pow((vW.z + .3) * .9, 2.));
  c += vec3(.03) * pool;
  c += (hash12(gl_FragCoord.xy + fract(uTime * 5.) * 97.) - .5) * .03;
  gl_FragColor = vec4(c, 1.);
}`;

// flat blit: same look without the 3D mask
export const blitFrag = /* glsl */ `
uniform sampler2D tMap; uniform float uTime; varying vec2 vUv;
${GRAIN}
void main(){
  vec3 c = texture2D(tMap, vUv).rgb;
  c *= mix(.8, 1., smoothstep(.95, .25, length((vUv - .5) * vec2(1.1, 1.4))));
  c += (hash12(gl_FragCoord.xy + fract(uTime * 7.) * 311.) - .5) * .045;
  gl_FragColor = vec4(c, 1.);
}`;
