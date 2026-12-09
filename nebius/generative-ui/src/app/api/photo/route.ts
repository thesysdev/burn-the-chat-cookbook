const loopbackHost = /^(?:localhost|127\.0\.0\.1)(?::\d+)?$/i;
const jpegPhoto = /\.jpe?g(?:\?|$)/i;
const nonPhoto = /(?:^|[\s/_.-])(?:logo|icon|flag|coat_of_arms|locator_map|blank_map|diagram|emblem|seal|wordmark)(?:[\s/_.-]|$)/i;

function isPhotoUrl(src: string) {
  if (!jpegPhoto.test(src)) return false;
  const rawName = src.split("?")[0].split("/").pop() ?? "";
  let filename = rawName;
  try {
    filename = decodeURIComponent(rawName);
  } catch {
    // Keep the raw path segment if percent-decoding fails.
  }
  return !nonPhoto.test(filename);
}
const cache = new Map<string, { url: string | null; title?: string }>();
const maxCacheEntries = 200;

type WikiPage = {
  missing?: string;
  title?: string;
  thumbnail?: { source?: string };
};

async function lookupWikipediaPhoto(query: string): Promise<{ url: string | null; title?: string }> {
  const endpoint = new URL("https://en.wikipedia.org/w/api.php");
  endpoint.searchParams.set("action", "query");
  endpoint.searchParams.set("titles", query);
  endpoint.searchParams.set("redirects", "1");
  endpoint.searchParams.set("prop", "pageimages");
  endpoint.searchParams.set("piprop", "thumbnail");
  endpoint.searchParams.set("pilicense", "any");
  endpoint.searchParams.set("pithumbsize", "800");
  endpoint.searchParams.set("format", "json");

  const response = await fetch(endpoint, {
    headers: {
      "User-Agent": "BurnTheChatCookbook/0.1 (https://github.com/thesysdev/burn-the-chat-cookbook)",
    },
    signal: AbortSignal.timeout(4000),
  });
  if (!response.ok) return { url: null };

  const data = (await response.json()) as { query?: { pages?: Record<string, WikiPage> } };
  const page = Object.values(data.query?.pages ?? {})[0];
  if (!page || page.missing !== undefined) return { url: null };

  const src = page.thumbnail?.source;
  if (src && isPhotoUrl(src)) {
    return { url: src, title: page.title };
  }
  return { url: null };
}

export async function GET(request: Request) {
  const host = request.headers.get("host");
  const origin = request.headers.get("origin");
  if (!host || !loopbackHost.test(host) || (origin !== null && origin !== `http://${host}`)) {
    return Response.json({ error: "Photos are available only from the local planner." }, { status: 403 });
  }

  const query = new URL(request.url).searchParams.get("q")?.trim().slice(0, 120) ?? "";
  if (query.length < 2) {
    return Response.json({ url: null });
  }

  const key = query.toLowerCase();
  const cached = cache.get(key);
  if (cached) {
    return Response.json(cached, { headers: { "Cache-Control": "public, max-age=86400" } });
  }

  try {
    const result = await lookupWikipediaPhoto(query);
    if (cache.size >= maxCacheEntries) {
      const oldest = cache.keys().next().value;
      if (oldest !== undefined) cache.delete(oldest);
    }
    cache.set(key, result);
    return Response.json(result, { headers: { "Cache-Control": "public, max-age=86400" } });
  } catch {
    return Response.json({ url: null });
  }
}
