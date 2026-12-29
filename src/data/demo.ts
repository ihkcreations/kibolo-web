export type DemoWord = {
  word: string;
  start: number;
  end: number;
  confidence: number;
};

export type DemoCue = {
  start: number;
  end: number;
  text: string;
  firstWord: number;
  lastWord: number;
};

export type DemoData = {
  name: string;
  duration: number;
  words: DemoWord[];
  cues: DemoCue[];
};

/** Word the automatic preview clicks to demonstrate click-to-seek. */
export const DEMO_AUTO_SEEK_WORD = 8;

// A short, neutral Bangla sample matching the README export examples. The first
// sentence and its timings come from the README; the second sentence is timed
// to fit the second subtitle cue shown there.
export const DEMO: DemoData = {
  name: "tea-stall",
  duration: 8.8,
  words: [
    { word: "ভোরের", start: 0.42, end: 0.86, confidence: 0.941 },
    { word: "বাতাসে", start: 0.9, end: 1.38, confidence: 0.887 },
    { word: "চায়ের", start: 1.52, end: 1.84, confidence: 0.963 },
    { word: "দোকানটি", start: 1.88, end: 2.46, confidence: 0.902 },
    { word: "ধীরে", start: 2.58, end: 2.98, confidence: 0.955 },
    { word: "ধীরে", start: 3.02, end: 3.4, confidence: 0.931 },
    { word: "জেগে", start: 3.52, end: 3.88, confidence: 0.874 },
    { word: "ওঠে।", start: 3.92, end: 4.5, confidence: 0.918 },
    { word: "প্রথম", start: 5.64, end: 5.88, confidence: 0.936 },
    { word: "কাপের", start: 5.9, end: 6.2, confidence: 0.914 },
    { word: "সঙ্গে", start: 6.3, end: 6.6, confidence: 0.892 },
    { word: "শুরু", start: 6.66, end: 6.94, confidence: 0.948 },
    { word: "হয়", start: 6.96, end: 7.18, confidence: 0.972 },
    { word: "দিনের", start: 7.28, end: 7.6, confidence: 0.905 },
    { word: "গল্প।", start: 7.66, end: 8.12, confidence: 0.881 },
  ],
  cues: [
    {
      start: 0.42,
      end: 4.5,
      text: "ভোরের বাতাসে চায়ের দোকানটি ধীরে ধীরে জেগে ওঠে।",
      firstWord: 0,
      lastWord: 7,
    },
    {
      start: 5.64,
      end: 8.12,
      text: "প্রথম কাপের সঙ্গে শুরু হয় দিনের গল্প।",
      firstWord: 8,
      lastWord: 14,
    },
  ],
};

const pad = (n: number, width = 2) => String(n).padStart(width, "0");

/** Formats seconds as SRT time (HH:MM:SS,mmm) or VTT time (HH:MM:SS.mmm). */
export function formatTimestamp(seconds: number, separator: "," | "." = ",") {
  const totalMs = Math.round(seconds * 1000);
  const ms = totalMs % 1000;
  const totalSeconds = Math.floor(totalMs / 1000);
  const s = totalSeconds % 60;
  const m = Math.floor(totalSeconds / 60) % 60;
  const h = Math.floor(totalSeconds / 3600);
  return `${pad(h)}:${pad(m)}:${pad(s)}${separator}${pad(ms, 3)}`;
}

export function buildSrt(data: DemoData = DEMO) {
  return data.cues
    .map(
      (cue, index) =>
        `${index + 1}\n${formatTimestamp(cue.start, ",")} --> ${formatTimestamp(cue.end, ",")}\n${cue.text}`,
    )
    .join("\n\n");
}

export function buildVtt(data: DemoData = DEMO) {
  return (
    "WEBVTT\n\n" +
    data.cues
      .map(
        (cue, index) =>
          `${index + 1}\n${formatTimestamp(cue.start, ".")} --> ${formatTimestamp(cue.end, ".")}\n${cue.text}`,
      )
      .join("\n\n")
  );
}

/** The JSON export shape shown in the preview. All fields are enabled. */
export function buildJsonExport(data: DemoData = DEMO) {
  return JSON.stringify(
    {
      name: data.name,
      duration: data.duration,
      words: data.words.map((w) => ({
        word: w.word,
        start: w.start,
        end: w.end,
        confidence: w.confidence,
      })),
    },
    null,
    2,
  );
}

/** Formats JSON for display, putting each word object on a single line. */
export function formatJsonForDisplay(data: DemoData = DEMO): string {
  const lines = [
    "{",
    `  "name": ${JSON.stringify(data.name)},`,
    `  "duration": ${data.duration},`,
    '  "words": [',
  ];
  data.words.forEach((w, i) => {
    const comma = i === data.words.length - 1 ? "" : ",";
    lines.push(
      `    { "word": ${JSON.stringify(w.word)}, "start": ${w.start}, "end": ${w.end}, "confidence": ${w.confidence} }${comma}`,
    );
  });
  lines.push("  ]", "}");
  return lines.join("\n");
}
