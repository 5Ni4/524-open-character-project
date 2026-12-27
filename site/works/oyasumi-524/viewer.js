(() => {
  const viewer = document.querySelector(".viewer");
  if (!viewer?.showModal) return;
  const paintings = [...document.querySelectorAll(".painting")];
  const stage = viewer.querySelector(".stage");
  const position = viewer.querySelector(".position");
  const original = viewer.querySelector(".original");
  let index = 0;

  function show(next) {
    index = (next + paintings.length) % paintings.length;
    const link = paintings[index];
    const preview = link.querySelector("img");
    const image = new Image();
    image.alt = preview.alt;
    image.onerror = () => {
      image.onerror = null;
      image.src = preview.src;
    };
    image.src = link.dataset.large;
    stage.replaceChildren(image);
    // Standalone illustrations link directly to the large image, with no X post.
    const hasPost = link.getAttribute("href") !== link.dataset.large;
    original.hidden = !hasPost;
    if (hasPost) original.href = link.href;
    else original.removeAttribute("href");
    position.textContent = (index + 1) + " / " + paintings.length;
  }

  // Without a dialog, each link still opens its post or full-size illustration.
  paintings.forEach((link, i) => {
    link.setAttribute("aria-haspopup", "dialog");
    link.setAttribute("aria-label", link.querySelector("img").alt + "を拡大");
    link.addEventListener("click", event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button) return;
      event.preventDefault();
      show(i);
      viewer.showModal();
    });
  });
  viewer.querySelector(".prev").addEventListener("click", () => show(index - 1));
  viewer.querySelector(".next").addEventListener("click", () => show(index + 1));
  viewer.querySelector(".close").addEventListener("click", () => viewer.close());
  viewer.addEventListener("click", event => {
    if (event.target === viewer || event.target === stage) viewer.close();
  });
  viewer.addEventListener("keydown", event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === "ArrowRight") show(index + 1);
    if (event.key === "ArrowLeft") show(index - 1);
  });

  let start;
  viewer.addEventListener("touchstart", event => {
    start = event.touches.length === 1 && stage.contains(event.target) ? event.touches[0] : null;
  }, { passive: true });
  viewer.addEventListener("touchend", event => {
    if (!start || event.touches.length) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - start.clientX;
    const dy = end.clientY - start.clientY;
    start = null;
    if (Math.abs(dx) > Math.max(45, 2 * Math.abs(dy))) show(index + (dx < 0 ? 1 : -1));
  }, { passive: true });
})();
