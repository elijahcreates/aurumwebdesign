// Silk ribbon hero: a real-time Three.js (WebGL2) scene, written for Aurum.
// A long, thick strip of silk is lifted by slowly drifting noise, curled by three twists and
// viewed straight on. Colour comes from a palette we paint here in code; fine fibres run
// down its length, and folds that turn away from the viewer catch a soft glow. A last pass
// adds a whisper of rotational blur at the top and bottom and a very light grain.
import * as THREE from "./vendor/three.module.min.js";

const canvas = document.querySelector("canvas.folds");
const hero = canvas && canvas.parentElement;

// ---- knobs (design units: the art is laid out on a 1180 × 706.6 frame, 1 unit = 1 px at that size)
const FRAME_W = 1180, FRAME_H = 706.6;
const K = {
  lift: -7.821, liftFreqX: 0.0058, liftFreqZ: 0.016,    // noise lift along the strip's normal
  drift0: 1.4, drift: 0.04,                              // noise offset at start, and per second
  twistA: [0.41, 0.70], twistB: [-0.65, 3.63], twistC: [-0.58, 3.95], // [angle, falloff power]
  fibre: 0.24, fibreFreq: 600, fibreBlueCut: 0.9, fibreEdgePow: 3,
  glow: 1.98, glowPow: 0.806, glowRamp: 0.834, glowLift: 0.25,
  blurAngle: 0.02, blurTaps: 6, grain: 1.1,
};

// the palette, painted on a 2D canvas: u runs round the strip (front face 0–0.48, rim at 0.5,
// back face 0.52–1), v runs along it. On screen the broad sheet shows u ≈ 0–0.35 and the
// ribbon on the right shows the back face. A light, widely spaced base wash, then large
// translucent clouds of colour laid over it with a heavy blur, so every hue melts into the next.
const WASH = [
  // [u, colour] — lavender, peach, orange, rose and violet; no two strong hues side by side
  [0.00, "#a6b4ff"], [0.035, "#c0a8ff"], [0.07, "#ffa860"], [0.10, "#ff9426"], [0.18, "#ff8a1c"],
  [0.25, "#ff8a3a"], [0.31, "#ff7a8a"], [0.38, "#ff62b4"], [0.45, "#e070dc"], [0.50, "#ffcdb6"], [0.56, "#ffa46a"], [0.65, "#ff887e"],
  [0.74, "#ff72b6"], [0.84, "#bd7af2"], [0.93, "#8e6ef2"], [1.00, "#7a5ef0"],
];
const CLOUDS = [
  // [u, v, radius, colour, opacity] — big, soft and overlapping
  [0.11, 0.85, 0.24, "#ffa040", 0.40], [0.18, 0.50, 0.28, "#ff8418", 0.50], [0.26, 0.80, 0.26, "#ff8a50", 0.35],
  [0.02, 0.30, 0.12, "#a8b8ff", 0.50], [0.33, 0.30, 0.28, "#f478c0", 0.40], [0.22, 0.10, 0.26, "#ff9a4a", 0.40],
  [0.40, 0.65, 0.24, "#d68ae8", 0.35], [0.58, 0.75, 0.30, "#ffb68c", 0.45], [0.70, 0.35, 0.28, "#ff7cb0", 0.40],
  [0.80, 0.85, 0.26, "#c884ee", 0.40], [0.90, 0.40, 0.30, "#8a6ef4", 0.45], [0.64, 0.05, 0.26, "#ff9a6a", 0.35],
];

// separable box blur, three passes ≈ a gaussian; done by hand so it looks the same in every browser
function softBlur(img, w, h, r, passes) {
  const d = img.data, tmp = new Float32Array(w * h * 4), src = new Float32Array(d);
  const run = (from, to, len, stride, lines, lineStride) => {
    for (let l = 0; l < lines; l++) {
      const base = l * lineStride;
      for (let ch = 0; ch < 4; ch++) {
        let acc = 0;
        for (let k = -r; k <= r; k++) acc += from[base + Math.min(Math.max(k, 0), len - 1) * stride + ch];
        for (let i = 0; i < len; i++) {
          to[base + i * stride + ch] = acc / (2 * r + 1);
          const add = Math.min(i + r + 1, len - 1), sub = Math.max(i - r, 0);
          acc += from[base + add * stride + ch] - from[base + sub * stride + ch];
        }
      }
    }
  };
  for (let p = 0; p < passes; p++) { run(src, tmp, w, 4, h, w * 4); run(tmp, src, h, w * 4, w, 4); }
  for (let i = 0; i < d.length; i++) d[i] = src[i];
}

function paintPalette() {
  const S = 512, c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d");
  const lin = g.createLinearGradient(0, 0, S, 0);
  for (const [u, col] of WASH) lin.addColorStop(u, col);
  g.fillStyle = lin; g.fillRect(0, 0, S, S);
  for (const [u, v, r, col, a] of CLOUDS) {
    for (const dv of [-1, 0, 1]) {
      const x = u * S, y = (1 - v) * S + dv * S, rad = r * S;
      const grd = g.createRadialGradient(x, y, 0, x, y, rad);
      grd.addColorStop(0, col); grd.addColorStop(0.55, col + "88"); grd.addColorStop(1, col + "00");
      g.globalAlpha = a; g.fillStyle = grd; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
    }
  }
  g.globalAlpha = 1;
  const img = g.getImageData(0, 0, S, S);
  softBlur(img, S, S, 14, 3);
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  return t;
}

// the strip: 400 long (x), 188 wide (z), 8 thick (y). Each of the 257 rows walks round the
// cross-section — along the front face, round the rounded rim, back along the rear face.
function stripGeometry() {
  const ROWS = 257, AROUND = 129, LEN = 400, Z0 = -100, Z1 = 88, R = 4;
  const flat = Z1 - Z0, rim = Math.PI * R, total = 2 * flat + rim;
  const pos = new Float32Array(ROWS * AROUND * 3), uv = new Float32Array(ROWS * AROUND * 2);
  for (let r = 0; r < ROWS; r++) {
    const x = LEN / 2 - (LEN * r) / (ROWS - 1), v = 1 - r / (ROWS - 1);
    for (let a = 0; a < AROUND; a++) {
      const u = a / (AROUND - 1), s = u * total;
      let y, z;
      if (s <= flat) { y = R; z = Z0 + s; }
      else if (s <= flat + rim) { const th = (s - flat) / R; y = R * Math.cos(th); z = Z1 + R * Math.sin(th); }
      else { y = -R; z = Z1 - (s - flat - rim); }
      const i = r * AROUND + a;
      pos.set([x, y, z], i * 3); uv.set([u, v], i * 2);
    }
  }
  const idx = new Uint16Array((ROWS - 1) * (AROUND - 1) * 6);
  let k = 0;
  for (let r = 0; r < ROWS - 1; r++) for (let a = 0; a < AROUND - 1; a++) {
    const i = r * AROUND + a, j = i + AROUND;
    idx.set([i, j, i + 1, i + 1, j, j + 1], k); k += 6;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  return geo;
}

// shared noise: 2D simplex with an integer hash for the gradient directions
const NOISE = /* glsl */ `
uint mixBits(uvec2 q) {
  uint h = q.x * 0x9E3779B1u ^ (q.y + 0x7F4A7C15u) * 0x85EBCA77u;
  h ^= h >> 15; h *= 0x2C1B3C6Du; h ^= h >> 12; h *= 0x297A2D39u; h ^= h >> 15;
  return h;
}
vec2 dirAt(vec2 cell) {
  float a = float(mixBits(uvec2(ivec2(cell)))) * (6.28318530718 / 4294967296.0);
  return vec2(cos(a), sin(a));
}
float silkNoise(vec2 p) {
  const float SKEW = 0.36602540378, UNSKEW = 0.21132486540;
  vec2 cell = floor(p + (p.x + p.y) * SKEW);
  vec2 d0 = p - cell + (cell.x + cell.y) * UNSKEW;
  vec2 step1 = d0.x > d0.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec2 d1 = d0 - step1 + UNSKEW, d2 = d0 - 1.0 + 2.0 * UNSKEW;
  vec3 w = max(0.5 - vec3(dot(d0, d0), dot(d1, d1), dot(d2, d2)), 0.0);
  w *= w; w *= w;
  vec3 g = vec3(dot(d0, dirAt(cell)), dot(d1, dirAt(cell + step1)), dot(d2, dirAt(cell + 1.0)));
  return 70.0 * dot(w, g);
}`;

const VERT = /* glsl */ `
precision highp float;
precision highp int;
in vec3 position;
in vec2 uv;
uniform mat4 modelViewMatrix, projectionMatrix;
uniform float uDrift;
uniform vec3 uLift;                 // amount, x frequency, z frequency
uniform vec2 uTwA, uTwB, uTwC;      // angle, falloff power
out vec2 vUv;
${NOISE}
// 1 at t = 0, fading to nothing by t = 1; higher powers hold on longer, then drop faster
float falloff(float t, float n) { return exp2(-exp2(n) * pow(t, n)); }
vec3 turn(vec3 p, vec3 axis, float ang) {
  axis = normalize(axis);
  float c = cos(ang), s = sin(ang);
  return p * c + cross(axis, p) * s + axis * dot(axis, p) * (1.0 - c);
}
void main() {
  vUv = uv;
  vec3 p = position;
  p.y += uLift.x * silkNoise(vec2(p.x * uLift.y + uDrift, p.z * uLift.z + uDrift));
  p = turn(p, vec3(1.0, 0.0, 1.0), uTwA.x * falloff(uv.x, uTwA.y));
  p = turn(p, vec3(0.0, 1.0, 1.0), uTwB.x * falloff(uv.y, uTwB.y));
  p = turn(p, vec3(1.0, 0.0, 1.0), uTwC.x * falloff(uv.y, uTwC.y));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;

const FRAG = /* glsl */ `
precision highp float;
precision highp int;
in vec2 vUv;
uniform sampler2D uPalette;
uniform vec4 uFibre;       // strength, frequency, blue cut, edge power
uniform vec4 uGlow;        // gain, power, ramp, lift
uniform float uDevToFrame; // device pixels -> frame units (to keep the glow size-independent)
out vec4 outColor;
${NOISE}
void main() {
  vec3 col = texture(uPalette, vUv).rgb;

  // the glow: how fast v moves per frame unit down the screen. Where the silk turns away or
  // folds over, v slows or reverses and the surface lifts toward white.
  float g = dFdy(vUv.y) * uDevToFrame * ${FRAME_H.toFixed(1)} * uGlow.x;
  g = clamp(g * 0.5 + 0.5, 0.0, 1.0);
  g = smoothstep(0.0, uGlow.z, pow(g, uGlow.y));

  // fibres: very fine noise across the strip, barely changing along it; the spacing and the
  // stretch wander with a slow noise. Faded where they would be finer than a pixel.
  float wander = silkNoise(vec2(vUv.x * 0.1, vUv.y * 0.5));
  float freq = uFibre.y * (1.0 + 0.5 * wander);
  vec2 fp = vec2(vUv.x * freq, vUv.y * 4.0 * wander);
  float threads = silkNoise(fp) * 0.5 + 0.5;
  float fine = 1.0 - smoothstep(0.45, 0.9, fwidth(fp.x));
  float edges = 1.0 - 0.65 * pow(4.0 * vUv.x * (1.0 - vUv.x), uFibre.w);  // strongest near the edges, never gone
  col += threads * uFibre.x * (1.0 - col.b * uFibre.z) * g * edges * fine;

  col += (1.0 - g) * uGlow.w;
  // the strip's open long edges (u = 0 and u = 1) fade over about a pixel, so a moving edge
  // glides instead of stepping from one anti-aliasing sample to the next
  float aw = fwidth(vUv.x) * 1.2 + 1e-6;
  float alpha = smoothstep(0.0, aw, vUv.x) * smoothstep(0.0, aw, 1.0 - vUv.x);
  col = clamp(col, 0.0, 1.0);
  if (any(isnan(col))) col = vec3(1.0, 0.6, 0.5);         // never let a bad value reach the screen
  outColor = vec4(col * alpha, alpha);
}`;

const POST_VERT = /* glsl */ `
in vec3 position;
out vec2 vSt;
void main() { vSt = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const POST_FRAG = /* glsl */ `
precision highp float;
in vec2 vSt;
uniform sampler2D uScene;
uniform vec2 uSize;        // canvas size in device px
uniform vec2 uPivot;       // frame centre in device px
uniform vec2 uFrameY;      // frame bottom and top in device px (for the blur band)
uniform float uAngle, uGrain;
uniform int uTaps;
out vec4 outColor;
float dither(vec2 px) {
  uvec2 q = uvec2(max(floor(px), 0.0));
  uint h = q.x * 0x8DA6B343u ^ q.y * 0xD8163841u;
  h ^= h >> 13; h *= 0x5BD1E995u; h ^= h >> 15;
  return float(h & 0xFFFFu) / 65535.0;
}
void main() {
  vec2 px = vSt * uSize;
  vec4 sharp = texture(uScene, vSt);
  vec4 soft = vec4(0.0);
  float step = uAngle / float(uTaps), c = cos(step), s = sin(step);
  vec2 d = px - uPivot;
  for (int i = 0; i < 16; i++) {
    if (i >= uTaps) break;
    soft += texture(uScene, (uPivot + d) / uSize);
    d = vec2(c * d.x - s * d.y, s * d.x + c * d.y);
  }
  soft /= float(uTaps);
  float y = clamp((px.y - uFrameY.x) / (uFrameY.y - uFrameY.x), 0.0, 1.0);
  float keep = smoothstep(0.0, 0.7, y) - smoothstep(0.2, 1.0, y);
  vec4 col = mix(soft, sharp, keep);
  col.rgb += mix(1.0, -1.0, dither(px)) * uGrain * (4.0 / 255.0) * col.a;
  if (any(isnan(col))) col = sharp;
  outColor = vec4(clamp(min(col.rgb, vec3(col.a)), 0.0, 1.0), clamp(col.a, 0.0, 1.0));
}`;

function start() {
  if (!canvas) return;
  let reduce = false;
  try { reduce = matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, premultipliedAlpha: true,
      powerPreference: "high-performance", preserveDrawingBuffer: !!window.__foldsManual });
    if (!renderer.capabilities.isWebGL2) throw new Error("WebGL2 needed");
  } catch (e) { canvas.classList.add("folds-fallback"); return; }
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-590, 590, 353.3, -353.3, 1, 10000);
  const material = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide,
    transparent: true, premultipliedAlpha: true,
    uniforms: {
      uDrift: { value: K.drift0 },
      uLift: { value: new THREE.Vector3(K.lift, K.liftFreqX, K.liftFreqZ) },
      uTwA: { value: new THREE.Vector2(...K.twistA) }, uTwB: { value: new THREE.Vector2(...K.twistB) },
      uTwC: { value: new THREE.Vector2(...K.twistC) },
      uPalette: { value: paintPalette() },
      uFibre: { value: new THREE.Vector4(K.fibre, K.fibreFreq, K.fibreBlueCut, K.fibreEdgePow) },
      uGlow: { value: new THREE.Vector4(K.glow, K.glowPow, K.glowRamp, K.glowLift) },
      uDevToFrame: { value: 1 },
    },
  });
  const strip = new THREE.Mesh(stripGeometry(), material);
  // pose: stretched (9, 8, 5) along its own axes, turned, and set low and right in the frame
  strip.matrixAutoUpdate = false;
  strip.matrix.set(
    -0.865, -7.891, -0.666, 525.117,
     7.107, -1.257,  2.965, -301.7,
    -5.453, -0.386,  3.970, -5001.6,
     0, 0, 0, 1);
  strip.frustumCulled = false;
  scene.add(strip);

  const target = new THREE.WebGLRenderTarget(1, 1, { samples: 4, type: THREE.UnsignedByteType, depthBuffer: true });
  const post = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: POST_VERT, fragmentShader: POST_FRAG, depthTest: false, depthWrite: false,
    uniforms: {
      uScene: { value: target.texture }, uSize: { value: new THREE.Vector2() }, uPivot: { value: new THREE.Vector2() },
      uFrameY: { value: new THREE.Vector2() }, uAngle: { value: K.blurAngle }, uGrain: { value: K.grain }, uTaps: { value: K.blurTaps },
    },
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post);
  quad.frustumCulled = false;
  const postScene = new THREE.Scene(); postScene.add(quad);
  const postCam = new THREE.Camera();

  let cw = 0, ch = 0, hc = 0, last = 0;
  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const mobile = w < 760;
    const ref = hero.querySelector(mobile ? "h1" : ".strip");
    const top = hero.getBoundingClientRect().top;
    const r = ref ? ref.getBoundingClientRect() : null;
    let want = r ? Math.min(h, r.bottom - top + (mobile ? 18 : 0)) : h * 0.92;
    if (window.__foldsHC) want = window.__foldsHC;
    if (w === cw && h === ch && Math.abs(want - hc) < 1) return;
    cw = w; ch = h; hc = want;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    target.setSize(Math.round(w * dpr), Math.round(h * dpr));
    // the frame's bottom sits on the hero's line (hc) and its right edge on the canvas edge
    const k = hc / FRAME_H;
    camera.left = FRAME_W / 2 - w / k; camera.right = FRAME_W / 2;
    camera.top = FRAME_H / 2; camera.bottom = FRAME_H / 2 - h / k;
    camera.updateProjectionMatrix();
    material.uniforms.uDevToFrame.value = k * dpr;
    const W = w * dpr, H = h * dpr, frameLeft = W - FRAME_W * k * dpr;
    post.uniforms.uSize.value.set(W, H);
    post.uniforms.uPivot.value.set(frameLeft + FRAME_W * k * dpr / 2, H - hc * dpr / 2);
    post.uniforms.uFrameY.value.set(H - hc * dpr, H);
    renderer.setScissor(0, h - hc, w, hc);              // nothing below the hero's line
    render(last);
  };

  // t: seconds of animation. The drift never wraps, so the motion never repeats or jumps.
  function render(t) {
    last = t;
    material.uniforms.uDrift.value = K.drift0 + K.drift * t;
    renderer.setScissorTest(false);
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.clear();
    renderer.setScissorTest(true);
    renderer.render(postScene, postCam);
  }
  window.__folds = { draw: render, drawAt: render, renderer, material };

  resize();
  addEventListener("resize", resize);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(resize);
  if (window.__foldsManual) return;

  let visible = true;
  if ("IntersectionObserver" in window) new IntersectionObserver((e) => { visible = e[0].isIntersecting; }).observe(canvas);
  // the clock only runs while the hero is on screen, so the silk never jumps when you scroll back
  let prev = null, clock = 0;
  const loop = (now) => {
    if (visible && !document.hidden) {
      if (prev !== null) clock += Math.min(now - prev, 100) / 1000;
      render(clock);
      prev = now;
    } else prev = null;
    requestAnimationFrame(loop);
  };
  if (reduce) render(0); else requestAnimationFrame(loop);
}

start();
