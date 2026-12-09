const loopbackHost = /^(?:localhost|127\.0\.0\.1)(?::\d+)?$/i;
const jpegPhoto = /\.jpe?g(?:\?|$)/i;
const nonPhoto = /(?:^|[\s/_.-])(?:logo|icon|flag|coat_of_arms|locator_map|blank_map|diagram|emblem|seal|wordmark)(?:[\s/_.-]|$)/i;
const cache = new Map<string, { url: string | null; title?: string }>();
const maxCacheEntries = 200;

type WikiPage = {
  missing?: string;
  title?: string;
  extract?: string;
  thumbnail?: { source?: string };
};

type WikiQueryResponse = {
  query?: {
    normalized?: Array<{ from: string; to: string }>;
    redirects?: Array<{ from: string; to: string }>;
    pages?: Record<string, WikiPage>;
  };
};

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

function resolveTitle(
  requested: string,
  normalized: Map<string, string>,
  redirects: Map<string, string>,
) {
  let current = normalized.get(requested) ?? requested;
  for (let i = 0; i < 5; i++) {
    const next = redirects.get(current);
    if (!next) break;
    current = next;
  }
  return current;
}

async function lookupWikipediaPhoto(
  query: string,
  near: string,
): Promise<{ url: string | null; title?: string }> {
  const needsDisambiguation =
    near.length >= 2 && !query.toLowerCase().includes(near.toLowerCase());
  const qualified = needsDisambiguation ? `${query}, ${near}` : null;
  const titles = qualified ? `${qualified}|${query}` : query;

  const endpoint = new URL("https://en.wikipedia.org/w/api.php");
  endpoint.searchParams.set("action", "query");
  endpoint.searchParams.set("titles", titles);
  endpoint.searchParams.set("redirects", "1");
  endpoint.searchParams.set("prop", needsDisambiguation ? "pageimages|extracts" : "pageimages");
  if (needsDisambiguation) {
    endpoint.searchParams.set("exintro", "1");
    endpoint.searchParams.set("explaintext", "1");
  }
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

  const data = (await response.json()) as WikiQueryResponse;
  const normalized = new Map((data.query?.normalized ?? []).map((item) => [item.from, item.to]));
  const redirects = new Map((data.query?.redirects ?? []).map((item) => [item.from, item.to]));
  const pagesByTitle = new Map(
    Object.values(data.query?.pages ?? {})
      .filter((page) => page.title && page.missing === undefined)
      .map((page) => [page.title!, page]),
  );

  if (qualified) {
    const qualifiedPage = pagesByTitle.get(resolveTitle(qualified, normalized, redirects));
    const src = qualifiedPage?.thumbnail?.source;
    if (qualifiedPage && src && isPhotoUrl(src)) {
      return { url: src, title: qualifiedPage.title };
    }
  }

  const barePage = pagesByTitle.get(resolveTitle(query, normalized, redirects));
  if (!barePage) return { url: null };
  if (needsDisambiguation && !(barePage.extract ?? "").toLowerCase().includes(near.toLowerCase())) {
    return { url: null };
  }

  const src = barePage.thumbnail?.source;
  if (src && isPhotoUrl(src)) {
    return { url: src, title: barePage.title };
  }
  return { url: null };
}

export async function GET(request: Request) {
  const host = request.headers.get("host");
  const origin = request.headers.get("origin");
  if (!host || !loopbackHost.test(host) || (origin !== null && origin !== `http://${host}`)) {
    return Response.json({ error: "Photos are available only from the local planner." }, { status: 403 });
  }

  const params = new URL(request.url).searchParams;
  const query = params.get("q")?.trim().slice(0, 120) ?? "";
  const near = params.get("near")?.trim().slice(0, 80) ?? "";
  if (query.length < 2) {
    return Response.json({ url: null });
  }

  const key = `${query.toLowerCase()}::${near.toLowerCase()}`;
  const cached = cache.get(key);
  if (cached) {
    return Response.json(cached, { headers: { "Cache-Control": "public, max-age=86400" } });
  }

  try {
    const result = await lookupWikipediaPhoto(query, near);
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
