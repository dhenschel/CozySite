// This context belongs exclusively to the rain layer. The 2D fallback has its own canvas.
function createRainRenderer(canvas, onFailure) {
  // A full flock, including clouds and stars, fits into one draw call.
  const capacity = 1280; // 1,000 ducks + 200 stars + 20 clouds of four parts
  const floatsPerSprite = 8;
  const instances = new Float32Array(capacity * floatsPerSprite);
  // The initial 16 × 512² layers cost 21.3 MiB including mipmaps. Only a
  // frame with more than 16 distinct images needs the second 21.3 MiB.
  const full = { unit: 0, side: 512, count: 16 };
  const compact = { unit: 1, side: 256, count: 64 };
  const layers = new Map();
  let gl, program, vertexArray, corners, buffer, viewport, hazeColor, staging;
  let disposed = false;
  let count = 0;
  let sequence = 0;
  let lastFlush = 0;
  let frameStart = 0;
  let frame = 0;
  let pixelRatio = 1;
  let fullBusy = false;

  function dispose() {
    if (disposed) return;
    disposed = true;
    canvas.removeEventListener("webglcontextlost", fail);
    layers.clear();
    staging = null;
    if (!gl || gl.isContextLost()) return;
    gl.useProgram(null);
    gl.bindVertexArray(null);
    if (program) gl.deleteProgram(program);
    if (vertexArray) gl.deleteVertexArray(vertexArray);
    if (corners) gl.deleteBuffer(corners);
    if (buffer) gl.deleteBuffer(buffer);
    if (full.texture) gl.deleteTexture(full.texture);
    if (compact.texture) gl.deleteTexture(compact.texture);
  }

  function fail() {
    if (disposed) return;
    dispose();
    onFailure();
  }

  function hasHardwareRenderer() {
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    if (!info) return false;
    const name = gl.getParameter(info.UNMASKED_RENDERER_WEBGL);
    if (/swiftshader|llvmpipe|lavapipe|softpipe|software|basic render|warp\b|virtualbox|vmware|virgl/i.test(name)) {
      return false;
    }
    // Unknown or masked implementations keep the 2D path.
    return /\b(adreno|amd|apple|ati|geforce|intel|mali|nvidia|powervr|qualcomm|radeon|tegra|videocore|vivante|xclipse)\b/i.test(name);
  }

  function attachShader(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }

  function allocate(bank) {
    const target = gl.TEXTURE_2D_ARRAY;
    gl.activeTexture(gl.TEXTURE0 + bank.unit);
    bank.texture = gl.createTexture();
    gl.bindTexture(target, bank.texture);
    gl.texStorage3D(target, 1 + Math.log2(bank.side), gl.RGBA8, bank.side, bank.side, bank.count);
    gl.texParameteri(target, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(target, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_NEAREST);
    gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    // Both samplers initially point at unit 0. Never sample an incomplete texture.
    if (bank === compact) gl.uniform1i(gl.getUniformLocation(program, "compactSprites"), bank.unit);
    if (gl.getError() !== gl.NO_ERROR) throw new Error("Cannot allocate rain textures");
  }

  function initialize() {
    gl = canvas.getContext("webgl2", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      failIfMajorPerformanceCaveat: true,
    });
    if (!gl || !hasHardwareRenderer()) return false;

    program = gl.createProgram();
    attachShader(gl.VERTEX_SHADER, `#version 300 es
      layout(location = 0) in vec2 corner;
      layout(location = 1) in vec4 rect;
      layout(location = 2) in vec4 angleLayerAlphaHaze;
      uniform vec2 viewport;
      out vec3 uv;
      out float opacity;
      out float haze;
      void main() {
        float c = cos(angleLayerAlphaHaze.x);
        float s = sin(angleLayerAlphaHaze.x);
        vec2 local = (corner - 0.5) * rect.zw;
        vec2 point = rect.xy + mat2(c, s, -s, c) * local;
        gl_Position = vec4(point / viewport * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
        uv = vec3(corner, angleLayerAlphaHaze.y);
        opacity = angleLayerAlphaHaze.z;
        haze = angleLayerAlphaHaze.w;
      }`);
    attachShader(gl.FRAGMENT_SHADER, `#version 300 es
      precision highp float;
      uniform highp sampler2DArray sprites;
      uniform highp sampler2DArray compactSprites;
      uniform vec3 hazeColor;
      in vec3 uv;
      in float opacity;
      in float haze;
      out vec4 color;
      void main() {
        // Compute gradients before branching so both arrays use the right mip level.
        vec2 dx = dFdx(uv.xy);
        vec2 dy = dFdy(uv.xy);
        color = uv.z < ${full.count - .5}
          ? textureGrad(sprites, uv, dx, dy)
          : textureGrad(compactSprites, vec3(uv.xy, uv.z - ${full.count}.0), dx, dy);
        color *= opacity;
        color.rgb = mix(color.rgb, hazeColor * color.a, haze);
      }`);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
    gl.useProgram(program);
    viewport = gl.getUniformLocation(program, "viewport");
    hazeColor = gl.getUniformLocation(program, "hazeColor");

    vertexArray = gl.createVertexArray();
    gl.bindVertexArray(vertexArray);
    corners = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, instances.byteLength, gl.DYNAMIC_DRAW);
    const stride = floatsPerSprite * Float32Array.BYTES_PER_ELEMENT;
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, stride, 0);
    gl.vertexAttribDivisor(1, 1);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, stride, 4 * Float32Array.BYTES_PER_ELEMENT);
    gl.vertexAttribDivisor(2, 1);

    allocate(full);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);

    const surface = document.createElement("canvas");
    surface.width = surface.height = full.side;
    // Keep staging on the CPU. Uploading a GPU canvas directly can block
    // drawing while the browser waits for each new sprite to be read back.
    staging = surface.getContext("2d", { willReadFrequently: true });
    if (!staging || gl.getError() !== gl.NO_ERROR) return false;
    canvas.addEventListener("webglcontextlost", fail);
    return true;
  }

  function updateMipmaps(bank) {
    if (!bank.dirty) return;
    gl.activeTexture(gl.TEXTURE0 + bank.unit);
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    bank.dirty = false;
  }

  function flush() {
    if (!count) return;
    updateMipmaps(full);
    updateMipmaps(compact);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, instances, 0, count * floatsPerSprite);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
    lastFlush = sequence;
    count = 0;
  }

  function upload({ image, layer }) {
    const bank = layer < full.count ? full : compact;
    if (!bank.texture) allocate(bank);
    const side = bank.side;
    const index = bank === full ? layer : layer - full.count;
    staging.clearRect(0, 0, side, side);
    staging.drawImage(image, 0, 0, side, side);
    const pixels = staging.getImageData(0, 0, side, side);
    gl.activeTexture(gl.TEXTURE0 + bank.unit);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, index, side, side, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    bank.dirty = true;
  }

  function nextLayer() {
    if (layers.size < full.count) return layers.size;
    let oldest;
    for (const entry of layers.values()) {
      if (!oldest || entry.used < oldest.used) oldest = entry;
    }
    // Recycle inactive art (e.g. after changing theme) before growing.
    if (oldest.used > frameStart && layers.size < full.count + compact.count) return layers.size;
    if (oldest.used > lastFlush) flush();
    layers.delete(oldest.image);
    return oldest.layer;
  }

  function promote(entry) {
    // A held duck or a large cloud can reclaim a full-size layer. Remember
    // large draws for one more frame so repeated small/large pairs don't
    // evict each other every time the painter visits them in a different order.
    let small;
    for (const candidate of layers.values()) {
      if (candidate.layer >= full.count || candidate.lastLarge >= frame - 1) continue;
      if (!small || candidate.used < small.used) small = candidate;
    }
    if (!small) {
      fullBusy = true;
      return false;
    }
    // Draw any queued users before reusing their slots. Never sort by image.
    if (small.used > lastFlush || entry.used > lastFlush) flush();
    [small.layer, entry.layer] = [entry.layer, small.layer];
    upload(small);
    return true;
  }

  function begin(widthCSS, heightCSS, tint) {
    if (disposed) return;
    frame++;
    frameStart = sequence;
    fullBusy = false;
    pixelRatio = Math.max(canvas.width / widthCSS, canvas.height / heightCSS);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(viewport, widthCSS, heightCSS);
    gl.uniform3f(hazeColor, tint[0] / 255, tint[1] / 255, tint[2] / 255);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  function draw(asset, centerX, centerY, widthCSS, heightCSS, angleInRadians, opacity = 1, haze = 0) {
    if (disposed || !asset.image) return;
    if (count === capacity) flush();
    let entry = layers.get(asset.image);
    const large = Math.max(widthCSS, heightCSS) * pixelRatio > compact.side;
    if (!entry || (large && entry.layer >= full.count && !fullBusy)) {
      try {
        if (!entry) {
          entry = { image: asset.image, layer: nextLayer(), used: 0, lastLarge: -1 };
          layers.set(asset.image, entry);
        }
        const promoted = large && entry.layer >= full.count && !fullBusy && promote(entry);
        if (!entry.used || promoted) upload(entry);
      } catch {
        fail();
        return;
      }
    }
    if (large) entry.lastLarge = frame;
    entry.used = ++sequence;
    let i = count++ * floatsPerSprite;
    instances[i++] = centerX;
    instances[i++] = centerY;
    instances[i++] = widthCSS;
    instances[i++] = heightCSS;
    instances[i++] = angleInRadians;
    instances[i++] = entry.layer;
    instances[i++] = opacity;
    instances[i] = haze;
  }

  function end() {
    if (!disposed) flush();
  }

  try {
    if (initialize()) return { begin, draw, end, dispose };
  } catch {
    // WebGL can be unavailable or blocked by browser policy.
  }
  dispose();
  return null;
}
