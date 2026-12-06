/**
 * shaders.ts — the R397 experience's GLSL registry (WebGL2 / GLSL ES 3.00).
 *
 * The plan's nine shader groups, as ten programs (portal and wanderSky are
 * separate programs in the same group):
 *   1 staticCharacterBase (the inverted hull and the hatched front share it)
 *   2 floatingFrame · 3 border · 4 portal + wanderSky · 5 antiGravityFloor
 *   6 waterHand · 7 gluiCursorBg · 8 scrollbarThumb · 9 composite
 *
 * Every shader is plain GLSL ES 3.00 — no Three.js, no preprocessor, no
 * external assets — so the experience chunk stays small and the programs can
 * be validated in Node by a static contract test and compiled against a fake
 * GL context.
 *
 * The engraving rules the sources encode (from the plan):
 *   · time freezes at 8 fps for the drawn jitter and at 18 fps for cloth;
 *   · the hull pass paints pure #000000, the front pass never goes below
 *     #121212 (18/255);
 *   · the hatch mask is a texture, not a sine, so the strokes read as ink.
 */

export type ShaderGroup =
  | 'staticCharacterBase'
  | 'floatingFrame'
  | 'border'
  | 'portal'
  | 'wanderSky'
  | 'antiGravityFloor'
  | 'waterHand'
  | 'gluiCursorBg'
  | 'scrollbarThumb'
  | 'composite';

export interface ShaderProgram {
  /** stable id — also the program's diagnostic name in compile errors */
  readonly id: ShaderGroup;
  /** the plan's group number (1..9); portal + wanderSky share group 4 */
  readonly group: number;
  /** uniforms the renderer must bind every frame (contract, validated) */
  readonly uniforms: readonly string[];
  readonly vertex: string;
  readonly fragment: string;
  /** true when the program consumes the hatch/atlas textures */
  readonly textured: boolean;
}

/** fullscreen-triangle vertex stage shared by every screen-space program */
export const SCREEN_VERT = `#version 300 es
precision highp float;
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const CHARACTER_VERT = `#version 300 es
precision highp float;
in vec3 aPos;
in vec3 aNormal;
in vec2 aUv;
uniform mat4 uViewProj;
uniform float uHull;
uniform float uLineWidth;
uniform float uTime;
out vec3 vNormal;
out vec2 vUv;
out vec3 vWorld;
void main() {
  vUv = aUv;
  vNormal = normalize(aNormal);
  // cloth breathes at 8 fps; the hull breathes with it so the outline tracks
  float breathe = sin(floor(uTime * 8.0) / 8.0) * 0.01;
  vec3 p = aPos + aNormal * (uHull * uLineWidth + breathe);
  vWorld = p;
  gl_Position = uViewProj * vec4(p, 1.0);
}`;

const CHARACTER_FRAG = `#version 300 es
precision highp float;
in vec3 vNormal;
in vec2 vUv;
in vec3 vWorld;
uniform vec3 uInk;
uniform vec3 uHullInk;
uniform vec3 uPaper;
uniform vec3 uTrack;
uniform vec3 uLightDir;
uniform vec2 uThreshold;
uniform float uHull;
uniform float uTime;
uniform float uUseAtlas;
uniform sampler2D uHatch;
uniform sampler2D uAtlas;
out vec4 outColor;

float aastep(float edge, float value) {
  float w = fwidth(value) * 0.7 + 1e-4;
  return smoothstep(edge - w, edge + w, value);
}

void main() {
  if (uHull > 0.5) { outColor = vec4(uHullInk, 1.0); return; }
  vec3 n = normalize(vNormal);
  float lighting = clamp(dot(n, normalize(uLightDir)) * 0.5 + 0.5, 0.0, 1.0);
  float step8 = floor(uTime * 8.0) / 8.0;
  float lines = texture(uHatch, vUv * 2.0 + vec2(-step8 * 0.05, 0.0)).r;
  float midTone = aastep(uThreshold.x, lighting + lines * 0.45);
  float highlight = aastep(uThreshold.y, lighting + lines * 0.1);
  float inkMask = 1.0 - midTone;
  vec3 color = mix(uPaper, uInk, inkMask);
  color = mix(color, uTrack, highlight * 0.18);
  if (uUseAtlas > 0.5) {
    // the face quadrant of the atlas, clipped to the head's uv band
    float face = 1.0 - texture(uAtlas, vUv).r;
    float head = step(0.55, vUv.y) * step(vUv.y, 0.98);
    color = mix(color, uInk, face * head * 0.9);
  }
  outColor = vec4(max(vec3(18.0 / 255.0), color), 1.0);
}`;

const FLOAT_FRAME_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform vec2 uPoint1;
uniform vec2 uPoint2;
uniform vec2 uPoint3;
uniform vec2 uPoint4;
uniform vec3 uFrameBase;
uniform vec3 uHullInk;
uniform float uDPR;
uniform float uTime;
uniform sampler2D uAtlas;
uniform vec4 uAtlasRect;
out vec4 outColor;

float isLeft(vec2 a, vec2 b, vec2 p) {
  return (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
}

void main() {
  vec2 p = vUv;
  float e1 = isLeft(uPoint1, uPoint2, p);
  float e2 = isLeft(uPoint2, uPoint3, p);
  float e3 = isLeft(uPoint3, uPoint4, p);
  float e4 = isLeft(uPoint4, uPoint1, p);
  float inside = step(0.0, e1) * step(0.0, e2) * step(0.0, e3) * step(0.0, e4)
               + step(0.0, -e1) * step(0.0, -e2) * step(0.0, -e3) * step(0.0, -e4);
  if (inside < 0.5) { discard; }
  float minEdge = min(min(abs(e1), abs(e2)), min(abs(e3), abs(e4)));
  float jitter = 0.0015 * sin(floor(uTime * 8.0) / 8.0 * 6.28318 + p.x * 40.0);
  float border = 1.0 - smoothstep(0.006 + jitter, 0.006 + jitter + 3.0 * uDPR * 0.0008, minEdge);
  vec2 auv = uAtlasRect.xy + p * uAtlasRect.zw;
  float detail = 1.0 - texture(uAtlas, auv).r;
  vec3 color = mix(uFrameBase, uHullInk, max(border, detail * 0.65));
  outColor = vec4(color, 1.0);
}`;

const BORDER_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform vec3 uInkStroke;
uniform vec2 uPad;
uniform float uTime;
uniform float uFadeTop;
out vec4 outColor;
void main() {
  vec2 p = vUv;
  float jitter = 0.002 * sin(floor(uTime * 8.0) / 8.0 * 6.28318);
  float edge = min(min(p.x, 1.0 - p.x) * uPad.x, min(p.y, 1.0 - p.y) * uPad.y);
  float line = 1.0 - smoothstep(0.004 + jitter, 0.006 + jitter, edge);
  float fade = 1.0 - smoothstep(0.0, max(uFadeTop, 1e-4), p.y) * step(0.001, uFadeTop);
  outColor = vec4(uInkStroke, line * mix(1.0, fade, 0.7));
}`;

const PORTAL_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform vec3 uCrimson;
uniform vec3 uInk;
uniform vec2 uCenter;
uniform float uTime;
out vec4 outColor;
void main() {
  vec2 p = vUv - uCenter;
  p.x *= 1.6;
  float r = length(p);
  float glow = exp(-r * 3.2) * (0.75 + 0.25 * sin(floor(uTime * 24.0) / 24.0 * 3.0));
  outColor = vec4(uCrimson, clamp(glow, 0.0, 1.0) * 0.85);
}`;

const WANDER_SKY_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform vec3 uInk;
uniform vec3 uPaper;
uniform float uTime;
uniform sampler2D uHatch;
out vec4 outColor;
void main() {
  float step24 = floor(uTime * 24.0) / 24.0;
  float wave = sin(vUv.x * 9.0 + step24 * 0.6) * 0.5 + 0.5;
  float hatch = texture(uHatch, vUv * vec2(3.0, 1.0) + vec2(step24 * 0.02, 0.0)).r;
  float fog = smoothstep(0.15, 0.95, vUv.y) * (wave * 0.45 + hatch * 0.55);
  vec3 color = mix(uInk, uPaper, fog * 0.30);
  outColor = vec4(color, 1.0);
}`;

const FLOOR_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform vec3 uTrack;
uniform vec3 uInk;
uniform float uTime;
uniform float uTile;
out vec4 outColor;
void main() {
  vec2 p = vUv - vec2(0.5, 0.35);
  float r = length(p * vec2(1.0, 1.9));
  float rings = sin(r * uTile - floor(uTime * 18.0) / 18.0 * 2.0) * 0.5 + 0.5;
  float orbit = smoothstep(0.75, 1.0, rings);
  vec3 color = mix(uInk, uTrack, orbit * 0.42);
  outColor = vec4(color, orbit * 0.42);
}`;

const WATER_HAND_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform vec3 uTrack;
uniform vec3 uInk;
uniform float uFill;
uniform float uTime;
out vec4 outColor;
void main() {
  float wave = sin(vUv.x * 18.0 + uTime) * 0.012 + sin(vUv.x * 7.0 - uTime * 0.7) * 0.02;
  float level = uFill + wave;
  float below = step(vUv.y, level);
  float lip = smoothstep(0.006, 0.0, abs(vUv.y - level));
  vec3 color = mix(uInk, uTrack, below * 0.9);
  color = mix(color, uTrack, lip);
  outColor = vec4(color, max(below * 0.9, lip));
}`;

const CURSOR_BG_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform vec2 uVelocity;
uniform vec3 uPaper;
uniform vec3 uHullInk;
uniform float uProgress;
uniform float uTime;
out vec4 outColor;
void main() {
  vec2 p = vUv - 0.5;
  float speed = length(uVelocity);
  float stretch = clamp(speed * 0.35, 0.0, 0.35);
  vec2 dir = speed > 1e-4 ? normalize(uVelocity) : vec2(0.0, 1.0);
  vec2 perp = vec2(-dir.y, dir.x);
  float along = dot(p, dir);
  float across = dot(p, perp);
  float d = length(vec2(along / (1.0 + stretch), across / (1.0 - stretch * 0.1)));
  float ring = smoothstep(0.006, 0.0, abs(d - 0.42));
  float jitter = 0.004 * sin(floor(uTime * 8.0) / 8.0 * 6.28318 + atan(p.y, p.x) * 3.0);
  float disc = 1.0 - smoothstep(0.40 + jitter, 0.44 + jitter, d);
  float progress = smoothstep(0.0, 0.02, uProgress) * step(d, 0.40) * step(0.40 - uProgress * 0.8, d);
  vec3 color = mix(uPaper, uHullInk, max(ring * 0.9, disc * 0.06));
  color = mix(color, uHullInk, progress * 0.55);
  outColor = vec4(color, 1.0);
}`;

const THUMB_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform float uScrollY;
uniform float uDelta;
uniform float uTime;
uniform vec3 uCrimson;
uniform vec3 uInkStroke;
uniform sampler2D uScene;
out vec4 outColor;
float parabola(float x, float k) { return pow(4.0 * x * (1.0 - x), k); }
void main() {
  float width = 0.10 + clamp(abs(uDelta) * 0.9, 0.0, 0.08);
  float taper = parabola(vUv.y, 0.7);
  float body = smoothstep(width * taper, width * taper - 0.01, abs(vUv.x - 0.5));
  float jitter = 0.006 * sin(floor(uTime * 8.0) / 8.0 * 6.28318 + vUv.y * 30.0);
  body = smoothstep(0.0, 1.0, body) * step(abs(vUv.x - 0.5), width * taper + jitter);
  vec3 scene = texture(uScene, vec2(0.06, uScrollY)).rgb;
  float luma = dot(scene, vec3(0.2126, 0.7152, 0.0722));
  vec3 color = luma < 0.35 ? uCrimson : uInkStroke;
  outColor = vec4(color, body);
}`;

const COMPOSITE_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uScene;
uniform sampler2D uNoise;
uniform float uScrollY;
uniform float uGrain;
out vec4 outColor;
void main() {
  vec2 suv = vUv;
  suv.y += uScrollY * 1.5;
  vec3 scene = texture(uScene, suv).rgb;
  float grain = texture(uNoise, fract(vUv * 6.0 + uScrollY)).r;
  vec3 printed = scene * (1.0 - grain * uGrain);
  outColor = vec4(printed, 1.0);
}`;

export const SHADERS: readonly ShaderProgram[] = [
  {
    id: 'staticCharacterBase',
    group: 1,
    uniforms: ['uViewProj','uHull','uLineWidth','uTime','uInk','uHullInk','uPaper','uTrack','uLightDir','uThreshold','uUseAtlas','uHatch','uAtlas'],
    vertex: CHARACTER_VERT,
    fragment: CHARACTER_FRAG,
    textured: true,
  },
  {
    id: 'floatingFrame',
    group: 2,
    uniforms: ['uPoint1','uPoint2','uPoint3','uPoint4','uFrameBase','uHullInk','uDPR','uTime','uAtlas','uAtlasRect'],
    vertex: SCREEN_VERT,
    fragment: FLOAT_FRAME_FRAG,
    textured: true,
  },
  {
    id: 'border',
    group: 3,
    uniforms: ['uInkStroke','uPad','uTime','uFadeTop'],
    vertex: SCREEN_VERT,
    fragment: BORDER_FRAG,
    textured: false,
  },
  {
    id: 'portal',
    group: 4,
    uniforms: ['uCrimson','uInk','uCenter','uTime'],
    vertex: SCREEN_VERT,
    fragment: PORTAL_FRAG,
    textured: false,
  },
  {
    id: 'wanderSky',
    group: 4,
    uniforms: ['uInk','uPaper','uTime','uHatch'],
    vertex: SCREEN_VERT,
    fragment: WANDER_SKY_FRAG,
    textured: true,
  },
  {
    id: 'antiGravityFloor',
    group: 5,
    uniforms: ['uTrack','uInk','uTime','uTile'],
    vertex: SCREEN_VERT,
    fragment: FLOOR_FRAG,
    textured: false,
  },
  {
    id: 'waterHand',
    group: 6,
    uniforms: ['uTrack','uInk','uFill','uTime'],
    vertex: SCREEN_VERT,
    fragment: WATER_HAND_FRAG,
    textured: false,
  },
  {
    id: 'gluiCursorBg',
    group: 7,
    uniforms: ['uVelocity','uPaper','uHullInk','uProgress','uTime'],
    vertex: SCREEN_VERT,
    fragment: CURSOR_BG_FRAG,
    textured: false,
  },
  {
    id: 'scrollbarThumb',
    group: 8,
    uniforms: ['uScrollY','uDelta','uTime','uCrimson','uInkStroke','uScene'],
    vertex: SCREEN_VERT,
    fragment: THUMB_FRAG,
    textured: true,
  },
  {
    id: 'composite',
    group: 9,
    uniforms: ['uScene','uNoise','uScrollY','uGrain'],
    vertex: SCREEN_VERT,
    fragment: COMPOSITE_FRAG,
    textured: true,
  },
] as const;

export const SHADER_GROUP_COUNT = 9;
export const SHADER_IDS = SHADERS.map((s) => s.id);
