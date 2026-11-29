// perspective sky: calm sea under a gold horizon, a painted cloud ceiling that parts as night falls, stars, comet
import { NOISE, SKY, COMET, fullscreen, type Comet } from '../b6/gl';

export interface SkyState extends Comet {
  alt: number; // camera altitude: 0 at sea level, the cloud deck sits at 1
  pitch: number; // 0 level .. 1 looking up (horizon leaves the bottom)
  night: number; // 0 dusk .. 1 night
  clear: number; // 0 full ceiling .. 1 clouds parted
}

const frag = /* glsl */ `
precision highp float;
uniform vec2 uRes; uniform float uMob, uDpr, uT, uAlt, uPitch, uNight, uClear;
varying vec2 vUv;
${NOISE}
${SKY}
${COMET}

// one cloud deck at height d above the camera; returns rgb premultiplied + alpha
vec4 deck(vec2 ray, float d, float sc, float cov, float n){
  float e = ray.y;
  if(e*d <= 0.) return vec4(0.);
  float t = d / e;                                   // distance along the ground
  vec2 uv = vec2(ray.x*t, t) * sc + vec2(uT*.006, uT*.01);
  float fp = abs(t*t/(d*1200.)) * sc;               // footprint: drop fine octaves far away
  float a = .5, s = 0., nrm = 0.;
  vec2 q = uv + .6*vec2(fbm3(uv*.7 + 1.3), fbm3(uv*.7 - 2.1));
  vec2 q0 = q;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  float f = 1.;
  for(int i = 0; i < 6; i++){ float w = clamp(1.6 - fp*f*2., 0., 1.); s += a*vn(q)*w; nrm += a*w; q = m*q; a *= .5; f *= 2.; }
  float dn = s / max(nrm, .001);
  float th = 1. - cov;
  float al = smoothstep(th, th + .012 + fp*.5, dn);  // crisp painted edge
  float haze = exp(-t*.055);                         // far decks melt into the horizon glow
  // underside light: warm toward the horizon (the sun is just below it), cool overhead
  vec3 lit = mix(vec3(1., .62, .52), vec3(1., .82, .62), smoothstep(.3, .0, abs(e)));
  vec3 mid = mix(vec3(.78, .46, .6), vec3(.2, .18, .36), n);
  vec3 shade = mix(vec3(.4, .29, .54), vec3(.07, .08, .2), n);
  float thick = dn - th;
  // cel bands: lit rim, mid tone, shaded core; soft only at footprint scale
  float b1 = smoothstep(.05, .065 + fp, thick), b2 = smoothstep(.15, .17 + fp, thick);
  vec3 c = mix(mix(lit*(1. - .65*n), mid, b1), shade, b2*.4);
  // sun from below the horizon lights the lower edge of each cloud: offset sample
  float up = vn(q0*1.6 + vec2(0., -.5));
  c = mix(c, lit*(1. - .6*n), .35*smoothstep(.55, .75, up)*(1. - b2));
  al *= mix(.25, 1., haze);
  return vec4(c*al, al);
}

void main(){
  vec2 px = gl_FragCoord.xy / uDpr;
  float W = uRes.x/uDpr, H = uRes.y/uDpr;
  float f = H*mix(1.05, 1.5, uMob);
  float yh = H*(mix(.36, .47, uMob) - uPitch*1.15);  // horizon line, css px from the bottom; phone: higher, room for the name
  vec2 ray = vec2((px.x - W*.5)/f, (px.y - yh)/f);
  float e = ray.y;
  vec3 col;

  if(e > 0.){
    col = skyCol(e, uNight);
    float vis = smoothstep(.02, .3, e) * (.3 + .7*uNight);
    col += stars(px, vis);
    vec2 mb = vec2(px.x*.8 + px.y*.6, -px.x*.6 + px.y*.8);
    col += vec3(.36, .36, .56) * exp(-pow((mb.y - H*.55)/(H*.2), 2.)) * fbm3(mb*.004 + 7.) * .1 * uNight * smoothstep(.1, .5, e);
  } else {
    // sea: sky mirrored and darkened, with long ripples and a glitter road under the glow
    float ee = -e;
    vec3 refl = skyCol(ee*.9, uNight);
    float rip = vn(vec2(px.x*.012, (1./max(ee, .004))*.9 + uT*.25));
    float ripf = vn(vec2(px.x*.05, (1./max(ee, .004))*3.5 - uT*.4));
    refl *= .42 + .16*rip;
    float road = exp(-pow((px.x - W*.3)/(W*.16 + ee*W*.6), 2.)) * exp(-ee*7.);
    refl += vec3(1., .72, .5) * road * smoothstep(.55, .9, ripf) * .55 * (1. - uNight);
    col = mix(refl, vec3(.02, .025, .07), smoothstep(.0, .5, ee)*.75);
  }

  // comet, then the decks in front of it
  col += comet(px);
  vec4 c1 = deck(ray, 1. - uAlt, .75, mix(.46, .14, uClear), uNight);  // cumulus ceiling, parts as night falls
  col = col*(1. - c1.a) + c1.rgb;

  // horizon glow line, soft
  col += vec3(1., .7, .5) * exp(-abs(e)*60.) * .25 * (1. - uNight) * step(yh, H*1.2);
  col += (h21(px + fract(uT)) - .5) / 255.;
  gl_FragColor = vec4(col, 1.);
}`;

export function createSky(canvas: HTMLCanvasElement) {
  const g = fullscreen(canvas, frag, { uAlt: { value: 0 }, uPitch: { value: 0 }, uNight: { value: 0 }, uClear: { value: 0 } });
  return {
    size: g.size,
    render(t: number, s: SkyState) {
      g.uni.uAlt.value = s.alt; g.uni.uPitch.value = s.pitch; g.uni.uNight.value = s.night; g.uni.uClear.value = s.clear;
      g.render(t, s);
    },
  };
}
