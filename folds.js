// Folded silk (written from scratch): a real 3D sheet. A fine mesh of triangles is bent on
// the GPU: its left part lies flat with a soft crease, its right part curls over on itself
// and comes back as the ribbon in front, showing the silk's other side. The sheet is lit, so
// the curl shades and catches the light the way fabric does. A second sheet glows behind it
// on the far right. Every edge sways on slow overlapping waves, so the motion keeps flowing.
(() => {
  "use strict";
  const canvas = document.querySelector("canvas.folds");
  if (!canvas) return;
  let reduce = false;
  try { reduce = matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
  const gl = canvas.getContext("webgl", { antialias: true, alpha: true, premultipliedAlpha: true, depth: true, preserveDrawingBuffer: !!window.__foldsManual });
  if (!gl) { canvas.classList.add("folds-fallback"); return; }

  // ---- shared shape: every edge, as a function of the row (Y, in 1180 x 609 art pixels) and time
  const SHAPE = `
uniform float t;
const float W1 = 0.2895, W2 = 0.4107, W3 = 0.5280, W4 = 0.7570;
// e: the sheet's slanted left edge; c: its soft crease (lilac to orange); F: the line where it
// curls over; Lf: how far the curled part comes back; R: the radius of the curl; B: the far sheet's edge
void shape(float Y, out float e, out float c, out float F, out float Lf, out float R, out float B, out float o){
  float y = Y / 600.0;
  float e0 = 469.6 + y * (224.1 + y * (824.2 + y * (-1882.9 + y * (2578.1 + y * -1172.0))));
  float c0 = 742.0 + 0.78 * Y + 0.0006 * max(0.0, Y - 300.0) * max(0.0, Y - 300.0);   // a straight diagonal, as on Stripe's
  float rl0 = 979.6 + y * (160.6 + y * (-136.1 - 48.8 * y));
  float rr0 = 1042.5 + y * (38.8 + y * (-43.3 - 63.7 * y));
  float pe0 = 1107.4 + y * (77.2 + y * (-172.3 + 24.7 * y));
  // the sheet drifts only gently from side to side
  float de = 0.6 * ((22.0 + 18.0 * y * y) * sin(W2 * 0.93 * t + 0.9 - 1.4 * y) + (13.0 + 20.0 * y * y) * sin(W1 * t + 3.3 + 2.1 * y)) + 4.0 * sin(W4 * t + 1.2 - 4.0 * y);
  float dc = 0.6 * ((30.0 - 18.0 * y) * sin(W1 * 1.07 * t + 2.0 - 1.1 * y) + 15.0 * sin(W3 * t + 0.5 + 2.4 * y));
  // a slow ripple rolls down the whole sheet, top to bottom, like a hand sweeping along the fold
  float wv = (16.0 + 14.0 * y) * sin(0.62 * t - 4.6 * y + 0.7);
  de += wv; dc += 0.85 * wv;
  e = e0 + de; c = c0 + dc; o = 0.5 * (de + dc);
  // the ribbon turns about its own length: a slow twist runs down it, so it narrows and widens and
  // its peach and pink sides roll into each other, while its centre barely moves
  float th = 0.30 * t - 2.6 * y + 0.4 + 0.5 * sin(0.17 * t + 1.3 * y);
  float cc = 0.5 * (rl0 + pe0) + 0.55 * wv + 7.0 * sin(W2 * t - 1.7 * y + 0.4) + 4.0 * sin(W1 * t + 2.6 * y + 1.9);
  float wt = (pe0 - rl0) * (0.78 + 0.32 * cos(th));
  float rl = cc - 0.5 * wt, pe = cc + 0.5 * wt;
  Lf = clamp(wt * (0.42 + 0.3 * sin(th)), 6.0, wt - 20.0);
  F = rl + Lf;
  R = max(pe - F, 18.0);
  B = 1091.9 + y * (40.7 + 213.3 * y) + 2500.0 * max(0.0, y - 0.45) * max(0.0, y - 0.45);
  pe = F + R; float kb = clamp(0.5 + (B - pe) / 40.0, 0.0, 1.0);
  B = mix(pe, B, kb) + 20.0 * kb * (1.0 - kb);
  // keep the crease well left of the curl, so the curl and its lower end are always orange, never pink
  c = min(c, F - Lf - 45.0 + 15.0 * smoothstep(0.0, 300.0, Y));
  // near the bottom the left edge would pass the curl and poke out to its right: stop it at the curl
  e = min(e, F - 2.0);
}
`;
  const COMMON = `
precision highp float;
uniform vec2 res;   // canvas size in device pixels
uniform float hc;   // bottom edge, device pixels from the top
uniform vec2 amap;  // art x = amap.x + amap.y * (px / res.x)
uniform float pxs;  // device pixels per css pixel
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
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
vec3 tex(vec3 c, float n){ return n > 0.0 ? mix(c, vec3(1.0), n * 1.4) : c * (1.0 + n); }
`;

  // ---- pass 1: the far sheet on the right, drawn flat behind everything
  const BG_VERT = "attribute vec2 p; void main(){ gl_Position = vec4(p, 0.999, 1.0); }";
  const BG_FRAG = COMMON + SHAPE + `
void main(){
  vec2 fc = gl_FragCoord.xy;
  float py = res.y - fc.y;
  float dax = amap.y / res.x;
  float X = (amap.x + amap.y * fc.x / res.x) * 1180.0, Y = py / hc * 609.0;
  float aa = dax * 1180.0 * 0.7, css = dax * pxs * 1180.0;
  float e, c, F, Lf, R, B, o;
  shape(Y, e, c, F, Lf, R, B, o);
  if (X < F - 2.0 || X > B + 2.0 * aa || py > hc + 1.0) { gl_FragColor = vec4(0.0); return; }
  vec3 bg = rows5(Y, vec3(0.9176, 0.3843, 0.7098), vec3(0.9176, 0.3843, 0.7098), vec3(0.9294, 0.3647, 0.8510), vec3(0.9647, 0.3608, 0.7843), vec3(0.6980, 0.3490, 0.8706));
  bg = mix(bg, vec3(0.5529, 0.3373, 0.9294), smoothstep(450.0, 540.0, Y));
  bg = mix(bg, vec3(0.9961, 0.4314, 0.5922), smoothstep(1110.0, 1180.0, X) * smoothstep(380.0, 450.0, Y) * 0.8);
  bg = tex(bg, threads((X - F) / css, Y / css, 5.0, vec4(0.02, 0.03, 0.028, 0.0), vec3(0.022, 0.02, 0.004)));
  float a = smoothstep(-aa, aa, B - X) * clamp(hc - py + 0.5, 0.0, 1.0);
  gl_FragColor = vec4(bg * a, a);
}`;

  // ---- pass 2: the sheet itself, a mesh bent in 3D
  // each vertex: k = which part (0 flat, 1 curl, 2 folded back), s = place within that part, yv = row
  const SHEET_VERT = `
precision highp float;
attribute vec3 a;
uniform vec2 res;
uniform float hc;
uniform vec2 amap;
varying vec3 vN;      // the front face's normal
varying vec2 vM;      // material: distance across from the left edge, and the row
varying float vW;     // material: distance past the fold line
varying vec4 vS;      // e, c, F, rl
varying float vLf;
varying float vR;
` + SHAPE + `
void main(){
  float Y = mix(-30.0, 650.0, a.z);
  float e, c, F, Lf, R, B, o;
  shape(Y, e, c, F, Lf, R, B, o);
  float X, z = 0.0, w;
  vec3 n = vec3(0.0, 0.0, 1.0);
  if (a.x < 0.5) {
    // flat, with a soft crease: the orange side tips gently away from the light
    float Rt = (66.0 + 24.0 * sin(0.21 * t + 0.6)) * (1.0 - smoothstep(40.0, 360.0, Y));
    float e1 = e - 2.14159265 * Rt;           // extra sheet that rolls away, so the visible edge stays put
    float Xm = mix(e1 - 2.0, F, pow(a.y, 1.6)); w = Xm - F; X = Xm;
    float k = smoothstep(c - 14.0, c + 14.0, X);
    // the middle of the sheet swells gently towards us, so it pops out rather than sinking in
    float tt = clamp((Xm - e) / max(F - e, 1.0), 0.0, 1.0);
    z = 26.0 * sin(3.14159265 * tt) * smoothstep(0.0, 0.25, tt);
    n = normalize(vec3(0.42 * k - 0.45 * cos(3.14159265 * tt), 0.0, 1.0));
    // the top left of the sheet keeps rolling over backwards, curling away behind its own top edge
    float d = Xm - e1;
    if (Rt > 0.5 && d < 3.14159265 * Rt) {
      float ph = 3.14159265 - d / Rt;
      X = e1 + 3.14159265 * Rt - Rt * sin(ph);
      z = z - Rt * (1.0 - cos(ph));
      n = vec3(-sin(ph), 0.0, cos(ph));
    }
  } else if (a.x < 1.5) {
    float ph = a.y * 3.14159265;              // round the curl
    X = F + R * sin(ph); z = R * (1.0 - cos(ph)); w = R * ph;
    n = vec3(-sin(ph), 0.0, cos(ph));
  } else {
    w = 3.14159265 * R + a.y * Lf;            // lying flat again, on top, facing the other way
    X = F - a.y * Lf; z = 2.0 * R;
    n = vec3(0.0, 0.0, -1.0);
  }
  vN = n; vM = vec2(X, Y); vW = w; vS = vec4(e, c, F, F - Lf); vLf = Lf; vR = R;
  vM.x = a.x < 0.5 ? X - o : F + w;           // material position, so threads ride with the silk
  float sx = ((X / 1180.0 - amap.x) / amap.y) * 2.0 - 1.0;
  float sy = 1.0 - 2.0 * (Y / 609.0 * hc) / res.y;
  gl_Position = vec4(sx, sy, 0.5 - z / 1000.0, 1.0);
}`;
  const SHEET_FRAG = COMMON + `
uniform float t;
uniform float css;
varying vec3 vN;
varying vec2 vM;
varying float vW;
varying vec4 vS;
varying float vLf;
varying float vR;
void main(){
  float py = res.y - gl_FragCoord.y;
  if (py > hc + 0.5) discard;
  float Y = vM.y, e = vS.x, c = vS.y, F = vS.z, rl = vS.w;
  vec3 n = normalize(vN);
  bool back = n.z < 0.0;
  if (back) n = -n;
  vec3 L = normalize(vec3(-0.35, 0.45, 1.0));
  float dif = dot(n, L);
  vec3 col;
  if (!back) {
    // the face of the sheet: pale blue at its edge, warming to pink; orange beyond the crease
    float X = vM.x;
    float Xs = F + vW;                                      // where this point sits on screen while flat
    float tf = clamp((Xs - e) / max(min(c, rl) - e, 1.0), 0.0, 1.0);
    vec3 l0 = rows5(Y, vec3(0.7490, 0.8471, 1.0000), vec3(0.7098, 0.7922, 1.0000), vec3(0.6588, 0.6314, 0.9961), vec3(0.7608, 0.5569, 0.9647), vec3(0.9804, 0.4745, 0.8941));
    vec3 l1 = rows5(Y, vec3(0.7686, 0.7569, 0.9961), vec3(0.7529, 0.7098, 0.9961), vec3(0.7765, 0.5765, 0.9451), vec3(0.9529, 0.5216, 0.9137), vec3(1.0000, 0.4863, 0.8980));
    vec3 l2 = rows5(Y, vec3(0.8471, 0.6588, 0.9412), vec3(0.9373, 0.5922, 0.8941), vec3(0.9961, 0.5098, 0.8196), vec3(1.0000, 0.4824, 0.8863), vec3(1.0000, 0.4706, 0.8863));
    vec3 lil = mix(mix(l0, l1, smoothstep(0.0, 0.6, tf)), l2, smoothstep(0.6, 1.0, tf));
    float tha = radians(mix(57.0, 49.0, smoothstep(150.0, 420.0, Y)));
    vec2 pp = vec2(X - 800.0, Y - 150.0);
    float along = (0.695 * X + 0.719 * Y) / css;
    vec3 org = rows5(Y, vec3(0.9961, 0.5255, 0.0941), vec3(0.9922, 0.5176, 0.0941), vec3(0.9922, 0.4314, 0.1412), vec3(0.9882, 0.4157, 0.1569), vec3(0.9882, 0.4157, 0.1569));
    org = mix(vec3(0.9922, 0.5647, 0.2118), org, smoothstep(0.0, 25.0, Xs - c));
    org = mix(org, vec3(0.9961, 0.6039, 0.0784), 0.7 * (1.0 - smoothstep(0.0, 30.0, rl - Xs)));
    // a pale light along the crease on its lilac side
    // the lilac melts into the orange through a warm pink instead of meeting it at a hard line
    vec3 warm = mix(vec3(0.9608, 0.5255, 0.8863), vec3(0.9922, 0.5412, 0.4157), smoothstep(-10.0, 40.0, Xs - c));
    col = mix(lil, warm, smoothstep(-45.0, 5.0, Xs - c));
    col = mix(col, org, smoothstep(0.0, 55.0, Xs - c));
    // one continuous set of crisp threads runs across the whole face: faint on the lilac, growing to full
    // strength through the pink and orange, turning only gently, so nothing blurs where the colour changes
    float u = Xs - c, kt = smoothstep(-90.0, 0.0, u);
    float ta = mix(tha, radians(46.0), kt);
    float nt = threads(dot(vec2(sin(ta), -cos(ta)), pp) / css, along, 3.0,
                       mix(vec4(0.023, 0.038, 0.053, 0.03), vec4(0.09, 0.10, 0.18, 0.13), kt),
                       mix(vec3(0.05, 0.03, 0.0) * smoothstep(250.0, 450.0, Y), vec3(0.03, 0.012, 0.003), kt));
    col = mix(tex(col, nt * mix(1.0, 0.6, kt)), col + nt * vec3(0.31, 0.81, 0.43), smoothstep(-10.0, 35.0, u));
    // every 15.2 s a fresh crease forms on the pink part of the sheet and slides down across it
    float ev = mod(t - 12.0, 15.2);
    float glA = smoothstep(2.0, 3.8, ev) * (1.0 - smoothstep(12.5, 13.8, ev)) * smoothstep(250.0 + 36.0 * max(0.0, ev - 7.0) - 30.0, 250.0 + 36.0 * max(0.0, ev - 7.0) + 10.0, Y);
    float dg = X - (1101.0 - 18.2 * ev + (0.95 + 0.0147 * ev) * (Y - 400.0));
    if (glA > 0.0 && Xs < c) {
      float gaw = max(css * 0.6, 0.5);
      float gpf = glA * max(0.5 * exp(-dg * dg / (0.25 + gaw * gaw)), 0.5 * exp(-max(dg, 0.0) * max(dg, 0.0) / 17.6) * smoothstep(-gaw, gaw, dg));
      col.g *= 1.0 + gpf; col.b *= 1.0 + 0.9 * gpf;
      float gbr = smoothstep(6.0, 14.0, dg) * (1.0 - smoothstep(24.0, 40.0, dg));
      float gq = (dg + 1.0) / (dg < -1.0 ? 6.5 : 7.5), gu = (dg + 9.0) / 6.0;
      col.g *= 1.0 + glA * (0.10 * exp(-gq * gq) - 0.055 * gbr);
      col.b *= 1.0 + glA * (0.09 * exp(-gu * gu) - 0.10 * gbr);
    }
    col += vec3(16.0, 6.0, 0.0) / 255.0 * exp(-max(Xs - e, 0.0) / css / 2.5);   // a warm glint right at the edge
    col *= 0.94 + 0.08 * dif;
    // the swell: brightest along the middle of the sheet, softly shaded towards its edges
    float pop = sin(3.14159265 * clamp((Xs - e) / max(F - e, 1.0), 0.0, 1.0));
    col *= 0.93 + 0.11 * pop;
    col += 0.05 * pow(pop, 8.0);
    // where the top left rolls away from us it falls into shade
    float rn = -n.x, rk = smoothstep(0.42, 1.0, rn);
    col = mix(col, col * vec3(0.55, 0.55, 0.85), rk);                    // turning away into shade
    float hq = (rn - 0.62) / 0.13;
    col += vec3(0.2, 0.2, 0.24) * exp(-hq * hq) * step(0.42, rn);       // a band of light round the roll   // a thin light along the rolled-over lip
  } else {
    // the other side of the silk: peach where it lies flat, pink as it rounds over, violet as it turns away
    float m = vLf + 3.14159265 * vR - vW;                 // distance from the ribbon's free edge
    float q = clamp(1.0 - (vW - 1.5708 * vR) / (1.5708 * vR), 0.0, 1.0);   // 0 facing us, 1 edge-on
    q = vW > 3.14159265 * vR ? 0.0 : (vW < 1.5708 * vR ? 1.0 : q);
    float s = clamp(m / max(vLf, 1.0), 0.0, 1.0);
    vec3 pe = mix(rows5(Y, vec3(0.9922, 0.7020, 0.5608), vec3(0.9922, 0.7020, 0.5608), vec3(0.9922, 0.6980, 0.6314), vec3(0.9922, 0.6980, 0.6314), vec3(0.9922, 0.7255, 0.4431)),
                  rows5(Y, vec3(1.0000, 0.6275, 0.4392), vec3(1.0000, 0.6275, 0.4392), vec3(1.0000, 0.6392, 0.4627), vec3(1.0000, 0.6392, 0.4627), vec3(1.0000, 0.6353, 0.3922)), smoothstep(0.0, 0.3, s));
    pe = mix(pe, rows5(Y, vec3(0.9765, 0.5529, 0.6039), vec3(0.9765, 0.5529, 0.6039), vec3(1.0000, 0.5176, 0.4275), vec3(1.0000, 0.5176, 0.4275), vec3(1.0000, 0.5608, 0.4510)), 0.6 * smoothstep(0.5, 1.0, s));
    vec3 p0 = rows5(Y, vec3(0.9765, 0.5529, 0.6039), vec3(0.9765, 0.5529, 0.6039), vec3(1.0000, 0.5176, 0.4275), vec3(0.9922, 0.4902, 0.4784), vec3(0.9922, 0.4902, 0.4784));
    vec3 p1 = rows5(Y, vec3(0.9882, 0.4196, 0.8000), vec3(0.9882, 0.4196, 0.8000), vec3(0.8902, 0.3804, 0.8745), vec3(0.8902, 0.3804, 0.8745), vec3(0.8902, 0.3804, 0.8745));
    vec3 p2 = rows5(Y, vec3(0.9882, 0.4196, 0.8000), vec3(0.9882, 0.4196, 0.8000), vec3(0.9294, 0.3647, 0.8510), vec3(0.8392, 0.3608, 0.8784), vec3(0.6392, 0.3412, 0.9059));
    vec3 cu = mix(mix(p0, p1, smoothstep(0.15, 0.75, q)), p2, smoothstep(0.7, 1.0, q));
    col = vW > 3.14159265 * vR ? pe : cu;
    float fk = mix(1.0, 0.4, smoothstep(180.0, 420.0, Y));
    col = tex(col, fk * threads(m / css, Y / css, 9.0, vec4(0.011, 0.013, 0.032, 0.042), vec3(0.0, 0.033, 0.009)));
    col.g += 12.0 / 255.0 * (1.0 - smoothstep(0.3, 1.0, m / css));          // the free edge catches a little light
    // the curl catches the light: a soft sheen where it starts to round over
    vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
    col += 0.10 * pow(max(dot(n, H), 0.0), 24.0) * (1.0 - step(3.14159265 * vR, vW));
    col *= 0.9 + 0.12 * dif;
  }
  col += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  float a = clamp(hc - py + 0.5, 0.0, 1.0);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0) * a, a);
}`;

  const sh = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const program = (vs, fs, names) => {
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; names.forEach((n) => { u[n] = gl.getUniformLocation(p, n); });
    return { p, u };
  };
  const NAMES = ["res", "t", "hc", "amap", "pxs", "css"];
  const bgP = program(BG_VERT, BG_FRAG, NAMES);
  const shP = program(SHEET_VERT, SHEET_FRAG, NAMES);

  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  // the mesh: rows down the hero, and across each row the flat part, the curl and the folded-back part
  const NY = 220, COLS = [[0, 96], [1, 64], [2, 12]];
  const cols = [];
  COLS.forEach(([k, n]) => { for (let j = 0; j <= n; j++) cols.push([k, j / n]); });
  const NC = cols.length, verts = new Float32Array(NC * (NY + 1) * 3);
  for (let r = 0, o = 0; r <= NY; r++) for (let j = 0; j < NC; j++, o += 3) { verts[o] = cols[j][0]; verts[o + 1] = cols[j][1]; verts[o + 2] = r / NY; }
  const idx = [];
  for (let r = 0; r < NY; r++) for (let j = 0; j < NC - 1; j++) {
    if (cols[j][0] !== cols[j + 1][0]) continue;   // the parts meet at shared positions; no triangles across the seam
    const a = r * NC + j, b = a + 1, c = a + NC, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  // join the parts: the flat part's last column and the curl's first are the same place, as are the curl's last and the fold-back's first
  const meshBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, meshBuf);
  gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
  const ibuf = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibuf);
  const big = idx.length > 65535 * 3 || NC * (NY + 1) > 65535;
  const ext = big ? gl.getExtension("OES_element_index_uint") : null;
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ext ? new Uint32Array(idx) : new Uint16Array(idx), gl.STATIC_DRAW);
  const itype = ext ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, icount = idx.length;
  const locBg = gl.getAttribLocation(bgP.p, "p"), locSh = gl.getAttribLocation(shP.p, "a");

  const hero = canvas.parentElement;
  let cw = 0, ch = 0, hcCss = 0, last = 0;
  const geo = {};
  const setU = (P) => {
    gl.useProgram(P.p);
    gl.uniform2f(P.u.res, geo.w, geo.h); gl.uniform1f(P.u.hc, geo.hc); gl.uniform2f(P.u.amap, geo.ax, geo.ay);
    gl.uniform1f(P.u.pxs, geo.pxs); gl.uniform1f(P.u.css, geo.css);
  };
  function drawAt(T) {
    gl.clearColor(0, 0, 0, 0); gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(bgP.p); gl.uniform1f(bgP.u.t, T);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.enableVertexAttribArray(locBg); gl.vertexAttribPointer(locBg, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disableVertexAttribArray(locBg);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    gl.useProgram(shP.p); gl.uniform1f(shP.u.t, T);
    gl.bindBuffer(gl.ARRAY_BUFFER, meshBuf);
    gl.enableVertexAttribArray(locSh); gl.vertexAttribPointer(locSh, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibuf);
    gl.drawElements(gl.TRIANGLES, icount, itype, 0);
    gl.disableVertexAttribArray(locSh);
  }
  const T0 = 40;   // start well into the waves, where the ribbon is open
  function draw(time) { last = time; drawAt(T0 + time); }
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
    // the art keeps its proportions: scaled so its bottom line meets hc, and anchored to the right edge
    const span = (w * 609) / (hcCss * 1180);
    Object.assign(geo, { w: canvas.width, h: canvas.height, hc: hcCss * canvas.height / h, ax: 1 - span, ay: span, pxs: canvas.width / w, css: span * 1180 / w });
    setU(bgP); setU(shP);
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
