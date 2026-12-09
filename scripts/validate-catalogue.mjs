import fs from "node:fs/promises";
import sharp from "sharp";
import assert from "node:assert/strict";
const readCatalogue = async (name) =>
  JSON.parse(
    await fs.readFile(
      new URL(`../src/data/${name}.json`, import.meta.url),
      "utf8",
    ),
  );
const men = await readCatalogue("hairstyles"),
  women = await readCatalogue("womens-hairstyles"),
  beards = await readCatalogue("beards");
assert(men.length >= 201, "Existing men’s collection must be preserved");
assert(women.length >= 25, "Women’s collection needs complete references");
assert(beards.length >= 10, "Beard collection needs complete references");
assert(
  women.every((style) => style.id.startsWith("WH-")),
  "Women’s style IDs must use WH",
);
assert(
  beards.every((style) => style.id.startsWith("BS-")),
  "Beard style IDs must use BS",
);
const colours = await readCatalogue("hair-colours");
assert.equal(colours.length, 36);
for (const [kind, data] of [
  ["women", women],
  ["beards", beards],
]) {
  for (const requested of await readCatalogue("requested-" + kind))
    assert(
      data.some((s) => s.name === requested.name),
      "Missing " + requested.name,
    );
}
const styles = [...men, ...women, ...beards, ...colours];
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
