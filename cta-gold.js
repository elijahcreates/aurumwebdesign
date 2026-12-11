// Liquid-gold "Aurum" behind the closing section.
// The lettering is traced from the real .cta-word text (same font, size and position),
// turned into a soft height field, and shaded in WebGL as polished, slowly flowing gold.
// Falls back to the existing outlined lettering if WebGL is unavailable.
(() => {
  "use strict";
  const word = document.querySelector(".cta-word");
  const section = document.querySelector(".cta");
  if (!word || !section) return;

  let reduce = false;
  try { reduce = matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}

  const canvas = document.createElement("canvas");
  canvas.className = "cta-gold";
  canvas.setAttribute("aria-hidden", "true");
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, antialias: false, alpha: true, powerPreference: "low-power" });
  if (!gl) return;

  const VERT = `attribute vec2 p; varying vec2 uv;
    void main(){ uv = vec2(p.x * .5 + .5, .5 - p.y * .5); gl_Position = vec4(p, 0., 1.); }`;

  const FRAG = `precision highp float;
    varying vec2 uv;
    uniform sampler2D uH; uniform vec2 uTx; uniform float uT, uAsp, uK, uMA; uniform vec2 uM, uL, uDir, uSh;

    float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
    float fbm(vec2 p){ float v = 0., a = .5; mat2 r = mat2(.8, -.6, .6, .8);
      for (int i = 0; i < 3; i++){ v += a * noise(p); p = r * p * 2.03 + 11.7; a *= .5; } return v; }

    void main(){
      vec4 s = texture2D(uH, uv);
      float m = s.g;

      // 1) soft cast shadow on the navy, offset away from the light
      float sa = texture2D(uH, uv - uSh).a * .45;
      vec4 acc = vec4(vec3(0., .01, .03) * sa, sa);

      // 2) extruded side wall: march back toward the face to find how deep this pixel sits
      float side = 0., fr = 0.;
      for (int i = 1; i <= 18; i++) {
        float k = float(i) / 18.;
        float mm = texture2D(uH, uv - uDir * k).g;
        if (mm > side) { side = mm; fr = k; }
        if (side > .98) break;
      }
      if (side > .003) {
        float band = .5 + .5 * sin((uv.x * uAsp * 2.3 + uv.y * 1.4) * 6.2832 - uT * .05);
        vec3 sc = mix(vec3(.58, .4, .13), vec3(.17, .1, .025), smoothstep(0., 1., fr));
        sc *= .82 + .3 * band;
        sc += vec3(.35, .26, .1) * exp(-fr * 22.);   // light catching the front edge of the wall
        acc = vec4(sc * side, side) + acc * (1. - side);
      }

      if (m < .003) {
        acc.rgb *= .72;
        gl_FragColor = acc; return;
      }

      // surface normal from the height field: rounded, cast-metal letters
    #ifdef HALF
      vec2 nxy = vec2(s.r, s.b) * 2. - 1.;
    #else
      vec2 o = uTx * .9;
      vec4 a1 = texture2D(uH, uv + o), a2 = texture2D(uH, uv - o), a3 = texture2D(uH, uv + vec2(o.x, -o.y)), a4 = texture2D(uH, uv + vec2(-o.x, o.y));
      vec2 nxy = (vec2(s.r, s.b) * 2. + vec2(a1.r + a2.r + a3.r + a4.r, a1.b + a2.b + a3.b + a4.b)) / 6. * 2. - 1.;
    #endif
      vec3 n = vec3(nxy, sqrt(max(.04, 1. - dot(nxy, nxy))));

      // slow molten flow: domain-warped noise gently bends the surface
      vec2 q = vec2(uv.x * uAsp, uv.y) * 1.7;
      float t = uT * .035;
      vec2 w = vec2(fbm(q + vec2(t, -t * .6)), fbm(q + vec2(-t * .7, t) + 5.2));
      float f = fbm(q * 1.15 + w * 1.9 + vec2(t * .4, 0.));
      n.xy += (w - .5) * .42;

      // cursor: a soft, slowly fading swell in the metal
      vec2 d = (uv - uM) * vec2(uAsp, 1.);
      float r = length(d);
      n.xy += (d / (r + 1e-3)) * uMA * exp(-r * r * 10.) * sin(r * 26. - uT * 1.6) * .07;
      n = normalize(n);

      // reflected environment: soft studio bands, like a polished bar under softboxes
      vec2 R = 2. * n.z * n.xy;
      float b = R.y * 1.25 + R.x * .45 + f * 1.35 - uT * .012;
      float st = smoothstep(.12, .96, .5 + .5 * sin(b * 5.2));
      vec3 c0 = vec3(.27, .15, .045), c1 = vec3(.62, .39, .12), c2 = vec3(.91, .65, .27), c3 = vec3(1., .88, .6);
      vec3 col = mix(c0, c1, smoothstep(0., .38, st));
      col = mix(col, c2, smoothstep(.34, .72, st));
      col = mix(col, c3, smoothstep(.7, 1., st));

      // key light (leans toward the cursor), plus depth: steep edges fall into shadow
      vec3 L = normalize(vec3(uL, .9));
      vec3 hv = normalize(L + vec3(0., 0., 1.));
      float spec = pow(max(dot(n, hv), 0.), 70.);
      col += vec3(1., .88, .66) * spec * .42;
      // rim light on the edges that face the key light, deep shade on the far edges
      float facing = dot(normalize(n.xy + 1e-4), normalize(-uDir));
      float edge = 1. - n.z;
      col += vec3(1., .86, .58) * pow(edge, 1.6) * max(facing, 0.) * .32;
      col *= 1. - pow(edge, 1.3) * max(-facing, 0.) * .4;
      col *= .66 + .34 * n.z;
      col *= .86 + .22 * (1. - uv.y);

      // keep the foreground text clearly readable: the metal sits a little deeper behind the copy
      vec2 cd = (uv - vec2(.5, .52)) * vec2(uAsp * .55, 1.6);
      float dim = .78 * (1. - .48 * exp(-dot(cd, cd) * 1.6));
      col *= dim;
      acc.rgb *= dim;
      gl_FragColor = vec4(col * m, m) + acc * (1. - m);
    }`;

  // half-float heights give a perfectly smooth surface; plain 8-bit normals are the fallback
  const half = gl.getExtension("OES_texture_half_float");
  const halfLinear = half && gl.getExtension("OES_texture_half_float_linear");
  const HALF = !!(half && halfLinear);
  const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer);
  function toHalf(v) {
    f32[0] = v;
    const x = u32[0], e = ((x >>> 23) & 0xff) - 112;
    if (e <= 0) return 0;
    if (e >= 31) return 0x7bff;
    return (e << 10) | ((x & 0x7fffff) >>> 13);
  }

  function shader(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, (HALF ? "#define HALF\n" : "") + FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error("link");
  } catch (e) { return; }
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const aP = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(aP);
  gl.vertexAttribPointer(aP, 2, gl.FLOAT, false, 0, 0);
  const U = {};
  ["uH", "uTx", "uT", "uAsp", "uK", "uMA", "uM", "uL", "uDir", "uSh"].forEach((k) => (U[k] = gl.getUniformLocation(prog, k)));
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.uniform1i(U.uH, 0);

  // separable running-sum box blur, run a few times for a smooth, gaussian-like falloff
  function blur(src, w, h, r, passes) {
    let a = Float32Array.from(src), b = new Float32Array(a.length);
    const k = 1 / (2 * r + 1);
    for (let p = 0; p < passes; p++) {
      for (let y = 0; y < h; y++) {
        const o = y * w; let acc = 0;
        for (let x = -r; x <= r; x++) acc += a[o + Math.min(w - 1, Math.max(0, x))];
        for (let x = 0; x < w; x++) {
          b[o + x] = acc * k;
          acc += a[o + Math.min(w - 1, x + r + 1)] - a[o + Math.max(0, x - r)];
        }
      }
      for (let x = 0; x < w; x++) {
        let acc = 0;
        for (let y = -r; y <= r; y++) acc += b[Math.min(h - 1, Math.max(0, y)) * w + x];
        for (let y = 0; y < h; y++) {
          a[y * w + x] = acc * k;
          acc += b[Math.min(h - 1, y + r + 1) * w + x] - b[Math.max(0, y - r) * w + x];
        }
      }
    }
    return a;
  }

  let W = 0, Hh = 0, asp = 1, K = 1, ready = false;

  function build() {
    const node = word.firstChild;
    if (!node || node.nodeType !== 3) return false;
    const cs = getComputedStyle(word);
    const fs = parseFloat(cs.fontSize);
    const host = word.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(word);
    const box = range.getBoundingClientRect();
    if (!box.width) return false;

    const pad = Math.round(fs * 0.15);
    const cssW = Math.ceil(box.width + pad * 2), cssH = Math.ceil(box.height + pad * 2);
    const left = box.left - host.left - pad, top = box.top - host.top - pad;
    canvas.style.left = left + "px";
    canvas.style.top = top + "px";
    canvas.style.width = cssW + "px";
    canvas.style.height = cssH + "px";

    // texture resolution: about one texel per CSS pixel, capped for memory and speed
    const ts = Math.min(1, 1600 / cssW);
    const tw = Math.max(2, Math.round(cssW * ts)), th = Math.max(2, Math.round(cssH * ts));
    const mc = document.createElement("canvas");
    mc.width = tw; mc.height = th;
    const ctx = mc.getContext("2d");
    ctx.scale(ts, ts);
    ctx.fillStyle = "#fff";
    ctx.font = `${cs.fontWeight} ${fs}px ${cs.fontFamily}`;
    ctx.textBaseline = "alphabetic";
    const mt = ctx.measureText("Aurum");
    const asc = mt.fontBoundingBoxAscent || fs * 0.9;
    // place every letter exactly where the browser laid it out
    const text = node.textContent;
    for (let i = 0; i < text.length; i++) {
      const rr = document.createRange();
      rr.setStart(node, i); rr.setEnd(node, i + 1);
      const c = rr.getBoundingClientRect();
      ctx.fillText(text[i], c.left - box.left + pad, c.top - box.top + pad + asc);
    }
    const img = ctx.getImageData(0, 0, tw, th).data;
    const mask = new Float32Array(tw * th);
    for (let i = 0; i < mask.length; i++) mask[i] = img[i * 4 + 3] / 255;

    // height: a broad dome for molten volume plus a tighter roll at the edges
    const big = Math.max(2, Math.round(fs * 0.03 * ts));
    const small = Math.max(1, Math.round(fs * 0.012 * ts));
    const hb = blur(mask, tw, th, big, 3);
    const hs = blur(mask, tw, th, small, 2);
    const hgt = new Float32Array(tw * th);
    for (let i = 0; i < mask.length; i++) hgt[i] = hb[i] * 0.35 + hs[i] * 0.65;
    // normals in float, then packed: R = nx, B = ny, G = letter coverage
    const kk = (big + small) * 0.5;
    const shadow = blur(mask, tw, th, Math.max(2, Math.round(fs * 0.045 * ts)), 3);
    const out = new Uint8Array(tw * th * 4);
    const hd = HALF ? new Uint16Array(tw * th * 4) : null;
    for (let y = 0; y < th; y++) {
      for (let x = 0; x < tw; x++) {
        const i = y * tw + x;
        const gx = hgt[y * tw + Math.min(tw - 1, x + 1)] - hgt[y * tw + Math.max(0, x - 1)];
        const gy = hgt[Math.min(th - 1, y + 1) * tw + x] - hgt[Math.max(0, y - 1) * tw + x];
        let nx = -gx * kk, ny = -gy * kk;
        const l = Math.hypot(nx, ny, 1);
        nx /= l; ny /= l;
        if (hd) { hd[i * 4] = toHalf(nx * 0.5 + 0.5); hd[i * 4 + 1] = toHalf(mask[i]); hd[i * 4 + 2] = toHalf(ny * 0.5 + 0.5); hd[i * 4 + 3] = toHalf(shadow[i]); }
        out[i * 4] = Math.round((nx * 0.5 + 0.5) * 255);
        out[i * 4 + 1] = Math.round(mask[i] * 255);
        out[i * 4 + 2] = Math.round((ny * 0.5 + 0.5) * 255);
        out[i * 4 + 3] = Math.round(shadow[i] * 255);
      }
    }
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    let ok = false;
    if (HALF) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, tw, th, 0, gl.RGBA, half.HALF_FLOAT_OES, hd);
      ok = gl.getError() === gl.NO_ERROR;
    }
    if (!ok) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, tw, th, 0, gl.RGBA, gl.UNSIGNED_BYTE, out);

    const dpr = Math.min(window.devicePixelRatio || 1, cssW < 700 ? 2 : 1.5);
    W = canvas.width = Math.round(cssW * dpr);
    Hh = canvas.height = Math.round(cssH * dpr);
    gl.viewport(0, 0, W, Hh);
    asp = cssW / cssH;
    K = kk;
    gl.uniform2f(U.uTx, 1 / tw, 1 / th);
    gl.uniform1f(U.uAsp, asp);
    gl.uniform1f(U.uK, K);
    // depth goes down and slightly right, as if lit from the upper left
    const dx = 0.38, dy = 0.92, depth = fs * 0.032, shOff = fs * 0.065;
    gl.uniform2f(U.uDir, dx * depth / cssW, dy * depth / cssH);
    gl.uniform2f(U.uSh, dx * shOff / cssW, dy * shOff / cssH);
    if (!canvas.parentNode) word.appendChild(canvas);
    word.classList.add("is-gold");
    ready = true;
    return true;
  }

  // cursor state, eased so the metal responds softly
  const mouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, a: 0, ta: 0 };
  const light = { x: -0.35, y: 0.55 };
  if (!reduce) {
    section.addEventListener("pointermove", (e) => {
      const r = canvas.getBoundingClientRect();
      if (!r.width) return;
      mouse.tx = (e.clientX - r.left) / r.width;
      mouse.ty = (e.clientY - r.top) / r.height;
      mouse.ta = 1;
    }, { passive: true });
    section.addEventListener("pointerleave", () => { mouse.ta = 0; }, { passive: true });
  }

  let visible = false, raf = 0, t0 = performance.now(), last = t0;
  function frame(now) {
    raf = 0;
    if (!ready) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const k = 1 - Math.exp(-dt * 2.2);
    mouse.x += (mouse.tx - mouse.x) * k;
    mouse.y += (mouse.ty - mouse.y) * k;
    mouse.ta *= Math.exp(-dt * 0.9);
    mouse.a += (mouse.ta - mouse.a) * k;
    const lx = -0.35 + (mouse.x - 0.5) * 0.9 * mouse.a, ly = 0.55 - (mouse.y - 0.5) * 0.7 * mouse.a;
    light.x += (lx - light.x) * k; light.y += (ly - light.y) * k;
    gl.uniform1f(U.uT, reduce ? 12 : (now - t0) / 1000 + 12);
    gl.uniform2f(U.uM, mouse.x, mouse.y);
    gl.uniform1f(U.uMA, mouse.a);
    gl.uniform2f(U.uL, light.x, light.y);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (!reduce && visible && !document.hidden) raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }

  function init() {
    if (!build()) return;
    kick();
    if ("IntersectionObserver" in window) {
      new IntersectionObserver((en) => { visible = en[0].isIntersecting; if (visible) kick(); }, { rootMargin: "100px" }).observe(section);
    } else { visible = true; kick(); }
    document.addEventListener("visibilitychange", () => { if (!document.hidden) kick(); });
    let rt = 0, lastW = window.innerWidth;
    window.addEventListener("resize", () => {
      if (window.innerWidth === lastW) return; // ignore mobile toolbar height changes
      lastW = window.innerWidth;
      clearTimeout(rt);
      rt = setTimeout(() => { if (build()) kick(); }, 150);
    }, { passive: true });
  }

  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); ready = false; word.classList.remove("is-gold"); }, false);

  const fontsReady = document.fonts && document.fonts.load
    ? document.fonts.load(`500 100px Lexend`).catch(() => {}).then(() => document.fonts.ready)
    : Promise.resolve();
  fontsReady.then(init, init);
})();
