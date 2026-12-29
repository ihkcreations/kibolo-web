import {
  PIPELINE_STAGES,
  SCENARIOS,
  type Scenario,
  type StageId,
} from "../data/pipeline";

type StageState = "pending" | "active" | "done" | "skipped";

type StageRuntime = {
  id: StageId;
  state: StageState;
  fraction: number;
  indeterminate: boolean;
  stateText: string;
  message: string;
  phase: "upload" | "wait" | "emission" | "trim" | null;
};

type Segment = {
  id: StageId;
  kind: "run" | "skip";
  start: number;
  end: number;
};

type Timeline = {
  scenario: Scenario;
  segments: Segment[];
  total: number;
};

const SAMPLE_DURATION = 3.6;
const SAMPLE_WORDS = 6;
const SAMPLE_MISMATCHES = 1;

// Simulated run lengths in seconds. The order of stages and their weights in
// the overall bar match the app.
const DURATION = {
  prepare: 0.9,
  transcribe: 2.2,
  transcribeSkip: 0.3,
  model: 1.0,
  align: 2.8,
  compare: 0.7,
  compareSkip: 0.3,
};

const UPLOAD_SHARE = 0.36;
const EMISSION_SHARE = 0.82;

function buildTimeline(scenario: Scenario): Timeline {
  const segments: Segment[] = [];
  let cursor = 0;

  const push = (id: StageId, kind: "run" | "skip", duration: number) => {
    segments.push({ id, kind, start: cursor, end: cursor + duration });
    cursor += duration;
  };

  push("prepare", "run", DURATION.prepare);
  push(
    "transcribe",
    scenario.transcribeRuns ? "run" : "skip",
    scenario.transcribeRuns ? DURATION.transcribe : DURATION.transcribeSkip,
  );
  push("model", "run", DURATION.model);
  push("align", "run", DURATION.align);
  push(
    "compare",
    scenario.compareRuns ? "run" : "skip",
    scenario.compareRuns ? DURATION.compare : DURATION.compareSkip,
  );

  return { scenario, segments, total: cursor };
}

function skipMessage(id: StageId, scenario: Scenario) {
  if (id === "transcribe") {
    return "No usable API key. Your script will be aligned without a Gemini check.";
  }
  if (id === "compare") {
    return scenario.id === "audio-only"
      ? "No script to compare, so the comparison is skipped."
      : "No Gemini transcript to compare, so the comparison is skipped.";
  }
  return "Skipped in this run.";
}

function doneMessage(id: StageId) {
  switch (id) {
    case "prepare":
      return `Audio ready: ${SAMPLE_DURATION} s`;
    case "transcribe":
      return "Transcript received";
    case "model":
      return "Alignment model ready";
    case "align":
      return `Timed ${SAMPLE_WORDS} words`;
    case "compare":
      return `${SAMPLE_MISMATCHES} word(s) differ from what Gemini heard`;
  }
}

function stageRuntime(
  segment: Segment,
  elapsed: number,
  scenario: Scenario,
): StageRuntime {
  const { id } = segment;

  if (elapsed < segment.start) {
    return {
      id,
      state: "pending",
      fraction: 0,
      indeterminate: false,
      stateText: "Waiting",
      message: "",
      phase: null,
    };
  }

  if (segment.kind === "skip") {
    return {
      id,
      state: "skipped",
      fraction: 1,
      indeterminate: false,
      stateText: "Skipped",
      message: skipMessage(id, scenario),
      phase: null,
    };
  }

  if (elapsed >= segment.end) {
    return {
      id,
      state: "done",
      fraction: 1,
      indeterminate: false,
      stateText: "Done",
      message: doneMessage(id),
      phase: null,
    };
  }

  const span = segment.end - segment.start;
  const local = elapsed - segment.start;
  const p = local / span;

  switch (id) {
    case "prepare": {
      const message =
        p < 0.6 ? "Mixing down to mono" : "Saving the prepared audio";
      return {
        id,
        state: "active",
        fraction: p,
        indeterminate: false,
        stateText: `Working · ${Math.round(p * 100)}%`,
        message,
        phase: null,
      };
    }
    case "transcribe": {
      if (p < UPLOAD_SHARE) {
        const up = p / UPLOAD_SHARE;
        const fraction = 0.25 * up;
        return {
          id,
          state: "active",
          fraction,
          indeterminate: false,
          stateText: `Working · ${Math.round(fraction * 100)}%`,
          message: "Uploading prepared audio to Gemini",
          phase: "upload",
        };
      }
      const waitStart = span * UPLOAD_SHARE;
      const waitElapsed = local - waitStart;
      const fraction = 0.25 + 0.65 * (1 - Math.exp(-waitElapsed / 0.35));
      return {
        id,
        state: "active",
        fraction,
        indeterminate: true,
        stateText: `Waiting for Gemini · ${Math.round(waitElapsed)}s`,
        message:
          "Gemini is transcribing. It reports no progress, so only the elapsed time is shown.",
        phase: "wait",
      };
    }
    case "model": {
      return {
        id,
        state: "active",
        fraction: p,
        indeterminate: false,
        stateText: `Working · ${Math.round(p * 100)}%`,
        message: "Loading the alignment model into memory",
        phase: null,
      };
    }
    case "align": {
      if (p < EMISSION_SHARE) {
        const listen = p / EMISSION_SHARE;
        const fraction = listen * 0.92;
        const heard = Math.round(listen * SAMPLE_DURATION);
        return {
          id,
          state: "active",
          fraction,
          indeterminate: false,
          stateText: `Working · ${Math.round(fraction * 100)}%`,
          message: `Listening to the audio: ${heard} s of ${SAMPLE_DURATION} s`,
          phase: "emission",
        };
      }
      const trim = (p - EMISSION_SHARE) / (1 - EMISSION_SHARE);
      const fraction = 0.92 + trim * 0.06;
      return {
        id,
        state: "active",
        fraction,
        indeterminate: false,
        stateText: `Working · ${Math.round(fraction * 100)}%`,
        message: "Fine-tuning word ends",
        phase: "trim",
      };
    }
    case "compare": {
      return {
        id,
        state: "active",
        fraction: p,
        indeterminate: false,
        stateText: `Working · ${Math.round(p * 100)}%`,
        message: "Comparing your script with what Gemini heard",
        phase: null,
      };
    }
  }
}

function overallFraction(runtimes: Record<StageId, StageRuntime>) {
  let total = 0;
  let got = 0;
  for (const stage of PIPELINE_STAGES) {
    const rt = runtimes[stage.id];
    if (rt.state === "skipped") continue;
    total += stage.weight;
    got += stage.weight * Math.max(0, Math.min(1, rt.fraction));
  }
  return total === 0 ? 0 : got / total;
}

function pathState(
  scenario: Scenario,
  runtimes: Record<StageId, StageRuntime>,
  done: boolean,
) {
  if (done) return { net: false, text: scenario.pathDone };

  const tx = runtimes.transcribe;
  if (tx.state === "pending") {
    if (runtimes.prepare.state === "pending") {
      return { net: false, text: scenario.pathIdle };
    }
    return {
      net: false,
      text:
        scenario.id === "script-nokey"
          ? "Everything stays on this PC."
          : "Local prepare. Stage 2 sends audio to Google next.",
    };
  }
  if (tx.state === "active") {
    return { net: true, text: "Sending prepared audio to Google Gemini now." };
  }
  if (tx.state === "skipped") {
    return { net: false, text: "No audio leaves this PC. Stage 2 is skipped." };
  }

  // Transcribe finished.
  if (scenario.id === "audio-only") {
    return {
      net: false,
      text: "Audio went to Google in stage 2. Stage 5 is skipped.",
    };
  }
  const cmp = runtimes.compare;
  if (cmp.state === "active") {
    return {
      net: false,
      text: "Comparing script text locally. Nothing is sent to Google now.",
    };
  }
  if (cmp.state === "done") {
    return { net: false, text: scenario.pathDone };
  }
  return {
    net: false,
    text: "Audio went to Google in stage 2. Nothing is being sent now.",
  };
}

function formatElapsed(seconds: number) {
  const s = Math.max(0, Math.round(seconds));
  const m = Math.floor(s / 60);
  return m > 0 ? `${m}:${String(s % 60).padStart(2, "0")}` : `${s}s`;
}

export function initHowItWorks() {
  const root = document.querySelector<HTMLElement>("[data-hiw]");
  if (!root) return;
  const consoleEl = root.querySelector<HTMLElement>("[data-console]");
  if (!consoleEl) return;

  const tabs = Array.from(
    root.querySelectorAll<HTMLButtonElement>("[data-scenario]"),
  );
  const desc = root.querySelector<HTMLElement>("[data-scenario-desc]");
  const title = consoleEl.querySelector<HTMLElement>("[data-console-title]");
  const pctEl = consoleEl.querySelector<HTMLElement>("[data-console-pct]");
  const bar = consoleEl.querySelector<HTMLElement>("[data-console-bar]");
  const fill = consoleEl.querySelector<HTMLElement>("[data-console-fill]");
  const step = consoleEl.querySelector<HTMLElement>("[data-console-step]");
  const elapsedEl = consoleEl.querySelector<HTMLElement>(
    "[data-console-elapsed]",
  );
  const live = consoleEl.querySelector<HTMLElement>("[data-console-live]");
  const pathBox = consoleEl.querySelector<HTMLElement>(
    "[data-console-pathbox]",
  );
  const pathText = consoleEl.querySelector<HTMLElement>("[data-console-path]");
  const announce = consoleEl.querySelector<HTMLElement>(
    "[data-console-announce]",
  );
  const runBtn = consoleEl.querySelector<HTMLButtonElement>(
    "[data-console-run]",
  );
  const runLabel = consoleEl.querySelector<HTMLElement>("[data-run-label]");
  const hint = consoleEl.querySelector<HTMLElement>("[data-console-hint]");

  if (
    !tabs.length ||
    !desc ||
    !title ||
    !pctEl ||
    !bar ||
    !fill ||
    !step ||
    !elapsedEl ||
    !live ||
    !pathBox ||
    !pathText ||
    !announce ||
    !runBtn ||
    !runLabel ||
    !hint
  ) {
    return;
  }

  runBtn.disabled = false;

  const rows = new Map<
    StageId,
    {
      item: HTMLElement;
      button: HTMLButtonElement;
      state: HTMLElement;
      mini: HTMLElement;
      fill: HTMLElement;
    }
  >();

  PIPELINE_STAGES.forEach((stage) => {
    const item = consoleEl.querySelector<HTMLElement>(
      `[data-cstage="${stage.id}"]`,
    );
    const button = item?.querySelector<HTMLButtonElement>("[data-stage-jump]");
    const state = item?.querySelector<HTMLElement>("[data-cstate]");
    const mini = item?.querySelector<HTMLElement>("[data-cmini]");
    const miniFill = item?.querySelector<HTMLElement>("[data-cfill]");
    if (item && button && state && mini && miniFill) {
      rows.set(stage.id, { item, button, state, mini, fill: miniFill });
      button.disabled = false;
    }
  });

  const cards = new Map<StageId, { card: HTMLElement; state: HTMLElement }>();
  root.querySelectorAll<HTMLElement>("[data-stage-card]").forEach((card) => {
    const id = card.dataset.stageCard as StageId | undefined;
    const state = card.querySelector<HTMLElement>("[data-card-state]");
    if (id && state) cards.set(id, { card, state });
  });

  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const lastText = new WeakMap<Element, string>();
  const lastWidth = new WeakMap<Element, string>();

  function setText(el: Element, text: string) {
    if (lastText.get(el) === text) return;
    lastText.set(el, text);
    el.textContent = text;
  }

  let scenario: Scenario = SCENARIOS[0];
  let timeline = buildTimeline(scenario);
  let elapsed = 0;
  let running = false;
  let rafId = 0;
  let lastTs = 0;
  let hasStarted = false;
  let autoStarted = false;
  let jumpTimer = 0;
  let lastActiveStage: StageId | null = null;
  let lastSkipSignature = "";
  let announcedDone = false;
  let finishedOnce = false;

  function currentRuntimes() {
    const runtimes = {} as Record<StageId, StageRuntime>;
    const ready = !hasStarted && elapsed <= 0;
    for (const segment of timeline.segments) {
      runtimes[segment.id] = ready
        ? {
            id: segment.id,
            state: "pending",
            fraction: 0,
            indeterminate: false,
            stateText: "Waiting",
            message: "",
            phase: null,
          }
        : stageRuntime(segment, elapsed, scenario);
    }
    return runtimes;
  }

  function setFillWidth(el: HTMLElement, value: string) {
    if (lastWidth.get(el) === value) return;
    lastWidth.set(el, value);
    el.style.width = value;
  }

  function render() {
    const runtimes = currentRuntimes();
    const done = elapsed >= timeline.total - 0.0001;
    const overall = overallFraction(runtimes);
    const pct = Math.round(overall * 100);

    setFillWidth(fill, `${(overall * 100).toFixed(2)}%`);
    setText(pctEl, `${pct}%`);
    const pctString = String(pct);
    if (bar.getAttribute("aria-valuenow") !== pctString) {
      bar.setAttribute("aria-valuenow", pctString);
    }

    let activeStage: StageId | null = null;
    for (const stage of PIPELINE_STAGES) {
      if (runtimes[stage.id].state === "active") {
        activeStage = stage.id;
        break;
      }
    }

    const stepIndex = activeStage
      ? PIPELINE_STAGES.findIndex((s) => s.id === activeStage) + 1
      : 0;
    const stepLabel = activeStage
      ? `Step ${stepIndex} of ${PIPELINE_STAGES.length}: ${PIPELINE_STAGES[stepIndex - 1].label}`
      : done
        ? "All stages finished"
        : hasStarted
          ? "Paused"
          : "Ready to run";
    setText(step, stepLabel);
    setText(elapsedEl, `${formatElapsed(elapsed)} elapsed`);
    setText(
      title,
      running
        ? "Processing"
        : done
          ? "Finished"
          : hasStarted
            ? "Paused"
            : "Ready",
    );

    for (const stage of PIPELINE_STAGES) {
      const rt = runtimes[stage.id];
      const row = rows.get(stage.id);
      if (row) {
        if (row.item.dataset.state !== rt.state) {
          row.item.dataset.state = rt.state;
        }
        setText(row.state, rt.stateText);
        row.mini.classList.toggle("is-indet", rt.indeterminate);
        setFillWidth(
          row.fill,
          rt.indeterminate ? "40%" : `${Math.round(rt.fraction * 100)}%`,
        );
      }
      const card = cards.get(stage.id);
      if (card) {
        if (card.card.dataset.state !== rt.state) {
          card.card.dataset.state = rt.state;
        }
        const cardText =
          rt.state === "active" && rt.phase === "wait"
            ? "Waiting for Gemini"
            : rt.stateText;
        setText(card.state, cardText);
      }
    }

    let liveText: string;
    if (done) {
      liveText = scenario.finalMessage;
    } else if (!running && !hasStarted) {
      liveText = "Ready. Run the sample to watch each stage report its progress.";
    } else if (!running) {
      liveText = "Paused. Resume when you are ready.";
    } else if (activeStage) {
      liveText = runtimes[activeStage].message;
    } else {
      const skipped = [...PIPELINE_STAGES]
        .reverse()
        .find((s) => runtimes[s.id].state === "skipped");
      liveText = skipped
        ? skipMessage(skipped.id, scenario)
        : "Starting the sample run.";
    }
    setText(live, liveText);

    const path = pathState(scenario, runtimes, done);
    setText(pathText, path.text);
    pathBox.classList.toggle("is-net", path.net);

    const btnState = running
      ? "running"
      : done
        ? "done"
        : hasStarted
          ? "paused"
          : "ready";
    if (runBtn.dataset.state !== btnState) runBtn.dataset.state = btnState;
    const label = running
      ? "Pause"
      : done
        ? "Replay"
        : hasStarted
          ? "Resume"
          : "Run simulation";
    setText(runLabel, label);
    const ariaLabel = `${label} the simulated pipeline`;
    if (runBtn.getAttribute("aria-label") !== ariaLabel) {
      runBtn.setAttribute("aria-label", ariaLabel);
    }
    setText(
      hint,
      running
        ? "Click any stage to jump to its card. Progress pauses if you switch tabs."
        : hasStarted && !done
          ? "Paused. Resume to continue from the same stage."
          : "Click any stage to jump to its card.",
    );

    // A quiet status line for screen readers, updated only when the step changes.
    if (done) {
      if (!announcedDone) {
        announcedDone = true;
        if (finishedOnce) {
          setText(announce, `Simulation finished. ${scenario.finalMessage}.`);
        }
      }
    } else {
      announcedDone = false;
      if (running) {
        if (activeStage && activeStage !== lastActiveStage) {
          const index = PIPELINE_STAGES.findIndex((s) => s.id === activeStage);
          setText(
            announce,
            `Step ${index + 1} of ${PIPELINE_STAGES.length}: ${PIPELINE_STAGES[index].label}.`,
          );
        } else if (!activeStage) {
          const skipped = PIPELINE_STAGES.filter(
            (s) => runtimes[s.id].state === "skipped",
          )
            .map((s) => s.id)
            .join(",");
          if (skipped && skipped !== lastSkipSignature) {
            const lastId = PIPELINE_STAGES.filter(
              (s) => runtimes[s.id].state === "skipped",
            ).pop()!.id;
            setText(announce, skipMessage(lastId, scenario));
          }
          lastSkipSignature = skipped;
        }
      }
    }
    if (activeStage) lastActiveStage = activeStage;
  }

  function stopLoop() {
    running = false;
    cancelAnimationFrame(rafId);
    rafId = 0;
  }

  function finishRun() {
    stopLoop();
    elapsed = timeline.total;
    hasStarted = true;
    finishedOnce = true;
    render();
  }

  function frame(now: number) {
    if (!running) return;
    const dt = Math.min(0.1, Math.max(0, (now - lastTs) / 1000));
    lastTs = now;
    if (!document.hidden) {
      elapsed = Math.min(timeline.total, elapsed + dt);
    }
    if (elapsed >= timeline.total - 0.0001) {
      finishRun();
      return;
    }
    render();
    rafId = requestAnimationFrame(frame);
  }

  function play() {
    if (motionQuery.matches) {
      elapsed = timeline.total;
      hasStarted = true;
      finishedOnce = true;
      stopLoop();
      render();
      return;
    }
    if (elapsed >= timeline.total - 0.0001) {
      elapsed = 0;
      lastActiveStage = null;
      lastSkipSignature = "";
      announcedDone = false;
    }
    hasStarted = true;
    running = true;
    lastTs = performance.now();
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(frame);
    render();
  }

  function pause() {
    if (!running) return;
    stopLoop();
    render();
  }

  function resetToReady() {
    stopLoop();
    elapsed = 0;
    hasStarted = false;
    finishedOnce = false;
    lastActiveStage = null;
    lastSkipSignature = "";
    announcedDone = false;
    setText(announce, "");
    if (motionQuery.matches) {
      elapsed = timeline.total;
      hasStarted = true;
      announcedDone = true;
      render();
      return;
    }
    render();
  }

  function selectScenario(next: Scenario, animate: boolean) {
    scenario = next;
    timeline = buildTimeline(next);
    tabs.forEach((tab) => {
      const on = tab.dataset.scenario === next.id;
      tab.classList.toggle("is-on", on);
      tab.setAttribute("aria-pressed", on ? "true" : "false");
    });
    setText(desc!, next.desc);
    resetToReady();
    if (animate && !motionQuery.matches) {
      autoStarted = true;
      play();
    }
  }

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const next = SCENARIOS.find((s) => s.id === tab.dataset.scenario);
      if (!next || next.id === scenario.id) return;
      selectScenario(next, true);
    });
  });

  runBtn.addEventListener("click", () => {
    if (running) pause();
    else play();
  });

  rows.forEach((row, id) => {
    row.button.addEventListener("click", () => {
      const card = cards.get(id)?.card;
      if (!card) return;
      const reduce = motionQuery.matches;
      card.scrollIntoView({
        behavior: reduce ? "auto" : "smooth",
        block: "center",
      });
      card.classList.add("is-jump");
      window.clearTimeout(jumpTimer);
      jumpTimer = window.setTimeout(
        () => card.classList.remove("is-jump"),
        reduce ? 250 : 1800,
      );
    });
  });

  selectScenario(SCENARIOS[0], false);

  if ("IntersectionObserver" in window && !motionQuery.matches) {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          observer.disconnect();
          if (!autoStarted) {
            autoStarted = true;
            if (!running && elapsed <= 0 && !hasStarted) play();
          }
        }
      },
      { threshold: 0.35 },
    );
    observer.observe(consoleEl);
  }
}
