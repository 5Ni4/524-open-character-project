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
