# KiBolo landing page

Single-page site for [KiBolo](https://github.com/ihkcreations/KiBolo), a Windows desktop app that turns spoken audio and an optional script into word-level timestamps, JSON, SRT and VTT. Built as static files for Cloudflare.

## Stack

- [Astro](https://astro.build) 7 with static output. One page, no UI framework and no client router.
- Hand-written CSS with tokens taken from the app: teal `#1f5f5b`, paper `#faf8f4`, amber `#ffd24a`, ink `#2a2622`. No gradients.
- Small vanilla TypeScript islands for the hero demo and its automatic preview, the six interactive samples in "What you get", and the simulated pipeline console in "How it works".
- Self-hosted Noto Serif and Noto Serif Bengali via `@fontsource` packages. No runtime requests to font CDNs.

## Commands

Requires Node.js 22.23.4 or newer (Astro 7's minimum).

| Command | What it does |
| --- | --- |
| `npm install` | Installs dependencies. |
| `npm run dev` | Starts the dev server at `http://localhost:4321`. |
| `npm run build` | Builds `dist/` and then runs the copy check. |
| `npm run preview` | Serves the built `dist/` locally. |
| `npm run check:copy` | Checks sources and `dist/` for en or em dashes, HTML dash entities and CSS gradients. |
| `npm run og:image` | Re-renders `public/og-image.png` from `scripts/og-card.html` with a local Chrome or Edge. |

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

The page is assembled in `src/pages/index.astro`, with shared head tags and skip link in `src/layouts/Base.astro`.

## What to edit when things change

- **Version, installer URL, size, requirement, repository links**: `src/config.ts`. Release links point at `v0.1.0` and the current installer file, so update them for each release.
- **Navigation**: `NAV_LINKS` in `src/config.ts`.
- **Demo sample**: `src/data/demo.ts`. The words, timings and cues come from the `tea-stall` example in the app README. Playback is simulated and silent, and the demo says so in the interface. `DEMO_AUTO_SEEK_WORD` picks the word the automatic preview clicks to show click-to-seek.
- **Automatic preview**: `src/scripts/demo-auto.ts` drives the real demo through scripted clicks with an overlay pointer and no video. It runs only while the card is at least 35% visible, pauses and resets when the card leaves the screen or the tab is hidden, stops on real input inside the demo and resumes after 15 seconds of inactivity. With `prefers-reduced-motion: reduce` it never starts.
- **Feature samples**: `src/data/samples.ts` holds the short `market-day` sample job, the JSON field builder and the export preview helper. Its timings are illustrative. `src/scripts/features.ts` wires the six cards: word timing map, optional script switch, review mini player, Check these first filters, export builder and saved projects list. Each interactive control and focus style is progressive enhancement over server-rendered content, and controls that need JavaScript are marked with `data-js-only` and hidden when the `.js` class is absent.
- **Pipeline sample**: `src/data/pipeline.ts` holds the five stage labels, their weights in the overall bar (8, 27, 10, 50 and 5, matching the app's progress panel) and the three run scenarios. `src/scripts/how-it-works.ts` runs the simulated console: it starts once when the console scrolls into view, waits for the wait states and indeterminate bar to mirror the app, tracks whether audio is currently being sent to Google, supports pause, resume, replay and stage jumps, and jumps straight to finished states when reduced motion is preferred. Stage copy and inline visuals live in `HowItWorks.astro`.
- **Colors, spacing, buttons and reveal motion**: `src/styles/global.css`.
- **Copy**: each section holds its own text. The limits, privacy cards and FAQ are plain arrays at the top of `Disclosure.astro` and `Faq.astro`. Stage copy and scenario descriptions live at the top of `HowItWorks.astro` and `src/data/pipeline.ts`.

## Copy rules enforced by the build

`scripts/check-copy.mjs` runs after every build and fails if it finds any of these in `src/`, public text files or the built HTML and CSS:

- en dash or em dash characters
- `&mdash;`, `&ndash;` or their numeric forms
- CSS gradients (`linear-gradient`, `radial-gradient`, `conic-gradient` and repeating variants)

Use plain punctuation in copy: commas, colons, periods, parentheses or a middle dot.

## Social preview image

`public/og-image.png` is a 1200x630 card rendered from `scripts/og-card.html`. To change it, edit the template and run `npm run og:image`. The script looks for Chrome or Edge in standard locations on Windows, macOS and Linux; set `CHROME_PATH` to point at a different Chromium executable.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `SITE_URL` | No | Public origin of the site, for example `https://kibolo.example.com`. When set at build time, the canonical link, `og:url` and absolute `og:image` / `twitter:image` URLs are generated. When unset, the canonical link and `og:url` are omitted and the image URL is relative. |

Copy `.env.example` to `.env` for local builds, or set the variable in the Cloudflare project settings. Vite's `loadEnv` in `astro.config.mjs` reads it from the environment or from `.env` files.

## Deploying to Cloudflare

The output is plain static files: no server runtime, no functions and no secrets.

1. Push this folder to a Git repository.
2. In Cloudflare, create a Workers project with static assets or a Pages project connected to the repository.
3. Use these build settings:
   - Root directory: repository root (this folder)
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Node version: `22.23.4` or newer (for example `24`). Set the `NODE_VERSION` environment variable if the default is older than Astro 7's minimum.
4. Add `SITE_URL` with your production origin, for example `https://kibolo.example.com`, and build once more.
5. After the first deploy, attach the custom domain in Cloudflare and use that final URL for `SITE_URL`.

`public/_headers` is copied to `dist/_headers` and applied by both Cloudflare Pages and Workers static assets. It sets `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` and long-lived caching for hashed files under `/_astro/`. A Content Security Policy is intentionally not set, because the page relies on inline scripts: the early JavaScript flag, the reveal initializer and the JSON-LD blocks. Keep `_headers` in `public/` so Astro copies it into `dist/` on every build.

## Privacy of the page itself

The page loads no analytics, cookies, third-party scripts or remote fonts. Everything is served from the same origin. The privacy wording in `Disclosure.astro` and the FAQ covers both the website (hosted on Cloudflare) and the app: audio goes to Google Gemini only when the Gemini transcription stage runs (audio-only mode, or the optional script check), using the user's own key, and the script comparison then runs locally on the saved transcript.

## License and credits

- Fonts: Noto Serif and Noto Serif Bengali, SIL Open Font License 1.1, bundled through `@fontsource`.
- App icon, copy and demo sample come from the KiBolo repository, MIT licensed.
- The page is not affiliated with Google or Meta. Gemini is a Google service; the MMS alignment model is a Meta model under CC-BY-NC 4.0.
