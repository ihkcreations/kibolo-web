export function initReveal() {
  const items = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));
  if (items.length === 0) return;

  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const showAll = () => items.forEach((el) => el.classList.add("is-visible"));

  if (motionQuery.matches || !("IntersectionObserver" in window)) {
    showAll();
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      }
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
  );

  items.forEach((el) => observer.observe(el));
}
