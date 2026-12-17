const backToTop = document.querySelector('.wallpaper-top-link');

if (backToTop) {
  const syncVisibility = () => {
    backToTop.hidden = window.scrollY < window.innerHeight * 0.75;
  };

  backToTop.classList.add('is-floating');
  syncVisibility();
  window.addEventListener('scroll', syncVisibility, { passive: true });
  window.addEventListener('resize', syncVisibility, { passive: true });
}

const openPreviousSection = () => {
  const previousSection = document.getElementById(window.location.hash.slice(1));
  const seriesLink = previousSection?.querySelector('[data-wallpaper-series]');

  if (seriesLink) {
    window.location.replace(seriesLink.href);
  }
};

openPreviousSection();
window.addEventListener('hashchange', openPreviousSection);

for (const button of document.querySelectorAll('.wallpaper-share')) {
  const card = button.closest('.wallpaper-card');
  const title = card.querySelector('h2').textContent.trim();
  const url = new URL(document.querySelector('link[rel="canonical"]').href);
  url.hash = card.id;
  const status = document.createElement('p');
  status.className = 'wallpaper-share-status';
  status.setAttribute('role', 'status');
  button.closest('.wallpaper-card-copy').append(status);
  button.hidden = false;
  button.addEventListener('click', async () => {
    if (button.dataset.sharing) return;
    button.dataset.sharing = 'true';
    try {
      status.textContent = '';
      if (typeof navigator.share === 'function') {
        try {
          await navigator.share({ title: title + ' | 524の壁紙', url: url.href });
          return;
        } catch (error) {
          if (error.name === 'AbortError') return;
        }
      }
      try {
        await navigator.clipboard.writeText(url.href);
        status.textContent = 'リンクをコピーしました';
      } catch {
        window.prompt('この壁紙のリンクをコピー', url.href);
      }
    } finally {
      delete button.dataset.sharing;
    }
  });
}

const previewCards = document.querySelectorAll('.wallpaper-card');
if (previewCards.length && typeof window.HTMLDialogElement?.prototype.showModal === 'function') {
  const preview = document.createElement('dialog');
  preview.className = 'wallpaper-preview';
  preview.setAttribute('aria-labelledby', 'wallpaper-preview-title');
  preview.innerHTML = `
    <div class="wallpaper-preview-panel">
      <button type="button" class="wallpaper-preview-close" aria-label="拡大表示を閉じる" autofocus>×</button>
      <img class="wallpaper-preview-image" alt="">
      <div class="wallpaper-preview-caption">
        <h2 id="wallpaper-preview-title"></h2>
        <a class="button wallpaper-preview-download" download>原寸PNGを保存</a>
      </div>
    </div>`;
  document.body.append(preview);
  const image = preview.querySelector('img');
  const heading = preview.querySelector('h2');
  const save = preview.querySelector('[download]');
  let openedFrom;
  for (const card of previewCards) {
    const thumb = card.querySelector('img');
    const original = card.querySelector('[download]');
    const title = card.querySelector('h2').textContent.trim();
    const open = document.createElement('button');
    open.type = 'button';
    open.className = 'wallpaper-preview-open';
    open.setAttribute('aria-label', title + 'を拡大表示');
    card.prepend(open);
    open.addEventListener('click', () => {
      openedFrom = open;
      const ratio = Number(thumb.getAttribute('width')) / Number(thumb.getAttribute('height'));
      image.style.setProperty('--preview-ratio', Number.isFinite(ratio) && ratio > 0 ? ratio : 16 / 9);
      image.src = thumb.currentSrc || thumb.src;
      image.alt = thumb.alt;
      heading.textContent = title;
      save.href = original.href;
      save.download = original.download;
      preview.showModal();
      const full = new Image();
      full.onload = () => {
        if (preview.open && openedFrom === open) image.src = full.src;
      };
      full.src = original.href;
    });
  }
  preview.querySelector('button').addEventListener('click', () => preview.close());
  preview.addEventListener('click', event => {
    if (event.target === preview) preview.close();
  });
  preview.addEventListener('close', () => {
    image.removeAttribute('src');
    openedFrom?.focus({ preventScroll: true });
    openedFrom = null;
  });
}
