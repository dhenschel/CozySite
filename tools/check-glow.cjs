// Compare premultiplied colours. Transparent RGB from the original exports
// carries no visual information. Readbacks are confined to this local test.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const port = Number(process.argv[2] || 8177);

async function checkIceSize(page) {
  await page.evaluate(() => {
    setRainPaused(true);
    Object.assign(state, { count: 2, size: 82, sizeVariance: 0, rotation: 0, rotationVariance: 0 });
    renderDucks(true);
  });
  await page.locator("#panelToggle").click({clickCount: 8});
  await page.locator('select[aria-label="Besondere Ente"]').selectOption("xmas_ice_duck");
  await page.getByRole("button", {name: "Ente zeigen"}).click();
  await page.waitForFunction(() => visitors.at(-1)?.asset.image);
  const check = async (side, level) => {
    const result = await page.evaluate(level => {
      if (level !== undefined) {
        glowLevelInput.value = String(level);
        glowLevelInput.dispatchEvent(new Event("input"));
      }
      const duck = visitors.at(-1), now = performance.now();
      const pose = getDuckVisualState(duck, now);
      const x = pose.left + pose.size / 2, y = pose.top + pose.displayHeight / 2;
      const side = pose.size * getDuckScale(duck, now) * 950 / duck.asset.sourceWidth;
      const hits = [0, .41, .49].map(u => isDuckPointHit(duck, x + u * side, y, now));
      return { x, y, side, hits };
    }, level);
    const {width, height} = page.viewportSize();
    assert(Math.abs(result.x - width / 2) < .01 && Math.abs(result.y - height / 2) < .01);
    assert(Math.abs(result.side - side) < .01);
    assert.deepEqual(result.hits, [true, true, false], "Cube edge must be clickable, halo must not");
    return result;
  };
  // Match the width of the duck itself, excluding ice and glow.
  const first = await check(82 * 1.34, 0);
  assert(Math.abs(first.side * 651 / 950 - 82 * 872 / 950) < .1);
  await check(first.side, 1);
  await check(first.side, 2);
  await page.mouse.move(first.x, first.y);
  await page.mouse.down();
  await check(first.side * 2);
  await page.mouse.up();
  await check(first.side * 1.75);
  await page.evaluate(() => { state.size = 420; renderDucks(); });
  for (const [width, height] of [[320, 568], [568, 320]]) {
    await page.setViewportSize({width, height});
    await page.waitForFunction(() => duckCanvasWidth === innerWidth && duckCanvasHeight === innerHeight);
    await check(320 * .96);
  }
  console.log("Ice duck body, hit mask, lift and phone rotation");
}

async function run(browser) {
  const page = await browser.newPage({ viewport: {width: 1366, height: 768}, locale: "de-DE" });
  const errors = [], files = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("response", r => {
    if (r.status() >= 400) errors.push(r.url());
    if (/\/images\/ducks\/web\/.+\.webp/.test(r.url())) files.push(new URL(r.url()).pathname);
  });
  await page.goto("http://127.0.0.1:" + port, { waitUntil: "networkidle" });
  await page.click("#panelToggle");
  await page.locator('[name=glowColor]').nth(2).click();
  assert.equal(await page.inputValue("#glowLevel"), "1");
  await page.click(".theme-switch");
  await page.click("#customLight");
  await page.fill(".glow-hex", "#c65ab2");
  await page.click(".glow-apply");
  const actual = await page.evaluate(async () => {
    const next = () => new Promise(requestAnimationFrame);
    await next();
    const result = [lightHex, lightRgb, !!lightPicker.closest(".selected")];
    const duck = duckPool[0];
    setRainPaused(true);
    duck.logicalSize = 520;
    const sizes = [];
    for (const level of [0,1,2]) {
      glowLevelInput.value = String(level);
      glowLevelInput.dispatchEvent(new Event("input"));
      await next();
      const visual = getDuckVisualState(duck, performance.now());
      sizes.push([visual.left + visual.size/2, visual.top + visual.displayHeight/2,
        visual.size * 950 / duck.asset.sourceWidth]);
    }
    const mask = isDuckPointHit(duck, sizes[2][0], sizes[2][1]);
    return { result, sizes, mask, bytes: (duck.asset.body || duck.asset).hitMask?.byteLength };
  });
  assert.deepEqual(actual.result, ["#c65ab2", [198,90,178], true]);
  assert.equal(actual.mask, true);
  assert.equal(actual.bytes, 2048);
  for (const size of actual.sizes) for (let i = 0; i < 3; i++) assert(Math.abs(size[i] - actual.sizes[0][i]) < 1e-5);
  assert(Math.abs(actual.sizes[0][2] - 520) < 1e-5);
  assert(files.every(file => /\/(256|512)\/duck\.webp$/.test(file)), "Unexpected artwork preload: " + files);
  console.log("Colour selection, body size, position, hit map, initial assets", files.join(", "));
  const report = await page.evaluate(async () => {
    const side = 512;
    const canvas = () => {
      const c = document.createElement("canvas");
      c.width = c.height = side;
      return c;
    };
    const surface = canvas(), fallback = canvas().getContext("2d", {willReadFrequently:true});
    const renderer = createRainRenderer(surface, () => { throw Error("Lost WebGL during comparison"); });
    const gl = renderer && surface.getContext("webgl2");
    const glow = createRainGlow();
    const read = async src => {
      const image = new Image();
      image.src = "images/ducks/web/" + src + ".webp";
      await image.decode();
      return image;
    };
    function pixels(image) {
      fallback.clearRect(0,0,side,side);
      if (image.paintSprite) image.paintSprite(fallback,side);
      else fallback.drawImage(image, 0,0,side,side);
      const data = fallback.getImageData(0,0,side,side).data;
      for(let i=0;i<data.length;i+=4) {
        const a=data[i+3]/255;
        data[i]*=a;data[i+1]*=a;data[i+2]*=a;
      }
      return data;
    }
    function gpu(image, color) {
      renderer.begin(side, side, [0,0,0], color);
      renderer.draw({image}, side/2, side/2, side, side, 0);
      renderer.end();
      const data = new Uint8Array(side * side * 4);
      gl.readPixels(0,0,side,side,gl.RGBA,gl.UNSIGNED_BYTE,data);
      if(gl.getError() || gl.isContextLost()) throw Error("WebGL read failed");
      return data;
    }
    function difference(a,b,flip = false) {
      let rgb=0,alpha=0;
      for(let y=0;y<side;y++) {
        const other=(flip ? side-1-y : y)*side;
        for(let x=0;x<side;x++) {
          const i=4*(y*side+x), j=4*(other+x);
          for(let k=0;k<3;k++) rgb+=Math.abs(a[i+k]-b[j+k]);
          alpha+=Math.abs(a[i+3]-b[j+3]);
        }
      }
      return [+(rgb/(side*side*3)).toFixed(3), +(alpha/(side*side)).toFixed(3)];
    }
    const report=[];
    for (const [family] of Object.entries(NON_GLOWING_ASSET_SET.byKey)) {
      if (!["duck","bread_duck","shaker_duck","glasses_duck","spezi_duck","real_duck","sign_duck"].includes(family)) continue;
      const body=await read("512/"+family);
      for(const level of [1,2]){
        const original=await read(level===1?"halfglowing_version/"+family+"_halfglow":"glowing_vesion/"+family+"_glow");
        const generated=glow(body,level,family);
        const cpu=pixels(generated);
        const delta=difference(pixels(original),cpu);
        const custom=glow(body,level,family,"#28c670");
        const shader=gl && difference(cpu,gpu(generated),true);
        const tint=gl && difference(pixels(custom),gpu(custom,[40,198,112]),true);
        report.push({family, level, delta, shader, tint});
      }
    }
    // Sample the top facet inside the transparent cube. The rim may glow,
    // but changing strength must not fill in the sky behind that facet.
    const ice = await read("512/xmas_ice_duck");
    const iceReports = [];
    for (const level of [1, 2]) {
      const sprite = glow(ice, level, "xmas_ice_duck");
      const cpu = pixels(sprite);
      const shader = gl && difference(cpu, gpu(sprite), true);
      const alpha = cpu[(128 * side + side / 2) * 4 + 3];
      iceReports.push({alpha, shader});
    }
    if (iceReports[0].alpha !== iceReports[1].alpha || iceReports.some(({ alpha, shader }) =>
      alpha < 20 || alpha > 220 || (shader && shader.some(value => value > 2)))) {
      throw Error("Ice transparency or GPU mismatch: " + JSON.stringify(iceReports));
    }
    renderer?.dispose();
    return report;
  });
  assert.equal(report.length, 14);
  for(const key of ["delta", "shader", "tint"]) {
    if (!report[0][key]) { console.log(key, "no hardware WebGL 2"); continue; }
    const max = [0,1].map(i => Math.max(...report.map(r=>r[key][i])));
    console.log(key, "max average RGB and alpha errors among 14 images", max);
    assert(max[0] < (key === "delta" ? 5 : 2) && max[1] < 2, JSON.stringify(report));
  }
  const large = await page.evaluate(async () => {
    const body = new Image();
    body.src = "images/ducks/web/512/duck.webp";
    await body.decode();
    const c = document.createElement("canvas");
    const ctx = c.getContext("2d", {willReadFrequently:true});
    const compact = createRainGlow(), reference = createRainGlow(1229);
    let peak = 0, mean = 0, changedBody = 0;
    for (const side of [1024,1229]) {
      c.width = c.height = side;
      ctx.imageSmoothingQuality = "high";
      const current = ctx.imageSmoothingQuality;
      // At feather edges a translucent body over an almost opaque halo
      // can round to alpha 255. Only use the body itself for this mask.
      const {x,y,span} = reference(body,1,"duck");
      ctx.drawImage(body,x * side,y * side,span * side,span * side);
      const unlit = ctx.getImageData(0,0,side,side).data;
      function render(glow, level, color) {
        ctx.clearRect(0,0,side,side);
        glow(body,level,"duck",color).paintSprite(ctx,side);
        if (ctx.imageSmoothingQuality !== current) throw Error("Image quality leaked from the halo");
        return ctx.getImageData(0,0,side,side).data;
      }
      for (const level of [1,2]) for (const color of ["#e8c93c","#32c6ef"]) {
        const a = render(compact,level,color), b = render(reference,level,color);
        let total = 0;
        for (let i = 3; i < a.length; i += 4) {
          const error = Math.abs(a[i]-b[i]);
          total += error;
          peak = Math.max(peak,error);
          if (unlit[i] === 255 && (a[i-1] !== b[i-1] ||
              a[i-2] !== b[i-2] || a[i-3] !== b[i-3])) changedBody++;
        }
        mean = Math.max(mean,total / (side * side));
      }
    }
    return {peak,mean,changedBody};
  });
  console.log("Close-up mask vs full resolution",large);
  assert(large.peak <= 2 && large.mean < .5);
  assert.equal(large.changedBody,0);
  // The compressed fallback copies must never clip the halo. Render the
  // original sprite into a larger padded square for an independent bound.
  const bounds = await page.evaluate(async () => {
    const glow = createRainGlow();
    const ref = document.createElement("canvas");
    const ctx = ref.getContext("2d", {willReadFrequently:true});
    let clipped = 0, cases = 0;
    for (const family of ["duck","shaker_duck"]) {
      const body = new Image();
      body.src = "images/ducks/web/256/" + family + ".webp";
      await body.decode();
      for (const level of [0,1,2]) {
        const asset = { image: level ? glow(body,level,family) : body, sourceWidth: 950, sourceHeight: 950 };
        for (const size of [30,64,100,150]) {
          const sprite = getDuckSprite(asset, size / duckDevicePixelRatio);
          const duck = { asset };
          for (const degrees of [0,3,7,15,20,34,45,57,79,90,111,135,187,269,322]) {
            const a = degrees * Math.PI / 180;
            duck.lastCacheAngle = undefined;
            newRotations = 0;
            if (!drawCachedRotation(duck, sprite, 160, 160, size, a)) throw Error("No rotation image");
            const item = rotations.get(duck);
            const pad = 48;
            const side = ref.width = ref.height = item.side + pad * 2;
            ctx.setTransform(Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), side/2, side/2);
            ctx.drawImage(sprite, -size/2, -size/2, size, size);
            const rgba = ctx.getImageData(0,0,side,side).data;
            for (let y = 0; y < side; y++) {
              const row = y >= pad && y < side - pad;
              for (let x = 0; x < side; x++) {
                if (row && x === pad) x = side - pad;
                if (rgba[4*(y*side+x)+3]) clipped++;
              }
            }
            cases++;
          }
          dropRotation(duck, rotations.get(duck));
        }
      }
    }
    return {cases, clipped};
  });
  console.log("Cached rotation bounds", bounds);
  assert.equal(bounds.clipped, 0);
  await checkIceSize(page);
  assert.deepEqual(errors, []);
  await page.close();
}
(async()=>{
  const browser = await chromium.launch({channel: "chrome"});
  try { await run(browser); } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
