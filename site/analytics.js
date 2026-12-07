(() => {
  const measurementId = 'G-QZPZ6L4ZT4';
  const consentKey = '524-analytics-consent-v1';
  const disableKey = 'ga-disable-' + measurementId;
  const isProduction = location.origin === 'https://524-open-character-project.pages.dev';
  const settings = document.getElementById('analytics-settings');
  const browserOptOut = navigator.globalPrivacyControl === true;
  const actions = `
    <div class="analytics-actions">
      <button type="button" data-analytics-choice="denied">許可しない</button>
      <button type="button" data-analytics-choice="granted">許可する</button>
    </div>`;
  let tagLoaded = false;
  let banner;
  let status;

  function savedChoice() {
    try {
      const choice = localStorage.getItem(consentKey);
      return choice === 'granted' || choice === 'denied' ? choice : null;
    } catch {
      return null;
    }
  }

  function removeAnalyticsCookies() {
    for (const name of ['_ga', '_ga_' + measurementId.slice(2)]) {
      const expired = name + '=; Max-Age=0; Path=/; Secure; SameSite=Lax';
      document.cookie = expired;
      document.cookie = expired + '; Domain=' + location.hostname;
    }
  }

  function loadAnalytics() {
    tagLoaded = true;
    window.dataLayer = window.dataLayer || [];
    function gtag() {
      window.dataLayer.push(arguments);
    }

    gtag('consent', 'default', {
      analytics_storage: 'denied',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    });
    gtag('consent', 'update', { analytics_storage: 'granted' });
    gtag('set', 'page_location', location.origin + location.pathname);
    gtag('set', 'page_referrer', document.referrer ? new URL(document.referrer).origin : '');
    gtag('js', new Date());
    gtag('config', measurementId, {
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    });

    const tag = document.createElement('script');
    tag.async = true;
    tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + measurementId;
    document.head.append(tag);
  }

  function applyChoice(choice) {
    const allowed = choice === 'granted' && !browserOptOut;
    window[disableKey] = !allowed || !isProduction || Boolean(settings);

    if (isProduction && !allowed) removeAnalyticsCookies();
    if (!window[disableKey] && !tagLoaded) loadAnalytics();

    if (settings) {
      status.textContent = browserOptOut
        ? 'ブラウザの設定により、アクセス解析は無効です。'
        : allowed ? 'アクセス解析を許可しています。' : 'アクセス解析は無効です。';
    } else if (choice === null && !browserOptOut && !banner?.isConnected) {
      banner = document.createElement('section');
      banner.className = 'analytics-banner';
      banner.setAttribute('aria-labelledby', 'analytics-banner-title');
      banner.innerHTML = `
        <div class="analytics-banner-copy">
          <h2 id="analytics-banner-title">アクセス解析について</h2>
          <p>サイトの改善のため、Google アナリティクスによる閲覧の計測を許可しますか？ <a href="/privacy/">プライバシー</a></p>
          <p class="analytics-notice" role="status"></p>
        </div>
        ${actions}`;
      banner.addEventListener('click', choose);
      document.body.append(banner);
    } else if (choice !== null || browserOptOut) {
      banner?.remove();
    }
  }

  function choose(event) {
    const choice = event.target.closest('button[data-analytics-choice]')?.dataset.analyticsChoice;
    if (!choice) return;
    try {
      localStorage.setItem(consentKey, choice);
    } catch {
      applyChoice(null);
      if (settings) {
        status.textContent = '選択を保存できません。このページではアクセス解析を停止しています。';
      } else {
        banner.querySelector('.analytics-notice').textContent = '選択を保存できません。このページではアクセス解析を停止しています。';
      }
      return;
    }
    applyChoice(choice);
  }

  if (settings) {
    settings.insertAdjacentHTML('beforeend', actions);
    status = settings.querySelector('[role="status"]');
    settings.querySelector('[data-analytics-choice="granted"]').disabled = browserOptOut;
    settings.addEventListener('click', choose);
    settings.hidden = false;
  }

  applyChoice(savedChoice());
  window.addEventListener('storage', event => {
    if (event.key === consentKey || event.key === null) applyChoice(savedChoice());
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) applyChoice(savedChoice());
  });
})();
