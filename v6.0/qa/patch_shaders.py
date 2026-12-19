#!/usr/bin/env python3
# Remplace les deux shaders du passe lumière GPU (fsG, fsC) par des versions cinéma.
import sys

path = sys.argv[1]
text = open(path, encoding='utf-8').read()

FSG_NEW = r"""const fsG = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D T; uniform vec2 sun; uniform vec3 tint;
uniform float boost, energy, vis, asp, thr, gain, tm;
vec3 hl(vec2 q) {
  vec3 c = texture(T, q).rgb;
  return c * smoothstep(thr, thr + .35, dot(c, vec3(.3, .6, .1)));
}
float hash2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec3 acc = vec3(0.);
  // Rayons de soleil : marche jitterée (bruit) pour supprimer le banding.
  float j = hash2(uv * 713.7 + fract(tm)) - .5;
  vec2 d = (sun - uv) / 22.; vec2 p = uv + d * j; float w = 1.; vec3 sh = vec3(0.);
  for (int i = 0; i < 22; i++) { p += d; sh += hl(p) * w; w *= .93; }
  acc += sh / 22. * tint * 1.5 * vis * (.8 + .7 * energy);
  // Stries radiales de vitesse.
  vec2 c = uv - .5; vec3 st = vec3(0.);
  for (int i = 1; i <= 8; i++) st += hl(uv - c * float(i) * .038 * boost);
  acc += st / 8. * boost * 1.35;
  // Bloom doux (12 taps en spirale).
  vec3 b = vec3(0.);
  for (int i = 0; i < 12; i++) { float a = float(i) * 2.39996; float r = sqrt(float(i) + .5) * .011; b += hl(uv + vec2(cos(a) / asp, sin(a)) * r); }
  acc += b / 12. * .95;
  // Streak anamorphique horizontal à travers le soleil.
  vec3 ana = vec3(0.);
  for (int i = -6; i <= 6; i++) ana += hl(uv + vec2(float(i) * .018, 0.)) * (1. - abs(float(i)) / 7.);
  acc += ana / 7. * tint * .32 * vis;
  // Fantômes d'objectif le long de l'axe soleil → centre.
  vec2 gv = (.5 - uv) * .4; vec3 g = vec3(0.);
  for (int i = 1; i <= 4; i++) { vec2 q = uv + gv * float(i); float k = float(i); float wq = pow(clamp(1. - length(.5 - q) * 1.414, 0., 1.), 3.); g += hl(q) * wq * vec3(.6 + .1 * k, .9, 1.3 - .15 * k); }
  acc += g * .55 * (.6 + energy);
  o = vec4(acc * gain, 1.);
}`;"""

FSC_NEW = r"""const fsC = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D S, G; uniform vec2 px, hz; uniform float refl, ang, asp, tm, sharp;
uniform float ca, mb, haze, expo, grain; uniform vec3 grd;
float hash2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 aces(vec3 x) { return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main() {
  vec2 A = vec2(asp, 1.);
  vec2 d = vec2(cos(ang), sin(ang)), nn = vec2(-d.y, d.x);
  vec2 q0 = (uv - hz) * A;
  float h = dot(q0, nn);
  // Mirage thermique : distorsion au-dessus du sol, coupée loin du HUD.
  float hzMask = smoothstep(.42, .52, uv.y) * smoothstep(.88, .74, uv.y);
  float wob = sin(uv.y * 210. + tm * 2.1 + sin(uv.x * 37. + tm * 1.3) * 2.2) * .5 + sin(uv.y * 92. - tm * 1.7) * .5;
  vec2 uvh = uv + vec2(wob * .0022 * haze * hzMask, wob * .0011 * haze * hzMask);
  // Flou de mouvement radial (boost), masqué sur les zones de HUD.
  float mbMask = smoothstep(.12, .22, uv.y) * smoothstep(.9, .8, uv.y) * smoothstep(.03, .12, uv.x) * smoothstep(.97, .88, uv.x);
  float m = mb * mbMask;
  vec2 cc = uvh - .5;
  vec3 c = vec3(0.); float wsum = 0.;
  for (int i = 0; i < 6; i++) {
    float k = float(i) / 5.;
    float w = 1. - k * .55;
    c += texture(S, clamp(uvh - cc * k * m * .16, 0., 1.)).rgb * w;
    wsum += w;
  }
  c /= wsum;
  // Aberration chromatique radiale, plus forte sur les bords.
  float caR = ca * pow(length(cc) * 1.42, 2.);
  c.r = mix(c.r, texture(S, clamp(uvh + cc * caR, 0., 1.)).r, .85);
  c.b = mix(c.b, texture(S, clamp(uvh - cc * caR, 0., 1.)).b, .85);
  // Reflets par rayons sous l'horizon (sels miroirs, eau nocturne).
  if (refl > 0. && h < 0.) {
    float dist = -h;
    float wob2 = sin(uv.y * 240. + tm * 1.6) * .0096 * dist + sin(uv.y * 90. - tm) * .0008;
    vec3 rf = vec3(0.);
    for (int i = 0; i < 6; i++) {
      float j = float(i) / 5. - .5;
      vec2 r = (q0 - 2. * h * nn) / A + hz + vec2(wob2 + j * dist * .05, j * dist * .035);
      rf += texture(S, clamp(r, 0., 1.)).rgb;
    }
    rf /= 6.;
    float fr = refl * mix(.5, .12, smoothstep(0., .45, dist));
    c = mix(c, rf, fr);
  }
  // Netteté adaptative (conservée de la passe d'origine).
  vec3 n = texture(S, uvh + vec2(0., px.y)).rgb, s = texture(S, uvh - vec2(0., px.y)).rgb;
  vec3 e = texture(S, uvh + vec2(px.x, 0.)).rgb, w2 = texture(S, uvh - vec2(px.x, 0.)).rgb;
  vec3 mn = min(min(min(n, s), min(e, w2)), c), mx = max(max(max(n, s), max(e, w2)), c);
  c = clamp(c + (c - (n + s + e + w2) * .25) * sharp, mn, mx);
  // Passe lumière (rayons, stries, fantômes).
  c += texture(G, uv).rgb;
  // Étalonnage cinéma : exposition, courbe filmique ACES, teinte, contraste, saturation.
  c *= expo;
  c = aces(c);
  c = mix(c, c * grd, .35);
  c = mix(c, c * c * (3. - 2. * c), .18);
  c = mix(vec3(dot(c, vec3(.3, .6, .1))), c, 1.07);
  // Vignettage teinté (chaud sur les ombres).
  vec2 v = uv - .5;
  float vg = 1. - dot(v, v) * .52;
  c *= mix(vec3(.82, .86, .95), vec3(1.), vg);
  // Grain fin animé.
  c += (hash2(uv * 913.7 + fract(tm) * 61.7) - .5) * grain;
  o = vec4(clamp(c, 0., 1.), 1.);
}`;"""

def splice(text, start_marker, new):
    i = text.index(start_marker)
    j = text.index('`;', i)
    return text[:i] + new + text[j + 2:]

text = splice(text, 'const fsG = `', FSG_NEW)
text = splice(text, 'const fsC = `', FSC_NEW)
open(path, 'w', encoding='utf-8').write(text)
print('shaders remplacés OK')
