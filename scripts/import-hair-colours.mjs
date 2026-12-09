// Imports the user's 36 colour designs from reviewed image-search candidates.
import fs from "node:fs/promises";
import sharp from "sharp";
const entries = JSON.parse(
  await fs.readFile("scripts/hair-colour-sources.json", "utf8"),
);
await fs.mkdir("public/images/colours", { recursive: true });
const data = [],
  used = new Set();
for (const [i, e] of entries.entries()) {
  const words = e.name
    .toLowerCase()
    .split(/[ -]/)
    .filter((w) => !["hair", "highlights"].includes(w));
  const score = (c) => {
    const t = (c.title + " " + c.description).toLowerCase();
    return (
      words.reduce(
        (n, w) =>
          n + (c.title.toLowerCase().includes(w) ? 20 : t.includes(w) ? 5 : 0),
        0,
      ) +
      (/salon|pinterest|hairadviser|therighthairstyles/.test(c.source)
        ? 5
        : 0) -
      (/packaging|boxed hair dye|product|wig|hair extensions|chart|before and after|collage/.test(
        t,
      )
        ? 1000
        : 0)
    );
  };
  const options = e.candidates
    .filter((c) => !used.has(c.image))
    .sort((a, b) => score(b) - score(a));
  let chosen, src;
  for (const c of options) {
    try {
      if (score(c) < 0) continue;
      const r = await fetch(c.image, {
        headers: { "User-Agent": "Mozilla/5.0" },
        signal: AbortSignal.timeout(12000),
      });
      if (!r.ok) continue;
      const bytes = Buffer.from(await r.arrayBuffer()),
        m = await sharp(bytes).metadata();
      if (m.width < 300 || m.height < 300) continue;
      src = `/images/colours/hc-${String(i + 1).padStart(3, "0")}.webp`;
      await sharp(bytes)
        .rotate()
        .resize({
          width: 1000,
          height: 1300,
          fit: "inside",
          withoutEnlargement: true,
        })
        .webp({ quality: 84 })
        .toFile("public" + src);
      chosen = c;
      used.add(c.image);
      break;
    } catch {}
  }
  if (!chosen) throw Error("No usable reference for " + e.name);
  const tone =
    /ash|platinum|silver|blue|purple|lavender|pink|wine|burgundy|cherry/.test(
      e.name.toLowerCase(),
    )
      ? "Cool"
      : /black|dark brown|brown highlights/.test(e.name.toLowerCase())
        ? "Neutral"
        : "Warm";
  const ai =
    /wehearthairstyles|creativebooster|gemmaetc|latest-hairstyles|ai-generated|generative|synthetic|midjourney|reegz_|womans-dreams/.test(
      chosen.source +
        " " +
        chosen.image +
        " " +
        chosen.description.toLowerCase(),
    );
  data.push({
    id: `HC-${String(i + 1).padStart(3, "0")}`,
    collection: "colours",
    name: e.name,
    category: e.category,
    family: e.category,
    tags: [e.category, e.name, tone, "Colour", "Color"],
    aliases: [e.name.replace("Colour", "Color")],
    description: `${e.name} colour inspiration.`,
    barberNotes: `Show your stylist this ${e.name.toLowerCase()} reference to discuss shade, placement and your starting colour.`,
    length: "Any",
    texture: tone,
    maintenance: "Medium",
    badge: ai ? "AI REFERENCE" : "",
    images: [{ src, angle: "Colour reference" }],
    source: {
      name: new URL(chosen.source).hostname.replace(/^www\./, ""),
      url: chosen.source,
      credit: "Colour reference · original photographer retains rights",
      kind: ai ? "ai" : "photo",
    },
  });
  console.log("Imported", e.name, chosen.title);
}
await fs.writeFile(
  "src/data/hair-colours.json",
  JSON.stringify(data, null, 2) + "\n",
);
