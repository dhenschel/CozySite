// From the project root, run `npm install --no-save --no-package-lock sharp@0.35.5`
// followed by `node tools/convert-ducks.cjs`. The website itself needs no Node.js.
const { mkdir, readdir } = require("node:fs/promises");
const { join } = require("node:path");
const sharp = require("sharp");

const source = join(__dirname, "..", "images", "ducks");
const output = join(source, "web");

async function convert() {
  await mkdir(output, { recursive: true });
  await sharp(join(source, "non_glowing_version", "duck.png"))
    .resize(128, 128)
    .png({ compressionLevel: 9, palette: true, quality: 95, effort: 10 })
    .toFile(join(output, "icon.png"));

  for (const folder of await readdir(source, { withFileTypes: true })) {
    if (!folder.isDirectory() || folder.name === "web") continue;
    const input = join(source, folder.name);
    const target = join(output, folder.name);
    await mkdir(target, { recursive: true });
    for (const name of await readdir(input)) {
      if (!name.endsWith(".png")) continue;
      // The canvas uses the original width ratio to compensate for the glow margin.
      await sharp(join(input, name))
        .webp({ quality: 90, alphaQuality: 100, effort: 6, smartSubsample: true })
        .toFile(join(target, name.replace(/\.png$/, ".webp")));
    }
  }
}

convert().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
