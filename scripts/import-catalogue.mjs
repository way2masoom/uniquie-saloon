import { load } from "cheerio";
import sharp from "sharp";
import fs from "node:fs/promises";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const sourceDir = new URL("public/images/catalogue/", root);
await fs.mkdir(sourceDir, { recursive: true });
const original = JSON.parse(
  await fs.readFile(new URL("src/data/hairstyles.json", root), "utf8"),
).slice(0, 6);
const cacheDir = new URL(".catalogue-cache/", root);
await fs.mkdir(cacheDir, { recursive: true });
async function get(url, binary = false) {
  const key = crypto.createHash("sha256").update(url).digest("hex");
  const path = new URL(key + (binary ? ".bin" : ".html"), cacheDir);
  try {
    return await fs.readFile(path, binary ? undefined : "utf8");
  } catch {}
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { "User-Agent": "Mozilla/5.0" },
        signal: AbortSignal.timeout(30000),
      });
      if (!response.ok) throw new Error(`${response.status} ${url}`);
      const data = binary
        ? Buffer.from(await response.arrayBuffer())
        : await response.text();
      await fs.writeFile(path, data);
      return data;
    } catch (error) {
      if (attempt === 2) throw error;
    }
  }
}
async function pool(items, size, fn) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (next < items.length) {
        const i = next++;
        try {
          out[i] = await fn(items[i], i);
        } catch (error) {
          console.error("SKIP", String(error).slice(0, 180));
          out[i] = null;
        }
      }
    }),
  );
  return out.filter(Boolean);
}
const candidates = [];
// Photo sets retain their original source labels. No photo is assigned to a different haircut.
const thsBase = "https://www.thehairstyler.com";
const thsLinks = new Set();
for (const suffix of ["", "?page=2"]) {
  const $ = load(await get(thsBase + "/mens-hairstyles" + suffix));
  $("a[href]").each((_, a) => {
    const href = $(a).attr("href");
    if (/^\/mens-hairstyles\/(casual|formal|alternative)\//.test(href || ""))
      thsLinks.add(thsBase + href);
  });
}
console.log("Real photo sets found:", thsLinks.size);
const realSets = await pool([...thsLinks], 4, async (url) => {
  const $ = load(await get(url));
  const name = $("h1").first().text().trim();
  const images = [];
  $('.regular img[itemprop="url"]').each((_, img) => {
    const el = $(img);
    const src = el.attr("data-src") || el.attr("src");
    if (!src?.includes("/hairstyle_views/")) return;
    const alt = el.attr("alt") || "";
    let angle = src.includes("/front_view_")
      ? "Front"
      : src.includes("/right_view_")
        ? "Right side"
        : "Left side";
    if (
      /- (?:back|rear)|view (?:from|of) (?:the )?(?:back|rear)/i.test(
        alt.slice(name.length),
      )
    )
      angle = "Back";
    images.push({ remote: src, angle });
  });
  if (!images.length || !name) return null;
  return {
    name: name
      .replace(/\s+(Hairstyle\s+)?For Men$/i, "")
      .replace(/\s+Mens?\s+Hairstyle$/i, ""),
    images,
    source: {
      name: "TheHairStyler.com",
      url,
      credit: "© TheHairStyler.com",
      kind: "photo",
    },
    hint: url,
  };
});
candidates.push(...realSets);

// The gallery stores each numbered haircut as a separate image; exclude marketing and related-post thumbnails.
const article =
  "https://therighthairstyles.com/20-cool-short-hairstyles-and-haircuts-for-boys-and-men/";
const seen = new Set();
for (const suffix of ["", "2/", "3/", "4/"]) {
  const url = article + suffix;
  let html;
  try {
    html = await get(url);
  } catch (error) {
    console.error("Gallery unavailable", url);
    continue;
  }
  const $ = load(html);
  let count = 0;
  $("img").each((_, img) => {
    const el = $(img);
    const src = el.attr("data-src") || el.attr("src") || "";
    const alt = el.attr("alt") || "";
    if (
      !src.includes("/uploads/2024/10/") ||
      !/\/\d+-/.test(src) ||
      !alt ||
      seen.has(src)
    )
      return;
    seen.add(src);
    count++;
    const figure = el.closest("figure");
    const credit =
      figure.find("figcaption").text().trim() ||
      el.attr("data-instagram-author") ||
      "The Right Hairstyles / credited photographer";
    candidates.push({
      name: alt.replace(/Men[’']s\s+/gi, "").replace(/\s+for (Men|Guys)$/i, ""),
      images: [{ remote: src, angle: "Style reference" }],
      source: { name: "The Right Hairstyles", url, credit, kind: "photo" },
      hint: alt,
    });
  });
  console.log("Real gallery page", suffix || "1", count);
}

for (const url of [
  "https://therighthairstyles.com/20-statement-medium-hairstyles-for-men/",
]) {
  let html;
  try {
    html = await get(url);
  } catch (error) {
    console.error("Gallery unavailable", url);
    continue;
  }
  const $ = load(html);
  let count = 0;
  $("img").each((_, img) => {
    const el = $(img);
    const src = el.attr("data-src") || el.attr("src") || "";
    const alt = el.attr("alt") || "";
    if (
      !src.includes("/wp-content/uploads/") ||
      !/\/\d+-/.test(src) ||
      !alt ||
      seen.has(src) ||
      el.closest(
        '[class*="related"], [class*="sidebar"], [class*="nnr-"], header, footer',
      ).length
    )
      return;
    const width = Number(el.attr("width"));
    if (width && width < 400) return;
    seen.add(src);
    count++;
    const credit =
      el
        .closest("figure, .wp-caption")
        .find("figcaption, .wp-caption-text")
        .text()
        .trim() ||
      el.attr("data-instagram-author") ||
      "The Right Hairstyles / credited photographer";
    candidates.push({
      name: alt.replace(/Men[’']s\s+/gi, "").replace(/\s+for (Men|Guys)$/i, ""),
      images: [{ remote: src, angle: "Style reference" }],
      source: { name: "The Right Hairstyles", url, credit, kind: "photo" },
      hint: alt,
    });
  });
  console.log("Additional real gallery", url, count);
}

// Additional multi-view references: the publisher explicitly identifies this library as AI-generated.
const aiBase = "https://www.allmenshaircuts.com";
for (const group of [
  "low-fade",
  "high-fade",
  "taper",
  "mullet",
  "curtains",
  "afro",
  "man-bun",
  "pompadour",
]) {
  const $ = load(await get(`${aiBase}/en/hairstyles/${group}/`));
  let count = 0;
  $(".hairstyle-card").each((_, card) => {
    if (count >= 8) return;
    const el = $(card),
      img = el.find("img");
    const alt = img.attr("alt") || "";
    if (!/front and back|front and side|front.*back/i.test(alt)) return;
    const src = img.attr("src");
    if (!src) return;
    count++;
    const back = /back/i.test(alt);
    candidates.push({
      name: el.find("h3").text().trim(),
      images: [
        { remote: aiBase + src, angle: "Front", panel: "left" },
        { remote: aiBase + src, angle: back ? "Back" : "Side", panel: "right" },
      ],
      source: {
        name: "AllMensHaircuts",
        url: aiBase + el.attr("href"),
        credit: "AllMensHaircuts · AI-generated reference",
        kind: "ai",
      },
      hint: group + " " + alt,
    });
  });
  console.log("AI multi-view group", group, count);
}
await fs.writeFile(
  new URL("candidates.json", cacheDir),
  JSON.stringify(candidates, null, 2),
);
console.log("Total sourced candidates:", candidates.length);

const downloaded = await pool(candidates, 5, async (candidate, i) => {
  const images = [];
  const files = new Map();
  for (let j = 0; j < candidate.images.length; j++) {
    const image = candidate.images[j];
    let src = files.get(image.remote);
    if (!src) {
      const bytes = await get(image.remote, true);
      const meta = await sharp(bytes).metadata();
      if (!meta.width || meta.width < 240 || !meta.height || meta.height < 240)
        throw new Error("Image too small");
      const filename = `${String(i + 7).padStart(3, "0")}-${j}.webp`;
      await sharp(bytes)
        .rotate()
        .resize({
          width: 1000,
          height: 1300,
          fit: "inside",
          withoutEnlargement: true,
        })
        .webp({ quality: 82 })
        .toFile(fileURLToPath(new URL(filename, sourceDir)));
      src = "/images/catalogue/" + filename;
      files.set(image.remote, src);
    }
    images.push({
      src,
      angle: image.angle,
      ...(image.panel ? { panel: image.panel } : {}),
    });
  }
  if ((i + 1) % 20 === 0)
    console.log("Downloaded", i + 1, "/", candidates.length);
  return { ...candidate, images };
});
const unique = [];
const used = new Set();
for (const item of downloaded) {
  const hash = crypto
    .createHash("sha256")
    .update(await fs.readFile(new URL("public" + item.images[0].src, root)))
    .digest("hex");
  if (used.has(hash)) continue;
  used.add(hash);
  unique.push(item);
}
function details(item) {
  const hint = (item.name + " " + item.hint).toLowerCase();
  const tags = [];
  if (/fade/.test(hint)) tags.push("Fade");
  if (/taper/.test(hint)) tags.push("Taper");
  if (/curly|curl|afro|coil/.test(hint)) tags.push("Curly");
  const long =
    /long|mullet|curtains|bun|shag|surfer|shoulder/.test(hint) &&
    !/long top|longer top/.test(hint);
  if (long) tags.push("Long");
  else tags.push("Short");
  if (/braid|twist|locs|cornrow/.test(hint)) tags.push("Braids");
  const texture = /coil|afro/.test(hint)
    ? "Coily"
    : /curl/.test(hint)
      ? "Curly"
      : /wav/.test(hint)
        ? "Wavy"
        : "Straight / wavy";
  const maintenance = /buzz|crew|butch|caesar/.test(hint)
    ? "Low"
    : /braid|pompadour|quiff|long|bun/.test(hint)
      ? "High"
      : "Medium";
  const family = /slick|swept.back/.test(hint)
    ? "swept-back cut"
    : /braid/.test(hint)
      ? "braided style"
      : /buzz|butch/.test(hint)
        ? "buzz cut"
        : /crew/.test(hint)
          ? "crew cut"
          : /undercut/.test(hint)
            ? "undercut"
            : /quiff/.test(hint)
              ? "quiff"
              : /pompadour/.test(hint)
                ? "pompadour"
                : /mullet/.test(hint)
                  ? "mullet"
                  : /fade/.test(hint)
                    ? "fade"
                    : /taper/.test(hint)
                      ? "taper"
                      : long
                        ? "layered cut"
                        : "textured cut";
  return {
    category: tags[0],
    tags,
    length: long ? "Medium to long" : /medium/.test(hint) ? "Medium" : "Short",
    texture,
    maintenance,
    description: `A ${family} reference with ${texture.toLowerCase()} texture. Explore the photo${item.images.length > 1 ? "s" : ""} and choose the details you want to make your own.`,
    barberNotes: `Use these photos to discuss the ${family} shape, top length, and neckline. Match the visible outline and blend, then adapt the proportions to your hair density and growth pattern.`,
  };
}
const records = [
  ...original.map((s) => ({
    ...s,
    source: {
      name: "Supplied reference",
      url: "",
      credit: "User-supplied inspiration image",
      kind: "reference",
    },
  })),
  ...unique.map((item, i) => ({
    id: `US-${String(i + 7).padStart(3, "0")}`,
    name: item.name,
    ...details(item),
    badge: item.source.kind === "ai" ? "AI REFERENCE" : "",
    images: item.images,
    source: item.source,
  })),
];
if (records.length < 201)
  throw new Error(
    "Not enough distinct references; existing catalogue was preserved.",
  );
await fs.writeFile(
  new URL("src/data/hairstyles.json", root),
  JSON.stringify(records, null, 2) + "\n",
);
const stats = {
  total: records.length,
  realPhotos: records.filter((s) => s.source.kind === "photo").length,
  aiReferences: records.filter((s) => s.source.kind === "ai").length,
  multipleAngles: records.filter((s) => s.images.length > 1).length,
  backViews: records.filter((s) => s.images.some((i) => i.angle === "Back"))
    .length,
};
await fs.writeFile(
  new URL("src/data/catalogue-stats.json", root),
  JSON.stringify(stats, null, 2) + "\n",
);
console.log("CATALOGUE COMPLETE", stats);
if (records.length < 201)
  throw new Error(
    "Not enough distinct references; expand sources before shipping.",
  );
