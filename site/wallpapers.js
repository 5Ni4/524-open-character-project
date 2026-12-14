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
