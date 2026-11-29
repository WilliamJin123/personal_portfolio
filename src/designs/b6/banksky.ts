import * as THREE from 'three';
// above a dusk cloud sea: backlit cumulus banks receding to the horizon, the sun just under it, stars; camera tilts up on scroll
import { NOISE, SKY, COMET, fullscreen, type Comet } from './gl';

export interface SkyState extends Comet {
  pitch: number; // 0 level .. 1 looking up (horizon leaves the bottom)
  night: number; // 0 dusk .. 1 night
}

const frag = /* glsl */ `
precision highp float;
uniform vec2 uRes, uHz, uSun; uniform float uMob, uDpr, uT, uPitch, uNight;
varying vec2 vUv;
${NOISE}
${SKY}
${COMET}

float h11(float x){ return h21(vec2(x, 1.7)); }
// cumulus silhouette: max of round lobes per cell, lobes on lobes
float puff(float x){
  float s = 0., a = 1., tot = 0.;
  for(int i = 0; i < 3; i++){
    float c = floor(x), fr = fract(x), m = 0.;
    for(int j = -1; j <= 1; j++){
      float cc = c + float(j), r = .8 + .25*h11(cc + 7.); // r > half the spacing: lobes always overlap, no cliffs
      float d = fr - float(j) - .5 - (h11(cc + 3.) - .5)*.4;
      m = max(m, (.3 + .7*h11(cc))*sqrt(max(0., 1. - d*d/(r*r))));
    }
    s += a*m; tot += a; a *= .42; x = x*2.4 + 1.7;
  }
  return s/tot;
}

void main(){
  vec2 px = gl_FragCoord.xy / uDpr;
  float W = uRes.x/uDpr, H = uRes.y/uDpr;
  float f = H*mix(1.1, 1.6, uMob);
  float yh = H*(mix(uHz.x, uHz.y, uMob) - uPitch*1.2);   // horizon, css px from the bottom
  vec2 ray = vec2((px.x - W*.5)/f, (px.y - yh)/f);
  float e = ray.y, n = uNight;
  float sx = (px.x - W*mix(uSun.x, uSun.y, uMob))/f;        // azimuth from the set sun
  vec3 col;

  if(e > 0.){
    col = skyCol(e, n);
    col += vec3(1., .66, .42) * exp(-length(vec2(sx*.9, e*3.2))*5.) * .35 * (1. - n); // afterglow over the sun
    col += stars(px, smoothstep(.03, .3, e) * (.25 + .75*n));
    vec2 mb = vec2(px.x*.8 + px.y*.6, -px.x*.6 + px.y*.8);
    col += vec3(.36, .36, .56) * exp(-pow((mb.y - H*.55)/(H*.2), 2.)) * fbm3(mb*.004 + 7.) * .1 * n * smoothstep(.1, .5, e);
  } else {
    // cloud banks receding to the horizon, backlit by the sun just under it; far to near, nearer covers
    float ee = -e;
    col = mix(skyCol(.01, n)*.9, mix(vec3(.2, .14, .32), vec3(.03, .03, .08), n), smoothstep(.0, .05, ee));
    float sunK = exp(-abs(sx)*1.6);
    for(int k = 0; k < 6; k++){
      float z = float(k)/5., zz = z*z;
      float base = mix(.012, .4, zz), amp = mix(.016, .2, zz);
      float fx = ray.x*mix(10., 2.4, z) + float(k)*13.1 + uT*.006*(1. + 2.*z);
      float top = base - amp*puff(fx)*(.35 + .85*vn(vec2(fx*.22, float(k)*3.1)));
      float px2 = 1./f;                                  // one css px in ray units
      float a = smoothstep(top - px2, top + px2, ee);    // inside this bank
      if(a <= 0.) continue;
      float dt = (ee - top)/amp;                         // 0 at the silhouette, grows downward
      // inner lobes: a second, lower contour gives the bank volume
      float inner = base - amp*.5*puff(fx*1.6 + 11.);
      float ib = smoothstep(inner - px2, inner + px2, ee);
      float di = max(ee - inner, 0.)/amp;
      vec3 lit = mix(vec3(.94, .62, .68), vec3(.26, .22, .4), n);
      vec3 body = mix(vec3(.5, .36, .6), vec3(.08, .08, .18), n);
      vec3 deep = mix(vec3(.25, .18, .38), vec3(.03, .035, .09), n);
      vec3 c = mix(lit, body, smoothstep(.0, .5, dt));
      c = mix(c, deep, smoothstep(.4, 1.6, dt));
      c = mix(c, c*.82, ib*smoothstep(.0, .25, di));     // lower lobes sit in shade
      vec3 rimC = mix(vec3(1., .82, .58), vec3(.5, .5, .75), n);
      c += rimC * exp(-dt*mix(30., 14., z)) * mix(.55, 1.3, sunK) * (1. - .3*z);        // gold rim on the silhouette
      c += rimC * ib * exp(-di*24.) * .28 * mix(.5, 1., sunK);                           // and on the inner lobes
      c = mix(c, skyCol(.01, n)*.9, (1. - z)*.55*(1. - n*.5));                            // far banks melt into haze
      col = mix(col, c, a);
    }
    col += vec3(1., .72, .5) * exp(-length(vec2(sx*.7, ee*9.))*4.) * .25 * (1. - n); // sun glow over the far banks
  }

  col += comet(px);
  col += vec3(1., .74, .5) * exp(-abs(e)*70.) * .22 * (1. - n);    // soft horizon line
  col += (h21(px + fract(uT)) - .5) / 255.;
  gl_FragColor = vec4(col, 1.);
}`;

// hz: horizon height as a fraction of H from the bottom [desktop, phone]; sun: sun x as a fraction of W [desktop, phone]
export function createSky(canvas: HTMLCanvasElement, hz: [number, number], sun: [number, number]) {
  const g = fullscreen(canvas, frag, { uPitch: { value: 0 }, uNight: { value: 0 }, uHz: { value: new THREE.Vector2(...hz) }, uSun: { value: new THREE.Vector2(...sun) } });
  return {
    size: g.size,
    render(t: number, s: SkyState) {
      g.uni.uPitch.value = s.pitch; g.uni.uNight.value = s.night;
      g.render(t, s);
    },
  };
}
