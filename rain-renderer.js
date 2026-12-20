// This context belongs exclusively to the rain layer. The 2D fallback has its own canvas.
function createRainRenderer(canvas, onFailure, deferCompilation = false) {
  // A full flock, including clouds and stars, fits into one draw call.
  const capacity = 3280; // 1,000 ducks, 2 lids each, 200 stars + 20 clouds of four parts
  const floatsPerSprite = 9;
  const instances = new Float32Array(capacity * floatsPerSprite);
  // Keep the expensive sizes for clouds and foreground ducks. At 33, 289,
  // 545 and 801 distinct images another 12 MiB covers 256 smaller sprites.
  // No array requires more than the WebGL 2 minimum of 256 layers.
  const banks = [];
  const bankForLayer = [];
  function addBank(side, count) {
    const unit = banks.length;
    const first = bankForLayer.length;
    const bank = { unit, side, count, first, end: first + count, sampler: "sprites" + unit };
    banks.push(bank);
    for (let i = 0; i < count; i++) bankForLayer.push(bank);
    return bank;
  }
  const full = addBank(512, 8);
  const compact = addBank(256, 24);
  const smallSide = 96;
  for (let i = 0; i < 4; i++) addBank(smallSide, 256);
  const idleFrames = 180;
  const slots = [];
  const layers = new Map();
  const visible = new Array(bankForLayer.length);
  const requests = new Array(capacity);
  let gl, program, vertexArray, corners, buffer, viewport, hazeColor, lightColor, staging;
  let disposed = false;
  let compiling, linkDeadline;
  let count = 0;
  let distinct = 0;
  let batch = 1;
  let frame = 0;
  let pixelRatio = 1;

  function dispose() {
    if (disposed) return;
    disposed = true;
    canvas.removeEventListener("webglcontextlost", fail);
    layers.clear();
    visible.length = requests.length = slots.length = 0;
    staging = null;
    if (!gl || gl.isContextLost()) return;
    gl.useProgram(null);
    gl.bindVertexArray(null);
    if (program) gl.deleteProgram(program);
    if (vertexArray) gl.deleteVertexArray(vertexArray);
    if (corners) gl.deleteBuffer(corners);
    if (buffer) gl.deleteBuffer(buffer);
    for (const bank of banks) if (bank.texture) gl.deleteTexture(bank.texture);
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
    bank.lastNeeded = frame;
    gl.bindTexture(target, bank.texture);
    gl.texStorage3D(target, 1 + Math.floor(Math.log2(bank.side)), gl.RGBA8, bank.side, bank.side, bank.count);
    gl.texParameteri(target, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(target, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_NEAREST);
    gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    // Unused samplers point at unit 0 until their array is allocated.
    gl.uniform1i(gl.getUniformLocation(program, bank.sampler), bank.unit);
    // The first allocation is checked with the rest of the initial setup.
    if (bank.unit && gl.getError() !== gl.NO_ERROR) throw new Error("Cannot allocate rain textures");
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

    const parallel = deferCompilation && gl.getExtension("KHR_parallel_shader_compile");
    program = gl.createProgram();
    attachShader(gl.VERTEX_SHADER, `#version 300 es
      layout(location = 0) in vec2 corner;
      layout(location = 1) in vec4 rect;
      layout(location = 2) in vec4 angleLayerAlphaHaze;
      layout(location = 3) in float light;
      uniform vec2 viewport;
      out vec3 uv;
      out float opacity;
      out float haze;
      out vec4 halo;
      void main() {
        float c = cos(angleLayerAlphaHaze.x);
        float s = sin(angleLayerAlphaHaze.x);
        vec2 local = (corner - 0.5) * rect.zw;
        vec2 point = rect.xy + mat2(c, s, -s, c) * local;
        gl_Position = vec4(point / viewport * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
        uv = vec3(corner, angleLayerAlphaHaze.y);
        halo = vec4(0.0, 0.0, -1.0, 0.0);
        if (light > 0.0) {
          // Sample just the unlit body, with the original Photoshop offset.
          vec2 pos = corner * 1229.0;
          vec2 inset = light == 3.0 || light == 4.0 ? vec2(136.0, 129.0) : vec2(139.0);
          uv.xy = (pos - inset) / 950.0;
          bool strong = light == 2.0 || light == 4.0 || light == 6.0;
          vec2 center = strong ? vec2(632.5, 618.5) : vec2(623.5, 606.5);
          float radius = strong ? 416.5 : 547.0;
          halo = vec4((pos - center) / radius, strong ? 193.5 / radius : 0.0, light > 4.0 ? radius : 0.0);
        }
        opacity = angleLayerAlphaHaze.z;
        haze = angleLayerAlphaHaze.w;
      }`);
    attachShader(gl.FRAGMENT_SHADER, `#version 300 es
      precision highp float;
      ${banks.map(bank => `uniform highp sampler2DArray ${bank.sampler};`).join("\n")}
      uniform vec3 hazeColor;
      uniform vec3 lightColor;
      in vec4 halo;
      in vec3 uv;
      in float opacity;
      in float haze;
      out vec4 color;
      void main() {
        // Literal sampler names work on WebGL 2, including mobile GPUs.
        // Take derivatives outside the branch for consistent mip selection.
        vec2 dx = dFdx(uv.xy);
        vec2 dy = dFdy(uv.xy);
        ${banks.map(bank => {
          const test = bank.end === bankForLayer.length ? "" : `if (uv.z < ${bank.end - .5}) `;
          return `${test}color = textureGrad(${bank.sampler}, vec3(uv.xy, uv.z - ${bank.first}.0), dx, dy);`;
        }).join("\n        else ")}
        if (halo.z >= 0.0) {
          // Clamp-to-edge must not streak a wing into the light.
          if (any(greaterThan(abs(uv.xy - 0.5), vec2(0.5)))) color = vec4(0.0);
          float r = length(halo.xy);
          float t = clamp(r - halo.z, 0.0, 1.0);
          float alpha = (1.0 - t * (0.5 + t * (1.5 - t))) * (1.0 - color.a);
          // Leave the sky visible through the ice. Only its rim catches the light.
          if (halo.w > 0.0) alpha *= smoothstep(350.0, 455.0, r * halo.w);
          color += vec4(lightColor, 1.0) * alpha;
        }
        color *= opacity;
        // Negative haze is reserved for overcast clouds. Shade the
        // underside without an extra texture or a second sprite pass.
        if (haze < 0.0) {
          color.rgb = mix(color.rgb, vec3(.141, .192, .318) * color.a, -haze * (.48 + .52 * uv.y));
        } else color.rgb = mix(color.rgb, hazeColor * color.a, haze);
      }`);
    gl.linkProgram(program);
    canvas.addEventListener("webglcontextlost", fail);
    if (parallel && parallel.COMPLETION_STATUS_KHR !== undefined) {
      compiling = parallel;
      linkDeadline = performance.now() + 2000;
      gl.flush();
      return true;
    }
    return finishSetup();
  }

  // Keep the 2D frame visible while the driver compiles the shaders.
  // Only test link status (a blocking query) after compilation completes.
  function ready() {
    if (!compiling || disposed) return !disposed;
    try {
      if (!gl.getProgramParameter(program, compiling.COMPLETION_STATUS_KHR)) {
        if (performance.now() > linkDeadline) fail();
        return false;
      }
      compiling = null;
      if (finishSetup()) return true;
    } catch { /* Continue in 2D. */ }
    fail();
    return false;
  }

  function finishSetup() {
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
    gl.useProgram(program);
    viewport = gl.getUniformLocation(program, "viewport");
    hazeColor = gl.getUniformLocation(program, "hazeColor");
    lightColor = gl.getUniformLocation(program, "lightColor");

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
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 1, gl.FLOAT, false, stride, 8 * Float32Array.BYTES_PER_ELEMENT);
    gl.vertexAttribDivisor(3, 1);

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
    return true;
  }

  function updateMipmaps(bank) {
    if (!bank.dirty) return;
    gl.activeTexture(gl.TEXTURE0 + bank.unit);
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    bank.dirty = false;
  }

  function flush() {
    if (!count || disposed) return;
    try {
      assignLayers();
      for (const bank of banks) updateMipmaps(bank);
    } catch {
      fail();
      return;
    }
    // Resolve slots after all size decisions, still in painter's order.
    for (let i = 0; i < count; i++) {
      instances[i * floatsPerSprite + 5] = requests[i].layer;
      requests[i] = null;
    }
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, instances, 0, count * floatsPerSprite);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
    batch++;
    count = distinct = 0;
  }

  function upload({ image, layer }) {
    const bank = bankForLayer[layer];
    if (!bank.texture) allocate(bank);
    const side = bank.side;
    const index = layer - bank.first;
    // Dense flocks already have correctly sized, premultiplied bitmaps.
    // Skip an extra canvas copy and pixel read for each of those motifs.
    let pixels = image;
    if (image.width !== side || image.height !== side ||
        typeof ImageBitmap === "undefined" || !(image instanceof ImageBitmap)) {
      staging.clearRect(0, 0, side, side);
      if (image.paintSprite) image.paintSprite(staging, side);
      else staging.drawImage(image, 0, 0, side, side);
      pixels = staging.getImageData(0, 0, side, side);
    }
    gl.activeTexture(gl.TEXTURE0 + bank.unit);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, index, side, side, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    bank.dirty = true;
  }

  // Promote the largest use of each motif, even if it is behind small ducks
  // in other parts of the scene. Keep a one-frame grace period at each size
  // boundary so a change in draw order cannot make two motifs swap every frame.
  function promote(bank, demand) {
    let slot = bank.first;
    for (let i = 0; i < distinct; i++) {
      const entry = visible[i];
      if (entry.layer < bank.end || entry[demand] !== frame) continue;
      while (slot < bank.end && slots[slot][demand] >= frame - 1) slot++;
      if (slot === bank.end) return;
      const victim = slots[slot];
      slots[entry.layer] = victim;
      victim.layer = entry.layer;
      slots[slot] = entry;
      entry.layer = slot++;
      entry.dirty = victim.dirty = true;
    }
  }

  // Slots can remain scattered after a long, varied rain. Only shrink after
  // sustained lower demand. Move at most two visible images per batch into
  // lower slots, releasing whole trailing arrays as they become empty.
  function trimLayers() {
    let limit = slots.length;
    for (const bank of banks) {
      if (bank.first >= limit) break;
      if (distinct > bank.first) bank.lastNeeded = frame;
      else if (frame - bank.lastNeeded >= idleFrames) {
        limit = bank.first;
        break;
      }
    }
    if (limit === slots.length) return;
    let slot = 0, moves = 0;
    while (slots.length > limit) {
      const entry = slots[slots.length - 1];
      if (entry.batch === batch) {
        if (moves === 2) break;
        while (slots[slot].batch === batch) slot++;
        layers.delete(slots[slot].image);
        slots[slot] = entry;
        entry.layer = slot++;
        entry.dirty = true;
        moves++;
      } else {
        layers.delete(entry.image);
      }
      slots.pop();
    }
    for (const bank of banks) {
      if (!bank.texture || bank.first < slots.length) continue;
      gl.uniform1i(gl.getUniformLocation(program, bank.sampler), 0);
      gl.activeTexture(gl.TEXTURE0 + bank.unit);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
      gl.deleteTexture(bank.texture);
      bank.texture = null;
      bank.dirty = false;
    }
  }

  function assignLayers() {
    // All images for this batch are now known. Only evict invisible ones.
    // Keep recurring lids and sporadic visitors in unused space, without
    // allocating an extra bank for them. Each search only scans forward.
    const previous = slots.length;
    const reserved = bankForLayer[Math.max(previous, distinct) - 1].end;
    let cold = 0, victim = 0;
    for (let i = 0; i < distinct; i++) {
      const entry = visible[i];
      if (entry.layer >= 0) continue;
      while (cold < previous && slots[cold].image && slots[cold].batch >= batch - idleFrames) cold++;
      let slot;
      if (cold < previous) slot = cold++;
      else if (slots.length < reserved) slot = slots.length;
      else {
        while (slots[victim].batch === batch) victim++;
        slot = victim++;
      }
      if (slots[slot]) layers.delete(slots[slot].image);
      slots[slot] = entry;
      entry.layer = slot;
    }
    if (slots.length > full.end) trimLayers();
    if (slots.length > full.end) {
      promote(full, "priority");
      promote(full, "large");
    }
    if (slots.length > compact.end) promote(compact, "medium");
    for (let i = 0; i < distinct; i++) {
      const entry = visible[i];
      if (entry.dirty) {
        upload(entry);
        entry.dirty = false;
      }
      visible[i] = null;
    }
  }

  // Optional startup path. The caller can yield between images. Defer
  // mipmaps until the first draw and never displace a visible sprite.
  function prepare({ image }) {
    if (image?.light) image = image.body;
    if (disposed || frame || !image || slots.length >= bankForLayer.length || layers.has(image)) return;
    const entry = { image, layer: slots.length, large: -1, medium: -1, dirty: false, batch: 0 };
    try {
      upload(entry);
      slots.push(entry);
      layers.set(image, entry);
    } catch {
      fail();
    }
  }

  // A replaced source must not stay alive through an idle texture slot.
  function release(image) {
    const entry = layers.get(image);
    if (!entry || entry.batch === batch) return;
    layers.delete(image);
    entry.image = null;
    entry.priority = entry.large = entry.medium = -1;
  }

  const gold = [232, 201, 60];
  function begin(widthCSS, heightCSS, tint, light = gold) {
    if (disposed) return;
    frame++;
    pixelRatio = Math.max(canvas.width / widthCSS, canvas.height / heightCSS);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(viewport, widthCSS, heightCSS);
    gl.uniform3f(hazeColor, tint[0] / 255, tint[1] / 255, tint[2] / 255);
    gl.uniform3f(lightColor, light[0] / 255, light[1] / 255, light[2] / 255);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  function draw(asset, centerX, centerY, widthCSS, heightCSS, angleInRadians, opacity = 1, haze = 0, priority = false) {
    if (disposed || !asset.image) return;
    if (count === capacity) flush();
    if (disposed) return;
    const light = asset.image.light || 0;
    const image = light ? asset.image.body : asset.image;
    let entry = layers.get(image);
    if (!entry || entry.batch !== batch) {
      if (distinct === visible.length) {
        flush();
        if (disposed) return;
        // The preceding batch used every slot, evicting any unseen entry.
        entry = null;
      }
      if (!entry) {
        entry = { image, layer: -1, large: -1, medium: -1, dirty: true, batch };
        layers.set(image, entry);
      }
      entry.batch = batch;
      visible[distinct++] = entry;
    }
    const pixels = Math.max(widthCSS, heightCSS) * pixelRatio * (light ? 950 / 1229 : 1);
    if (priority) entry.priority = frame;
    if (priority || pixels > compact.side) entry.large = frame;
    if (priority || pixels > smallSide) entry.medium = frame;
    requests[count] = entry;
    let i = count++ * floatsPerSprite;
    instances[i++] = centerX;
    instances[i++] = centerY;
    instances[i++] = widthCSS;
    instances[i++] = heightCSS;
    instances[i++] = angleInRadians;
    i++; // assignLayers resolves this slot at submission
    instances[i++] = opacity;
    instances[i++] = haze;
    instances[i] = light;
  }

  function end() {
    if (!disposed) flush();
  }

  try {
    if (initialize()) return { ready, prepare, begin, draw, end, release, dispose };
  } catch {
    // WebGL can be unavailable or blocked by browser policy.
  }
  dispose();
  return null;
}

// On Canvas 2D keep one tintable mask for each size and strength. On
// WebGL use the same body texture for every light strength and colour.
// A glowing image is a recipe, not an extra 1229² canvas per family.
function createRainGlow(maxMaskSize = 512) {
  const profiles = [
    null,
    { x: 623, y: 606, inner: 0, outer: 547 },
    { x: 632, y: 618, inner: 193.5, outer: 610 },
  ];
  const halos = new Map();

  function halo(level, size, color, rim) {
    const key = size * 4 + level + (rim ? 2 : 0);
    const cached = halos.get(key);
    if (cached) {
      if (cached.color !== color) {
        cached.ctx.globalCompositeOperation = "source-in";
        cached.ctx.fillStyle = color;
        cached.ctx.fillRect(0, 0, size, size);
        cached.color = color;
      }
      return cached.ctx.canvas;
    }
    const { x, y, inner, outer } = profiles[level];
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const layer = ctx.createImageData(size, size);
    const data = layer.data;
    const scale = 1229 / size;
    const rgb = parseInt(color.slice(1), 16);
    for (let row = 0, i = 0; row < size; row++) {
      const dy = (row + .5) * scale - .5 - y;
      for (let col = 0; col < size; col++, i += 4) {
        const dx = (col + .5) * scale - .5 - x;
        const r = Math.sqrt(dx * dx + dy * dy);
        if (r >= outer) continue;
        // The original Photoshop ramp is halfway between linear and smoothstep.
        const t = Math.max(0, (r - inner) / (outer - inner));
        data[i] = rgb >> 16;
        data[i + 1] = (rgb >> 8) & 255;
        data[i + 2] = rgb & 255;
        const edge = rim ? Math.max(0, Math.min(1, (r - 350) / 105)) : 1;
        data[i + 3] = 255 * (1 - t * (.5 + t * (1.5 - t))) * edge * edge * (3 - 2 * edge);
      }
    }
    ctx.putImageData(layer, 0, 0);
    halos.set(key, { ctx, color });
    return canvas;
  }

  return function glowingImage(body, level, family, color = "#e8c93c") {
    const rim = family === "xmas_ice_duck";
    const x = (family === "shaker_duck" ? 136 : 139) / 1229;
    const y = (family === "shaker_duck" ? 129 : 139) / 1229;
    const span = 950 / 1229;
    return {
      body, x, y, span, color,
      light: level + (rim ? 4 : family === "shaker_duck" ? 2 : 0),
      paintSprite(ctx, size) {
        // Only the smooth gradient needs scaling. Avoid keeping separate
        // 1024 and 1229 px masks of each strength for a few close-ups.
        if (size > maxMaskSize) {
          const quality = ctx.imageSmoothingQuality;
          ctx.imageSmoothingQuality = "low";
          ctx.drawImage(halo(level, maxMaskSize, this.color, rim), 0, 0, size, size);
          ctx.imageSmoothingQuality = quality;
        } else ctx.drawImage(halo(level, size, this.color, rim), 0, 0);
        ctx.drawImage(body, x * size, y * size, span * size, span * size);
      },
    };
  };
}
