// one full-screen shader: dusk gradient, lit clouds, stars, comet (ion + dust tail, split fragments)
import { NOISE, COMET, fullscreen, type Comet } from '../b6/gl';

export interface SkyState extends Comet {
  tilt: number; // 0 hero .. 1 clouds gone below view
  night: number; // 0 dusk .. 1 night
}

const frag = /* glsl */ `
precision highp float;
uniform vec2 uRes; uniform float uMob, uDpr, uT, uTilt, uNight;
varying vec2 vUv;

${NOISE}
// clouds at css px (y up): x = coverage, y = depth inside the cloud (raw density over threshold)
vec2 cloud(vec2 p, float hz, float H){
  float h = (p.y - hz) / H;
  vec2 q = vec2(p.x*mix(.0015, .0029, uMob) + uT*.004, p.y*mix(.0031, .0037, uMob)); // phone: rounder, smaller billows
  q += .75*vec2(fbm3(q*1.2 + 3.1), fbm3(q*1.2 - 1.7)); // warp: billows
  float d = fbm6(q);
  float tw = smoothstep(.5, .85, vn(vec2(p.x*.0012 + 2.3, 4.))); // towers rise in places
  float th = mix(.40, .80, smoothstep(-.02, .26 + .26*tw, h)) - .22*smoothstep(.0, -.25, h);
  return vec2(smoothstep(th, th + .028, d), d - th);
}

vec3 skyCol(float h, float n){
  vec3 gold = vec3(1., .76, .50), rose = vec3(.92, .52, .60), vio = vec3(.40, .29, .60),
       ultra = vec3(.10, .13, .36), deep = vec3(.025, .035, .11);
  vec3 c = mix(gold, rose, smoothstep(-.02, .07, h));
  c = mix(c, vio, smoothstep(.06, .22, h));
  c = mix(c, ultra, smoothstep(.2, .5, h));
  c = mix(c, deep, smoothstep(.5, 1.1, h));
  c = mix(c, mix(vec3(.86, .58, .58), vec3(.46, .36, .54), smoothstep(-.05, -.45, h)), smoothstep(.01, -.06, h)); // under the horizon: lit haze over a far cloud sea
  vec3 nt = mix(vec3(.055, .065, .17), vec3(.018, .024, .075), smoothstep(-.2, .9, h));
  nt += vec3(.10, .05, .09) * exp(-max(h, 0.)*9.) * .5; // last rose at the rim
  return mix(c, nt, n);
}

${COMET}
void main(){
  vec2 px = gl_FragCoord.xy / uDpr; // css px, y up
  float W = uRes.x/uDpr, H = uRes.y/uDpr;
  float hz = H*(.30 - uTilt*1.25); // horizon drops as the camera tilts up
  float h = (px.y - hz)/H;
  vec3 col = skyCol(h, uNight);

  // stars: two cell sizes, varied size and tint; hidden in the horizon glow
  float vis = smoothstep(.05, .45, h) * (.35 + .65*uNight);
  for(int l = 0; l < 2; l++){
    float cs = l == 0 ? 7. : 23.;
    vec2 g = px / cs, id = floor(g), f = fract(g) - .5;
    float r0 = h21(id + float(l)*17.);
    vec2 o = vec2(h21(id + 3.7), h21(id + 9.1)) - .5;
    float b = pow(r0, l == 0 ? 22. : 9.);
    float dd = length((f - o*.8)*cs);
    float tw = .8 + .2*sin(uT*(1. + 2.*r0) + r0*40.);
    vec3 tint = mix(vec3(.8, .86, 1.), vec3(1., .88, .8), h21(id + 5.));
    col += tint * b * exp(-dd*dd/(l == 0 ? .35 : .7)) * vis * tw * (l == 0 ? 1.2 : 1.8);
  }
  // faint band of the galaxy, night only
  vec2 mb = vec2(px.x*.8 + px.y*.6, -px.x*.6 + px.y*.8);
  float band = exp(-pow((mb.y - H*.62)/(H*.22), 2.)) * fbm3(mb*.004 + 7.);
  col += vec3(.36, .36, .55) * band * .10 * uNight * smoothstep(.1, .5, h);

  col += comet(px);

  // clouds: only where the band can be on screen
  if(h < .5){
    vec2 c = cloud(px, hz, H);
    if(c.x > .001){
      vec2 sun = vec2(W*.22, hz - H*.10);
      vec2 L = normalize(sun - px);
      float k2 = cloud(px + L*9., hz, H).y;
      float face = clamp((c.y - k2)*14. + .2, 0., 1.);    // density falls toward the sun: lit face
      float deep = smoothstep(.0, .2, c.y);                 // self-shadow inside the body
      float under = smoothstep(.1, -.1, h);                 // low clouds catch more warm light
      vec3 shade = mix(vec3(.30, .25, .50), vec3(.06, .07, .17), uNight);
      vec3 warm = mix(vec3(1., .64, .58), vec3(.40, .44, .64), uNight);
      vec3 rim = mix(vec3(1., .91, .76), vec3(.74, .78, .94), uNight);
      vec3 cc = mix(warm, shade, clamp(deep*.85 - face*.35 - under*.25, 0., 1.));
      cc += rim * pow(face, 2.) * (1. - .7*deep) * (1.1 - .6*uNight); // silver-gold edge
      col = mix(col, cc, c.x);
    }
  }
  col += (h21(px + fract(uT)) - .5) / 255.; // dither
  gl_FragColor = vec4(col, 1.);
}`;

export function createSky(canvas: HTMLCanvasElement) {
  const g = fullscreen(canvas, frag, { uTilt: { value: 0 }, uNight: { value: 0 } });
  return {
    size: g.size,
    render(t: number, s: SkyState) { g.uni.uTilt.value = s.tilt; g.uni.uNight.value = s.night; g.render(t, s); },
  };
}
