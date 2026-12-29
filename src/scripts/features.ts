import { DEMO } from "../data/demo";
import {
  DEFAULT_EXPORT_FIELDS,
  MARKET_DAY,
  buildExportPreview,
  hasAnyExportField,
  type ExportFields,
  type ExportFormat,
} from "../data/samples";

function formatClock(seconds: number) {
  const t = Math.max(0, seconds);
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

/* 01: word timing map */

function initWordMap() {
  const root = document.querySelector<HTMLElement>("[data-wordmap]");
  if (!root) return;

  const words = Array.from(
    root.querySelectorAll<HTMLButtonElement>("[data-wm-word]"),
  );
  const blocks = Array.from(
    root.querySelectorAll<HTMLElement>("[data-wm-block]"),
  );
  const startEl = root.querySelector<HTMLElement>("[data-wm-start]");
  const endEl = root.querySelector<HTMLElement>("[data-wm-end]");
  const confEl = root.querySelector<HTMLElement>("[data-wm-conf]");
  if (!words.length || !startEl || !endEl || !confEl) return;

  words.forEach((word) => {
    word.disabled = false;
  });

  function select(index: number) {
    words.forEach((word, i) => {
      const on = i === index;
      word.classList.toggle("is-on", on);
      word.setAttribute("aria-pressed", on ? "true" : "false");
    });
    blocks.forEach((block, i) => {
      block.classList.toggle("is-on", i === index);
    });
    const active = words[index];
    startEl!.textContent = `${Number(active.dataset.start).toFixed(2)} s`;
    endEl!.textContent = `${Number(active.dataset.end).toFixed(2)} s`;
    confEl!.textContent = Number(active.dataset.confidence).toFixed(2);
  }

  words.forEach((word, i) => {
    word.addEventListener("click", () => select(i));
  });

  const initial = words.findIndex((word) => word.classList.contains("is-on"));
  select(initial >= 0 ? initial : 0);
}

/* 02: optional script switch */

function initAudioAlone() {
  const root = document.querySelector<HTMLElement>("[data-alone]");
  if (!root) return;

  const buttons = Array.from(
    root.querySelectorAll<HTMLButtonElement>("[data-alone-mode]"),
  );
  const panels = Array.from(
    root.querySelectorAll<HTMLElement>("[data-alone-panel]"),
  );
  if (!buttons.length || !panels.length) return;

  buttons.forEach((button) => {
    button.addEventListener("click", () => {
      const mode = button.dataset.aloneMode;
      buttons.forEach((b) => {
        const on = b === button;
        b.classList.toggle("is-on", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });
      panels.forEach((panel) => {
        panel.hidden = panel.dataset.alonePanel !== mode;
      });
    });
  });
}

/* 03: review mini player */

function initMiniReview() {
  const root = document.querySelector<HTMLElement>("[data-review]");
  if (!root) return;

  const playBtn = root.querySelector<HTMLButtonElement>("[data-rv-play]");
  const playLabel = root.querySelector<HTMLElement>("[data-rv-label]");
  const timeEl = root.querySelector<HTMLElement>("[data-rv-time]");
  const infoEl = root.querySelector<HTMLElement>("[data-rv-info]");
  const resumeEl = root.querySelector<HTMLElement>("[data-rv-resume]");
  const restartBtn = root.querySelector<HTMLButtonElement>("[data-rv-restart]");
  const wordEls = Array.from(
    root.querySelectorAll<HTMLButtonElement>(".f3-word"),
  );
  if (
    !playBtn ||
    !playLabel ||
    !timeEl ||
    !infoEl ||
    !resumeEl ||
    !restartBtn ||
    !wordEls.length
  ) {
    return;
  }

  const words = wordEls.map((el) => ({
    start: Number(el.dataset.start),
    end: Number(el.dataset.end),
    confidence: Number(el.dataset.confidence),
  }));
  const duration = DEMO.duration;
  const startAt = Number(root.dataset.resume) || 0;

  let time = startAt;
  let playing = false;
  let rafId = 0;
  let origin = 0;
  let lastLit = -99;

  playBtn.disabled = false;
  restartBtn.disabled = false;
  wordEls.forEach((el) => {
    el.disabled = false;
  });

  function wordIndexAt(t: number) {
    let ans = -1;
    let lo = 0;
    let hi = words.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (words[mid].start <= t) {
        ans = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    return ans;
  }

  function update() {
    const index = wordIndexAt(time);
    // Like the app: nothing is lit during pauses, even after the last word.
    const lit = index >= 0 && time <= words[index].end + 0.05 ? index : -1;

    playLabel!.textContent = playing ? "Pause" : "Play";
    playBtn!.setAttribute("aria-pressed", playing ? "true" : "false");
    playBtn!.dataset.state = playing ? "playing" : "paused";

    const timeText = `${formatClock(time)} / ${formatClock(duration)}`;
    if (timeEl!.textContent !== timeText) timeEl!.textContent = timeText;
    root.style.setProperty(
      "--rv-progress",
      `${Math.min(100, (time / duration) * 100).toFixed(2)}%`,
    );

    if (lit !== lastLit) {
      wordEls.forEach((el, i) => {
        const current = i === lit;
        const done = i < index || (i === index && lit === -1);
        el.classList.toggle("is-current", current);
        el.classList.toggle("is-done", !current && done);
        if (current) el.setAttribute("aria-current", "true");
        else el.removeAttribute("aria-current");
      });
      lastLit = lit;
    }

    if (index >= 0) {
      const w = words[index];
      const label = wordEls[index].textContent?.trim() ?? "";
      const info = `${label}   ${w.start.toFixed(2)}s to ${w.end.toFixed(2)}s · confidence ${w.confidence.toFixed(2)} · word ${index + 1} of ${words.length}`;
      if (infoEl!.textContent !== info) infoEl!.textContent = info;
    } else if (infoEl!.textContent !== "Click any word to jump to it.") {
      infoEl!.textContent = "Click any word to jump to it.";
    }
  }

  function tick(now: number) {
    if (!playing) return;
    time = Math.min(duration, (now - origin) / 1000);
    if (time >= duration) {
      playing = false;
      time = duration;
      update();
      return;
    }
    update();
    rafId = requestAnimationFrame(tick);
  }

  function hideResume() {
    resumeEl!.hidden = true;
  }

  function play() {
    if (playing) return;
    if (time >= duration - 0.02) {
      time = 0;
      hideResume();
    }
    playing = true;
    origin = performance.now() - time * 1000;
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(tick);
    update();
  }

  function pause() {
    if (!playing) return;
    playing = false;
    cancelAnimationFrame(rafId);
    update();
  }

  function seek(next: number) {
    time = Math.max(0, Math.min(duration, next));
    if (playing) origin = performance.now() - time * 1000;
    update();
  }

  playBtn.addEventListener("click", () => {
    if (playing) pause();
    else play();
  });

  wordEls.forEach((el, i) => {
    el.addEventListener("click", () => {
      const w = words[i];
      // Just inside the word, never before it, as in the app.
      seek(w.start + Math.min(0.03, (w.end - w.start) / 2));
    });
  });

  restartBtn.addEventListener("click", () => {
    seek(0);
    hideResume();
  });

  update();
}

/* 04: Check these first list */

function initChecklist() {
  const root = document.querySelector<HTMLElement>("[data-checklist]");
  if (!root) return;

  const tabs = Array.from(
    root.querySelectorAll<HTMLButtonElement>("[data-filter]"),
  );
  const rows = Array.from(
    root.querySelectorAll<HTMLButtonElement>("[data-flag]"),
  );
  const note = root.querySelector<HTMLElement>("[data-cs-note]");
  if (!tabs.length || !rows.length || !note) return;

  const defaultNote = note.textContent ?? "";
  let selected = -1;

  rows.forEach((row) => {
    row.disabled = false;
  });

  function resetSelection() {
    selected = -1;
    rows.forEach((row) => {
      row.classList.remove("is-selected");
      row.setAttribute("aria-pressed", "false");
    });
    note!.textContent = defaultNote;
  }

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const filter = tab.dataset.filter ?? "all";
      tabs.forEach((t) => {
        const on = t === tab;
        t.classList.toggle("is-on", on);
        t.setAttribute("aria-pressed", on ? "true" : "false");
      });
      rows.forEach((row) => {
        row.hidden = filter !== "all" && row.dataset.kind !== filter;
      });
      resetSelection();
    });
  });

  rows.forEach((row, i) => {
    row.addEventListener("click", () => {
      if (selected === i) {
        resetSelection();
        return;
      }
      selected = i;
      rows.forEach((r, k) => {
        const on = k === i;
        r.classList.toggle("is-selected", on);
        r.setAttribute("aria-pressed", on ? "true" : "false");
      });
      note!.textContent = row.dataset.detail ?? defaultNote;
    });
  });
}

/* 05: export builder */

function initExport() {
  const root = document.querySelector<HTMLElement>("[data-export]");
  if (!root) return;

  const formatBtns = Array.from(
    root.querySelectorAll<HTMLButtonElement>("[data-format]"),
  );
  const fieldsBox = root.querySelector<HTMLElement>("[data-ex-fields]");
  const checks = Array.from(
    root.querySelectorAll<HTMLInputElement>("[data-field]"),
  );
  const preview = root.querySelector<HTMLElement>("[data-ex-preview]");
  const note = root.querySelector<HTMLElement>("[data-ex-note]");
  const meta = root.querySelector<HTMLElement>("[data-ex-meta]");
  const file = root.querySelector<HTMLElement>("[data-ex-filename]");
  if (
    !formatBtns.length ||
    !fieldsBox ||
    !checks.length ||
    !preview ||
    !note ||
    !meta ||
    !file
  ) {
    return;
  }

  const notes: Record<ExportFormat, string> = {
    json: "Word by word. Best for animation or another tool.",
    srt: "Subtitle file, one line per sentence. Text and time are always included.",
    vtt: "Web subtitle file, one line per sentence. Text and time are always included.",
  };

  let format: ExportFormat = "json";

  function currentFields(): ExportFields {
    const next: ExportFields = { ...DEFAULT_EXPORT_FIELDS };
    checks.forEach((check) => {
      const key = check.dataset.field as keyof ExportFields | undefined;
      if (key && key in next) next[key] = check.checked;
    });
    return next;
  }

  function render() {
    const fields = currentFields();
    const isJson = format === "json";
    const any = hasAnyExportField(fields);

    fieldsBox!.hidden = !isJson;
    checks.forEach((check) => {
      check.disabled = !isJson;
    });

    const warn = isJson && !any;
    note!.textContent = warn ? "Choose at least one thing to include." : notes[format];
    note!.classList.toggle("is-warn", warn);
    file!.textContent = `${MARKET_DAY.name}.${format}`;

    const built = buildExportPreview(format, fields, 3);
    preview!.textContent = isJson && !any ? "Nothing selected." : built.text;
    meta!.textContent = `First ${built.shown} of ${built.total} ${built.unit}`;
  }

  formatBtns.forEach((button) => {
    button.addEventListener("click", () => {
      format = (button.dataset.format as ExportFormat) ?? "json";
      formatBtns.forEach((b) => {
        const on = b === button;
        b.classList.toggle("is-on", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });
      render();
    });
  });

  checks.forEach((check) => {
    check.addEventListener("change", render);
  });

  render();
}

/* 06: saved projects */

function initProjects() {
  const root = document.querySelector<HTMLElement>("[data-projects]");
  if (!root) return;

  const rows = Array.from(root.querySelectorAll<HTMLElement>("[data-project]"));
  const status = root.querySelector<HTMLElement>("[data-pr-status]");
  const resetBtn = root.querySelector<HTMLButtonElement>("[data-pr-reset]");
  if (!rows.length || !status || !resetBtn) return;

  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const defaultStatus = status.textContent ?? "";
  const timers = new Set<number>();

  const initial = rows.map((row) => ({
    meta: row.querySelector<HTMLElement>("[data-pr-meta]")?.textContent ?? "",
    badgeHidden:
      row.querySelector<HTMLElement>("[data-pr-badge]")?.hidden ?? true,
    unfinished: row.dataset.initial === "unfinished",
  }));

  function setAction(
    button: HTMLButtonElement,
    label: string,
    primary: boolean,
    name: string,
  ) {
    button.textContent = label;
    button.disabled = false;
    button.classList.toggle("f6-btn--primary", primary);
    button.classList.toggle("f6-btn--ghost", !primary);
    button.setAttribute("aria-label", `${label} ${name}`);
  }

  function clearTimers() {
    timers.forEach((id) => window.clearTimeout(id));
    timers.clear();
  }

  rows.forEach((row) => {
    const button = row.querySelector<HTMLButtonElement>("[data-proj-action]");
    const meta = row.querySelector<HTMLElement>("[data-pr-meta]");
    const badge = row.querySelector<HTMLElement>("[data-pr-badge]");
    const bar = row.querySelector<HTMLElement>("[data-pr-bar]");
    const fill = row.querySelector<HTMLElement>("[data-pr-fill]");
    const name = row.dataset.project ?? "";
    if (!button || !meta || !bar || !fill) return;

    button.disabled = false;
    button.addEventListener("click", () => {
      if (row.dataset.status === "unfinished") {
        row.dataset.status = "resuming";
        button.disabled = true;
        button.textContent = "Resuming";
        button.setAttribute("aria-label", `Resuming ${name}`);
        meta.textContent = "Using the saved audio and transcript";
        bar.hidden = false;
        fill.style.width = "12%";
        status!.textContent =
          "Picking up the saved job. No new Gemini request.";

        const finish = () => {
          row.dataset.status = "done";
          if (badge) badge.hidden = true;
          meta.textContent = "0:08 · 15 words · script · 29 Dec";
          bar.hidden = true;
          fill.style.width = "0%";
          setAction(button, "Open", false, name);
          status!.textContent = `Resumed ${name} from the saved job. No new Gemini request.`;
        };

        if (motion.matches) {
          finish();
        } else {
          requestAnimationFrame(() => {
            fill.style.width = "100%";
          });
          const id = window.setTimeout(() => {
            timers.delete(id);
            finish();
          }, 1100);
          timers.add(id);
        }
      } else if (row.dataset.status === "done") {
        status!.textContent = `Opened ${name} from the saved project folder. No new Gemini request.`;
      }
    });
  });

  resetBtn.disabled = false;
  resetBtn.addEventListener("click", () => {
    clearTimers();
    rows.forEach((row, i) => {
      const start = initial[i];
      const name = row.dataset.project ?? "";
      const button = row.querySelector<HTMLButtonElement>("[data-proj-action]");
      const meta = row.querySelector<HTMLElement>("[data-pr-meta]");
      const badge = row.querySelector<HTMLElement>("[data-pr-badge]");
      const bar = row.querySelector<HTMLElement>("[data-pr-bar]");
      const fill = row.querySelector<HTMLElement>("[data-pr-fill]");

      row.dataset.status = start.unfinished ? "unfinished" : "done";
      if (meta) meta.textContent = start.meta;
      if (badge) badge.hidden = start.badgeHidden;
      if (bar) bar.hidden = true;
      if (fill) fill.style.width = "0%";
      if (button) {
        setAction(button, start.unfinished ? "Resume" : "Open", start.unfinished, name);
      }
    });
    status!.textContent = defaultStatus;
  });
}

export function initFeatures() {
  initWordMap();
  initAudioAlone();
  initMiniReview();
  initChecklist();
  initExport();
  initProjects();
}
