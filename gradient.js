// Animated mesh gradient (written from scratch): layered smooth noise blends four
// colours, a slow domain warp makes them flow, and a fine directional noise adds
// silky streaks. Drawn with WebGL into any <canvas class="mesh">.
(() => {
  "use strict";
  let reduce = false;
  try { reduce = matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}

  const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;
  const FRAG = `
    precision highp float;
    uniform vec2 res; uniform float t; uniform vec3 c0; uniform vec3 c1; uniform vec3 c2; uniform vec3 c3; uniform vec3 c4;
    float h(vec3 q){ q = fract(q * 0.3183099 + 0.1); q *= 17.0; return fract(q.x * q.y * q.z * (q.x + q.y + q.z)); }
    float n(vec3 x){
      vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z);
    }
    float fbm(vec3 x){ float v = 0.0, a = 0.5; for (int k = 0; k < 4; k++) { v += a * n(x); x = x * 2.02 + 3.1; a *= 0.5; } return v; }
    void main(){
      vec2 uv = gl_FragCoord.xy / res;
      vec2 q = vec2(uv.x * res.x / res.y, uv.y);
      float tt = t * 0.045;
      // flowing warp
      vec2 w = vec2(fbm(vec3(q * 0.9, tt)), fbm(vec3(q * 0.9 + 7.3, tt * 1.1)));
      vec2 p = q + 1.2 * (w - 0.5);
      float a = fbm(vec3(p * 1.05, tt * 1.2));
      float b = fbm(vec3(p * 1.15 + 11.0, tt * 0.9));
      float c = fbm(vec3(p * 0.85 + 23.0, tt * 1.4));
      float d = fbm(vec3(p * 0.95 + 41.0, tt * 1.1));
      vec3 col = mix(c0, c1, smoothstep(0.32, 0.62, a));
      col = mix(col, c2, smoothstep(0.36, 0.64, b));
      col = mix(col, c3, smoothstep(0.42, 0.7, c));
      col = mix(col, c4, smoothstep(0.5, 0.76, d));
      // silky streaks running along the flow
      vec2 dir = normalize(vec2(0.55, 1.0) + (w - 0.5));
      float across = dot(p, vec2(dir.y, -dir.x));
      float along = dot(p, dir);
      float s = n(vec3(across * 320.0, along * 3.0, tt * 2.0));
      col *= 0.94 + 0.09 * s;
      // soft light sheen
      col += 0.08 * smoothstep(0.55, 0.9, b) * vec3(1.0);
      gl_FragColor = vec4(col, 1.0);
    }`;

  const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);

  function mesh(canvas) {
    const gl = canvas.getContext("webgl", { antialias: false, premultipliedAlpha: false });
    if (!gl) { canvas.classList.add("mesh-fallback"); return; }
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = (k) => gl.getUniformLocation(prog, k);
    const colors = (canvas.dataset.colors || "#ffba27,#ff5d3a,#ef3c8f,#7a3cff,#6ec3f4").split(",");
    ["c0", "c1", "c2", "c3", "c4"].forEach((k, i) => gl.uniform3fv(U(k), hex(colors[i])));
    const uRes = U("res"), uT = U("t");

    const scale = 0.6; // draw at reduced resolution; the gradient is soft so it upscales cleanly
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2) * scale;
      canvas.width = Math.max(1, Math.round(canvas.clientWidth * dpr));
      canvas.height = Math.max(1, Math.round(canvas.clientHeight * dpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uRes, canvas.width, canvas.height);
    };
    resize();
    addEventListener("resize", resize);

    let visible = true;
    if ("IntersectionObserver" in window) new IntersectionObserver((e) => { visible = e[0].isIntersecting; }).observe(canvas);
    const start = performance.now() - 20000;
    const frame = (now) => {
      if (visible && !document.hidden) { gl.uniform1f(uT, (now - start) / 1000); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      if (!reduce) requestAnimationFrame(frame);
    };
    if (reduce) { gl.uniform1f(uT, 40); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    else requestAnimationFrame(frame);
  }

  document.querySelectorAll("canvas.mesh").forEach(mesh);
})();
