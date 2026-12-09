import fs from "node:fs/promises";
import sharp from "sharp";
import assert from "node:assert/strict";
const styles = JSON.parse(
  await fs.readFile(
    new URL("../src/data/hairstyles.json", import.meta.url),
    "utf8",
  ),
);
assert(styles.length >= 201, "At least 201 styles required");
assert.equal(
  new Set(styles.map((s) => s.id)).size,
  styles.length,
  "Style IDs must be unique",
);
const files = new Set();
for (const style of styles) {
  assert(
    style.name && style.description && style.barberNotes,
    "Every style needs meaningful details",
  );
  assert(style.images.length > 0, style.id + " has no images");
  assert.equal(
    new Set(style.images.map((i) => i.angle)).size,
    style.images.length,
    style.id + " repeats an angle label",
  );
  if (style.source.kind === "ai")
    assert.equal(
      style.badge,
      "AI REFERENCE",
      "AI references must be disclosed",
    );
  for (const image of style.images) {
    assert(image.src.startsWith("/images/"));
    files.add(image.src);
  }
}
for (const src of files) {
  const file = new URL("../public" + src, import.meta.url);
  const meta = await sharp(await fs.readFile(file)).metadata();
  assert.equal(meta.format, "webp", src + " must be WebP");
  assert(
    meta.width >= 240 && meta.height >= 240,
    src + " must be a usable reference",
  );
}
console.log(
  `Validated ${styles.length} unique style IDs and ${files.size} local WebP assets.`,
);
