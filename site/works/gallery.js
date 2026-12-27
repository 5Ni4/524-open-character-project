(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const node = (name, className, text) => {
    const el = document.createElement(name);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  };
  const makeButton = (text, className, run) => {
    const button = node("button", className, text);
    button.type = "button";
    button.addEventListener("click", run);
    return button;
  };
  function external(text, url, className) {
    const link = node("a", className, text);
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    return link;
  }
  const dateLabel = (s) => s.replaceAll("-", ".");
  const monthLabel = (s) => s.slice(0, 4) + "年" + Number(s.slice(-2)) + "月";
  const normalize = (s) => String(s || "").normalize("NFKC").toLowerCase()
    .replace(/[ァ-ヶ]/g, k => String.fromCharCode(k.charCodeAt(0) - 96));
  const AUTHOR = new Set(["524_party", "r5ni4"]);
  const CATEGORIES = ["イラスト", "3Dプリント", "写真", "グッズ", "擬人化", "ゲーム・アプリ", "モデル・アイデア", "LINE", "カレンダー", "その他"];
  const ALIASES = { "イラスト・画像": "イラスト", "写真・実物": "写真", "設定・アイデア": "モデル・アイデア" };
  const STAGES = ["印刷・組み立て", "完成・試作", "展示・使う様子", "文字のプレート", "型から作った作品"];
  const PAGE_SIZE = 18;
  const RULE = "入退社素材規約524条";
  const RULE_VARIANTS = [RULE, "入退社規約524条", "入退社素材利用規約524条"];
  const lookup = new Map();
  const seriesMap = new Map();
  const people = new Set();
  const months = new Set();
  const defaults = {
    collection: "all", category: "", q: "", order: "new", stage: "",
    media: "", month: "", by: "", series: "", tag: "", connected: "", inline: "", page: 1, post: "",
  };
  const extras = ["media", "month", "by", "series", "tag", "connected", "inline"];
  const tabs = [...$("gallery-tabs").querySelectorAll("button")];
  const grid = $("works-grid");
  const dialog = $("post-dialog");
  const menu = $("extra-filters");
  const selector = $("work-search");
  const pages = $("pagination");
  const status = $("gallery-status");
  const authorCards = [...$("author-series").querySelectorAll("li")];
  let all = [], results = [], state = { ...defaults };
  let previousFocus = null;
  let copyTimer;

  function addItem(input, cms = false) {
    // Use the immutable post ID as the key even when the account name changes.
    const match = /^https?:\/\/(?:www\.)?(?:x|twitter)\.com\/(\w{1,15})\/status\/(\d{1,20})(?:[\/?#].*)?$/i.exec(input?.post_url);
    if (!match || lookup.has(match[2])) return;
    const [, handle, id] = match;
    const record = cms ? { title: input.title, creator_name: input.creator_name, comment: input.comment } : input;
    const localTime = new Date(Number(BigInt(id) >> 22n) + 1288834974657 + 9 * 3600000).toISOString();
    const day = localTime.slice(0, 10);
    const media = record.media || [];
    const category = CATEGORIES.includes(input.category) ? input.category : (Object.hasOwn(ALIASES, input.category) ? ALIASES[input.category] : "その他");
    const item = {
      ...record, id, handle, category, day, month: day.slice(0, 7), time: localTime.slice(11, 19),
      media, connections: [], relatedWorks: [],
      title: String(record.title || "524の作品"), url: "https://x.com/" + handle + "/status/" + id,
      series: record.series || [], tags: record.tags || [], author: AUTHOR.has(handle.toLowerCase()),
      motion: media.some(kind => kind === "video" || kind === "gif"),
      photo: media.includes("photo"),
    };
    item.tag = item.tags.includes(RULE);
    item.tagGroup = item.tags.some(t => RULE_VARIANTS.includes(normalize(t))) || Boolean(item.tag_sources?.length);
    item.find = normalize([item.title, item.also, "@" + handle, item.creator_name, item.credit,
      item.comment, item.preview_alt, item.day, item.category, item.legacy_category, item.stage, item.edition,
      item.author ? "R-524 524_party" : "", item.motion ? "動画" : "", item.photo ? "画像" : "",
      item.category === "3Dプリント" ? "3Dプリンター 3Dプリンタ 立体" : "",
      item.category === "カレンダー" ? "暦 スタンプカード" : "",
      item.category === "LINE" ? "LINEスタンプ 絵文字" : "", ...item.series,
      ...item.tags.map(tag => "#" + tag)].filter(Boolean).join(" "));
    people.add(handle);
    months.add(item.month);
    lookup.set(id, item);
  }

  function indexWorks() {
    all = [...lookup.values()].sort((a, b) => b.id.length - a.id.length || b.id.localeCompare(a.id));
    seriesMap.clear();
    // Two posts from the same account can fall in the same minute.
    const byMinute = new Map();
    for (const item of all) {
      item.clock = item.time.slice(0, 5);
      const key = item.handle + "/" + item.day + "/" + item.clock;
      const previous = byMinute.get(key);
      if (previous) {
        previous.clock = previous.time;
        item.clock = item.time;
      }
      byMinute.set(key, item);
      item.connections.length = 0;
      item.relatedWorks.length = 0;
      for (const name of item.series) {
        if (!seriesMap.has(name)) seriesMap.set(name, []);
        seriesMap.get(name).push(item);
      }
    }
    for (const item of all) {
      for (const [field, from, to] of [["quote", "引用元", "この投稿を引用"], ["reply", "返信先", "この投稿への返信"]]) {
        const source = lookup.get(item[field]);
        if (!source || source === item) continue;
        item.connections.push({ item: source, label: from });
        source.connections.push({ item, label: to });
      }
      for (const id of item.related || []) {
        const other = lookup.get(id);
        if (!other || other === item || item.relatedWorks.includes(other)) continue;
        item.relatedWorks.push(other);
        other.relatedWorks.push(item);
      }
    }
    function fillSelect(id, values, format) {
      const picker = $(id);
      picker.replaceChildren(picker.options[0]);
      for (const v of values) picker.add(new Option(format(v), v));
    }
    fillSelect("month", [...months].sort().reverse(), monthLabel);
    fillSelect("by", [...people].sort((a,b) => a.localeCompare(b, "en")), key => "@" + key);
    fillSelect("series", [...seriesMap.keys()].sort((a,b) => a.localeCompare(b, "ja")), key => key + "（" + seriesMap.get(key).length + "）");
  }

  function readState() {
    const params = new URLSearchParams(location.search);
    const query = { ...defaults };
    for (const key of Object.keys(query)) {
      if (params.has(key)) query[key] = params.get(key);
    }
    if (!["all", "author", "community"].includes(query.collection)) query.collection = "all";
    if (Object.hasOwn(ALIASES, query.category)) query.category = ALIASES[query.category];
    if (!CATEGORIES.includes(query.category)) query.category = "";
    if (query.category !== "3Dプリント" || !STAGES.includes(query.stage)) query.stage = "";
    if (!["photo", "video", "multiple"].includes(query.media)) query.media = "";
    if (!months.has(query.month)) query.month = "";
    if (!people.has(query.by)) query.by = "";
    // Keep bookmarks from the former two-piece series working.
    if (query.series === "パンのベッド") query.series = "おやすみ524";
    if (!seriesMap.has(query.series)) query.series = "";
    if (query.order !== "old") query.order = "new";
    if (!["1", "related"].includes(query.tag)) query.tag = "";
    if (query.connected !== "1") query.connected = "";
    if (query.inline !== "1") query.inline = "";
    if (!lookup.has(query.post)) query.post = "";
    query.q = query.q.slice(0, 100);
    query.page = Math.max(1, parseInt(query.page, 10) || 1);
    return query;
  }
  function pathFor(values) {
    const params = new URLSearchParams();
    for (const key of Object.keys(defaults)) {
      if (values[key] && values[key] !== defaults[key]) params.set(key, values[key]);
    }
    const search = params.toString();
    return "/works/" + (search ? "?" + search : "");
  }
  function updateAddress(push = false) {
    if (push) history.pushState({ openedPost: Boolean(state.post) }, "", pathFor(state));
    else history.replaceState(history.state, "", pathFor(state));
  }
  function setFilters(changes, push = false, toTop = false) {
    Object.assign(state, { page: 1, post: "" }, changes);
    if (state.category !== "3Dプリント") state.stage = "";
    if (dialog.open) dialog.close();
    render();
    updateAddress(push);
    if (toTop) {
      $("explore").scrollIntoView({ behavior: "instant" });
      $("album-count").focus({ preventScroll: true });
    }
  }

  function accepts(item, terms) {
    if (state.collection !== "all" && item.author !== (state.collection === "author")) return false;
    if (state.category && item.category !== state.category) return false;
    if (state.stage && state.stage !== item.stage) return false;
    if (state.month && state.month !== item.month) return false;
    if (state.by && state.by !== item.handle) return false;
    if (state.series && !item.series.includes(state.series)) return false;
    if (state.tag === "1" && !item.tag) return false;
    if (state.tag === "related" && !item.tagGroup) return false;
    if (state.connected && !item.connections.length) return false;
    if (state.inline && item.link_only) return false;
    if (state.media === "video" && !item.motion) return false;
    if (state.media === "photo" && !item.photo) return false;
    if (state.media === "multiple" && item.media.length < 2) return false;
    return terms.every(term => RULE_VARIANTS.includes(term) ? item.tagGroup : item.find.includes(term));
  }
  function showSeries(terms) {
    const show = state.collection === "author" && state.page === 1 && !extras.some(key => state[key]) && !state.stage;
    let count = 0;
    for (const card of authorCards) {
      const category = card.dataset.category.split(" ").map(k => ALIASES[k] || k);
      if (card.querySelector('a[href="/works/3d-models/"]')) category.push("モデル・アイデア", "3Dプリント");
      const words = normalize([card.textContent, card.dataset.search, "R-524 524_party", ...category].join(" "));
      card.hidden = !show || (state.category && !category.includes(state.category)) || !terms.every(t => words.includes(t));
      if (!card.hidden) count++;
    }
    $("author-series").hidden = !count;
    return count;
  }
  function group(id, key, choices) {
    const buttons = ["", ...choices].map(value => {
      const button = makeButton(value || "すべて", "option", () => setFilters({ [key]: value }));
      button.dataset.value = value;
      return button;
    });
    $(id).replaceChildren(...buttons);
  }
  group("category-filters", "category", CATEGORIES);
  group("print-stages", "stage", STAGES);

  function syncControls() {
    for (const tab of tabs) {
      const selected = tab.dataset.collection === state.collection;
      tab.setAttribute("aria-selected", selected);
      tab.tabIndex = selected ? 0 : -1;
      if (selected) $("gallery-results").setAttribute("aria-labelledby", tab.id);
    }
    for (const [id, key] of [["category-filters", "category"], ["print-stages", "stage"]]) {
      for (const button of $(id).children) button.setAttribute("aria-pressed", button.dataset.value === state[key]);
    }
    $("print-stages").hidden = state.category !== "3Dプリント";
    if (selector.value !== state.q) selector.value = state.q;
    for (const id of ["media", "month", "by", "series", "order"]) $(id).value = state[id];
    $("rule-tag").setAttribute("aria-pressed", state.tag === "1");
    $("rule-via").setAttribute("aria-pressed", state.tag === "related");
    $("connected").setAttribute("aria-pressed", Boolean(state.connected));
    $("inline-only").setAttribute("aria-pressed", Boolean(state.inline));
    const active = extras.filter(key => state[key]);
    $("extra-count").textContent = active.length ? " " + active.length : "";
    const summary = $("active-filters");
    summary.replaceChildren();
    for (const key of active) {
      const tagText = state.tag === "related" ? "規約タグと関連作品" : "#" + RULE;
      const labels = { tag: tagText, connected: "引用・返信", inline: "リンクだけの投稿を除く" };
      const text = labels[key] ?? $(key).selectedOptions[0].text;
      const clear = makeButton(text + " ×", "remove-filter", () => setFilters({ [key]: "" }));
      clear.setAttribute("aria-label", text + "を解除");
      summary.append(clear);
    }
    if (active.length || state.q) {
      summary.append(makeButton("条件をクリア", "clear-all", () => setFilters({ ...defaults, collection: state.collection })));
    }
    if (state.series === "おやすみ524") {
      const album = node("a", "clear-all", "作品集を見る");
      album.href = "/works/oyasumi-524/";
      summary.append(album);
    }
    summary.hidden = !summary.childElementCount;
    $("album-count").tabIndex = -1;
    $("album-count").replaceChildren(node("strong", "", results.length.toLocaleString("ja")), document.createTextNode(" 件"));
    $("shuffle").disabled = results.length === 0;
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

  const jobs = new Map();
  const inFlight = new Set();
  function pump() {
    while (inFlight.size < 4 && jobs.size) {
      const [box, item] = jobs.entries().next().value;
      jobs.delete(box);
      if (!box.isConnected) continue;
      inFlight.add(box);
      embed(box, item).finally(() => { inFlight.delete(box); pump(); });
    }
  }
  const visible = "IntersectionObserver" in window ? new IntersectionObserver(entries => {
    for (const entry of entries) {
      const box = entry.target;
      if (!entry.isIntersecting) jobs.delete(box);
      else if (!box.dataset.loading && box.isConnected) jobs.set(box, lookup.get(box.dataset.id));
    }
    pump();
  }, {rootMargin: "360px 0px"}) : null;

  const resize = "ResizeObserver" in window ? new ResizeObserver(entries => {
    for (const entry of entries) {
      const card = entry.target;
      if (!card.isConnected) continue;
      // Four-pixel grid rows, 24px vertical gutter. Keep DOM/keyboard order chronological.
      const height = entry.borderBoxSize?.[0]?.blockSize || card.getBoundingClientRect().height;
      card.style.gridRowEnd = "span " + Math.ceil((height + 24) / 4);
    }
  }) : null;
  if (resize) grid.classList.add("post-wall--measured");

  function preview(item) {
    const box = node("div", "post-media");
    box.dataset.id = item.id;
    const fallback = node("div", "embed-default");
    if (item.preview_image?.startsWith("/assets/work-previews/")) {
      const pic = node("img");
      pic.src = item.preview_image;
      pic.alt = item.preview_alt || "";
      pic.loading = "lazy";
      fallback.append(pic);
    }
    if (!item.link_only) {
      box.setAttribute("aria-busy", "true");
      fallback.append(node("span", "embed-message", "Xの投稿を読み込み中…"));
    } else {
      box.classList.add("source-only");
      fallback.append(node("p", "post-description", item.title));
      fallback.append(node("span", "embed-message", "この投稿はXでご覧ください"));
    }
    fallback.append(external("Xで見る", item.url, "source-button"));
    box.append(fallback);
    return box;
  }
  // X frames can keep the dimensions they received before a phone rotates.
  // Rebuild only frames whose available width actually changed.
  let widthTimer;
  window.addEventListener("resize", () => {
    clearTimeout(widthTimer);
    widthTimer = setTimeout(() => {
      for (const box of document.querySelectorAll(".post-media[data-width]")) {
        if (!box.clientWidth || embedWidth(box) === Number(box.dataset.width)) continue;
        const item = lookup.get(box.dataset.id);
        const updated = preview(item);
        visible?.unobserve(box);
        jobs.delete(box);
        inFlight.delete(box);
        box.replaceWith(updated);
        if (dialog.contains(updated)) embed(updated, item);
        else if (visible) visible.observe(updated);
        else jobs.set(updated, item);
      }
      pump();
    }, 200);
  });

  function mediaLabel(item) {
    if (item.motion) return item.media.includes("video") ? "動画" : "GIF";
    return item.media.length > 1 ? item.media.length + "枚" : "";
  }
  function credit(item) {
    const content = node("p", "post-credit");
    item.credit.split(/(@\w{1,15})/g).forEach(chunk => {
      if (chunk.startsWith("@")) content.append(external(chunk, "https://x.com/" + chunk.slice(1)));
      else content.append(chunk);
    });
    return content;
  }
  function itemCard(item) {
    const article = node("article", "album-entry");
    article.id = "work-" + item.id;
    if (resize) article.style.gridRowEnd = item.link_only ? "span 75" : "span 158";
    const caption = node("div", "entry-caption");
    const meta = node("div", "entry-meta");
    meta.append(node("span", "entry-kind", item.category));
    if (item.edition) meta.append(node("span", "entry-label", item.edition));
    if (mediaLabel(item)) meta.append(node("span", "entry-label", mediaLabel(item)));
    const time = node("time", "", dateLabel(item.day));
    time.dateTime = item.day;
    const identity = "@" + item.handle + " の " + dateLabel(item.day) + " " + item.clock + " の投稿";
    article.setAttribute("aria-label", identity);
    const poster = makeButton("@" + item.handle, "entry-poster", () => setFilters({ by: item.handle }, true, true));
    poster.setAttribute("aria-label", "@" + item.handle + "の投稿で絞り込む");
    meta.append(poster, time);
    caption.append(meta);
    if (item.credit) caption.append(credit(item));
    if (state.tag === "related") {
      const tag = item.tags.find(t => RULE_VARIANTS.includes(normalize(t)));
      caption.append(node("p", "post-credit", tag ? "#" + tag : "規約タグの投稿から"));
    }
    const nav = node("div", "entry-links");
    const label = item.connections.length ? "引用・返信を見る" :
      item.relatedWorks.length ? "関連作品を見る" :
      item.series.some(name => seriesMap.get(name).length > 1) ? "シリーズを見る" : "詳しく見る";
    const detail = node("a", "entry-more", label);
    detail.href = pathFor({ ...state, post: item.id });
    detail.dataset.open = item.id;
    detail.setAttribute("aria-label", label + "（" + identity + "）");
    const arrow = node("span", "chevron");
    arrow.setAttribute("aria-hidden", "true");
    detail.append(arrow);
    nav.append(detail, external("元の投稿", item.url, "original"));
    article.append(preview(item), caption, nav);
    return article;
  }

  function drawPage() {
    const start = (state.page - 1) * PAGE_SIZE;
    const items = results.slice(start, start + PAGE_SIZE);
    jobs.clear();
    // A removed widget can take its entire timeout to settle. Don't block
    // the next page on frames that are no longer on screen.
    inFlight.clear();
    visible?.disconnect();
    resize?.disconnect();
    grid.setAttribute("aria-busy", "true");
    grid.replaceChildren(...items.map(itemCard));
    for (const card of grid.children) {
      resize?.observe(card);
      const box = card.querySelector(".post-media");
      if (box.classList.contains("source-only")) continue;
      if (visible) visible.observe(box);
      else jobs.set(box, lookup.get(box.dataset.id));
    }
    pump();
    grid.setAttribute("aria-busy", "false");
  }
  function drawPages(lastPage) {
    pages.replaceChildren();
    if (lastPage <= 1) return;
    const add = (page, text) => {
      const a = node("a", "", text || String(page));
      a.href = pathFor({ ...state, page, post: "" }) + "#explore";
      a.dataset.page = page;
      a.setAttribute("aria-label", text || page + "ページ目");
      if (page === state.page) a.setAttribute("aria-current", "page");
      pages.append(a);
    };
    if (state.page > 1) add(state.page - 1, "前へ");
    const low = Math.max(1, Math.min(lastPage - 4, state.page - 2));
    for (let n = low; n <= Math.min(lastPage, low + 4); n++) add(n);
    if (state.page < lastPage) add(state.page + 1, "次へ");
    const jump = node("select", "jump-page");
    jump.setAttribute("aria-label", "ページを指定");
    for (let n = 1; n <= lastPage; n++) {
      jump.add(new Option(n + " / " + lastPage + "ページ", String(n)));
    }
    jump.value = String(state.page);
    jump.addEventListener("change", () => setFilters({ page: Number(jump.value) }, true, true));
    pages.append(jump);
  }
  function render() {
    const terms = normalize(state.q).trim().split(/\s+/).filter(Boolean);
    results = all.filter(item => accepts(item, terms));
    if (state.order === "old") results.reverse();
    const lastPage = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
    state.page = Math.min(state.page, lastPage);
    syncControls();
    const seriesCount = showSeries(terms);
    status.replaceChildren();
    if (!all.length) {
      status.append(node("p", "", "作品の一覧を読み込めませんでした。"),
        makeButton("もう一度読み込む", "button button-primary", () => location.reload()));
    } else if (!results.length) {
      if (seriesCount) status.append(node("p", "", "条件に合うシリーズが" + seriesCount + "件あります。"));
      else status.append(node("p", "", "条件に合う作品が見つかりませんでした。"),
        makeButton("すべての投稿に戻る", "button button-primary", () => setFilters(defaults, false, true)));
    }
    drawPage();
    drawPages(lastPage);
  }


  const control = (name) => dialog.querySelector('[data-action="' + name + '"]');
  function detail(item, collection) {
    const panel = $("post-info");
    const content = $("post-focus");
    const info = node("div", "post-intro");
    const kind = node("div", "entry-meta");
    kind.append(node("span", "entry-kind", item.category));
    if (item.stage || item.edition) kind.append(node("span", "entry-label", item.stage || item.edition));
    if (mediaLabel(item)) kind.append(node("span", "entry-label", mediaLabel(item)));
    const infoLine = node("h2", "by-line");
    infoLine.id = "post-title";
    infoLine.append(external("@" + item.handle, "https://x.com/" + item.handle),
      node("span", "", dateLabel(item.day) + " " + item.clock));
    info.append(kind, infoLine);
    if (item.credit) info.append(credit(item));
    const source = external("Xで元の投稿を見る", item.url, "button button-primary");
    info.append(source);
    if (item.gallery_path === "/works/oyasumi-524/") {
      const groupLink = node("a", "read-series", "「おやすみ524」の作品集を見る");
      groupLink.href = item.gallery_path;
      info.append(groupLink);
    }
    panel.replaceChildren(info);
    function jumpFilters(filters) {
      setFilters({ ...defaults, ...filters }, false, true);
      previousFocus = null;
    }
    const also = node("div", "related-buttons");
    const seriesNames = item.series.filter(name => seriesMap.get(name).length > 1);
    function moreWorks(heading, works) {
      if (!works.length) return;
      const list = node("ul", "connection-list");
      const sorted = [...works].sort((a,b) => a.item.id.localeCompare(b.item.id));
      for (const {label, item: other} of sorted) {
        const li = node("li");
        const link = node("a", "connection");
        link.href = pathFor({ post: other.id });
        link.dataset.open = other.id;
        const when = dateLabel(other.day) + " " + other.clock;
        link.append(node("span", "", [label, when, other.category].filter(Boolean).join("　")),
          node("strong", "", "@" + other.handle));
        li.append(link);
        list.append(li);
      }
      panel.append(node("h3", "", heading), list);
    }
    moreWorks("引用・返信でつながる投稿", item.connections);
    moreWorks("関連作品", item.relatedWorks.map(item => ({ item })));
    if (item.tag_sources?.length) {
      const via = node("div", "tag-sources");
      for (const url of item.tag_sources) {
        const handle = new URL(url).pathname.split("/")[1];
        via.append(external("@" + handle + " の投稿をXで見る", url, "text-link"));
      }
      panel.append(node("h3", "", "#" + RULE + " を付けた投稿"), via);
    }
    if (seriesNames.length) {
      const subjects = node("div", "related-buttons");
      for (const name of seriesNames) {
        const button = makeButton(name + "（" + seriesMap.get(name).length + "件）", "", () => jumpFilters({ series: name, order: "old" }));
        subjects.append(button);
      }
      panel.append(node("h3", "", "シリーズを最初から見る"), subjects);
    }
    also.append(makeButton("@" + item.handle + "の投稿", "", () => jumpFilters({ by: item.handle })),
      makeButton(item.category, "", () => jumpFilters({ category: item.category })));
    for (const tag of item.tags) also.append(makeButton("#" + tag, "", () => jumpFilters({ q: "#" + tag })));
    panel.append(node("h3", "", "もっと探す"), also);
    const box = preview(item);
    content.replaceChildren(box);
    // Render only one instance of each open post inside the dialog, at its final width.
    if (!dialog.open) dialog.showModal();
    dialog.querySelector(".modal-body").scrollTop = 0;
    control("share").textContent = "リンクをコピー";
    const index = collection.indexOf(item);
    $("post-index").textContent = (index + 1) + " / " + collection.length;
    control("prev").disabled = index <= 0;
    control("next").disabled = index >= collection.length - 1;
    if (!item.link_only) embed(box, item);
  }
  function openItem(id, addToHistory = false) {
    const item = lookup.get(id);
    if (!item) return;
    if (!dialog.open) previousFocus = document.activeElement;
    state.post = id;
    updateAddress(addToHistory);
    detail(item, results.includes(item) ? results : all);
  }
  function step(delta) {
    const current = lookup.get(state.post);
    const list = results.includes(current) ? results : all;
    const next = list[list.indexOf(current) + delta];
    if (next) openItem(next.id);
  }
  function dismiss() {
    if (history.state?.openedPost) history.back();
    else {
      state.post = "";
      updateAddress();
      dialog.close();
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    }
  }
  dialog.addEventListener("cancel", event => {
    event.preventDefault();
    dismiss();
  });
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dismiss();
  });
  dialog.addEventListener("keydown", event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === "ArrowLeft") step(-1);
    if (event.key === "ArrowRight") step(1);
  });
  dialog.addEventListener("close", () => {
    if (dialog.open) return;
    $("post-focus").replaceChildren();
    $("post-info").replaceChildren();
  });
  control("close").addEventListener("click", dismiss);
  control("prev").addEventListener("click", () => step(-1));
  control("next").addEventListener("click", () => step(1));
  control("share").addEventListener("click", async () => {
    const url = location.origin + pathFor({ post: state.post });
    try {
      await navigator.clipboard.writeText(url);
      control("share").textContent = "コピーしました";
      clearTimeout(copyTimer);
      copyTimer = setTimeout(() => { control("share").textContent = "リンクをコピー"; }, 1800);
    } catch {
      const input = node("input", "copy-address");
      input.readOnly = true;
      input.setAttribute("aria-label", "共有用のリンク");
      input.value = url;
      dialog.querySelector(".copy-address")?.remove();
      $("post-info").prepend(input);
      input.focus();
      input.select();
    }
  });
  function ordinaryClick(event) {
    return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey;
  }
  for (const region of [grid, dialog]) {
    region.addEventListener("click", event => {
      const link = event.target.closest("a[data-open]");
      if (!link || !ordinaryClick(event)) return;
      event.preventDefault();
      openItem(link.dataset.open, !dialog.open);
    });
  }
  pages.addEventListener("click", event => {
    const link = event.target.closest("a[data-page]");
    if (!link || !ordinaryClick(event)) return;
    event.preventDefault();
    const n = Number(link.dataset.page);
    if (n !== state.page) setFilters({ page: n }, true, true);
    else $("explore").scrollIntoView();
  });
  function chooseTab(tab) {
    if (!tab || state.collection === tab.dataset.collection) return;
    const collection = tab.dataset.collection;
    const changes = { collection };
    if (state.by && collection !== "all" && AUTHOR.has(state.by.toLowerCase()) !== (collection === "author")) changes.by = "";
    tab.focus();
    setFilters(changes);
  }
  tabs.forEach(tab => tab.addEventListener("click", () => chooseTab(tab)));
  $("gallery-tabs").addEventListener("keydown", event => {
    const n = tabs.indexOf(event.target);
    const target = { ArrowLeft: (n + tabs.length - 1) % tabs.length, ArrowRight: (n + 1) % tabs.length, Home: 0, End: tabs.length - 1 };
    if (n < 0 || !Object.hasOwn(target, event.key)) return;
    event.preventDefault();
    chooseTab(tabs[target[event.key]]);
  });
  $("more-options").addEventListener("click", () => {
    menu.hidden = !menu.hidden;
    $("more-options").setAttribute("aria-expanded", String(!menu.hidden));
  });
  for (const id of ["media", "month", "by", "series", "order"]) {
    $(id).addEventListener("change", () => {
      const value = $(id).value;
      const changes = { [id]: value };
      if (id === "by" && value && state.collection !== "all" && AUTHOR.has(value.toLowerCase()) !== (state.collection === "author")) changes.collection = "all";
      setFilters(changes);
    });
  }
  $("rule-tag").addEventListener("click", () => setFilters({tag: state.tag === "1" ? "" : "1"}));
  $("rule-via").addEventListener("click", () => setFilters({tag: state.tag === "related" ? "" : "related"}));
  $("connected").addEventListener("click", () => setFilters({connected: state.connected ? "" : "1"}));
  $("inline-only").addEventListener("click", () => setFilters({inline: state.inline ? "" : "1"}));
  $("shuffle").addEventListener("click", () => {
    const previews = results.filter(item => !item.link_only);
    const pool = previews.length ? previews : results;
    if (pool.length) openItem(pool[Math.floor(Math.random() * pool.length)].id, true);
  });
  let searchTimer;
  function runSearch() {
    clearTimeout(searchTimer);
    if (selector.value !== state.q) setFilters({ q: selector.value });
  }
  selector.addEventListener("input", event => {
    clearTimeout(searchTimer);
    if (!event.isComposing) searchTimer = setTimeout(runSearch, 230);
  });
  selector.addEventListener("compositionend", runSearch);
  selector.addEventListener("search", runSearch);
  selector.addEventListener("change", runSearch);
  window.addEventListener("popstate", () => {
    const next = readState();
    const changed = Object.keys(defaults).some(key => key !== "post" && next[key] !== state[key]);
    state = next;
    if (changed) render();
    if (state.post) detail(lookup.get(state.post), results.includes(lookup.get(state.post)) ? results : all);
    else if (dialog.open) {
      dialog.close();
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    }
  });

  // Older submissions can still be published via the existing CMS. The static archive
  // remains usable with an unconfigured or temporarily unreachable CMS.
  async function supplement() {
    const originalSize = lookup.size;
    try {
      let offset = 0;
      do {
        const r = await fetch("/api/works?offset=" + offset, { headers: { Accept: "application/json" } });
        if (!r.ok) break;
        const data = await r.json();
        if (!data.configured || !Array.isArray(data.contents) || !data.contents.length) break;
        data.contents.forEach(work => addItem(work, true));
        offset += data.contents.length;
        if (offset >= Number(data.totalCount || 0)) break;
      } while (offset < 10000);
    } catch { /* The static collection is complete by itself. */ }
    if (lookup.size > originalSize) {
      indexWorks();
      state = readState();
      render();
      if (state.post) openItem(state.post);
    }
  }

  if (typeof CODE_ADDED_WORKS !== "undefined") CODE_ADDED_WORKS.forEach(work => addItem(work));
  indexWorks();
  state = readState();
  render();
  if (state.post) openItem(state.post);
  supplement();
})();
