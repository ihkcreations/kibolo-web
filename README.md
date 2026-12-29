# KiBolo landing page

Live site: **[kibolo-web.laramin-astra.workers.dev](https://kibolo-web.laramin-astra.workers.dev/)**

![KiBolo landing page preview](public/og-image.png)

Source for the single-page site of [KiBolo](https://github.com/ihkcreations/KiBolo), a Windows desktop app that turns spoken audio and an optional script into word-level timestamps, JSON, SRT and VTT. The site is built with Astro as static files and served by Cloudflare Workers with Static Assets.

## Related links

| What | Link |
| --- | --- |
| Live site | [kibolo-web.laramin-astra.workers.dev](https://kibolo-web.laramin-astra.workers.dev/) |
| Landing page source | [github.com/ihkcreations/kibolo-web](https://github.com/ihkcreations/kibolo-web) |
| Desktop app source | [github.com/ihkcreations/KiBolo](https://github.com/ihkcreations/KiBolo) |
| Latest installer | [KiBolo releases](https://github.com/ihkcreations/KiBolo/releases/latest) |

## What is on the page

The site is a single scroll with nine sections: hero and sample preview, facts strip, What you get, How it works, Made for Bangla, Open source, Disclosure and limits, FAQ, and a download call to action.

Interactive parts:

- **Hero sample preview**: an 8.8-second Bangla clip (`tea-stall`) stepped through without playing audio. An automatic preview drives the real controls with an overlay pointer: play, click a word to seek, switch between JSON, SRT and VTT, then repeat. Real input inside the demo stops it and holds it for 15 seconds. It pauses and resets offscreen or in a hidden tab, and never starts with `prefers-reduced-motion: reduce`.
- **What you get**: six working samples in app-style cards: word timing map, script optional switch, review mini player with resume, Check these first filters, export builder with live preview and field checkboxes, and saved projects with a Resume flow.
- **How it works**: a simulated five-stage pipeline console with the app's stage labels and overall bar weights (8, 27, 10, 50 and 5). It supports three scenarios (`Script + key`, `Script, no key`, `Audio only`), pause, resume, replay and jumping from a stage row to its card. Five stage cards carry inline visuals.
- **Made for Bangla**, **Open source**, **Disclosure and limits** and **FAQ** explain digit handling, licenses, current limits, privacy and API keys in plain language.

All sample data is illustrative and labeled as a sample (`tea-stall` and `market-day`). No audio is played and the samples make no network requests.

## Stack

- [Astro](https://astro.build) 7 with static output. One page, no UI framework and no client router.
- Hand-written CSS with tokens taken from the app: teal `#1f5f5b`, paper `#faf8f4`, amber `#ffd24a`, ink `#2a2622`. No gradients.
- Small vanilla TypeScript islands for the hero demo and its automatic preview, the six interactive samples in "What you get", and the simulated pipeline console in "How it works".
- Self-hosted Noto Serif and Noto Serif Bengali via `@fontsource` packages. No runtime requests to font CDNs.
- No analytics, cookies, third-party scripts or remote fonts.

## Commands

Requires Node.js 22.23.4 or newer (Astro 7's minimum).

| Command | What it does |
| --- | --- |
| `npm install` | Installs dependencies. |
| `npm run dev` | Starts the dev server at `http://localhost:4321`. |
| `npm run build` | Builds `dist/` and then runs the copy check. |
| `npm run preview` | Serves the built `dist/` locally with Astro. |
| `npm run check:copy` | Checks sources and `dist/` for en or em dashes, HTML dash entities and CSS gradients. |
| `npm run og:image` | Re-renders `public/og-image.png` from `scripts/og-card.html` with a local Chrome or Edge. |

Wrangler is installed as a dev dependency for local Cloudflare previews and manual deploys:

```powershell
npm run build
npx wrangler dev      # serves dist/ the way Cloudflare does, at http://localhost:8787
npx wrangler deploy   # deploy dist/ to Cloudflare after npx wrangler login
```

## Page structure

| Section | Anchor | Source |
| --- | --- | --- |
| Header | | `src/components/Header.astro` |
| Hero with interactive demo and automatic preview | `#top` | `src/components/Hero.astro`, `Demo.astro`, `src/scripts/demo.ts`, `demo-auto.ts` |
| Facts strip | `#facts` | `src/components/Facts.astro` |
| What you get, six interactive samples | `#features` | `src/components/Features.astro`, `src/scripts/features.ts`, `src/data/samples.ts` |
| How it works, simulated pipeline | `#how-it-works` | `src/components/HowItWorks.astro`, `src/scripts/how-it-works.ts`, `src/data/pipeline.ts` |
| Made for Bangla | `#bangla` | `src/components/BanglaFirst.astro` |
| Open source and licenses | `#open-source` | `src/components/OpenSource.astro` |
| Limits and privacy | `#limits` | `src/components/Disclosure.astro` |
| FAQ | `#faq` | `src/components/Faq.astro` |
| Download call to action | | `src/components/FinalCta.astro` |
| Footer | | `src/components/Footer.astro` |

The page is assembled in `src/pages/index.astro`, with shared head tags and the skip link in `src/layouts/Base.astro`.

## Project structure

```text
public/                  copied as-is: _headers, robots.txt, icons, og-image.png
scripts/                 check-copy.mjs, make-og.mjs, og-card.html
src/
  components/            section components and shared icons
  data/                  demo.ts, samples.ts, pipeline.ts
  layouts/Base.astro     head tags, fonts and skip link
  pages/index.astro      page assembly and JSON-LD
  scripts/               demo, demo-auto, features, how-it-works, reveal
  styles/global.css      tokens, shared styles, reveal motion
  config.ts              version, release URLs, navigation
wrangler.jsonc           Cloudflare Worker with Static Assets config
```

## What to edit when things change

- **Version, installer URL, size, requirement, repository links**: `src/config.ts`. Release links point at `v0.1.0` and the current installer file, so update them for each release.
- **Navigation**: `NAV_LINKS` in `src/config.ts`.
- **Demo sample**: `src/data/demo.ts`. The words, timings and cues come from the `tea-stall` example in the app README. Playback is simulated and silent, and the demo says so in the interface. `DEMO_AUTO_SEEK_WORD` picks the word the automatic preview clicks to show click-to-seek.
- **Automatic preview**: `src/scripts/demo-auto.ts` drives the real demo through scripted clicks with an overlay pointer and no video. It runs only while the card is at least 35% visible, pauses and resets when the card leaves the screen or the tab is hidden, stops on real input inside the demo and resumes after 15 seconds of inactivity. With `prefers-reduced-motion: reduce` it never starts.
- **Feature samples**: `src/data/samples.ts` holds the short `market-day` sample job, the JSON field builder and the export preview helper. Its timings are illustrative. `src/scripts/features.ts` wires the six cards: word timing map, optional script switch, review mini player, Check these first filters, export builder and saved projects list. Controls that need JavaScript are marked with `data-js-only` and hidden when the `.js` class is absent; server-rendered content remains readable without JavaScript.
- **Pipeline sample**: `src/data/pipeline.ts` holds the five stage labels, their weights in the overall bar (8, 27, 10, 50 and 5, matching the app's progress panel) and the three run scenarios. `src/scripts/how-it-works.ts` runs the simulated console: it starts once when the console scrolls into view, mirrors the app's wait states and indeterminate bar, tracks whether audio is currently being sent to Google, supports pause, resume, replay and stage jumps, and jumps straight to finished states when reduced motion is preferred. Stage copy and inline visuals live in `HowItWorks.astro`.
- **Colors, spacing, buttons and reveal motion**: `src/styles/global.css`.
- **Copy**: each section holds its own text. The limits, privacy cards and FAQ are plain arrays at the top of `Disclosure.astro` and `Faq.astro`. Stage copy and scenario descriptions live at the top of `HowItWorks.astro` and `src/data/pipeline.ts`.

## Deployment

Production: [https://kibolo-web.laramin-astra.workers.dev/](https://kibolo-web.laramin-astra.workers.dev/)

The site is a static-assets-only Worker with no Worker script, no Astro adapter and no server runtime.

- **Repository**: `ihkcreations/kibolo-web`, production branch `main`, connected with Cloudflare Workers Builds.
- **Worker name**: `kibolo-web`, set in `wrangler.jsonc`. It must match the Cloudflare Worker name.
- **Assets directory**: `./dist`, set under `assets.directory` in `wrangler.jsonc`.
- **Build command**: `npm run build` (Astro build followed by the copy check).
- **Deploy command**: `npx wrangler deploy`.
- **Root directory**: repository root.
- **Dependencies**: Cloudflare installs from `package-lock.json` automatically. Do not add `npm ci` to the build command.
- **Node.js**: the Workers Builds default (24.x) satisfies the `>=22.23.4` engine requirement. To pin it, add `.node-version` with `24` or set the `NODE_VERSION` build variable.
- **Wrangler**: pinned in `devDependencies` (`wrangler`), so Workers Builds uses that version.
- **Build variable**: `SITE_URL` is optional because production builds default to the live origin in `astro.config.mjs`. Set `SITE_URL` in Cloudflare under Settings > Build > Build variables and secrets when the site moves to a custom domain.

Every push to `main` builds and deploys automatically. To preview or deploy from your own machine instead:

```powershell
npm run build
npx wrangler dev      # local preview through Wrangler
npx wrangler login    # first time only
npx wrangler deploy   # uploads dist/ to the kibolo-web Worker
```

### Custom domain

1. Add the domain to Cloudflare and wait until its zone status is Active (Workers custom domains require Cloudflare nameservers).
2. Open the `kibolo-web` Worker, then go to **Settings > Domains & Routes > Add > Custom domain** and add the hostname.
3. Set the `SITE_URL` build variable to `https://your.domain` (no trailing slash) and trigger a new deployment.

### Response headers

`public/_headers` is copied to `dist/_headers` and applied by Workers Static Assets. It sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` and long-lived caching for hashed files under `/_astro/`. A Content Security Policy is intentionally not set, because the page relies on inline scripts: the early JavaScript flag, the reveal initializer and the JSON-LD blocks.

Check the deployed headers with:

```powershell
curl.exe -I https://kibolo-web.laramin-astra.workers.dev/
```

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `SITE_URL` | No | Public origin used for the canonical link, `og:url` and absolute `og:image` / `twitter:image` URLs. Production builds default to `https://kibolo-web.laramin-astra.workers.dev`. Set it for a custom domain. |

Copy `.env.example` to `.env` for local builds, or set the variable in the Cloudflare build settings. Vite's `loadEnv` in `astro.config.mjs` reads it from the environment or from `.env` files.

## Copy rules enforced by the build

`scripts/check-copy.mjs` runs after every build and fails if it finds any of these in `src/`, public text files or the built HTML and CSS:

- en dash or em dash characters
- `&mdash;`, `&ndash;` or their numeric forms
- CSS gradients (`linear-gradient`, `radial-gradient`, `conic-gradient` and repeating variants)

Use plain punctuation in copy: commas, colons, periods, parentheses or a middle dot.

## Social preview image

`public/og-image.png` is a 1200x630 card rendered from `scripts/og-card.html`. To change it, edit the template and run `npm run og:image`. The script looks for Chrome or Edge in standard locations on Windows, macOS and Linux; set `CHROME_PATH` to point at a different Chromium executable.

## Privacy of the page itself

The page loads no analytics, cookies, third-party scripts or remote fonts. Everything is served from the same origin. The privacy wording in `Disclosure.astro` and the FAQ covers both the website (hosted on Cloudflare) and the app: audio goes to Google Gemini only when the Gemini transcription stage runs (audio-only mode, or the optional script check), using the user's own key, and the script comparison then runs locally on the saved transcript.

## License and credits

- Fonts: Noto Serif and Noto Serif Bengali, SIL Open Font License 1.1, bundled through `@fontsource`.
- App icon, copy and demo sample come from the [KiBolo repository](https://github.com/ihkcreations/KiBolo), MIT licensed.
- The page is not affiliated with Google or Meta. Gemini is a Google service; the MMS alignment model is a Meta model under CC-BY-NC 4.0.
