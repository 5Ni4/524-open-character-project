(() => {
  // Draw without replacement, favouring different creators and fresh posts on reload.
  function pickWorks() {
    const key = "524-home-picks";
    let previous = [];
    try { previous = sessionStorage.getItem(key)?.split(",") || []; } catch {}

    const picks = GalleryPosts.pickCommunity(previous);
    try { sessionStorage.setItem(key, picks.map(work => work.id).join(",")); } catch {}
    return picks;
  }

  function postMedia(work) {
    const { node } = GalleryPosts;
    const box = node("div", "pick-media");
    box.dataset.id = work.id;
    box.setAttribute("aria-busy", "true");
    const fallback = node("div", "embed-default");
    const source = node("a", "pick-source", "Xで見る");
    source.href = work.url;
    source.target = "_blank";
    source.rel = "noopener noreferrer";
    fallback.append(node("span", "pick-kind", work.category || "みんなの作品"),
      node("span", "embed-message", "Xの投稿を読み込み中…"), source);
    box.append(fallback);
    return box;
  }

  function postCard(work) {
    const { node } = GalleryPosts;
    const card = node("li");
    const paper = node("div", "pick-print pick-post");
    paper.append(postMedia(work));
    const detail = node("a", "pick pick-detail");
    detail.href = "/works/?post=" + work.id;
    const credit = node("p", "", work.creator_name || "@" + work.handle);
    if (work.creator_name) credit.append(" ", node("span", "", "@" + work.handle));
    const arrow = node("span", "chevron");
    arrow.setAttribute("aria-hidden", "true");
    detail.append(credit, node("span", "visually-hidden", "の作品をギャラリーで見る"), arrow);
    card.append(paper, detail);
    if (work.credit) card.append(node("small", "pick-credit", work.credit));
    return card;
  }

  function loadPosts(grid) {
    const { items, embed, embedWidth } = GalleryPosts;
    const render = box => embed(box, items.get(box.dataset.id));
    grid.querySelectorAll(".pick-media").forEach(render);
    // On rotation, resize the embeds without drawing a new selection.
    let timer;
    window.addEventListener("resize", () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        for (const box of grid.querySelectorAll(".pick-media[data-width]")) {
          if (!box.clientWidth || embedWidth(box) === Number(box.dataset.width)) continue;
          const updated = postMedia(items.get(box.dataset.id));
          box.replaceWith(updated);
          render(updated);
        }
      }, 200);
    });
  }

  function setupPickControls(grid) {
    const controls = document.querySelector("#works .pick-controls");
    const [back, next] = controls.querySelectorAll("button");
    const step = () => grid.children[1].offsetLeft - grid.children[0].offsetLeft;
    back.addEventListener("click", () => grid.scrollBy({ left: -step() }));
    next.addEventListener("click", () => grid.scrollBy({ left: step() }));
    function update() {
      back.disabled = grid.scrollLeft <= 1;
      next.disabled = grid.scrollLeft + grid.clientWidth >= grid.scrollWidth - 1;
    }
    controls.hidden = false;
    grid.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();
  }

  async function showPicks() {
    const grid = document.querySelector("#works .picks-grid");
    if (!grid) return;
    if (typeof GalleryPosts === "undefined") {
      grid.classList.remove("picks-pending");
      return;
    }
    // Only the static homepage cards are cleared to show a standalone image.
    const previews = new Map([...grid.querySelectorAll(".pick")].map(link =>
      [new URL(link.href).searchParams.get("post"), link.closest("li")]));
    await GalleryPosts.supplement(AbortSignal.timeout?.(1500));
    grid.classList.remove("picks-pending");
    const picks = pickWorks();
    if (!picks.length) return;
    grid.replaceChildren(...picks.map(work => previews.get(work.id) || postCard(work)));
    if (!grid.querySelector(".pick-media")) return;
    grid.classList.add("has-posts");
    if (picks.length > 1) setupPickControls(grid);
    if (!("IntersectionObserver" in window)) return loadPosts(grid);
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      loadPosts(grid);
    }, { rootMargin: "360px 0px" });
    observer.observe(grid);
  }

  showPicks();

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
