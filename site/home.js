(() => {
  // Native links work without this enhancement. Both exhibitions belong to the gallery.
  const sections = [
    ["intro", "#intro"],
    ["works", "/works/"],
    ["series", "/works/"],
    ["projects", "/projects/"],
    ["use", "#use"],
    ["create", "#create"],
  ].map(([id, href]) => ({
    section: document.getElementById(id),
    link: document.querySelector(`.main-nav a[href="${href}"]`),
  }));

  let current;
  let pending = false;
  function highlightSection() {
    pending = false;
    const line = Math.min(180, window.innerHeight / 3);
    const active = sections.find(({ section }) => {
      const { top, bottom } = section.getBoundingClientRect();
      return top <= line && bottom > line;
    })?.link;
    if (active === current) return;
    current?.removeAttribute("aria-current");
    active?.setAttribute("aria-current", "location");
    current = active;
  }

  function scheduleHighlight() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(highlightSection);
  }

  window.addEventListener("scroll", scheduleHighlight, { passive: true });
  window.addEventListener("resize", scheduleHighlight);
  window.addEventListener("pageshow", scheduleHighlight);
  highlightSection();
})();
