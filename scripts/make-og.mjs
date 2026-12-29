// Renders scripts/og-card.html to public/og-image.png (1200x630) using a local
// Chrome or Edge in headless mode. Run with `npm run og:image`.
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const rootUrl = pathToFileURL(root + path.sep).href;

const template = readFileSync(
  path.join(root, "scripts", "og-card.html"),
  "utf8",
);

// A deterministic waveform: 25 played bars and 15 upcoming bars.
const barCount = 40;
const bars = Array.from({ length: barCount }, (_, i) => {
  const wave = Math.abs(
    Math.sin(i * 0.55 + 0.6) * Math.cos(i * 0.21 + 0.3),
  );
  const height = Math.round(18 + wave * 74);
  const tone = i >= 25 ? "muted" : "";
  return `<i class="${tone}" style="height:${Math.min(100, height)}%"></i>`;
}).join("");

const html = template
  .replaceAll("{{ROOT}}", rootUrl)
  .replaceAll("{{BARS}}", bars);

const tmp = mkdtempSync(path.join(tmpdir(), "kibolo-og-"));
const page = path.join(tmp, "og.html");
writeFileSync(page, html, "utf8");

const browserCandidates = [
  process.env.CHROME_PATH,
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
].filter(Boolean);

const browser = browserCandidates.find((candidate) => existsSync(candidate));
if (!browser) {
  rmSync(tmp, { recursive: true, force: true });
  console.error(
    "No Chrome or Edge found. Set CHROME_PATH to a Chromium browser executable.",
  );
  process.exit(1);
}

const out = path.join(root, "public", "og-image.png");
const profile = path.join(tmp, "profile");

try {
  execFileSync(
    browser,
    [
      "--headless=new",
      "--disable-gpu",
      "--hide-scrollbars",
      "--no-first-run",
      "--no-default-browser-check",
      `--user-data-dir=${profile}`,
      "--window-size=1200,630",
      "--force-device-scale-factor=1",
      "--virtual-time-budget=4000",
      `--screenshot=${out}`,
      pathToFileURL(page).href,
    ],
    { stdio: "ignore", timeout: 60000 },
  );
  console.log(`Wrote ${path.relative(root, out)}`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
