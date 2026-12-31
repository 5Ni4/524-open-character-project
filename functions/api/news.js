const newsEndpoint = "https://524-himitsukichi.microcms.io/api/v1/news";

// Keep the original CMS entries intact. Apply the same selection to both feeds.
const worksOnly = new Set(["db00-rnf5"]);
const latestCount = 3;

// Feature announcements are published with the site, alongside the linked pages.
const siteNews = [
  { id: "kagami-mochi", date: "2026-12-31", title: "「524の鏡餅」の3Dモデルを公開！ 高さ36 mmと60 mmの2サイズ", link: "/works/3d-models/#kagami-mochi-60-color" },
  { id: "home-picks", date: "2026-12-28", title: "トップに「みんなの作品」をランダムで3件ずつ表示します！", link: "/#works" },
  { id: "home-guide-524", date: "2026-12-27", title: "トップに「524ってなに？」を追加しました！", link: "/#intro" },
  { id: "oyasumi-524", date: "2026-12-27", title: "「おやすみ524」に12枚追加！ 全26枚になりました", link: "/works/oyasumi-524/" },
  { id: "gallery-524", date: "2026-12-27", title: "ギャラリーで524のイラストや3Dプリントを探せます！", link: "/works/" },
  { id: "home-extras", date: "2026-12-19", title: "トップに「おまけ」ができました！", link: "/#extras" },
  { id: "x-headers", date: "2026-12-19", title: "524のXヘッダーと本人アイコンをダウンロードできます！", link: "/x-headers/" },
  { id: "proverbs", date: "2026-12-19", title: "「524のことわざ」を公開！", link: "/works/proverbs/" },
  { id: "wallpaper-share", date: "2026-12-17", title: "壁紙を拡大・Xでシェアできます！", link: "/wallpapers/autumn-rain/#autumn-ginkgo-street" },
  { id: "3d-models", date: "2026-12-15", title: "3Dモデルを閲覧・DLできます！", link: "/works/3d-models/" },
  { id: "hamuzu", date: "2026-12-15", title: "「524はむず」のページを公開！", link: "/works/524-hamuzu/" },
  { id: "wallpaper-series", date: "2026-12-14", title: "壁紙をシリーズ別に探せます！", link: "/wallpapers/#wallpaper-collections-title" },
  { id: "wallpaper-launch", date: "2026-12-07", title: "壁紙コーナーを新設しました！", link: "/wallpapers/" },
];

function mergeNews(contents, latest) {
  const additions = siteNews.filter(entry => !contents.some(item =>
    item.id === entry.id || (item.link === entry.link && item.title === entry.title)
  ));
  const news = [...contents, ...additions].sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  return latest ? news.slice(0, latestCount) : news;
}

function forPublication(item) {
  if (item.id === "27l2irkq30e2") {
    // Let later CMS edits replace the old headline and embedded timeline independently.
    if (item.title === "524のXアカウントが @524_party になりました") {
      item.title = "XのIDを @524_party に変更";
    }
    if (item.body?.includes("twitter-tweet")) {
      item.body = '<p><a href="https://x.com/nukonuko/status/2121873802732970414">ぬこぬこさん</a>のひと言をきっかけに、<a href="https://x.com/Sagasa8045/status/2121899423861231928">さがさん</a>が新しいIDを募ってくれました。<br>提案や<a href="https://x.com/524party/status/2123798717539164249">投票</a>で参加してくださったみなさん、ありがとうございました！</p><p><a href="https://x.com/524party">@524party をXで見る</a></p>';
    }
  }
  if (item.id === "j9gm292d0") {
    if (item.title === "壁紙「ウイスキーと524」6点を追加しました") item.title = "壁紙「ウイスキーと524」6枚を追加";
    if (item.link === "/wallpapers/#whisky") item.link = "/wallpapers/whisky/";
  }
  // Keep historical headlines and original post IDs; refresh the author's links at render time.
  const currentAuthorLink = text => text.replace(/https?:\/\/(?:www\.)?(?:x|twitter)\.com\/(?:524_party|r5ni4)(?![\w])/gi, "https://x.com/524party");
  if (typeof item.link === "string") item.link = currentAuthorLink(item.link);
  if (typeof item.body === "string") item.body = currentAuthorLink(item.body).replace(/@524_party をXで見る/g, "@524party をXで見る");
  return item;
}

function response(data, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      "cache-control": status === 200 ? "public, max-age=30, s-maxage=60" : "no-store",
      "x-content-type-options": "nosniff",
    },
  });
}

export async function onRequestGet({ request, env }) {
  const key = env.MICROCMS_524_NEWS_READ_KEY;
  if (!key) return response({ message: "ニュースを読み込めませんでした。" }, 503);

  const latest = new URL(request.url).searchParams.get("view") === "latest";
  const url = new URL(newsEndpoint);
  const limit = latest ? latestCount + worksOnly.size : 100;
  url.searchParams.set("limit", String(limit));
  url.searchParams.set("orders", "-date,createdAt");
  url.searchParams.set("fields", latest ? "id,title,date,link" : "id,title,date,link,body");

  try {
    const contents = [];
    for (let offset = 0; ; offset += limit) {
      url.searchParams.set("offset", String(offset));
      const upstream = await fetch(url, {
        headers: { "X-MICROCMS-API-KEY": key, Accept: "application/json" },
        signal: AbortSignal.timeout(5000),
        cache: "no-store",
      });
      if (!upstream.ok) break;
      const page = await upstream.json();
      if (!Array.isArray(page.contents) || !Number.isSafeInteger(page.totalCount)) break;
      if (!latest && !page.contents.length && offset < page.totalCount) break;
      for (const item of page.contents) {
        if (!worksOnly.has(item.id)) contents.push(forPublication(item));
        if (latest && contents.length === latestCount) break;
      }
      if (latest || offset + page.contents.length >= page.totalCount) {
        return response({ contents: mergeNews(contents, latest) });
      }
    }
  } catch {
    // The static news remains available if the CMS cannot be reached.
  }
  return response({ message: "ニュースを読み込めませんでした。" }, 502);
}
