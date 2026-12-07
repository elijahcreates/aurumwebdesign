// Folded silk (written from scratch), drawn on the GPU. One sheet with a slanted left edge
// runs across the hero; on the right it curls over on itself, and the curled part is the
// ribbon in front, showing the silk's other side. A second sheet glows behind on the far
// right. Every edge sways on slow overlapping waves that never repeat, so the motion simply
// keeps flowing forward: no loop, no turnaround.
(() => {
  "use strict";
  const canvas = document.querySelector("canvas.folds");
  if (!canvas) return;
  let reduce = false;
  try { reduce = matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
  const gl = canvas.getContext("webgl", { antialias: false, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: !!window.__foldsManual });
  if (!gl) { canvas.classList.add("folds-fallback"); return; }

  const VERT = "attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }";
  const FRAG = `
precision highp float;
uniform vec2 res;   // canvas size in device pixels
uniform float t;    // seconds
uniform float hc;   // bottom edge, device pixels from the top
uniform vec2 amap;  // art x = amap.x + amap.y * (px / res.x)
uniform float pxs;  // device pixels per css pixel
const float PI = 3.14159265;

float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
// a colour that changes down the hero: values at rows 50, 120, 250, 350 and 450
vec3 rows5(float Y, vec3 a, vec3 b, vec3 c, vec3 d, vec3 e){
  vec3 r = mix(a, b, smoothstep(50.0, 120.0, Y));
  r = mix(r, c, smoothstep(120.0, 250.0, Y));
  r = mix(r, d, smoothstep(250.0, 350.0, Y));
  return mix(r, e, smoothstep(350.0, 450.0, Y));
}

// fine threads: layers of long noise from 0.6 to 8 css px apart; layers finer than a screen pixel fade out
float lay(float a, float b, float c, float seed){
  return (vn(vec2(a / c, b * 0.006 + seed + c * 3.1)) - 0.5) * smoothstep(0.55, 1.3, c * pxs);
}
float threads(float a, float b, float seed, vec4 w1, vec3 w2){
  return w1.x * lay(a, b, 0.6, seed) + w1.y * lay(a, b, 0.9, seed) + w1.z * lay(a, b, 1.4, seed) + w1.w * lay(a, b, 2.1, seed)
       + w2.x * lay(a, b, 3.2, seed) + w2.y * lay(a, b, 5.0, seed) + w2.z * lay(a, b, 8.0, seed);
}
// light threads lift the colour toward white, dark ones deepen it
vec3 tex(vec3 c, float n){ return n > 0.0 ? mix(c, vec3(1.0), n * 1.4) : c * (1.0 + n); }

// slow waves: periods of about 22, 15, 12 and 8 seconds, never lining up
const float W1 = 0.2895, W2 = 0.4107, W3 = 0.5280, W4 = 0.7570;

void main(){
  vec2 fc = gl_FragCoord.xy;
  float py = res.y - fc.y;
  float dax = amap.y / res.x;
  float X = (amap.x + amap.y * fc.x / res.x) * 1180.0;
  float Y = py / hc * 609.0;
  float y = Y / 600.0;
  float aa = dax * 1180.0 * 0.7;            // reference px per device px, for smooth edges
  float css = dax * pxs * 1180.0;           // reference px per css px, so threads stay fine

  // the resting shape (averaged from the recordings of Stripe's hero), then the sway
  float e0 = 469.6 + y * (224.1 + y * (824.2 + y * (-1882.9 + y * (2578.1 + y * -1172.0))));
  float c0 = 764.9 + y * (94.0 + y * (243.6 + y * (1061.4 + y * (-965.5 + y * 276.1))));
  float rl0 = 979.6 + y * (160.6 + y * (-136.1 - 48.8 * y));
  float rr0 = 1042.5 + y * (38.8 + y * (-43.3 - 63.7 * y));
  float pe0 = 1107.4 + y * (77.2 + y * (-172.3 + 24.7 * y));
  float B = 1091.9 + y * (40.7 + 213.3 * y) + 2500.0 * max(0.0, y - 0.45) * max(0.0, y - 0.45);

  float de = (22.0 + 18.0 * y * y) * sin(W2 * 0.93 * t + 0.9 - 1.4 * y) + (13.0 + 20.0 * y * y) * sin(W1 * t + 3.3 + 2.1 * y) + 7.0 * sin(W4 * t + 1.2 - 4.0 * y);
  float dc = (30.0 - 18.0 * y) * sin(W1 * 1.07 * t + 2.0 - 1.1 * y) + 15.0 * sin(W3 * t + 0.5 + 2.4 * y);
  float e = e0 + de, c = c0 + dc;
  // the fold: the ribbon sways as a whole while its two sides widen and narrow on their own waves,
  // which reads as the silk turning
  float sw = 18.0 * sin(W2 * t - 1.7 * y + 0.4) + 11.0 * sin(W1 * t + 2.6 * y + 1.9) + 7.0 * sin(W3 * t - 3.3 * y + 4.1);
  float wv1 = 0.6 * sin(W3 * t - 2.4 * y + 0.8) + 0.4 * sin(W4 * 0.8 * t + 1.9 * y + 2.7);
  float wv2 = 0.7 * sin(W2 * 0.9 * t + 1.3 * y + 5.0) + 0.3 * sin(W4 * t - 2.1 * y + 0.2);
  float F = rr0 + sw;
  float Lf = clamp(rr0 - rl0 + (35.0 - 15.0 * y) * wv1, 4.0, 140.0);    // the flat part folded back
  float R = clamp(pe0 - rr0 + (18.0 + 25.0 * y) * wv2, 18.0, 110.0);   // the radius of the curl
  float rl = F - Lf, pe = F + R;
  float kb = clamp(0.5 + (B - pe) / 40.0, 0.0, 1.0);
  B = mix(pe, B, kb) + 20.0 * kb * (1.0 - kb);   // smooth join where the far sheet appears beside the ribbon

  // every 15.2 s: a light runs down the orange crease, then a fresh crease forms on the pink part of
  // the sheet and slides down across it (timings measured from the recordings)
  float ev = mod(t - 12.0, 15.2);
  float hlBot = 85.0 + 225.0 * clamp(ev / 4.5, 0.0, 1.0);
  float hlTop = -30.0 + 132.0 * smoothstep(2.0, 3.0, ev) + 170.0 * max(0.0, ev - 3.0);
  float hl = smoothstep(0.0, 0.8, ev) * (1.0 - smoothstep(3.5, 5.5, ev)) * smoothstep(hlTop - 20.0, hlTop + 20.0, Y) * (1.0 - smoothstep(hlBot - 20.0, hlBot + 20.0, Y))
           * smoothstep(30.0, 150.0, rl - c);
  float glA = smoothstep(2.0, 3.8, ev) * (1.0 - smoothstep(12.5, 13.8, ev));
  float gl0 = 1101.0 - 18.2 * ev, gl1 = 0.95 + 0.0147 * ev, glTop = 250.0 + 36.0 * max(0.0, ev - 7.0);
  if ((X < e - 2.0 * aa && X < rl - 2.0 * aa) || X > B + 2.0 * aa || py > hc + 1.0) { gl_FragColor = vec4(0.0); return; }

  // ---- the sheet behind, on the far right
  vec3 bg = rows5(Y, vec3(0.9176, 0.3843, 0.7098), vec3(0.9176, 0.3843, 0.7098), vec3(0.9294, 0.3647, 0.8510), vec3(0.9647, 0.3608, 0.7843), vec3(0.6980, 0.3490, 0.8706));
  bg = mix(bg, vec3(0.5529, 0.3373, 0.9294), smoothstep(450.0, 540.0, Y));
  bg = mix(bg, vec3(0.9961, 0.4314, 0.5922), smoothstep(1110.0, 1180.0, X) * smoothstep(380.0, 450.0, Y) * 0.8);
  bg = tex(bg, threads((X - F) / css, Y / css, 5.0, vec4(0.02, 0.03, 0.028, 0.0), vec3(0.022, 0.02, 0.004)));
  float aB = smoothstep(-aa, aa, X - F) * smoothstep(-aa, aa, B - X);

  // ---- the main sheet: pale blue at its edge, warming to pink; orange beyond its soft crease
  float o = 0.5 * (de + dc);                    // the threads ride along with the sheet
  float xr = min(c, rl);
  float tf = clamp((X - e) / max(xr - e, 1.0), 0.0, 1.0);
  vec3 l0 = rows5(Y, vec3(0.7490, 0.8471, 1.0000), vec3(0.7098, 0.7922, 1.0000), vec3(0.6588, 0.6314, 0.9961), vec3(0.7608, 0.5569, 0.9647), vec3(0.9804, 0.4745, 0.8941));
  vec3 l1 = rows5(Y, vec3(0.7686, 0.7569, 0.9961), vec3(0.7529, 0.7098, 0.9961), vec3(0.7765, 0.5765, 0.9451), vec3(0.9529, 0.5216, 0.9137), vec3(1.0000, 0.4863, 0.8980));
  vec3 l2 = rows5(Y, vec3(0.8471, 0.6588, 0.9412), vec3(0.9373, 0.5922, 0.8941), vec3(0.9961, 0.5098, 0.8196), vec3(1.0000, 0.4824, 0.8863), vec3(1.0000, 0.4706, 0.8863));
  vec3 col = mix(mix(l0, l1, smoothstep(0.0, 0.6, tf)), l2, smoothstep(0.6, 1.0, tf));
  float tha = radians(mix(57.0, 49.0, smoothstep(150.0, 420.0, Y)));
  vec2 pp = vec2(X - 800.0 - o, Y - 150.0);
  float along = (0.695 * (X - o) + 0.719 * Y) / css;
  float wq = smoothstep(-40.0, 20.0, X - c);
  float nA = 0.0, nB = 0.0;
  if (wq < 1.0) nA = threads(dot(vec2(sin(tha), -cos(tha)), pp) / css, along, 3.0,
                             vec4(0.023, 0.038, 0.053, 0.03), vec3(0.05, 0.03, 0.0) * smoothstep(250.0, 450.0, Y));
  if (wq > 0.0) nB = threads(dot(vec2(0.719, -0.695), pp) / css, along, 3.0,
                             vec4(0.09, 0.10, 0.18, 0.13) * mix(0.45, 1.0, smoothstep(0.0, 40.0, X - c)), vec3(0.03, 0.012, 0.003));
  col = tex(col, nA);
  float dg = X - o - (gl0 + gl1 * (Y - 400.0));
  float gA = glA * smoothstep(glTop - 30.0, glTop + 10.0, Y);
  if (gA > 0.0) {
    // a hairline spike, a faint step on its upper side and a soft glow fading out below it
    float gaw = max(aa, 0.5);
    float gpk = exp(-dg * dg / (0.25 + gaw * gaw));
    float gpl = smoothstep(-6.0, -4.5, dg) * (1.0 - smoothstep(-1.0, 0.0, dg));
    float grt = exp(-max(dg, 0.0) * max(dg, 0.0) / 17.6) * smoothstep(-gaw, gaw, dg);
    float gpf = gA * max(max(0.18 * gpl, 0.5 * gpk), 0.5 * grt);
    col.g *= 1.0 + gpf;
    col.b *= 1.0 + 0.9 * gpf;
    // around it: a soft glow rising toward the line, a bluer upper side and a deeper tone below
    float gbr = smoothstep(6.0, 14.0, dg) * (1.0 - smoothstep(24.0, 40.0, dg));
    float gq = (dg + 1.0) / (dg < -1.0 ? 6.5 : 7.5), gu = (dg + 9.0) / 6.0;
    col.g *= 1.0 + gA * (0.10 * exp(-gq * gq) - 0.055 * gbr);
    col.b *= 1.0 + gA * (0.09 * exp(-gu * gu) - 0.10 * gbr);
  }
  vec3 org = rows5(Y, vec3(0.9961, 0.5255, 0.0941), vec3(0.9922, 0.5176, 0.0941), vec3(0.9922, 0.4314, 0.1412), vec3(0.9882, 0.4157, 0.1569), vec3(0.9882, 0.4157, 0.1569));
  org = mix(vec3(0.9922, 0.5647, 0.2118), org, smoothstep(0.0, 25.0, X - c));             // a softer orange just past the crease
  org = mix(org, vec3(0.9961, 0.6039, 0.0784), 0.7 * (1.0 - smoothstep(0.0, 30.0, rl - X)));  // brighter where it runs under the ribbon
  org += nB * vec3(0.31, 0.81, 0.43);
  // a pale light along the crease on its lilac side, much brighter while the light runs down it
  float dcc = (X - c) / css;
  col = mix(col, vec3(1.0000, 0.8157, 0.9333), (0.35 * exp(-max(c - X, 0.0) / 3.0) + 0.6 * hl * (1.0 - smoothstep(2.0, 4.0, -dcc))) * (1.0 - step(c, X)));
  org += vec3(0.0, 26.0, 45.0) / 255.0 * hl * (1.0 - smoothstep(0.0, 4.0, dcc));
  float cwd = mix(3.0, aa, hl);   // the crease turns crisp while it is lit
  col = mix(col, org, smoothstep(-cwd, cwd, X - c));
  col += (vec3(16.0, 6.0, 0.0) * exp(-max(X - e, 0.0) / css / 2.5)) / 255.0;   // a warm glint right at the edge
  // a hairline shadow just outside the ribbon's edge
  float dsh = (rl - X) / (aa / 0.7) - 0.5;
  col *= mix(vec3(1.0), vec3(0.93, 1.03, 0.78), exp(-dsh * dsh / 0.18) * step(0.0, rl - X));
  float aS = smoothstep(-aa, aa, X - e) * (1.0 - smoothstep(-aa, aa, X - F));

  // ---- the ribbon: the curled-over part, showing the silk's other side.
  // Left of the fold line F it lies flat (peach); right of it, it rounds over the curl (pink),
  // turning away into shadow toward its outer line pe.
  vec3 rib;
  float q = clamp((X - F) / R, 0.0, 1.0);
  float m = X < F ? X - rl : Lf + R * asin(q);   // distance along the silk from the ribbon's free edge
  float fk = mix(1.0, 0.4, smoothstep(180.0, 420.0, Y));
  if (X < F) {
    float s = (X - rl) / max(Lf, 1.0);
    rib = mix(rows5(Y, vec3(0.9922, 0.7020, 0.5608), vec3(0.9922, 0.7020, 0.5608), vec3(0.9922, 0.6980, 0.6314), vec3(0.9922, 0.6980, 0.6314), vec3(0.9922, 0.7255, 0.4431)),
              rows5(Y, vec3(1.0000, 0.6275, 0.4392), vec3(1.0000, 0.6275, 0.4392), vec3(1.0000, 0.6392, 0.4627), vec3(1.0000, 0.6392, 0.4627), vec3(1.0000, 0.6353, 0.3922)), smoothstep(0.0, 0.3, s));
    rib = mix(rib, rows5(Y, vec3(0.9765, 0.5529, 0.6039), vec3(0.9765, 0.5529, 0.6039), vec3(1.0000, 0.5176, 0.4275), vec3(1.0000, 0.5176, 0.4275), vec3(1.0000, 0.5608, 0.4510)), 0.6 * smoothstep(0.5, 1.0, s));
    rib = tex(rib, fk * threads(m / css, Y / css, 9.0, vec4(0.011, 0.013, 0.032, 0.042), vec3(0.0, 0.033, 0.009)));
    rib.g += 12.0 / 255.0 * (1.0 - smoothstep(0.3, 1.0, (X - rl) / css));   // the free edge catches a little light
  } else {
    vec3 p0 = rows5(Y, vec3(0.9765, 0.5529, 0.6039), vec3(0.9765, 0.5529, 0.6039), vec3(1.0000, 0.5176, 0.4275), vec3(0.9922, 0.4902, 0.4784), vec3(0.9922, 0.4902, 0.4784));
    vec3 p1 = rows5(Y, vec3(0.9882, 0.4196, 0.8000), vec3(0.9882, 0.4196, 0.8000), vec3(0.8902, 0.3804, 0.8745), vec3(0.8902, 0.3804, 0.8745), vec3(0.8902, 0.3804, 0.8745));
    vec3 p2 = rows5(Y, vec3(0.9882, 0.4196, 0.8000), vec3(0.9882, 0.4196, 0.8000), vec3(0.9294, 0.3647, 0.8510), vec3(0.8392, 0.3608, 0.8784), vec3(0.6392, 0.3412, 0.9059));
    rib = mix(p0, p1, smoothstep(0.15, 0.75, q));
    rib = mix(rib, p2, smoothstep(0.7, 1.0, q));
    rib = tex(rib, mix(1.0, 0.6, smoothstep(180.0, 420.0, Y)) * threads(m / css, Y / css, 11.0, vec4(0.014, 0.012, 0.024, 0.025), vec3(0.022, 0.02, 0.01)));
    rib.g += 17.0 / 255.0 * exp(-q * q * R * R / css / css / 4.0);   // a soft sheen where it starts to round over
  }
  float aR = smoothstep(-aa, aa, X - rl) * (1.0 - smoothstep(-aa, aa, X - pe));

  // stack them back to front (premultiplied)
  vec4 acc = vec4(bg * aB, aB);
  acc = vec4(col, 1.0) * aS + acc * (1.0 - aS);
  acc = vec4(rib, 1.0) * aR + acc * (1.0 - aR);
  float cut = clamp(hc - py + 0.5, 0.0, 1.0);   // straight bottom edge
  acc *= cut;
  acc.rgb += (hash(fc) - 0.5) / 255.0 * acc.a;
  gl_FragColor = vec4(clamp(acc.rgb, 0.0, acc.a), acc.a);
}`;

  const sh = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {};
  ["res", "t", "hc", "amap", "pxs"].forEach((n) => { U[n] = gl.getUniformLocation(prog, n); });

  const hero = canvas.parentElement;
  let cw = 0, ch = 0, hcCss = 0, last = 0;
  function drawAt(T) {
    gl.uniform1f(U.t, T);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  // start well into the waves, where the ribbon is open and the crease is crisp
  const T0 = 40;
  function draw(time) { last = time; drawAt(T0 + time); }
  // only touch the canvas when its size really changes (scrolling on phones fires resize)
  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const mobile = w < 760;
    const ref = hero.querySelector(mobile ? "h1" : ".strip");
    const top = hero.getBoundingClientRect().top;
    const r = ref ? ref.getBoundingClientRect() : null;
    let want = r ? Math.min(h, r.bottom - top + (mobile ? 18 : 0)) : h * 0.92;
    if (window.__foldsHC) want = window.__foldsHC;
    if (w === cw && h === ch && Math.abs(want - hcCss) < 1) return;
    cw = w; ch = h; hcCss = want;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(U.res, canvas.width, canvas.height);
    gl.uniform1f(U.hc, hcCss * canvas.height / h);
    gl.uniform1f(U.pxs, canvas.width / w);
    // the art keeps its proportions: scaled so its bottom line meets hc, and anchored to the
    // right edge, so narrower or taller screens show less of its (empty) left side
    const span = (w * 609) / (hcCss * 1180);
    gl.uniform2f(U.amap, 1 - span, span);
    draw(last);
  };
  window.__folds = { draw, drawAt };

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
      draw(clock);
      prev = now;
    } else prev = null;
    requestAnimationFrame(loop);
  };
  if (reduce) draw(0); else requestAnimationFrame(loop);
})();
