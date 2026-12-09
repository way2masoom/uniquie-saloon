import fs from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { load } from "cheerio";
import sharp from "sharp";
import crypto from "node:crypto";
const root = new URL("../", import.meta.url),
  cache = new URL(".catalogue-cache/collections/", root);
await fs.mkdir(cache, { recursive: true });
async function get(url, binary = false) {
  const path = new URL(
    crypto.createHash("sha256").update(url).digest("hex"),
    cache,
  );
  try {
    return await fs.readFile(path, binary ? undefined : "utf8");
  } catch {}
  const r = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0" },
    signal: AbortSignal.timeout(30000),
  });
  if (!r.ok) throw Error(`${r.status}: ${url}`);
  const data = binary ? Buffer.from(await r.arrayBuffer()) : await r.text();
  await fs.writeFile(path, data);
  return data;
}
async function pool(items, fn) {
  let next = 0;
  const out = new Array(items.length);
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (next < items.length) {
        const i = next++;
        try {
          out[i] = await fn(items[i], i);
        } catch (e) {
          console.error("Skipped:", String(e).slice(0, 150));
        }
      }
    }),
  );
  return out.filter(Boolean);
}
async function photo(url, collection, id, index) {
  const folder = new URL(`public/images/${collection}/`, root);
  await fs.mkdir(folder, { recursive: true });
  const filename = `${id.toLowerCase()}-${index}.webp`;
  const bytes = await get(url, true);
  const meta = await sharp(bytes).metadata();
  if (!meta.width || meta.width < 240) throw Error("Image too small");
  await sharp(bytes)
    .rotate()
    .resize({
      width: 1000,
      height: 1300,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 83 })
    .toFile(fileURLToPath(new URL(filename, folder)));
  return `/images/${collection}/${filename}`;
}
const base = "https://www.thehairstyler.com";
const links = new Map();
for (const [page, count, family] of [
  ["bob-hairstyles", 12, "Bob"],
  ["pixie-hairstyles", 9, "Pixie"],
  ["long-hairstyles", 12, "Layers"],
  ["braided-hairstyles", 7, "Braids"],
]) {
  const $ = load(await get(`${base}/${page}`));
  let taken = 0;
  for (const a of $("a[href]").toArray()) {
    const href = $(a).attr("href");
    if (
      !/^\/hairstyles\/(casual|formal|alternative)\//.test(href || "") ||
      links.has(href) ||
      taken >= count
    )
      continue;
    links.set(href, family);
    taken++;
  }
  console.log("Women’s references", family, taken);
}
const women = await pool([...links], async ([href, family], i) => {
  const url = base + href,
    $ = load(await get(url)),
    name = $("h1").first().text().trim(),
    id = `WH-${String(i + 1).padStart(3, "0")}`;
  const images = [];
  for (const el of $('.regular img[itemprop="url"]').toArray()) {
    const e = $(el),
      remote = e.attr("data-src") || e.attr("src");
    if (!remote?.includes("/hairstyle_views/")) continue;
    const alt = e.attr("alt") || "",
      suffix = alt.slice(name.length);
    let angle = remote.includes("/front_view_")
      ? "Front"
      : remote.includes("/right_view_")
        ? "Right side"
        : "Left side";
    if (/back|rear/i.test(suffix)) angle = "Back";
    images.push({
      src: await photo(remote, "women", id, images.length),
      angle,
    });
  }
  if (!name || !images.length) return null;
  const tags = [family];
  if (/curly/.test(href)) tags.push("Curly");
  if (/bang|fringe/i.test(name)) tags.push("Fringe");
  const length = href.includes("/long/")
    ? "Long"
    : href.includes("/medium/")
      ? "Medium"
      : "Short";
  const texture = href.includes("/curly/")
    ? "Curly"
    : href.includes("/wavy/")
      ? "Wavy"
      : "Straight";
  return {
    id,
    name,
    category: family,
    tags,
    description: `A ${family.toLowerCase()} reference to explore with your stylist.`,
    barberNotes:
      "Show your stylist the reference images and discuss length, shape and your natural texture.",
    length,
    texture,
    maintenance: "Medium",
    badge: "",
    images,
    source: {
      name: "TheHairStyler.com",
      url,
      credit: "© TheHairStyler.com",
      kind: "photo",
    },
  };
});
if (women.length < 25) throw Error("Too few women’s references imported");
await fs.writeFile(
  new URL("src/data/womens-hairstyles.json", root),
  JSON.stringify(women, null, 2) + "\n",
);
const beardUrl = "https://www.beardbrand.com/blogs/urbanbeardsman/beard-styles",
  $ = load(await get(beardUrl));
const definitions = [
  ["5-o_clock-shadow", "Light Stubble", "Stubble", "Very short", "Natural"],
  ["Scruff-beard", "Heavy Stubble", "Stubble", "Short", "Natural"],
  ["Copy-of-Eric_Feb_18", "Corporate Beard", "Short", "Short", "Boxed"],
  ["Short-Rounded-Beard", "Short Rounded Beard", "Short", "Short", "Rounded"],
  ["Short-boxed-beard", "Short Boxed Beard", "Boxed", "Short", "Boxed"],
  ["/alex_", "Faded Beard", "Short", "Short", "Boxed"],
  ["Hollywoodian_", "Hollywoodian", "Short", "Short", "Natural"],
  ["/Verdi_", "Verdi Beard", "Full", "Medium", "Rounded"],
  ["/Power-Beard", "Power Beard", "Full", "Long", "Natural"],
  ["walrus", "Beard with Walrus Moustache", "Full", "Long", "Natural"],
  ["trimmed-mustache", "Beard with Trimmed Moustache", "Full", "Long", "Boxed"],
  ["Spade", "Spade Beard", "Long", "Long", "Pointed"],
  ["Bandholz", "Bandholz Beard", "Long", "Long", "Natural"],
  ["Chevron", "Chevron Moustache", "Moustache", "Short", "Natural"],
  ["Hungarian", "Hungarian Moustache", "Moustache", "Medium", "Natural"],
  ["Beardstache", "Beardstache", "Short", "Short", "Natural"],
  ["Pencil", "Pencil Moustache", "Moustache", "Very short", "Natural"],
  ["Patchy", "Natural Light Beard", "Short", "Short", "Natural"],
  ["Mutton", "Mutton Chops", "Full", "Medium", "Natural"],
];
const imgs = $("img")
  .toArray()
  .map((el) => {
    const e = $(el);
    let remote = e.attr("data-src") || e.attr("src") || "";
    if (remote.startsWith("//")) remote = "https:" + remote;
    return { remote, alt: e.attr("alt") || "" };
  })
  .filter((x) => /cdn.shopify.com\/s\/files/.test(x.remote));

const used = new Set();
const matches = [];
for (const def of definitions) {
  const image = imgs.find(
    (im) =>
      !used.has(im.remote) &&
      im.remote.toLowerCase().includes(def[0].toLowerCase()),
  );
  if (image) {
    matches.push({ def, image });
    used.add(image.remote);
  }
}
const beards = await pool(matches, async ({ def, image }, i) => {
  const [, name, category, length, shape] = def,
    id = `BS-${String(i + 1).padStart(3, "0")}`;
  return {
    id,
    name,
    category,
    tags: [
      category,
      ...(category === "Stubble" ? ["Short"] : []),
      ...(category === "Long" ? ["Full"] : []),
    ],
    description: "A facial-hair reference to tailor with your barber.",
    barberNotes:
      "Show the reference and discuss cheek lines, neckline and beard length.",
    length,
    texture: "All textures",
    shape,
    maintenance: "Medium",
    badge: "",
    images: [
      {
        src: await photo(image.remote, "beards", id, 0),
        angle: "Style reference",
      },
    ],
    source: {
      name: "Beardbrand",
      url: beardUrl,
      credit: "© Beardbrand / credited photographer",
      kind: "photo",
    },
  };
});
const goateeUrl =
  "https://manofmany.com/wp-content/uploads/2023/05/Alberto-E-RodriguezFile-Photo.jpg";
beards.push({
  id: "BS-017",
  name: "Classic Goatee",
  category: "Goatee",
  tags: ["Goatee", "Short"],
  description: "A defined goatee reference with a connected moustache.",
  barberNotes:
    "Discuss the width of the chin shape, moustache connection and cheek lines with your barber.",
  length: "Short",
  texture: "All textures",
  shape: "Goatee",
  maintenance: "Medium",
  badge: "",
  images: [
    {
      src: await photo(goateeUrl, "beards", "BS-017", 0),
      angle: "Style reference",
    },
  ],
  source: {
    name: "Man of Many",
    url: "https://manofmany.com/style/best-beard-styles-men",
    credit: "Alberto E. Rodriguez / file photo via Man of Many",
    kind: "photo",
  },
});
if (beards.length < 10) throw Error("Too few beard references imported");
await fs.writeFile(
  new URL("src/data/beards.json", root),
  JSON.stringify(beards, null, 2) + "\n",
);
console.log(
  "Imported",
  women.length,
  "women’s styles and",
  beards.length,
  "beard styles",
);
