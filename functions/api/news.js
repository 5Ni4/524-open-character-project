const newsEndpoint = "https://524-himitsukichi.microcms.io/api/v1/news";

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
  const limit = latest ? 3 : 100;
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
      contents.push(...page.contents);
      if (latest || offset + page.contents.length >= page.totalCount) {
        return response({ contents });
      }
    }
  } catch {
    // The static news remains available if the CMS cannot be reached.
  }
  return response({ message: "ニュースを読み込めませんでした。" }, 502);
}
