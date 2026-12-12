import { rows } from './edgePull.js?v=edge-pull-1';

const vertex = `
attribute vec3 xyz;
attribute vec2 uv;
attribute float shade;
varying vec2 thread;
varying float light;
uniform vec2 size;
void main(){
  thread = uv;
  light = shade;
  gl_Position = vec4(2.0 * xyz.x / size.x - 1.0, 1.0 - 2.0 * xyz.y / size.y, xyz.z / 512.0, 1.0);
}`;
const fragment = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 thread;
varying float light;
uniform sampler2D cloth;
void main(){
  vec3 base = texture2D(cloth,thread).rgb;
  vec3 tint = vec3(1.0, 0.965, 0.90);
  gl_FragColor = vec4(base * light * mix(tint,vec3(1.0),smoothstep(.43,1.,light)),1.0);
}`;

export function meshRenderer(canvas, height, margin) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true });
  if (!gl) throw Error('WebGL unavailable');
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  const size = gl.getUniformLocation(program, 'size');
  function begin(width, clothHeight = height) {
    height = clothHeight;
    gl.uniform2f(size, width, height + 2 * margin);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  }
  function upload(texture, cloth = gl.createTexture()) {
    gl.bindTexture(gl.TEXTURE_2D, cloth);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const mipmaps = !(texture.width & (texture.width - 1)) && !(texture.height & (texture.height - 1));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mipmaps ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    if (mipmaps) gl.generateMipmap(gl.TEXTURE_2D);
    return cloth;
  }
  const vertexBuffer = gl.createBuffer(), indexBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
  for (const [name, size, offset] of [['xyz', 3, 0], ['uv', 2, 3], ['shade', 1, 5]]) {
    const loc = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 24, offset * 4);
  }

  let vertices, indices, columns;
  function resize(n) {
    columns = n;
    vertices = new Float32Array(columns * (rows + 1) * 6);
    indices = new Uint16Array((columns - 1) * rows * 6);
    let k = 0;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < columns - 1; i++) {
        const a = j * columns + i, b = a + columns;
        indices.set([a, a + 1, b, b, a + 1, b + 1], k);
        k += 6;
      }
    }
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  }

  function paint(cloth, width, mode, row, inset = margin) {
    let middle;
    for (let j = 0; j <= rows; j++) {
      const v = j / rows;
      const line = row(v);
      if (j === rows / 2) middle = line;
      if (columns !== line.length) resize(line.length);
      // A light high on the left. A running horizon along the yarn casts
      // a soft penumbra across folds which turn away from the light.
      let horizon = -Infinity;
      for (let i = 0; i < columns; i++) {
        const point = line[i];
        const prev = line[Math.max(0, i - 1)], next = line[Math.min(columns - 1, i + 1)];
        const dx = next.x - prev.x, dz = next.depth - prev.depth;
        const norm = Math.hypot(dx, dz);
        const facing = dx / norm, slope = dz / norm;
        const ray = 1.45 * point.x - point.depth;
        horizon = Math.max(horizon, ray);
        const shadow = Math.min(1, (horizon - ray) / 32);
        const ambient = mode === 'box' ? Math.min(.16, point.depth / 850) : point.depth / 270;
        const shade = Math.max(.35, 1 - .18 * (1 - facing) - .265 * slope - .18 * shadow - ambient);
        const k = (j * columns + i) * 6;
        vertices[k] = inset + point.x;
        vertices[k + 1] = margin + v * height + point.y;
        vertices[k + 2] = point.depth;
        vertices[k + 3] = point.u / width;
        vertices[k + 4] = v;
        vertices[k + 5] = shade;
      }
    }
    gl.bindTexture(gl.TEXTURE_2D, cloth);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.DYNAMIC_DRAW);
    gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
    return middle;
  }
  function dispose(texture) {
    if (texture) gl.deleteTexture(texture);
    gl.deleteBuffer(vertexBuffer);
    gl.deleteBuffer(indexBuffer);
    gl.deleteProgram(program);
  }
  return { begin, upload, paint, dispose, maxSize: gl.getParameter(gl.MAX_TEXTURE_SIZE) };
}
