// Fails the build if the page uses em or en dashes, HTML dash entities, or CSS
// gradients. Run automatically after `astro build`; also available on its own
// with `npm run check:copy`.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const checks = [
  {
    name: "em or en dash",
    pattern: /[\u2013\u2014]/g,
  },
  {
    name: "HTML dash entity",
    pattern: /&(?:mdash|ndash|#8212|#8211|#x2014|#x2013);/gi,
  },
  {
    name: "CSS gradient",
    pattern: /(?:linear|radial|conic|repeating-linear|repeating-radial)-gradient\s*\(/gi,
  },
  {
    name: "legacy gradient",
    pattern: /-webkit-gradient\s*\(/gi,
  },
];

const textExtensions = new Set([
  ".astro",
  ".css",
  ".html",
  ".js",
  ".json",
  ".jsx",
  ".md",
  ".mjs",
  ".svg",
  ".ts",
  ".tsx",
  ".txt",
  ".xml",
]);

function collect(dir, filter, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const stats = statSync(full);
    if (stats.isDirectory()) {
      collect(full, filter, out);
    } else if (filter(full)) {
      out.push(full);
    }
  }
  return out;
}

const srcFiles = collect(
  path.join(root, "src"),
  (file) => textExtensions.has(path.extname(file).toLowerCase()),
);
const distFiles = collect(path.join(root, "dist"), (file) =>
  [".html", ".css"].includes(path.extname(file).toLowerCase()),
);
const publicTextFiles = collect(path.join(root, "public"), (file) =>
  [".txt", ".svg", ".xml", ".html", ".css"].includes(
    path.extname(file).toLowerCase(),
  ),
);

const files = [...srcFiles, ...publicTextFiles, ...distFiles];
const failures = [];

for (const file of files) {
  const text = readFileSync(file, "utf8");
  const lines = text.split(/\r?\n/);

  for (const check of checks) {
    check.pattern.lastIndex = 0;
    lines.forEach((line, index) => {
      check.pattern.lastIndex = 0;
      if (!check.pattern.test(line)) return;
      failures.push({
        file: path.relative(root, file).replaceAll("\\", "/"),
        line: index + 1,
        check: check.name,
        snippet: line.trim().slice(0, 120),
      });
    });
  }
}

if (failures.length > 0) {
  console.error("Copy check failed:");
  for (const failure of failures) {
    console.error(
      `  ${failure.file}:${failure.line} [${failure.check}] ${failure.snippet}`,
    );
  }
  process.exit(1);
}

const srcCount = srcFiles.length + publicTextFiles.length;
console.log(
  `Copy check passed: ${files.length} files scanned (${srcCount} source, ${distFiles.length} built). No em or en dashes, no gradients.`,
);
