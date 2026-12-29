import { formatTimestamp } from "./demo";

export type SampleWord = {
  word: string;
  start: number;
  end: number;
  confidence: number;
  scriptMismatch?: boolean;
  heard?: string;
};

export type ExportFormat = "json" | "srt" | "vtt";

export type ExportFields = {
  word: boolean;
  time: boolean;
  confidence: boolean;
  heard: boolean;
  mismatch: boolean;
};

/** Confidence below this mark is collected in the Check these first list. */
export const LOW_CONFIDENCE = 0.5;

// A short sample job. Timings and confidence values are illustrative and
// shared by the feature cards and the pipeline sample so every part of the
// page tells the same story.
export const MARKET_DAY = {
  name: "market-day",
  duration: 3.6,
  usedScript: true,
  date: "28 Dec",
  script: "আজ বাজারে ৬০০ টাকার চাল কিনেছি।",
  heard: "আজ বাজারে ৯০০ টাকার চাল কিনেছি।",
  words: [
    { word: "আজ", start: 0.3, end: 0.58, confidence: 0.91 },
    { word: "বাজারে", start: 0.62, end: 1.14, confidence: 0.88 },
    {
      word: "৬০০",
      start: 1.28,
      end: 1.72,
      confidence: 0.93,
      scriptMismatch: true,
      heard: "৯০০",
    },
    { word: "টাকার", start: 1.8, end: 2.26, confidence: 0.9 },
    { word: "চাল", start: 2.38, end: 2.66, confidence: 0.86 },
    { word: "কিনেছি।", start: 2.74, end: 3.42, confidence: 0.42 },
  ] satisfies SampleWord[],
};

export const DEFAULT_EXPORT_FIELDS: ExportFields = {
  word: true,
  time: true,
  confidence: false,
  heard: false,
  mismatch: false,
};

/** Build one JSON word entry. Field order matches the app's export. */
export function wordEntry(word: SampleWord, fields: ExportFields) {
  const entry: Record<string, unknown> = {};
  if (fields.word) entry.word = word.word;
  if (fields.time) {
    entry.start = word.start;
    entry.end = word.end;
  }
  if (fields.confidence) entry.confidence = word.confidence;
  if (fields.mismatch) entry.scriptMismatch = Boolean(word.scriptMismatch);
  if (fields.heard && word.scriptMismatch) entry.heard = word.heard ?? "";
  return entry;
}

function formatEntry(entry: Record<string, unknown>) {
  const parts = Object.entries(entry).map(
    ([key, value]) => `${JSON.stringify(key)}: ${JSON.stringify(value)}`,
  );
  return `{ ${parts.join(", ")} }`;
}

export function hasAnyExportField(fields: ExportFields) {
  return (
    fields.word ||
    fields.time ||
    fields.confidence ||
    fields.heard ||
    fields.mismatch
  );
}

export type ExportPreview = {
  text: string;
  shown: number;
  total: number;
  unit: string;
};

/** Abridged preview of an export: first three words, or the single subtitle cue. */
export function buildExportPreview(
  format: ExportFormat,
  fields: ExportFields,
  limit = 3,
): ExportPreview {
  if (format === "json") {
    const words = MARKET_DAY.words;
    const list = words.slice(0, limit);
    const lines = [
      "{",
      `  "name": ${JSON.stringify(MARKET_DAY.name)},`,
      `  "duration": ${MARKET_DAY.duration},`,
      '  "words": [',
    ];
    list.forEach((word, index) => {
      const comma = index === list.length - 1 ? "" : ",";
      lines.push(`    ${formatEntry(wordEntry(word, fields))}${comma}`);
    });
    lines.push("  ]", "}");
    return {
      text: lines.join("\n"),
      shown: list.length,
      total: words.length,
      unit: "words",
    };
  }

  const first = MARKET_DAY.words[0];
  const last = MARKET_DAY.words[MARKET_DAY.words.length - 1];
  if (format === "srt") {
    return {
      text: `1\n${formatTimestamp(first.start, ",")} --> ${formatTimestamp(last.end, ",")}\n${MARKET_DAY.script}`,
      shown: 1,
      total: 1,
      unit: "subtitle line",
    };
  }
  return {
    text: `WEBVTT\n\n${formatTimestamp(first.start, ".")} --> ${formatTimestamp(last.end, ".")}\n${MARKET_DAY.script}`,
    shown: 1,
    total: 1,
    unit: "subtitle line",
  };
}
