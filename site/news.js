(() => {
  const latest = document.querySelector("[data-news-latest]");
  const archive = document.querySelector("[data-news-archive]");
  const target = latest || archive;
  if (!target) return;

  const dateFormat = new Intl.DateTimeFormat("ja-JP", {
    year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Asia/Tokyo",
  });
  const existingAnchors = new Map([["27l2irkq30e2", "x-account-change"]]);
  const allowedTags = new Set([
    "a", "b", "blockquote", "br", "code", "em", "figcaption", "figure", "h2", "h3", "h4",
    "h5", "hr", "i", "img", "li", "ol", "p", "pre", "s", "strong", "table", "tbody", "td",
    "th", "thead", "tr", "u", "ul",
  ]);
  const blockedTags = new Set(["embed", "iframe", "link", "math", "meta", "object", "script", "style", "svg", "template"]);
  const embedJobs = [];

  function make(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function safeUrl(value, base = location.origin) {
    if (typeof value !== "string" || !value.trim()) return null;
    try {
      const url = new URL(value, base);
      return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password ? url : null;
    } catch {
      return null;
    }
  }

  function xUrl(value) {
    const url = safeUrl(value);
    if (!url || url.protocol !== "https:" || !["x.com", "twitter.com"].includes(url.hostname)) return null;
    return url;
  }

  function newsAnchor(id) {
    return existingAnchors.get(id) || `news-${id}`;
  }

  function newsTime(date) {
    const parts = dateFormat.formatToParts(new Date(date));
    const isoDay = ["year", "month", "day"].map(type => parts.find(part => part.type === type).value).join("-");
    const time = make("time", isoDay.replaceAll("-", "."));
    time.dateTime = isoDay;
    return time;
  }

  function addEmbed(fallback, kind, id) {
    const wrapper = make("div", "", "news-x-embed");
    const mount = make("div");
    if (fallback) wrapper.append(fallback);
    wrapper.append(mount);
    embedJobs.push({ wrapper, fallback, mount, kind, id });
    return wrapper;
  }

  function copyContent(source, parent) {
    for (const node of source.childNodes) {
      if (node.nodeType === Node.TEXT_NODE) {
        parent.append(document.createTextNode(node.textContent));
        continue;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) continue;
      const tag = node.localName;
      if (blockedTags.has(tag)) continue;

      if (tag === "blockquote" && node.classList.contains("twitter-tweet")) {
        const post = Array.from(node.querySelectorAll("a[href]"), link => xUrl(link.getAttribute("href")))
          .find(url => url && /^\/\w+\/status\/\d+\/?$/.test(url.pathname));
        if (post) {
          const fallback = make("blockquote");
          copyContent(node, fallback);
          parent.append(addEmbed(fallback, "post", post.pathname.split("/")[3]));
          continue;
        }
      }

      if (tag === "div" && node.classList.contains("iframely-embed")) {
        const embed = safeUrl(node.querySelector("[data-iframely-url]")?.getAttribute("data-iframely-url"));
        const profile = embed?.origin === "https://iframely.net" && xUrl(embed.searchParams.get("url"));
        if (profile && /^\/\w+\/?$/.test(profile.pathname)) {
          const handle = profile.pathname.split("/")[1];
          const previous = parent.lastElementChild;
          const nearbyLink = previous?.matches("p") ? previous.querySelector("a[href]") : null;
          const nearbyProfile = xUrl(nearbyLink?.getAttribute("href"));
          const hasProfileLink = nearbyProfile?.pathname.replace(/\/$/, "").toLowerCase() === `/${handle.toLowerCase()}`;
          const fallback = hasProfileLink ? null : make("a", `@${handle} をXで見る`);
          if (fallback) fallback.href = profile.href;
          parent.append(addEmbed(fallback, "profile", handle));
        }
        continue;
      }

      if (!allowedTags.has(tag)) {
        copyContent(node, parent);
        continue;
      }

      const copy = make(tag);
      if (tag === "a") {
        const link = safeUrl(node.getAttribute("href"));
        if (link) copy.href = link.href;
      } else if (tag === "img") {
        const image = safeUrl(node.getAttribute("src"));
        if (!image || (image.origin !== location.origin && image.origin !== "https://images.microcms-assets.io")) continue;
        copy.src = image.href;
        copy.alt = node.getAttribute("alt") || "";
        copy.loading = "lazy";
        copy.decoding = "async";
      }
      copyContent(node, copy);
      parent.append(copy);
    }
  }

  let widgetLoading;
  function xWidgets() {
    if (window.twttr?.widgets) return Promise.resolve(window.twttr.widgets);
    if (!widgetLoading) {
      widgetLoading = new Promise(resolve => {
        const script = make("script");
        script.src = "https://platform.twitter.com/widgets.js";
        script.async = true;
        script.onload = () => {
          if (window.twttr?.widgets) resolve(window.twttr.widgets);
          else if (window.twttr?.ready) window.twttr.ready(api => resolve(api.widgets));
          else resolve(null);
        };
        script.onerror = () => resolve(null);
        document.head.append(script);
      });
    }
    return widgetLoading;
  }

  function loadEmbeds() {
    async function render({ fallback, mount, kind, id }) {
      try {
        const widgets = await xWidgets();
        if (!widgets || !mount.isConnected) return;
        const options = { lang: "ja", dnt: true, align: "center" };
        const rendered = kind === "post"
          ? await widgets.createTweet(id, mount, { ...options, conversation: "none" })
          : await widgets.createTimeline({ sourceType: "profile", screenName: id }, mount, { ...options, height: 410 });
        if (rendered && fallback) fallback.hidden = true;
      } catch {
        // Keep the original X link visible if its embed is unavailable.
      }
    }
    if (!("IntersectionObserver" in window)) {
      for (const job of embedJobs) render(job);
      return;
    }
    const pending = new Map(embedJobs.map(job => [job.wrapper, job]));
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        render(pending.get(entry.target));
        pending.delete(entry.target);
      }
    }, { rootMargin: "280px 0px" });
    for (const wrapper of pending.keys()) observer.observe(wrapper);
  }

  function renderLatest(contents) {
    const list = make("ul", "", "news-list");
    for (const item of contents) {
      const row = make("li");
      const link = make("a", item.title);
      link.href = safeUrl(item.link)?.href || `/news/#${newsAnchor(item.id)}`;
      if (existingAnchors.has(item.id)) row.id = newsAnchor(item.id);
      row.append(newsTime(item.date), link);
      list.append(row);
    }
    target.replaceChildren(contents.length ? list : make("p", "公開中のお知らせはありません。"));
  }

  function renderArchive(contents) {
    const fragment = document.createDocumentFragment();
    for (const item of contents) {
      const article = make("article", "", "news-article");
      article.id = newsAnchor(item.id);
      const title = make("h2", item.title);
      title.id = `${article.id}-title`;
      article.setAttribute("aria-labelledby", title.id);
      article.append(newsTime(item.date), title);
      const hasBody = typeof item.body === "string" && item.body.trim();
      if (hasBody) {
        const template = document.createElement("template");
        template.innerHTML = item.body;
        copyContent(template.content, article);
      }
      const href = safeUrl(item.link);
      if (href) {
        const link = make("a", hasBody ? "リンク先を見る" : item.title);
        link.href = href.href;
        if (hasBody) {
          const row = make("p");
          row.append(link);
          article.append(row);
        } else {
          title.replaceChildren(link);
        }
      }
      fragment.append(article);
    }
    if (!contents.length) fragment.append(make("p", "公開中のお知らせはありません。"));
    target.replaceChildren(fragment);
    const hash = location.hash.slice(1);
    if (hash) document.getElementById(hash)?.scrollIntoView();
    loadEmbeds();
  }

  async function load() {
    try {
      const result = await fetch(latest ? "/api/news?view=latest" : "/api/news");
      if (!result.ok) return;
      const { contents } = await result.json();
      if (!Array.isArray(contents) || !contents.every(item => item
        && typeof item.id === "string" && /^[a-zA-Z0-9_-]+$/.test(item.id)
        && typeof item.title === "string" && item.title.trim()
        && typeof item.date === "string" && !Number.isNaN(Date.parse(item.date)))) return;
      if (latest) renderLatest(contents);
      else renderArchive(contents);
    } catch {
      // Leave the original news as a fallback.
    }
  }

  load();
})();
