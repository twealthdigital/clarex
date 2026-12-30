// the intro bottle as a real 3D model (plain WebGL, no library)
// units match the old 120 x 430 drawing: the nozzle hole sits at (44, 22)
window.bottle3d = (() => {
  const canvas = document.getElementById('bottle');
  const gl = canvas.getContext('webgl', {antialias: true, premultipliedAlpha: true});
  if (!gl) return () => {};

  const vs = `
    attribute vec3 p, n; attribute vec2 uv;
    uniform float drop;
    varying vec3 N; varying vec2 T;
    const float c = .9703, s = .2419; // tipped 14 degrees so the rounded tops show
    void main() {
      vec3 q = p; q.y -= drop;
      vec3 r = vec3(q.x, q.y * c - q.z * s, q.y * s + q.z * c);
      N = vec3(n.x, n.y * c - n.z * s, n.y * s + n.z * c);
      T = uv;
      gl_Position = vec4(r.x / 60., 1. - 2. * (22. - r.y) / 430., -r.z / 200., 1.);
    }`;
  const fs = `
    precision highp float;
    varying vec3 N; varying vec2 T;
    uniform sampler2D label; uniform float kind, turn;
    // a photo studio to reflect: two tall softboxes, a thin rim light and a warm floor
    float box(float a, float at, float w) { return smoothstep(w, w * .35, abs(a - at)); }
    vec3 studio(vec3 r) {
      float a = atan(r.x, r.z);
      vec3 c = mix(vec3(.12, .085, .06), vec3(.42, .34, .26), smoothstep(-.6, .9, r.y));
      c += vec3(1.05, 1.02, .97) * box(a, -.85, .6);
      c += vec3(.7, .66, .6) * box(a, .62, .16);
      c += vec3(.6, .5, .4) * box(a, 1.75, .55) + vec3(.45, .38, .3) * box(a, -2.1, .6);
      c += vec3(.9, .8, .65) * smoothstep(.55, .95, r.y);
      return c;
    }
    void main() {
      vec3 n = normalize(N), v = vec3(0., 0., 1.), r = reflect(-v, n);
      float face = max(n.z, 0.), fres = pow(1. - face, 4.);
      float lit = max(dot(n, normalize(vec3(-.55, .45, .7))), 0.);
      vec3 env = studio(r);
      vec3 gold = vec3(.93, .74, .45) * (env * .9 + lit * .22) + vec3(1., .95, .85) * pow(lit, 50.) * .45;
      vec3 col = gold;
      if (kind > 1.5) col = vec3(.015) + env * (.05 + .5 * fres) + pow(lit, 60.) * .4;
      else if (kind > .5) {
        vec3 lacquer = vec3(.17, .055, .018) * (.12 + 1.1 * lit * lit) + env * (.07 + .65 * fres);
        vec4 t = texture2D(label, vec2(fract(T.x + turn), T.y));
        col = mix(lacquer, gold * 1.08 + .05, t.a);
      }
      col = col / (1. + col * .22);
      gl_FragColor = vec4(pow(col, vec3(.95)), 1.);
    }`;
  const program = gl.createProgram();
  for (const [type, code] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, code);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(sh));
    gl.attachShader(program, sh);
  }
  gl.linkProgram(program);
  gl.useProgram(program);

  const SEG = 96, parts = [];
  function part(data, kind, moves) {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    parts.push({buffer, count: data.length / 8, kind, moves});
  }
  // spin a side profile of [radius, drawingY] points into a solid; each strip has a soft surface
  function lathe(profile, kind, moves) {
    const data = [], top = profile[0][1], tall = profile[profile.length - 1][1] - top || 1;
    const normals = profile.map((_, i) => {
      const a = profile[Math.max(0, i - 1)], b = profile[Math.min(profile.length - 1, i + 1)];
      const dr = b[0] - a[0], dy = a[1] - b[1], len = Math.hypot(dr, dy) || 1;
      return [-dy / len, dr / len];
    });
    const point = (i, j) => {
      const a = (j / SEG - .5) * Math.PI * 2, [r, y] = profile[i], [nr, ny] = normals[i];
      data.push(r * Math.sin(a), 22 - y, r * Math.cos(a), nr * Math.sin(a), ny, nr * Math.cos(a), j / SEG, (y - top) / tall);
    };
    for (let i = 0; i < profile.length - 1; i++) for (let j = 0; j < SEG; j++)
      for (const [di, dj] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) point(i + di, j + dj);
    part(data, kind, moves);
  }
  const arc = (r, y, rr, ry, from, to) => Array.from({length: 9}, (_, i) => {
    const a = from + (to - from) * i / 8;
    return [r + rr * Math.cos(a), y - ry * Math.sin(a)];
  });
  const q = Math.PI / 2;
  // ring with rounded edges: top face, side, bottom face
  function ring(r, y1, y2, round, kind, moves) {
    lathe([[0, y1], [r - round, y1]], kind, moves);
    lathe([...arc(r - round, y1 + round, round, round, q, 0), ...arc(r - round, y2 - round, round, round, 0, -q)], kind, moves);
    lathe([[r - round, y2], [0, y2]], kind, moves);
  }
  ring(16, 6, 46, 4, 0, true);                 // spray button
  ring(8, 42, 58, 1, 0);                       // stem
  ring(23, 52, 66, 3, 0);                      // collar
  lathe([[23, 64], ...arc(23, 92, 24, 28, q, 0)], 0); // shoulder
  ring(49, 90, 100, 4, 0);
  lathe([[46, 98], [46, 410]], 1);             // lacquered body
  ring(49, 408, 423, 5, 0);
  // the hole in the side of the button, turned a little towards us
  const hole = [], turnTo = -1.15, hx = Math.sin(turnTo), hz = Math.cos(turnTo);
  for (let i = 0; i < 24; i++) for (const k of [null, i, i + 1]) {
    const a = k * Math.PI / 12, side = k === null ? 0 : 3.8 * Math.cos(a), up = k === null ? 0 : 3.8 * Math.sin(a);
    hole.push(16.3 * hx + side * hz, up, 16.3 * hz - side * hx, hx, 0, hz, 0, 0);
  }
  part(hole, 2, true);

  // the label wraps right round the body
  const art = document.createElement('canvas');
  art.width = art.height = 1024;
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]])
    gl.texParameteri(gl.TEXTURE_2D, k, v);
  function paint() {
    const g = art.getContext('2d'), round = 2 * Math.PI * 46;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, 1024, 1024);
    g.setTransform(1024 / round, 0, 0, 1024 / 312, 512, -98 * 1024 / 312);
    g.fillStyle = g.strokeStyle = '#fff';
    g.textAlign = 'center';
    for (const y of [103, 108, 396, 401]) g.fillRect(-round / 2, y, round, 1.8);
    g.lineWidth = 1.8;
    g.stroke(new Path2D('M-30 116H30Q30 124 38 124V272Q30 272 30 280H-30Q-30 272 -38 272V124Q-30 124 -30 116Z'));
    g.lineWidth = .7;
    g.stroke(new Path2D('M-28 120H28Q29 127 34 128V268Q29 269 28 276H-28Q-29 269 -34 268V128Q-29 127 -28 120Z'));
    g.save();
    g.translate(-27, 130);
    g.scale(54 / 450, 54 / 450);
    g.translate(-380, -295);
    g.fill(new Path2D(document.getElementById('mono').getAttribute('d')));
    g.restore();
    const text = (words, y, size, style = '') => {
      g.font = `${style} 800 ${size}px "EB Garamond", Georgia, serif`;
      g.fillText(words, 0, y);
    };
    text('CLAR_EX', 204, 15);
    g.fill(new Path2D('M0 210l4 4-4 4-4-4ZM-18 213.500h11v1h-11ZM7 213.500h11v1H7Z'));
    text('Chocolate Musk', 236, 11.5, 'italic');
    text('PERFUMED SPRAY', 254, 6.2);
    text('200 ml', 380, 7);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, art);
  }
  paint();
  document.fonts.load('800 15px "EB Garamond"').then(paint, () => {});

  const at = name => gl.getAttribLocation(program, name), u = name => gl.getUniformLocation(program, name);
  const attrs = [[at('p'), 3, 0], [at('n'), 3, 12], [at('uv'), 2, 24]];
  const uDrop = u('drop'), uKind = u('kind'), uTurn = u('turn');
  gl.enable(gl.DEPTH_TEST);

  return (press, turn) => {
    const h = Math.min(2048, Math.round(canvas.clientHeight * Math.min(devicePixelRatio || 1, 2)));
    const w = Math.round(h * 120 / 430);
    if (canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(uTurn, turn);
    for (const p of parts) {
      gl.bindBuffer(gl.ARRAY_BUFFER, p.buffer);
      for (const [loc, size, offset] of attrs) {
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 32, offset);
      }
      gl.uniform1f(uDrop, p.moves ? press : 0);
      gl.uniform1f(uKind, p.kind);
      gl.drawArrays(gl.TRIANGLES, 0, p.count);
    }
  };
})();
