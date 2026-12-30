// One small lighting model for everything: neon light computed once per corner, plus torches, shots and fire.
export const TORCHES = 7; // six people and somebody found on the way
export const LAMPS = 10;
export const FIRES = 3;

export const vertex = /* glsl */ `
#if defined(FIGURE)
  uniform float uWalk, uLean, uHit, uTime, uSeed;
  uniform vec4 uArms; // right arm, left arm, elbows, one foot ahead of the other
  uniform vec4 uBend; // bent back, head forward, head on one side, height of the body
  attribute float arm; // 0 body, 1 arm
  attribute vec3 front; // place on the painting, and how much the surface faces it
  varying vec3 vFront;
#elif !defined(FLAT)
  attribute vec4 light;
#endif
varying vec3 vWorld, vNormal;
varying vec2 vUv;
varying vec4 vLight;
#ifdef FIGURE
  varying float vHigh;
  /** Turns a point and its normal in the plane of two axes, around a point of that plane. */
  void turn(inout vec2 p, inout vec2 n, vec2 around, float angle) {
    float c = cos(angle), s = sin(angle);
    mat2 m = mat2(c, s, -s, c);
    p = around + m * (p - around);
    n = m * n;
  }
#endif
void main() {
  vUv = uv;
  vec3 bent = normal;
  vec3 p = position;
  #ifdef FIGURE
    // The models have no skeleton: legs swing under the hips, the body sways and leans.
    float tall = uBend.w, y = p.y / tall;
    vHigh = y;
    // Forearms, then whole arms, then the head, then the back: each one carries the ones before.
    float raise = (p.x < 0.0 ? uArms.x : uArms.y) + uLean * 0.3 + sin(uTime * 1.3 + uSeed + p.x * 3.0) * 0.05;
    float bends = step(0.001, uArms.z);
    turn(p.yz, bent.yz, vec2(0.62 * tall, 0.0), -arm * smoothstep(0.67, 0.57, y) * (uArms.z + uLean * 0.3) * bends);
    turn(p.yz, bent.yz, vec2(0.80 * tall, 0.0), -arm * raise * bends);
    float head = smoothstep(0.82, 0.88, y);
    turn(p.xy, bent.xy, vec2(0.0, 0.84 * tall), head * uBend.z * (1.0 + 0.25 * sin(uTime * 0.7 + uSeed)));
    turn(p.yz, bent.yz, vec2(0.84 * tall, 0.0), head * uBend.y);
    turn(p.yz, bent.yz, vec2(0.48 * tall, 0.0), smoothstep(0.42, 0.85, y) * uBend.x);
    p.z += sign(p.x) * smoothstep(0.48, 0.0, y) * uArms.w;
    float leg = smoothstep(0.52, 0.0, p.y);
    p.z += sin(uTime * 11.0) * sign(p.x) * leg * 0.2 * uWalk;
    p.y += abs(cos(uTime * 11.0)) * 0.02 * uWalk;
    float up = max(p.y, 0.0);
    p.x += (sin(uTime * 0.9 + uSeed) * 0.012 + sin(uTime * 5.5) * 0.03 * uWalk) * up;
    p.z += uLean * up * up * 0.35;
    // Now and then a copy twitches.
    p.x += step(0.985, sin(uTime * 1.7 + uSeed * 3.0)) * sin(uTime * 60.0) * 0.012 * up * uHit;
    vLight = vec4(0.0);
    vFront = front;
  #elif defined(FLAT)
    vLight = vec4(0.0);
  #else
    vLight = light;
  #endif
  vec4 world = modelMatrix * vec4(p, 1.0);
  vWorld = world.xyz;
  vNormal = normalize(mat3(modelMatrix) * bent);
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

export const fragment = /* glsl */ `
precision highp float;
#ifdef FIGURE
  #define FLOOD 0.12
#else
  #define FLOOD 0.35
#endif
uniform sampler2D map;
uniform vec3 uTorchAt[${TORCHES}], uTorchTo[${TORCHES}];
uniform float uTorchOn[${TORCHES}];
uniform vec4 uLamp[${LAMPS}]; // x, z, half length along x (or minus along z), power
uniform vec3 uLampColor[${LAMPS}];
uniform vec4 uFire[${FIRES}];
uniform vec3 uFlashAt, uTint, uAir;
uniform float uTorch, uFlash, uFlicker, uFog, uWet, uGlow, uCeiling, uExposure, uTime;
varying vec3 vWorld, vNormal;
varying vec2 vUv;
varying vec4 vLight;
#ifdef FIGURE
  uniform vec3 uAround;
  uniform float uFade, uHit, uGrim;
  varying float vHigh;
  uniform vec3 uBack;
  uniform sampler2D uFront;
  varying vec3 vFront;
#endif
void main() {
  vec4 texel = texture2D(map, vUv);
  #ifdef FIGURE
    // High up the copies have a skin of stone; it wears off floor after floor.
    float high = max(texel.r, max(texel.g, texel.b)), low = min(texel.r, min(texel.g, texel.b));
    if (texel.r > texel.b && high - low < 0.55 * high) texel.rgb = mix(texel.rgb, vec3(dot(texel.rgb, vec3(0.3, 0.59, 0.11)) * 0.85), uHit);
    // The modeller makes the colours too dark: the back of the body gets them back.
    texel.rgb = pow(texel.rgb, vec3(0.62)) * uBack;
    // The front of the body shows the painting it was made from.
    vec4 seen = texture2D(uFront, vFront.xy);
    texel.rgb = mix(texel.rgb, seen.rgb, smoothstep(-0.02, 0.22, vFront.z) * smoothstep(0.5, 0.95, seen.a));
    if (uGrim > 0.0) {
      // The copies are not clean: duller colours, and dirt that climbs from the ground.
      texel.rgb = mix(texel.rgb, vec3(dot(texel.rgb, vec3(0.3, 0.59, 0.11))), 0.28 * uGrim);
      vec2 d = vFront.xy * vec2(7.0, 11.0);
      float dirt = sin(d.x * 2.3 + sin(d.y * 1.7) * 2.0) * sin(d.y * 1.9 + sin(d.x * 2.9) * 1.6) * 0.5 + 0.5;
      texel.rgb *= 1.0 - uGrim * (0.10 + 0.30 * dirt * smoothstep(0.95, 0.1, vHigh));
    }
  #endif
  vec3 paint = texel.rgb * texel.rgb * uTint;
  vec3 n = normalize(vNormal);
  vec3 toEye = cameraPosition - vWorld;
  float far = length(toEye);
  #ifdef FIGURE
    if (texel.a < 0.4) discard;
    // The dark lines of the painting become folds that catch the light.
    vec3 px = dFdx(vWorld), py = dFdy(vWorld), r1 = cross(py, n), r2 = cross(n, px);
    float tone = dot(texel.rgb, vec3(0.33)), det = dot(px, r1);
    n = normalize(abs(det) * n - 0.02 * sign(det) * (dFdx(tone) * r1 + dFdy(tone) * r2) + n * 1e-9);
    // The neon falls from above and from one side; the other side and the legs stay in the dark.
    vec3 seenFrom = toEye / far, neon = normalize(vec3(0.0, 0.85, 0.0) + 0.55 * seenFrom + 0.75 * vec3(-seenFrom.z, 0.0, seenFrom.x));
    vec3 light = uAround * (0.34 + 0.16 * n.y + 1.05 * pow(max(dot(n, neon), 0.0), 1.2)) * mix(0.55, 1.0, smoothstep(0.0, 0.55, vHigh));
    // The back has no painted shadows: a light from above and beside the viewer gives it its volume.
    float back = smoothstep(0.1, -0.3, vFront.z);
    vec3 key = normalize(seenFrom + vec3(0.0, 0.7, 0.0) + 1.1 * vec3(seenFrom.z, 0.0, -seenFrom.x));
    light = mix(light, uAround * (0.3 + 0.25 * n.y) + max(uAround * 1.3, vec3(0.62, 0.62, 0.58)) * pow(max(dot(n, key), 0.0), 1.4), back);
    float rim = pow(1.0 - abs(dot(n, toEye / far)), 3.0);
    light += uAround * rim * 0.9;
  #else
    vec3 light = vLight.rgb + vec3(0.75, 0.95, 1.0) * vLight.a * uFlicker;
  #endif
  for (int i = 0; i < ${TORCHES}; i++) {
    if (uTorchOn[i] <= 0.0) continue;
    vec3 d = vWorld - uTorchAt[i];
    float l = max(length(d), 0.05);
    float beam = smoothstep(0.80, 0.985, dot(d / l, uTorchTo[i]));
    light += vec3(1.0, 0.93, 0.8) * beam * uTorchOn[i] * uTorch * (FLOOD + (1.0 - FLOOD) * max(dot(n, -d / l), 0.0)) / (0.5 + 0.1 * l * l);
  }
  for (int i = 0; i < ${FIRES}; i++) {
    if (uFire[i].w <= 0.0) continue;
    float l = distance(vWorld, uFire[i].xyz);
    light += vec3(1.0, 0.36, 0.08) * uFire[i].w * (0.85 + 0.15 * sin(uTime * 17.0 + float(i) * 2.0)) * 1.5 / (0.8 + l * l);
  }
  if (uFlash > 0.0) { float l = distance(vWorld, uFlashAt); light += vec3(1.0, 0.8, 0.5) * uFlash * 5.0 / (0.6 + l * l); }
  vec3 color = paint * light + paint * uGlow;
  if (uWet > 0.0) {
    // The wet floor mirrors the lamps: where does the look, once bounced, meet the ceiling?
    vec3 r = reflect(-toEye / far, vec3(0.0, 1.0, 0.0));
    vec2 hit = vWorld.xz + r.xz * (uCeiling / max(r.y, 0.02));
    float dull = 0.10 + 0.35 * (1.0 - r.y);
    float grain = 0.45 + 0.9 * dot(texel.rgb, vec3(0.33));
    for (int i = 0; i < ${LAMPS}; i++) {
      if (uLamp[i].w <= 0.0) continue;
      vec2 size = uLamp[i].z > 0.0 ? vec2(uLamp[i].z, 0.07) : vec2(0.07, -uLamp[i].z);
      vec2 away = max(abs(hit - uLamp[i].xy) - size, 0.0);
      color += uLampColor[i] * uLamp[i].w * exp(-dot(away, away) / (dull * dull)) * uWet * grain * (0.25 + 0.75 * pow(1.0 - r.y, 2.0));
    }
  }
  if (uFog > 0.0) color = mix(color, uAir, 1.0 - exp(-far * far * uFog));
  color = vec3(1.0) - exp(-color * uExposure);
  #ifdef FIGURE
    gl_FragColor = vec4(sqrt(color), uFade);
  #else
    gl_FragColor = vec4(sqrt(color), 1.0);
  #endif
}`;

export const fireVertex = /* glsl */ `
varying vec2 vUv; varying vec3 vWorld;
void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
export const fireFragment = /* glsl */ `
precision highp float;
uniform float uTime; varying vec2 vUv; varying vec3 vWorld;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec2 p = vec2(vUv.x * 3.0 + vWorld.x * 3.1 + vWorld.z * 1.7, vUv.y * 2.4 - uTime * 2.6);
  float n = noise(p) * 0.62 + noise(p * 2.3) * 0.38;
  float edge = 1.0 - pow(abs(vUv.x * 2.0 - 1.0), 2.5);
  float heat = smoothstep(0.0, 0.55, n * edge * 1.5 - vUv.y * 1.05);
  gl_FragColor = vec4(mix(vec3(0.62, 0.07, 0.0), vec3(0.85, 0.42, 0.08), heat * heat) * heat, heat * 0.55);
}`;
