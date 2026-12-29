import { initDemoAuto } from "./demo-auto";

type WordTiming = { start: number; end: number };

type PlayState = "idle" | "playing" | "paused" | "ended";

function formatClock(seconds: number) {
  const totalTenths = Math.floor(Math.max(0, seconds) * 10 + 1e-6);
  const tenths = totalTenths % 10;
  const totalSeconds = Math.floor(totalTenths / 10);
  const s = totalSeconds % 60;
  const m = Math.floor(totalSeconds / 60);
  return `${m}:${String(s).padStart(2, "0")}.${tenths}`;
}

export function initDemo() {
  const root = document.querySelector<HTMLElement>("[data-demo]");
  if (!root) return;

  const duration = Number(root.dataset.duration);
  if (!Number.isFinite(duration) || duration <= 0) return;

  const playBtn = root.querySelector<HTMLButtonElement>("[data-play]");
  const playLabel = root.querySelector<HTMLElement>("[data-play-label]");
  const currentEl = root.querySelector<HTMLElement>("[data-current]");
  const seek = root.querySelector<HTMLInputElement>("[data-seek]");
  const wordEls = Array.from(root.querySelectorAll<HTMLButtonElement>(".demo-word"));
  const tabs = Array.from(root.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
  const panels = Array.from(root.querySelectorAll<HTMLElement>("[data-view]"));

  if (!playBtn || !playLabel || !currentEl || !seek || wordEls.length === 0) return;

  const words: WordTiming[] = wordEls.map((el) => ({
    start: Number(el.dataset.start),
    end: Number(el.dataset.end),
  }));

  // Subtitle cues keep their highlight across short pauses between words.
  const cueEls = Array.from(
    root.querySelectorAll<HTMLElement>("#demo-panel-srt .cue"),
  );
  const cueRanges = cueEls.map((el) => {
    const first = Number(el.dataset.first);
    const last = Number(el.dataset.last);
    return {
      start: words[first]?.start ?? 0,
      end: words[last]?.end ?? 0,
    };
  });

  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  let currentTime = 0;
  let playing = false;
  let activeIndex = -1;
  let activeCue = -1;
  let rafId = 0;
  let origin = 0;
  let lastTimeText = "";
  let currentView = "json";
  let started = false;

  function activeWordAt(time: number) {
    for (let i = 0; i < words.length; i++) {
      if (time >= words[i].start && time < words[i].end) return i;
    }
    return -1;
  }

  function activeCueAt(time: number) {
    for (let i = 0; i < cueRanges.length; i++) {
      if (time >= cueRanges[i].start && time <= cueRanges[i].end) return i;
    }
    return -1;
  }

  function panelForView(view: string) {
    return panels.find((panel) => panel.dataset.view === view) ?? null;
  }

  function scrollActiveIntoView() {
    const panel = panelForView(currentView);
    if (!panel) return;

    let target: HTMLElement | null = null;
    if (currentView === "json") {
      if (activeIndex >= 0) {
        target = panel.querySelector<HTMLElement>(
          `.code-line[data-word="${activeIndex}"]`,
        );
      }
    } else if (activeCue >= 0) {
      target = panel.querySelector<HTMLElement>(`.cue[data-cue="${activeCue}"]`);
    }

    if (!target) return;

    const viewTop = panel.scrollTop;
    const viewBottom = viewTop + panel.clientHeight;
    const targetTop = target.offsetTop;
    const targetBottom = targetTop + target.offsetHeight;
    const margin = 10;

    if (targetTop >= viewTop + margin && targetBottom <= viewBottom - margin) {
      return;
    }

    const top = targetTop - panel.clientHeight / 2 + target.offsetHeight / 2;
    panel.scrollTo({
      top: Math.max(0, top),
      behavior: motionQuery.matches ? "auto" : "smooth",
    });
  }

  function highlightCode() {
    root
      .querySelectorAll<HTMLElement>(".code-line.is-active, .cue.is-active")
      .forEach((el) => el.classList.remove("is-active"));

    if (activeIndex >= 0) {
      root
        .querySelectorAll<HTMLElement>(
          `#demo-panel-json .code-line[data-word="${activeIndex}"]`,
        )
        .forEach((el) => el.classList.add("is-active"));
    }

    if (activeCue >= 0) {
      root
        .querySelectorAll<HTMLElement>(`.cue[data-cue="${activeCue}"]`)
        .forEach((el) => el.classList.add("is-active"));
    }
  }

  function sync(time: number) {
    const index = activeWordAt(time);
    const cue = activeCueAt(time);
    const wordChanged = index !== activeIndex;
    const codeChanged = wordChanged || cue !== activeCue;

    if (wordChanged) {
      activeIndex = index;
      wordEls.forEach((el, i) => {
        el.classList.toggle("is-active", i === index);
        if (i === index) {
          el.setAttribute("aria-current", "true");
        } else {
          el.removeAttribute("aria-current");
        }
      });
    }

    activeCue = cue;
    if (codeChanged) {
      highlightCode();
      scrollActiveIntoView();
    }

    wordEls.forEach((el, i) => {
      el.classList.toggle("is-played", i !== index && words[i].end <= time);
    });

    const text = formatClock(time);
    if (text !== lastTimeText) {
      lastTimeText = text;
      currentEl.textContent = text;
    }

    const pct = Math.max(0, Math.min(100, (time / duration) * 100));
    root.style.setProperty("--demo-progress", `${pct}%`);
    seek.value = String(time);
  }

  function setPlayState(state: PlayState) {
    playBtn!.dataset.state = state;
    const labels: Record<PlayState, string> = {
      idle: "Play sample",
      playing: "Pause",
      paused: "Resume",
      ended: "Play again",
    };
    playLabel!.textContent = labels[state];
  }

  function markStarted() {
    if (started) return;
    started = true;
    root!.dataset.started = "true";
  }

  function tick(now: number) {
    if (!playing) return;
    const time = Math.min(duration, (now - origin) / 1000);
    currentTime = time;
    sync(time);

    if (time >= duration) {
      playing = false;
      setPlayState("ended");
      return;
    }

    rafId = requestAnimationFrame(tick);
  }

  function play() {
    if (playing) return;

    if (currentTime >= duration - 0.02) {
      currentTime = 0;
      sync(0);
    }

    playing = true;
    markStarted();
    origin = performance.now() - currentTime * 1000;
    setPlayState("playing");
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(tick);
  }

  function pause() {
    if (!playing) return;
    playing = false;
    cancelAnimationFrame(rafId);
    setPlayState(currentTime >= duration - 0.02 ? "ended" : "paused");
  }

  function setTime(time: number) {
    currentTime = Math.max(0, Math.min(duration, time));
    markStarted();
    if (playing) {
      origin = performance.now() - currentTime * 1000;
    } else {
      setPlayState(currentTime >= duration - 0.02 ? "ended" : "paused");
    }
    sync(currentTime);
  }

  playBtn.addEventListener("click", () => {
    if (playing) {
      pause();
    } else {
      play();
    }
  });

  seek.addEventListener("input", () => {
    setTime(Number(seek.value));
  });

  wordEls.forEach((el, i) => {
    el.addEventListener("click", () => {
      setTime(words[i].start + 0.001);
    });
  });

  function selectTab(view: string, moveFocus = false) {
    currentView = view;
    tabs.forEach((tab) => {
      const selected = tab.dataset.tab === view;
      tab.setAttribute("aria-selected", selected ? "true" : "false");
      tab.tabIndex = selected ? 0 : -1;
      if (selected && moveFocus) tab.focus();
    });
    panels.forEach((panel) => {
      panel.hidden = panel.dataset.view !== view;
    });
    root.dataset.view = view;

    const panel = panelForView(view);
    if (panel && activeIndex < 0) panel.scrollTop = 0;
    if (panel) requestAnimationFrame(scrollActiveIntoView);
  }

  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => {
      selectTab(tab.dataset.tab ?? "json");
    });
    tab.addEventListener("keydown", (event) => {
      let next = -1;
      if (event.key === "ArrowRight") next = (i + 1) % tabs.length;
      else if (event.key === "ArrowLeft") next = (i - 1 + tabs.length) % tabs.length;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = tabs.length - 1;

      if (next >= 0) {
        event.preventDefault();
        selectTab(tabs[next].dataset.tab ?? "json", true);
      }
    });
  });

  function reset() {
    playing = false;
    cancelAnimationFrame(rafId);
    currentTime = 0;
    started = false;
    root!.removeAttribute("data-started");
    sync(0);
    setPlayState("idle");
    selectTab("json");
  }

  sync(0);
  setPlayState("idle");

  const autoWordIndex = Number(root.dataset.autoWord);
  const jumpWord =
    Number.isInteger(autoWordIndex) && wordEls[autoWordIndex]
      ? wordEls[autoWordIndex]
      : wordEls[wordEls.length - 1];

  initDemoAuto({
    root,
    duration,
    playBtn,
    seek,
    tabs,
    jumpWord,
    reset,
  });
}
