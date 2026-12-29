export type StageId = "prepare" | "transcribe" | "model" | "align" | "compare";

export type ScenarioId = "script-key" | "script-nokey" | "audio-only";

export type StageMeta = {
  id: StageId;
  /** Stage name used by the app's progress panel. */
  label: string;
  /** Share of the overall bar while the stage runs. */
  weight: number;
};

// Labels and weights mirror the app's progress panel.
export const PIPELINE_STAGES: StageMeta[] = [
  { id: "prepare", label: "Prepare audio", weight: 8 },
  { id: "transcribe", label: "Transcribe with Gemini", weight: 27 },
  { id: "model", label: "Load alignment model", weight: 10 },
  { id: "align", label: "Find word timings", weight: 50 },
  { id: "compare", label: "Compare with your script", weight: 5 },
];

export type Scenario = {
  id: ScenarioId;
  label: string;
  desc: string;
  pathIdle: string;
  pathDone: string;
  finalMessage: string;
  transcribeRuns: boolean;
  compareRuns: boolean;
};

export const SCENARIOS: Scenario[] = [
  {
    id: "script-key",
    label: "Script + key",
    desc: "Times your exact words. Stage 2 sends audio to Gemini, and stage 5 checks your script against what it heard.",
    pathIdle: "Stage 2 sends audio to Google. Stage 5 compares text locally.",
    pathDone: "Stage 2 sent audio to Google. Stage 5 compared text locally.",
    finalMessage: "1 word differs from what Gemini heard",
    transcribeRuns: true,
    compareRuns: true,
  },
  {
    id: "script-nokey",
    label: "Script, no key",
    desc: "Stages 2 and 5 are skipped. Your exact words are still timed locally, with no mismatch check.",
    pathIdle: "No audio leaves this PC.",
    pathDone: "No audio left this PC.",
    finalMessage: "6 words timed locally, with no Gemini check",
    transcribeRuns: false,
    compareRuns: false,
  },
  {
    id: "audio-only",
    label: "Audio only",
    desc: "No script. Gemini transcribes the speech, then KiBolo times that transcript locally. Needs a key and internet.",
    pathIdle: "Stage 2 sends audio to Google. Stage 5 is skipped.",
    pathDone: "Stage 2 sent audio to Google. Stage 5 was skipped.",
    finalMessage: "6 words timed from Gemini's transcript",
    transcribeRuns: true,
    compareRuns: false,
  },
];
