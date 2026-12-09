# Uniquie Saloon

A mobile-first hair and beard lookbook matching the supplied black, red, and gold reference. Built with React, Vite, TypeScript, Tailwind CSS, Motion, and Lucide. No backend, accounts, or payments.

## Run

```sh
npm install
npm run dev
```

Open http://localhost:5173. Vite also prints a network address that a phone on the same Wi-Fi can open.

```sh
npm run typecheck
npm run build
npm run preview
npm run test
```

The 29 browser checks cover search, filters, saved looks, direct links, barber mode, keyboard dismissal, QR downloads, progressive loading, swipes, angle thumbnails, AI disclosure, and responsive layouts from 320px to 1440px. Tests start the development server automatically, reusing an existing local server. On this Mac they can use installed Google Chrome. On another machine install the Playwright browser first:

```sh
npx playwright install chromium
npm test
```

Optionally set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to your browser executable. Use Node.js 22 or newer (`.nvmrc` is included).

## Customer flow

Scan QR → explore or search → choose a hairstyle → tap **Show my barber**. Each style has a unique ID. Bookmark favourites to store them on the current device. Direct links such as `/?style=US-001` open a style immediately. The QR dialog can generate and download a static SVG QR for any website address.

## Update the collection

The men’s catalogue contains **245 entries**: 175 online photo references, 64 explicitly labelled AI references, and the original six supplied references. **123 entries offer multiple views; 57 include a back reference.** Source credits and links appear in imported style previews. AI references are labelled on cards and in previews.

Search covers all styles. Initially 24 cards render; **Show 24 more haircuts** adds another 24. Category chips work with typo-tolerant, order-independent search. Common spelling variants such as “low feed” and compact style IDs are supported. A touch-friendly sort sheet offers Recommended and A–Z ordering. The 357 locally served WebP image files total approximately 19 MB and load as needed.

Edit `src/data/hairstyles.json` and keep style IDs stable to preserve saved looks and links. Add WebP images under `public/images`, then add named views to the `images` array. Never assign an unrelated photo as another angle. Paired AI references use left/right panel metadata to show existing views from one source image. Real multi-photo sets provide front and two side views; the available back views are in the labelled AI references.

Run `npm run validate:catalogue` to check IDs, angle labels, AI disclosures, and every local image. This also runs before production builds. `scripts/import-catalogue.mjs` records the sources and import process; the local cache is ignored by Git. The JSON and photos are project assets and do not need importing to run. Review IDs before replacing the collection with a fresh import.

Sources: [TheHairStyler.com](https://www.thehairstyler.com/mens-hairstyles), [The Right Hairstyles](https://therighthairstyles.com/20-statement-medium-hairstyles-for-men/), and [AllMensHaircuts](https://www.allmenshaircuts.com/en/) (AI reference library). These are attributed inspiration images, not claims of work performed by Uniquie Saloon. Public availability does not grant publication rights; confirm appropriate rights before a commercial launch.

## Cloudflare Pages

Push this folder to your GitHub repository and connect it to Cloudflare Pages:

- Framework preset: Vite
- Build command: `npm run build`
- Build output directory: `dist`
- Node version: 22 or newer

Alternatively upload the generated `dist` folder with Cloudflare Pages Direct Upload. No runtime environment variables or server are required. Once deployed, enter the permanent HTTPS site address in **Scan & explore**, download the SVG, and print it for the studio. Do not print a localhost QR code: it only opens on the device running the development server.

GitHub and Cloudflare publishing require your account/repository and have not been performed by this local setup.

## Mobile browsing

The header stays simple with saved looks and no hamburger menu. Popular in Nepal is a curated selection of familiar cuts, not a measured ranking. Context: local shops feature fades, tapers, and classic styles, including [Ayu’s Barber](https://ayusbarber.com.np/) and [BARAMS in Kathmandu](https://baramsbarber.com/).

Previews focus on the haircut name and photo. Angle thumbnails and arrows appear only for references with multiple views. Similar styles appear below the preview; selecting one updates the existing dialog and resets the angle. Image credits remain available in a collapsed disclosure. The large generated-image banner, boilerplate barber advice, copy-details button, specification panels, and separate source/view filters have been removed.

Touch tests run with mobile emulation at 320px, 390px, and 430px, including category scrolling, search, saving, sorting, cancel/apply, show-more, and 44px control targets.

## Filter and search refinements

The mobile **Filter** sheet includes Recommended, Nepal favourites (curated local styles), easiest maintenance, shortest first, longest first, and A–Z. Hair length and texture filters combine with categories, saved looks, and search. Draft choices show a live match count; Apply updates the catalogue, Cancel preserves applied choices, and Reset clears draft selections. Individual applied filters can be removed below the collection heading.

The search placeholder cycles through Low fade, Mid taper, Curly hair, Textured crop, and Crew cut with a gentle typing animation. It pauses on focus or typed input and stays static for reduced-motion preferences. The accessible search label remains stable. Common variants such as “middle tab” and “low fed” map to Mid taper and Low fade.

## Saved styles

Saved style IDs are stored in localStorage under `uniquie-saved`, scoped to the browser and website origin. The app sets no expiry. Saved looks survive refresh and later visits, including another tab in the same browser. They are lost if a user unsaves them or the browser clears the site data; private browsing normally removes them when its session ends. There is no account or cross-device sync.

The logo resets browsing state to the home collection. Saved always includes **Back to all styles**, whether empty or populated. Returning home does not remove saved IDs. Opening Saved resets category, search, and filters so all stored looks can be seen.

## Hair and beard collections — local design preview

The lookbook contains **432 designs**: 245 men's haircuts, 102 women's haircuts, 49 beard/moustache styles, and 36 women's hair colours. All requested 62 women's cuts and 39 facial-hair designs are included alongside the earlier catalogue. Existing US, WH and BS IDs remain compatible with saved looks and shared links; colour designs use HC IDs.

New visitors immediately see Boys. The header offers a direct **Switch to Girls / Switch to Boys** action. The browser remembers the chosen section. Boys have Hairstyles and Beard styles tabs; Girls have Hairstyles and Hair Colour tabs. Each collection has its own short category labels, search suggestions, filters and related designs. Hair colours offer tone filters rather than haircut length or texture filters.

The Girls banner uses the supplied Classic Bob reference. Hair banners show the entire photograph on mobile and desktop without cropping the haircut. Matching photo sets are used for angle previews when available; single-view references do not invent additional angles. Image provenance is preserved in each entry's collapsed source credits. Local assets are optimized WebP files.

Saved designs remain in localStorage under `uniquie-saved`, without an expiration date. They survive reloads and later visits on the same browser and website address, until the visitor removes them or clears site data. Saved IDs are retained when switching between Boys and Girls.

The preceding collection-based design was committed locally as `fa3c3f5` with message `gender based hair desige`. Subsequent changes remain uncommitted and have not been pushed.

Run `npm run build` to validate every catalogue image and produce a static build. `scripts/review-collections.mjs` checks an already-running local server at phone, tablet and desktop sizes; it never starts a server.
