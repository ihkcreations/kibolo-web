// Automatic preview for the sample card. A fake pointer plays the sample,
// clicks a word to show click-to-seek and switches export tabs in a loop. Real
// input inside the demo stops it at once; the loop returns after 15 seconds of
// visitor inactivity while the demo is on screen and the tab is visible. With
// reduced motion enabled the preview never runs.

export type DemoAutoOptions = {
  root: HTMLElement;
  duration: number;
  playBtn: HTMLButtonElement;
  seek: HTMLInputElement;
  tabs: HTMLButtonElement[];
  jumpWord: HTMLButtonElement;
  reset: () => void;
};

const IDLE_RESUME_MS = 15_000;
const MIN_VISIBLE_RATIO = 0.35;
const ARROW_W = 18;
const ARROW_H = 23;
const TOUCH_SIZE = 28;
const MOVE_EASE = "cubic-bezier(0.3, 0.08, 0.22, 1)";

class AutoAbort extends Error {}

function sleep(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) {
      reject(new AutoAbort());
      return;
    }
    let timer = 0;
    const onAbort = () => {
      window.clearTimeout(timer);
      reject(new AutoAbort());
    };
    timer = window.setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

export function initDemoAuto(options: DemoAutoOptions) {
  const { root, duration, playBtn, seek, tabs, jumpWord, reset } = options;

  const layer = root.querySelector<HTMLElement>("[data-demo-pointer]");
  const pointer = root.querySelector<HTMLElement>("[data-pointer]");
  const ping = root.querySelector<HTMLElement>("[data-pointer-ping]");
  if (!layer || !pointer || !ping) return;

  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const touchQuery = window.matchMedia("(hover: none), (pointer: coarse)");

  let running = false;
  let abort: AbortController | null = null;
  let inView = false;
  let holdUntil = 0;
  let idleTimer = 0;
  let restartTimer = 0;
  let pointerX = 0;
  let pointerY = 0;
  let moveAnim: Animation | null = null;
  let pingAnim: Animation | null = null;
  let currentTarget: HTMLElement | null = null;

  function isTouch() {
    return layer.dataset.mode === "touch";
  }

  function syncMode() {
    layer.dataset.mode = touchQuery.matches ? "touch" : "mouse";
  }

  function setTransform(x: number, y: number) {
    pointerX = x;
    pointerY = y;
    pointer.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  }

  function centerOf(el: HTMLElement) {
    const layerRect = layer.getBoundingClientRect();
    const rect = el.getBoundingClientRect();
    return {
      x: rect.left + rect.width / 2 - layerRect.left,
      y: rect.top + rect.height / 2 - layerRect.top,
    };
  }

  function pointerPosition(el: HTMLElement) {
    const center = centerOf(el);
    const touch = isTouch();
    const w = touch ? TOUCH_SIZE : ARROW_W;
    const h = touch ? TOUCH_SIZE : ARROW_H;
    const layerRect = layer.getBoundingClientRect();
    const x = touch ? center.x - w / 2 : center.x - 2;
    const y = touch ? center.y - h / 2 : center.y - 1.8;
    return {
      x: Math.max(2, Math.min(layerRect.width - w - 2, x)),
      y: Math.max(2, Math.min(layerRect.height - h - 2, y)),
      center,
    };
  }

  function snapTo(el: HTMLElement) {
    moveAnim?.cancel();
    moveAnim = null;
    currentTarget = el;
    const pos = pointerPosition(el);
    setTransform(pos.x, pos.y);
  }

  function stopAnimations() {
    moveAnim?.cancel();
    moveAnim = null;
    pingAnim?.cancel();
    pingAnim = null;
    pointer.classList.remove("is-down");
  }

  function hidePointer() {
    layer.classList.remove("is-active");
    stopAnimations();
    currentTarget = null;
  }

  function pulse(x: number, y: number) {
    pingAnim?.cancel();
    pingAnim = ping.animate(
      [
        { transform: `translate3d(${x}px, ${y}px, 0) scale(0.35)`, opacity: 0.95 },
        { transform: `translate3d(${x}px, ${y}px, 0) scale(1.55)`, opacity: 0 },
      ],
      { duration: 520, easing: "cubic-bezier(0.2, 0.55, 0.3, 1)" },
    );
  }

  async function moveTo(el: HTMLElement, signal: AbortSignal) {
    if (signal.aborted) throw new AutoAbort();
    currentTarget = el;
    const pos = pointerPosition(el);
    const distance = Math.hypot(pos.x - pointerX, pos.y - pointerY);
    moveAnim?.cancel();
    moveAnim = null;

    if (distance < 3) {
      setTransform(pos.x, pos.y);
      await sleep(40, signal);
      return;
    }

    const minMs = isTouch() ? 230 : 270;
    const durationMs = Math.round(
      Math.min(620, Math.max(minMs, 170 + distance * 0.5)),
    );
    const from = `translate3d(${pointerX}px, ${pointerY}px, 0)`;
    const to = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
    setTransform(pos.x, pos.y);
    moveAnim = pointer.animate([{ transform: from }, { transform: to }], {
      duration: durationMs,
      easing: MOVE_EASE,
    });
    await sleep(durationMs + 50, signal);
  }

  async function tap(el: HTMLElement, signal: AbortSignal) {
    await moveTo(el, signal);
    const center = centerOf(el);
    pointer.classList.add("is-down");
    pulse(center.x, center.y);
    await sleep(90, signal);
    if (signal.aborted) throw new AutoAbort();
    el.click();
    await sleep(110, signal);
    pointer.classList.remove("is-down");
  }

  async function until(
    predicate: () => boolean,
    timeoutMs: number,
    signal: AbortSignal,
  ) {
    const deadline = performance.now() + timeoutMs;
    while (!predicate()) {
      if (signal.aborted) throw new AutoAbort();
      if (performance.now() > deadline) throw new Error("Auto preview stalled");
      await sleep(40, signal);
    }
  }

  function state() {
    return playBtn.dataset.state ?? "idle";
  }

  async function untilTime(target: number, signal: AbortSignal) {
    await until(
      () => state() === "ended" || Number(seek.value) >= target - 0.001,
      Math.max(3000, (target + 2.5) * 1000),
      signal,
    );
  }

  async function run(signal: AbortSignal) {
    const tabFor = (view: string) =>
      tabs.find((tab) => tab.dataset.tab === view) ?? null;
    const jumpStart = Number(jumpWord.dataset.start) || 0;
    const wordClickAt = Math.min(1.6, jumpStart * 0.5);
    const span = Math.max(0.5, duration - jumpStart);
    const srtAt = jumpStart + span * 0.17;
    const vttAt = jumpStart + span * 0.38;
    const jsonAt = jumpStart + span * 0.62;

    // Let the pointer settle before the first click.
    await sleep(550, signal);
    await tap(playBtn, signal);

    while (!signal.aborted) {
      await untilTime(wordClickAt, signal);
      await tap(jumpWord, signal);

      await untilTime(srtAt, signal);
      const srtTab = tabFor("srt");
      if (srtTab) await tap(srtTab, signal);

      await untilTime(vttAt, signal);
      const vttTab = tabFor("vtt");
      if (vttTab) await tap(vttTab, signal);

      await untilTime(jsonAt, signal);
      const jsonTab = tabFor("json");
      if (jsonTab) await tap(jsonTab, signal);

      await until(
        () => state() === "ended",
        Math.max(4000, duration * 1000 + 2500),
        signal,
      );
      await sleep(460, signal);
      // "Play again" starts the next pass from zero.
      await tap(playBtn, signal);
    }
  }

  function keyboardFocusInside() {
    const active = document.activeElement;
    if (
      !(active instanceof HTMLElement) ||
      active === root ||
      !root.contains(active)
    ) {
      return false;
    }
    try {
      return active.matches(":focus-visible");
    } catch {
      return false;
    }
  }

  function canStart() {
    return (
      !running &&
      !motionQuery.matches &&
      inView &&
      document.visibilityState === "visible" &&
      holdUntil <= performance.now() &&
      !keyboardFocusInside()
    );
  }

  function launch() {
    if (running) return;
    window.clearTimeout(restartTimer);
    const controller = new AbortController();
    abort = controller;
    running = true;
    reset();
    syncMode();
    stopAnimations();
    snapTo(playBtn);
    layer.classList.add("is-active");

    run(controller.signal).catch((error: unknown) => {
      if (controller.signal.aborted || error instanceof AutoAbort) return;
      // A step stalled or the layout changed mid-run: start a fresh pass.
      stopAuto(true);
      restartTimer = window.setTimeout(() => maybeStart(), 800);
    });
  }

  function maybeStart() {
    if (!canStart()) return;
    launch();
  }

  function stopAuto(resetDemo: boolean) {
    if (!running) return;
    running = false;
    abort?.abort();
    abort = null;
    hidePointer();
    if (resetDemo) reset();
  }

  function scheduleIdle() {
    window.clearTimeout(idleTimer);
    const wait = holdUntil - performance.now();
    if (wait <= 0) {
      holdUntil = 0;
      maybeStart();
      return;
    }
    idleTimer = window.setTimeout(() => {
      idleTimer = 0;
      if (holdUntil > performance.now()) {
        scheduleIdle();
        return;
      }
      holdUntil = 0;
      maybeStart();
    }, wait + 30);
  }

  function onInteract() {
    if (motionQuery.matches) return;
    holdUntil = performance.now() + IDLE_RESUME_MS;
    if (running) stopAuto(false);
    scheduleIdle();
  }

  root.addEventListener("pointerdown", onInteract, {
    capture: true,
    passive: true,
  });
  root.addEventListener("keydown", onInteract, { capture: true });
  root.addEventListener("focusin", onInteract, { capture: true });
  root.addEventListener("input", onInteract, { capture: true });
  root.addEventListener("focusout", () => {
    window.setTimeout(() => maybeStart(), 0);
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      maybeStart();
    } else if (running) {
      stopAuto(true);
    }
  });

  motionQuery.addEventListener("change", () => {
    if (motionQuery.matches) {
      window.clearTimeout(idleTimer);
      window.clearTimeout(restartTimer);
      holdUntil = 0;
      if (running) stopAuto(false);
    } else {
      maybeStart();
    }
  });

  touchQuery.addEventListener("change", () => {
    const wasRunning = running;
    if (wasRunning) stopAuto(true);
    syncMode();
    if (wasRunning) {
      restartTimer = window.setTimeout(() => maybeStart(), 300);
    } else if (currentTarget) {
      snapTo(currentTarget);
    }
  });

  // Keep the pointer aligned if the demo card is resized or fonts finish loading.
  const followPointer = () => {
    if (running && currentTarget && !pointer.classList.contains("is-down")) {
      snapTo(currentTarget);
    }
  };
  window.addEventListener("resize", followPointer);
  if ("ResizeObserver" in window) {
    new ResizeObserver(followPointer).observe(root);
  }

  syncMode();

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        if (!entry) return;
        inView =
          entry.isIntersecting && entry.intersectionRatio >= MIN_VISIBLE_RATIO;
        if (inView) {
          maybeStart();
        } else if (running) {
          stopAuto(true);
        }
      },
      { threshold: [0, MIN_VISIBLE_RATIO, 0.65] },
    );
    observer.observe(root);
  } else {
    inView = true;
    maybeStart();
  }
}
