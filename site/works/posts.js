// The homepage and gallery use the same public posts, author filter and X widgets.
const GalleryPosts = (() => {
  "use strict";

  const node = (name, className, text) => {
    const el = document.createElement(name);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  };

  const AUTHOR = new Set(["524party", "524_party", "r5ni4"]);
  const isAuthor = handle => AUTHOR.has(handle.toLowerCase());
  const items = new Map();

  function addItem(input, cms = false) {
    // Use the immutable post ID as the key even when the account name changes.
    const match = /^https?:\/\/(?:www\.)?(?:x|twitter)\.com\/(\w{1,15})\/status\/(\d{1,20})(?:[\/?#].*)?$/i.exec(input?.post_url);
    if (!match || items.has(match[2])) return;
    const [, originalHandle, id] = match;
    const handle = isAuthor(originalHandle) ? "524party" : originalHandle;
    const record = cms ? { title: input.title, creator_name: input.creator_name, comment: input.comment } : input;
    items.set(id, {
      ...record, id, handle, author: isAuthor(handle), category: input.category,
      title: String(record.title || "524の作品"), url: "https://x.com/" + handle + "/status/" + id,
    });
  }
  if (typeof CODE_ADDED_WORKS !== "undefined") CODE_ADDED_WORKS.forEach(work => addItem(work));

  function pickCommunity(previous = []) {
    const eligible = [...items.values()].filter(work => !work.author && !work.link_only);
    const fresh = eligible.filter(work => !previous.includes(work.id));
    const pool = fresh.length >= 3 ? fresh : eligible;
    const picks = [];
    const creators = new Set();
    while (pool.length && picks.length < 3) {
      const others = pool.filter(work => !creators.has(work.handle.toLowerCase()));
      const choices = others.length ? others : pool;
      const work = choices[Math.floor(Math.random() * choices.length)];
      pool.splice(pool.indexOf(work), 1);
      creators.add(work.handle.toLowerCase());
      picks.push(work);
    }
    return picks;
  }

  // Older submissions can still be published via the existing CMS. The static archive
  // remains usable with an unconfigured or temporarily unreachable CMS.
  async function supplement(signal) {
    try {
      let offset = 0;
      do {
        const r = await fetch("/api/works?offset=" + offset, { signal, headers: { Accept: "application/json" } });
        if (!r.ok) break;
        const data = await r.json();
        if (!data.configured || !Array.isArray(data.contents) || !data.contents.length) break;
        data.contents.forEach(work => addItem(work, true));
        offset += data.contents.length;
        if (offset >= Number(data.totalCount || 0)) break;
      } while (offset < 10000);
    } catch { /* The static collection is complete by itself. */ }
  }

  // The archive description helps with search. Show it as a fallback only
  // when the original post cannot be shown, never as the creator's title.
  let widgetApi;
  function widgets() {
    if (window.twttr?.widgets?.createTweet) return Promise.resolve(window.twttr.widgets);
    if (!widgetApi) widgetApi = new Promise(resolve => {
      const script = node("script");
      const timer = setTimeout(() => resolve(null), 12000);
      const finish = api => { clearTimeout(timer); resolve(api?.createTweet ? api : null); };
      script.src = "https://platform.twitter.com/widgets.js";
      script.async = true;
      script.referrerPolicy = "no-referrer";
      script.onload = () => {
        if (window.twttr?.widgets?.createTweet) finish(window.twttr.widgets);
        else if (window.twttr?.ready) window.twttr.ready(api => finish(api.widgets));
        else finish(null);
      };
      script.onerror = () => finish(null);
      document.head.append(script);
    });
    return widgetApi;
  }
  const embedWidth = box => Math.max(250, Math.min(550, Math.floor(box.getBoundingClientRect().width)));
  async function embed(box, item) {
    if (!box.isConnected || box.dataset.loading) return;
    box.dataset.loading = "true";
    const api = await widgets();
    if (!box.isConnected) return;
    const mount = node("div", "embed-mount");
    let timer;
    if (api) {
      const width = embedWidth(box);
      box.dataset.width = String(width);
      box.append(mount);
      try {
        const result = await Promise.race([
          api.createTweet(item.id, mount, { width, lang: "ja", dnt: true, conversation: "none", align: "center" }),
          new Promise(resolve => { timer = setTimeout(() => resolve(null), 15000); }),
        ]);
        if (result && box.isConnected) {
          box.classList.add("ready");
          box.querySelector(".embed-default")?.remove();
          box.setAttribute("aria-busy", "false");
          return;
        }
      } catch {
        // Privacy settings, a slow connection or an unavailable post can prevent display.
      } finally {
        clearTimeout(timer);
      }
    }
    mount.remove();
    if (!box.isConnected) return;
    box.classList.add("unavailable");
    const message = box.querySelector(".embed-message");
    if (message) {
      if (!box.querySelector(".embed-default img")) message.before(node("p", "post-description", item.title));
      message.textContent = "Xの投稿を表示できませんでした";
    }
    box.setAttribute("aria-busy", "false");
  }

  return { items, isAuthor, pickCommunity, supplement, node, embedWidth, embed };
})();
